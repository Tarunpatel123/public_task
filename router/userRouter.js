const express = require('express');
const userController = require('../controller/userController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { validateRegister, validateLogin } = require('../middleware/validationMiddleware');

const router = express.Router();

// Public routes
router.post('/register', validateRegister, userController.register);
router.post('/login', validateLogin, userController.login);

// Authenticated user profile routes
router.get('/profile', authenticate, userController.getProfile);
router.put('/profile', authenticate, userController.updateProfile);
router.delete('/profile', authenticate, userController.deleteAccount);

// Admin-only routes
router.get('/workloads', authenticate, authorizeRoles('admin'), userController.getWorkload);
router.get('/', authenticate, authorizeRoles('admin'), userController.getUsers);

module.exports = router;
