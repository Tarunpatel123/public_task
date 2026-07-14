const Ticket = require('../models/Ticket');
const User = require('../models/User');
const { sendNotification } = require('./firebaseService');
const logger = require('../utils/logger');

/**
 * Helper: Automatically processes the waiting queue by assigning the oldest
 * pending tickets to the least occupied available employees.
 */
const processWaitingQueue = async () => {
  logger.info('Checking waiting queue for pending tickets...');
  
  // 1. Find the oldest pending ticket (FIFO order)
  const oldestPendingTicket = await Ticket.findOne({ status: 'pending' })
    .sort({ createdDate: 1 });
    
  if (!oldestPendingTicket) {
    logger.info('No pending tickets in the waiting queue.');
    return;
  }

  // 2. Find the employee with the lowest number of active tickets, who has less than 10
  const availableEmployee = await User.findOne({
    role: 'employee',
    activeTicketsCount: { $lt: 10 }
  }).sort({ activeTicketsCount: 1 }); // Sort ascending to pick the one with fewest tickets

  if (!availableEmployee) {
    logger.warn('All employees have reached their maximum limit of 10 active tickets. Tickets remain in queue.');
    return;
  }

  // 3. Assign the ticket to the employee
  oldestPendingTicket.status = 'assigned';
  oldestPendingTicket.assignedTo = availableEmployee._id;
  oldestPendingTicket.assignedDate = new Date();
  await oldestPendingTicket.save();

  // 4. Update the employee's active tickets count
  availableEmployee.activeTicketsCount += 1;
  await availableEmployee.save();

  logger.success(`[QUEUE AUTO-ASSIGN] Assigned Ticket '${oldestPendingTicket.title}' (${oldestPendingTicket._id}) to Employee ${availableEmployee.name} (${availableEmployee.activeTicketsCount} active).`);

  // 5. Send FCM Notification to the assigned employee
  await sendNotification({
    recipientId: availableEmployee._id,
    title: 'New Ticket Assigned',
    body: `Ticket #${oldestPendingTicket._id.toString().substring(18)}: "${oldestPendingTicket.title}" has been assigned to you from the queue.`,
    ticketId: oldestPendingTicket._id
  });

  // 6. Recursively check if we can process more pending tickets
  await processWaitingQueue();
};

/**
 * Create a new ticket and automatically attempt assignment.
 */
const createTicket = async ({ title, description, createdById }) => {
  const ticket = new Ticket({
    title,
    description,
    createdBy: createdById,
    status: 'pending'
  });
  
  await ticket.save();
  logger.info(`New ticket created: "${title}" by Customer ${createdById}`);

  // Run assignment logic
  // Find employee with activeTicketsCount < 10 and lowest workload
  const employee = await User.findOne({
    role: 'employee',
    activeTicketsCount: { $lt: 10 }
  }).sort({ activeTicketsCount: 1 });

  if (employee) {
    // Assign ticket immediately
    ticket.status = 'assigned';
    ticket.assignedTo = employee._id;
    ticket.assignedDate = new Date();
    await ticket.save();

    employee.activeTicketsCount += 1;
    await employee.save();

    logger.success(`[AUTO-ASSIGN] Immediately assigned Ticket '${ticket.title}' to Employee ${employee.name} (${employee.activeTicketsCount} active).`);

    // Send FCM Notification
    await sendNotification({
      recipientId: employee._id,
      title: 'New Ticket Assigned',
      body: `Ticket #${ticket._id.toString().substring(18)}: "${ticket.title}" has been assigned to you.`,
      ticketId: ticket._id
    });
  } else {
    logger.warn(`No employees available. Ticket '${ticket.title}' added to the waiting queue.`);
  }

  return ticket;
};

/**
 * Get tickets filtered by user role.
 * - Admin: View all tickets
 * - Employee: View assigned tickets
 * - User: View created tickets
 */
const getTickets = async (user) => {
  const query = {};
  if (user.role === 'employee') {
    query.assignedTo = user.id;
  } else if (user.role === 'user') {
    query.createdBy = user.id;
  }
  
  return await Ticket.find(query)
    .sort({ createdDate: -1 })
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email');
};

/**
 * Find single ticket by ID and verify access rights.
 */
const getTicketById = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId)
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email');
    
  if (!ticket) {
    throw new Error('Ticket not found');
  }

  // Access control
  if (user.role === 'employee' && ticket.assignedTo && ticket.assignedTo._id.toString() !== user.id) {
    throw new Error('Unauthorized: This ticket is assigned to another employee');
  }
  if (user.role === 'user' && ticket.createdBy._id.toString() !== user.id) {
    throw new Error('Unauthorized: This ticket belongs to another customer');
  }

  return ticket;
};

/**
 * Update ticket description or title.
 */
const updateTicket = async (ticketId, { title, description }, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new Error('Ticket not found');
  }

  // Customers can only update pending tickets
  if (user.role === 'user') {
    if (ticket.createdBy.toString() !== user.id) {
      throw new Error('Unauthorized: This ticket belongs to another customer');
    }
    if (ticket.status !== 'pending') {
      throw new Error('Cannot update ticket: Ticket has already been assigned or completed');
    }
  }

  if (title) ticket.title = title;
  if (description) ticket.description = description;
  
  return await ticket.save();
};

/**
 * Delete a ticket. Only Admins can delete tickets.
 */
const deleteTicket = async (ticketId) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new Error('Ticket not found');
  }

  // If ticket was assigned and active, decrement the employee's active count
  if (ticket.status === 'assigned' && ticket.assignedTo) {
    const employee = await User.findById(ticket.assignedTo);
    if (employee) {
      employee.activeTicketsCount = Math.max(0, employee.activeTicketsCount - 1);
      await employee.save();
      logger.info(`Ticket deleted. Decremented active count for Employee ${employee.name}.`);
    }
  }

  await Ticket.findByIdAndDelete(ticketId);

  // If we freed up an employee slot, process the queue
  if (ticket.status === 'assigned') {
    await processWaitingQueue();
  }

  return ticket;
};

/**
 * Manually assign or reassign a ticket to a specific employee (Admin only).
 */
const assignTicket = async (ticketId, employeeId) => {
  const employee = await User.findOne({ _id: employeeId, role: 'employee' });
  if (!employee) {
    throw new Error('Employee not found or user is not an employee');
  }

  if (employee.activeTicketsCount >= 10) {
    throw new Error('Employee has reached the maximum workload of 10 active tickets');
  }

  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new Error('Ticket not found');
  }

  if (ticket.status === 'completed') {
    throw new Error('Cannot assign a completed ticket');
  }

  const oldEmployeeId = ticket.assignedTo;

  // If already assigned to the same employee, do nothing
  if (ticket.status === 'assigned' && oldEmployeeId && oldEmployeeId.toString() === employeeId) {
    return ticket;
  }

  // Re-assignment: Decrement original employee count
  if (ticket.status === 'assigned' && oldEmployeeId) {
    const oldEmployee = await User.findById(oldEmployeeId);
    if (oldEmployee) {
      oldEmployee.activeTicketsCount = Math.max(0, oldEmployee.activeTicketsCount - 1);
      await oldEmployee.save();
      logger.info(`Reassigned ticket. Decremented active count for old Employee ${oldEmployee.name}.`);
      
      // Process waiting queue since an old employee now has a free slot!
      // Run it in background to not block response
      processWaitingQueue().catch(err => logger.error('Queue processing error:', err.message));
    }
  }

  // Update Ticket status and assignment details
  ticket.status = 'assigned';
  ticket.assignedTo = employee._id;
  ticket.assignedDate = new Date();
  await ticket.save();

  // Increment new employee workload
  employee.activeTicketsCount += 1;
  await employee.save();

  logger.success(`[MANUAL ASSIGN] Ticket '${ticket.title}' assigned by Admin to Employee ${employee.name}`);

  // Send FCM Notification to the employee
  await sendNotification({
    recipientId: employee._id,
    title: 'Ticket Assigned by Admin',
    body: `Ticket #${ticket._id.toString().substring(18)}: "${ticket.title}" has been manually assigned to you.`,
    ticketId: ticket._id
  });

  return ticket;
};

/**
 * Complete or resolve a ticket.
 */
const completeTicket = async (ticketId, employeeId) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new Error('Ticket not found');
  }

  if (ticket.status === 'completed') {
    throw new Error('Ticket is already marked as completed');
  }

  if (ticket.status !== 'assigned') {
    throw new Error('Cannot complete ticket: Ticket is not currently assigned to an employee');
  }

  // Verify that the ticket is indeed assigned to the completing employee
  if (ticket.assignedTo.toString() !== employeeId) {
    throw new Error('Unauthorized: This ticket is assigned to a different employee');
  }

  // 1. Set ticket status to completed
  ticket.status = 'completed';
  ticket.completedDate = new Date();
  await ticket.save();

  // 2. Decrement the employee's active tickets count
  const employee = await User.findById(employeeId);
  if (employee) {
    employee.activeTicketsCount = Math.max(0, employee.activeTicketsCount - 1);
    await employee.save();
    logger.success(`[COMPLETED] Employee ${employee.name} resolved Ticket '${ticket.title}'. Active count is now ${employee.activeTicketsCount}.`);
  }

  // 3. Send FCM Notification to the Customer who created the ticket
  await sendNotification({
    recipientId: ticket.createdBy,
    title: 'Ticket Resolved',
    body: `Your ticket #${ticket._id.toString().substring(18)}: "${ticket.title}" has been marked as resolved.`,
    ticketId: ticket._id
  });

  // 4. Since a slot has opened up, check the queue and assign the oldest pending ticket
  // Run this asynchronously to prevent blocking the response
  processWaitingQueue().catch(err => logger.error('Queue processing error:', err.message));

  return ticket;
};

/**
 * Get ticket history for a specific customer.
 */
const getUserTicketHistory = async (userId) => {
  return await Ticket.find({ createdBy: userId })
    .sort({ createdDate: -1 })
    .populate('assignedTo', 'name email');
};

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  assignTicket,
  completeTicket,
  getUserTicketHistory,
  processWaitingQueue // exported for seed/tests
};
