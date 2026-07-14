const express = require('express');
const notificationController = require('../controller/notificationController');
const { authenticate } = require('../middleware/authMiddleware');
const { validateToken } = require('../middleware/validationMiddleware');

const router = express.Router();

// All notification endpoints require authentication
router.use(authenticate);

router.post('/token', validateToken, notificationController.updateFcmToken);
router.get('/', notificationController.getNotificationHistory);

module.exports = router;
