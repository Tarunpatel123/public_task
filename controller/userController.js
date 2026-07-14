const userService = require('../service/userService');
const { generateToken } = require('../utils/jwt');

/**
 * Register user/employee/admin
 */
const register = async (req, res, next) => {
  try {
    const { name, age, email, password, role } = req.body;
    const user = await userService.registerUser({ name, age, email, password, role });
    
    // Generate JWT containing user ID and role
    const token = generateToken(user._id, user.role);
    
    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: user._id,
        name: user.name,
        age: user.age,
        email: user.email,
        role: user.role
      },
      token
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Login user
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await userService.loginUser({ email, password });
    
    // Generate JWT containing user ID and role
    const token = generateToken(user._id, user.role);
    
    res.status(200).json({
      message: 'Login successful',
      user: {
        id: user._id,
        name: user.name,
        age: user.age,
        email: user.email,
        role: user.role
      },
      token
    });
  } catch (error) {
    // If invalid email/password, throw 401 Unauthorized
    error.statusCode = 401;
    next(error);
  }
};

/**
 * Get Profile
 */
const getProfile = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.user.id);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
};

/**
 * Update Profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const user = await userService.updateUser(req.user.id, req.body);
    res.status(200).json({
      message: 'Profile updated successfully',
      user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete account
 */
const deleteAccount = async (req, res, next) => {
  try {
    await userService.deleteUser(req.user.id);
    res.status(200).json({ message: 'Account deleted successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all users (Admin only)
 */
const getUsers = async (req, res, next) => {
  try {
    const users = await userService.getAllUsers();
    res.status(200).json({ users });
  } catch (error) {
    next(error);
  }
};

/**
 * Get workload details of all employees (Admin only)
 */
const getWorkload = async (req, res, next) => {
  try {
    const workloads = await userService.getEmployeeWorkload();
    res.status(200).json({ workloads });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  deleteAccount,
  getUsers,
  getWorkload
};
