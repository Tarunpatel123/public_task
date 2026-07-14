const User = require('../models/User');
const bcrypt = require('bcrypt');

/**
 * Register a new user with name, age, email, password and optional role.
 */
const registerUser = async ({ name, age, email, password, role = 'user' }) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new Error('User already exists');
  }

  // Validate role
  const validRoles = ['admin', 'employee', 'user'];
  const userRole = validRoles.includes(role) ? role : 'user';
  
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = new User({
    name,
    age,
    email,
    password: hashedPassword,
    role: userRole,
    activeTicketsCount: userRole === 'employee' ? 0 : undefined
  });
  
  return await user.save();
};

/**
 * Log in a user and return the document (with role verified).
 */
const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email });
  if (!user) {
    throw new Error('Invalid email or password');
  }
  
  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new Error('Invalid email or password');
  }
  
  return user;
};

/**
 * Get all users in the system.
 */
const getAllUsers = async () => {
  return await User.find({}).select('-password');
};

/**
 * Get a specific user by ID.
 */
const getUserById = async (id) => {
  const user = await User.findById(id).select('-password');
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};

/**
 * Update user details, handling password hashing and FCM token saving.
 */
const updateUser = async (id, updateData) => {
  if (updateData.password) {
    updateData.password = await bcrypt.hash(updateData.password, 10);
  }
  
  // Clean up read-only or system fields to avoid unexpected updates
  delete updateData.role;
  delete updateData.activeTicketsCount;

  const user = await User.findByIdAndUpdate(id, updateData, { returnDocument: 'after' }).select('-password');
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};

/**
 * Save FCM token for user.
 */
const updateFcmToken = async (userId, fcmToken) => {
  const user = await User.findByIdAndUpdate(
    userId,
    { fcmToken },
    { returnDocument: 'after' }
  ).select('-password');
  
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};

/**
 * Delete user account.
 */
const deleteUser = async (id) => {
  const user = await User.findByIdAndDelete(id);
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};

/**
 * Get workload list of all employees.
 */
const getEmployeeWorkload = async () => {
  return await User.find({ role: 'employee' })
    .select('name email activeTicketsCount fcmToken createdAt')
    .sort({ activeTicketsCount: 1 });
};

module.exports = {
  registerUser,
  loginUser,
  getAllUsers,
  getUserById,
  updateUser,
  updateFcmToken,
  deleteUser,
  getEmployeeWorkload
};
