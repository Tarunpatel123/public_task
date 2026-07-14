const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./config/db');
const User = require('./models/User');
const Ticket = require('./models/Ticket');
const Notification = require('./models/Notification');
const logger = require('./utils/logger');

const PORT = 3001;
const BASE_URL = `http://localhost:${PORT}/api`;

// Helper for waiting
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runTests() {
  let server;
  try {
    // Connect to MongoDB
    logger.info('Connecting to database...');
    await connectDB();

    logger.info('Starting test server...');
    server = app.listen(PORT, () => {
      logger.success(`Test server running on port ${PORT}`);
    });

    // 1. Authenticate users to get tokens
    logger.info('Authenticating users...');
    
    // Logins
    const adminToken = await getLoginToken('admin@example.com');
    const emp1Token = await getLoginToken('employee1@example.com');
    const emp2Token = await getLoginToken('employee2@example.com');
    const emp3Token = await getLoginToken('employee3@example.com');
    const customerToken = await getLoginToken('customer1@example.com');

    logger.success('Tokens retrieved successfully.');

    // 2. Register FCM tokens for the employees
    logger.info('Updating FCM device tokens for employees...');
    await updateFcmToken(emp1Token, 'fcm_token_employee_john_111');
    await updateFcmToken(emp2Token, 'fcm_token_employee_sarah_222');
    await updateFcmToken(emp3Token, 'fcm_token_employee_david_333');
    logger.success('FCM tokens registered.');

    // 3. Verify starting workloads (should be 0 because we cleared collections in seed, but wait, since seed was run, let's verify what they are)
    logger.info('Verifying starting workloads (should be 0 active tickets)...');
    
    // Reset workloads just in case to start clean
    await User.updateMany({ role: 'employee' }, { activeTicketsCount: 0 });
    await Ticket.deleteMany({});
    await Notification.deleteMany({});

    let workload = await getWorkloads(adminToken);
    logger.info('Initial Workloads Reset Check:', JSON.stringify(workload));
    for (const emp of workload) {
      if (emp.activeTicketsCount !== 0) {
        throw new Error(`Employee ${emp.name} has non-zero starting count: ${emp.activeTicketsCount}`);
      }
    }

    // 4. Create 30 tickets - this should completely fill up all 3 employees (3 * 10 = 30 capacity)
    logger.info('Creating 30 tickets to fill up all employee workloads...');
    const ticketIds = [];
    for (let i = 1; i <= 30; i++) {
      const response = await fetch(`${BASE_URL}/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${customerToken}`
        },
        body: JSON.stringify({
          title: `Support Ticket #${i}`,
          description: `This is the description for support ticket #${i}`
        })
      });
      const data = await response.json();
      if (response.status !== 201) {
        throw new Error(`Failed to create ticket #${i}: ${JSON.stringify(data)}`);
      }
      ticketIds.push(data.ticket._id);
    }
    logger.success('30 tickets successfully created and auto-assigned.');

    // Verify all employees are fully loaded
    workload = await getWorkloads(adminToken);
    logger.info('Workloads after 30 tickets (each employee should have 10):');
    workload.forEach(emp => {
      logger.info(`- ${emp.name}: ${emp.activeTicketsCount} active tickets`);
    });
    
    for (const emp of workload) {
      if (emp.activeTicketsCount !== 10) {
        throw new Error(`Employee ${emp.name} should have 10 active tickets, but has: ${emp.activeTicketsCount}`);
      }
    }

    // 5. Create the 31st ticket - should go to waiting queue (status 'pending', assignedTo null)
    logger.info('Creating 31st ticket (should go to waiting queue)...');
    const response31 = await fetch(`${BASE_URL}/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${customerToken}`
      },
      body: JSON.stringify({
        title: `Waiting Ticket #31`,
        description: `This ticket should wait in queue because all employees are at max capacity`
      })
    });
    const data31 = await response31.json();
    if (response31.status !== 201) {
      throw new Error(`Failed to create ticket #31: ${JSON.stringify(data31)}`);
    }
    const ticket31Id = data31.ticket._id;
    
    // Check ticket 31 status in database
    let ticket31 = await Ticket.findById(ticket31Id);
    logger.info(`Ticket #31 initial status: ${ticket31.status}, Assigned to: ${ticket31.assignedTo}`);
    if (ticket31.status !== 'pending' || ticket31.assignedTo !== null) {
      throw new Error(`Ticket 31 should be pending and unassigned, instead got status=${ticket31.status}, assignedTo=${ticket31.assignedTo}`);
    }
    logger.success('Ticket #31 is waiting in the queue as expected.');

    // 6. Complete a ticket from Employee 1 to free up a slot
    // First, find a ticket assigned to Employee 1
    const emp1User = await User.findOne({ email: 'employee1@example.com' });
    const emp1Ticket = await Ticket.findOne({ assignedTo: emp1User._id, status: 'assigned' });
    if (!emp1Ticket) {
      throw new Error('Could not find an assigned ticket for employee 1');
    }

    logger.info(`Employee 1 completing ticket "${emp1Ticket.title}" (${emp1Ticket._id})...`);
    const compResponse = await fetch(`${BASE_URL}/tickets/${emp1Ticket._id}/complete`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${emp1Token}`
      }
    });
    const compData = await compResponse.json();
    if (compResponse.status !== 200) {
      throw new Error(`Failed to complete ticket: ${JSON.stringify(compData)}`);
    }
    logger.success('Ticket completed.');

    // 7. Verify Employee 1 workload dropped AND the waiting queue automatically assigned Ticket 31!
    // Since ticket assignment happens async in processWaitingQueue, we sleep briefly.
    await sleep(200);

    logger.info('Verifying auto-assignment of Ticket #31 from queue...');
    ticket31 = await Ticket.findById(ticket31Id);
    logger.info(`Ticket #31 post-completion status: ${ticket31.status}, Assigned to: ${ticket31.assignedTo}`);
    
    if (ticket31.status !== 'assigned' || !ticket31.assignedTo) {
      throw new Error(`Ticket 31 should now be assigned, but is status=${ticket31.status}`);
    }
    
    if (ticket31.assignedTo.toString() !== emp1User._id.toString()) {
      throw new Error(`Ticket 31 should be assigned to Employee 1 (${emp1User._id}), but assigned to: ${ticket31.assignedTo}`);
    }

    // Verify employee workload remains at 10 (decreased to 9 then immediately increased to 10 by queue)
    const emp1UserUpdated = await User.findById(emp1User._id);
    logger.info(`Employee 1 active count after queue processing: ${emp1UserUpdated.activeTicketsCount}`);
    if (emp1UserUpdated.activeTicketsCount !== 10) {
      throw new Error(`Employee 1 active count should be 10, instead got: ${emp1UserUpdated.activeTicketsCount}`);
    }
    logger.success('FIFO queue processing verified! Ticket #31 auto-assigned to newly available Employee 1.');

    // 8. Verify notification history contains records
    logger.info('Checking notification history...');
    const notifyResponse = await fetch(`${BASE_URL}/notifications`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    const notifyData = await notifyResponse.json();
    logger.info(`Found ${notifyData.notifications.length} notifications in database.`);
    if (notifyData.notifications.length === 0) {
      throw new Error('Notification history is empty!');
    }
    
    // Check one of them
    const latestNotif = notifyData.notifications[0];
    logger.info('Latest Notification:', JSON.stringify(latestNotif));
    logger.success('Notification history verified.');

    logger.success('ALL TESTS PASSED SUCCESSFULLY! 🚀');

  } catch (error) {
    logger.error('TESTING FAILED WITH ERROR:', error.message);
    if (error.stack) logger.debug(error.stack);
  } finally {
    if (server) {
      server.close(() => {
        logger.info('Test server stopped.');
        mongoose.connection.close().then(() => {
          logger.info('Mongoose connection closed. Exiting.');
          process.exit(0);
        });
      });
    } else {
      process.exit(1);
    }
  }
}

// Helper: login user and return JWT token
async function getLoginToken(email) {
  const response = await fetch(`${BASE_URL}/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' })
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(`Login failed for ${email}: ${JSON.stringify(data)}`);
  }
  return data.token;
}

// Helper: update FCM token
async function updateFcmToken(token, fcmToken) {
  const response = await fetch(`${BASE_URL}/notifications/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ fcmToken })
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(`Failed to update FCM token: ${JSON.stringify(data)}`);
  }
}

// Helper: fetch workloads
async function getWorkloads(adminToken) {
  const response = await fetch(`${BASE_URL}/users/workloads`, {
    method: 'GET',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  const data = await response.json();
  if (response.status !== 200) {
    throw new Error(`Failed to fetch workloads: ${JSON.stringify(data)}`);
  }
  return data.workloads;
}

runTests();
