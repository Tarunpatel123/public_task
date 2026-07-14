const userService = require('../service/userService');
const firebaseService = require('../service/firebaseService');

/**
 * Update the FCM token for the currently authenticated user.
 */
const updateFcmToken = async (req, res, next) => {
  try {
    const { fcmToken } = req.body;
    const user = await userService.updateFcmToken(req.user.id, fcmToken);
    
    res.status(200).json({
      message: 'FCM Token updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        fcmToken: user.fcmToken
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get notification history.
 * - Admin: Returns all notifications in the system
 * - Employee / Customer: Returns notifications sent to them
 */
const getNotificationHistory = async (req, res, next) => {
  try {
    let notifications;
    if (req.user.role === 'admin') {
      notifications = await firebaseService.getAllNotifications();
    } else {
      notifications = await firebaseService.getUserNotifications(req.user.id);
    }
    
    res.status(200).json({ notifications });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  updateFcmToken,
  getNotificationHistory
};
