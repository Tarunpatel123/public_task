const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');

dotenv.config();

const connectDB = require('./config/db');
const User = require('./models/User');
const Ticket = require('./models/Ticket');
const Notification = require('./models/Notification');

const seedUsers = [
  {
    name: 'System Admin',
    age: 35,
    email: 'admin@example.com',
    password: 'password123',
    role: 'admin'
  },
  {
    name: 'Employee John',
    age: 28,
    email: 'employee1@example.com',
    password: 'password123',
    role: 'employee',
    activeTicketsCount: 0
  },
  {
    name: 'Employee Sarah',
    age: 30,
    email: 'employee2@example.com',
    password: 'password123',
    role: 'employee',
    activeTicketsCount: 0
  },
  {
    name: 'Employee David',
    age: 26,
    email: 'employee3@example.com',
    password: 'password123',
    role: 'employee',
    activeTicketsCount: 0
  },
  {
    name: 'Customer Alice',
    age: 24,
    email: 'customer1@example.com',
    password: 'password123',
    role: 'user'
  },
  {
    name: 'Customer Bob',
    age: 32,
    email: 'customer2@example.com',
    password: 'password123',
    role: 'user'
  }
];

async function runSeed() {
  try {
    await connectDB();

    // 1. Clear existing collections
    await User.deleteMany({});
    await Ticket.deleteMany({});
    await Notification.deleteMany({});
    console.log('Cleared existing User, Ticket, and Notification collections.');

    // 2. Hash passwords and insert seed users
    const preparedUsers = await Promise.all(
      seedUsers.map(async (user) => {
        const hashedPassword = await bcrypt.hash(user.password, 10);
        return {
          ...user,
          password: hashedPassword
        };
      })
    );

    const insertedUsers = await User.insertMany(preparedUsers);
    console.log('Successfully seeded database with role-based users:');
    
    insertedUsers.forEach(user => {
      console.log(`- [${user.role.toUpperCase()}] ${user.name} (${user.email})`);
    });

    await mongoose.connection.close();
    console.log('Database seeding connection closed.');
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed with error:', error);
    process.exit(1);
  }
}

// Only execute directly
if (require.main === module) {
  runSeed();
}
