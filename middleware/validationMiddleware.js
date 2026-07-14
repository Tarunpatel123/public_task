const mongoose = require('mongoose');

/**
 * Validates registration request body
 */
const validateRegister = (req, res, next) => {
  const { name, age, email, password, role } = req.body;
  
  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ error: 'Name is required and must be a non-empty string' });
  }
  
  if (age === undefined || typeof age !== 'number' || age <= 0) {
    return res.status(400).json({ error: 'Age is required and must be a valid positive number' });
  }
  
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'A valid email is required' });
  }
  
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password is required and must be at least 6 characters long' });
  }

  if (role && !['admin', 'employee', 'user'].includes(role)) {
    return res.status(400).json({ error: 'Role must be either admin, employee, or user' });
  }
  
  next();
};

/**
 * Validates login request body
 */
const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  
  next();
};

/**
 * Validates ticket registration request body
 */
const validateTicket = (req, res, next) => {
  const { title, description } = req.body;
  
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'Ticket title is required' });
  }
  
  if (!description || typeof description !== 'string' || description.trim() === '') {
    return res.status(400).json({ error: 'Ticket description is required' });
  }
  
  next();
};

/**
 * Validates manual assignment request body
 */
const validateAssign = (req, res, next) => {
  const { employeeId } = req.body;
  
  if (!employeeId) {
    return res.status(400).json({ error: 'Employee ID is required for assignment' });
  }
  
  if (!mongoose.Types.ObjectId.isValid(employeeId)) {
    return res.status(400).json({ error: 'Invalid Employee ID format' });
  }
  
  next();
};

/**
 * Validates FCM token update request body
 */
const validateToken = (req, res, next) => {
  const { fcmToken } = req.body;
  
  if (!fcmToken || typeof fcmToken !== 'string' || fcmToken.trim() === '') {
    return res.status(400).json({ error: 'fcmToken is required and must be a non-empty string' });
  }
  
  next();
};

module.exports = {
  validateRegister,
  validateLogin,
  validateTicket,
  validateAssign,
  validateToken
};
