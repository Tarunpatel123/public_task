const { admin, isMock } = require('../config/firebase');
const User = require('../models/User');
const Notification = require('../models/Notification');
const logger = require('../utils/logger');

/**
 * Send a push notification using FCM and save it in the notification history.
 * @param {Object} params
 * @param {string} params.recipientId - ID of the User receiving the notification
 * @param {string} params.title - Title of the notification
 * @param {string} params.body - Body of the notification
 * @param {string} [params.ticketId] - Optional Ticket ID associated with the notification
 */
const sendNotification = async ({ recipientId, title, body, ticketId = null }) => {
  try {
    // 1. Fetch recipient and their FCM device token
    const user = await User.findById(recipientId);
    if (!user) {
      logger.warn(`Could not send notification. User with ID ${recipientId} not found.`);
      return null;
    }

    const token = user.fcmToken;
    let status = 'sent';

    if (!token) {
      logger.info(`User ${user.name} (${user.email}) does not have an FCM token registered. Storing notification in DB history only.`);
      status = 'failed'; // Failed to send via FCM, but we will still save it
    } else if (isMock) {
      // Mock mode logging
      logger.success(`[MOCK FCM] Notification Sent to ${user.name} (Role: ${user.role}, Token: ${token.substring(0, 10)}...):`);
      logger.info(`   Title: "${title}"`);
      logger.info(`   Body: "${body}"`);
    } else {
      // Real FCM delivery using firebase-admin SDK
      const message = {
        notification: {
          title,
          body,
        },
        token: token,
      };

      if (ticketId) {
        message.data = {
          ticketId: ticketId.toString()
        };
      }

      try {
        const response = await admin.messaging().send(message);
        logger.success(`Successfully sent message to user ${user.name} with FCM Message ID: ${response}`);
      } catch (fcmError) {
        logger.error(`FCM SDK delivery failed for user ${user.name}:`, fcmError.message);
        status = 'failed';
      }
    }

    // 2. Save notification to history database
    const notification = new Notification({
      title,
      body,
      recipient: recipientId,
      ticket: ticketId,
      status: status
    });

    await notification.save();
    return notification;
  } catch (error) {
    logger.error('Error in sendNotification service:', error.message);
    // Return null so calling code doesn't crash on notification failures
    return null;
  }
};

/**
 * Retrieve notifications for a specific user.
 * @param {string} recipientId - User ID
 * @returns {Promise<Array>}
 */
const getUserNotifications = async (recipientId) => {
  return await Notification.find({ recipient: recipientId })
    .sort({ sentAt: -1 })
    .populate('ticket', 'title status');
};

/**
 * Retrieve all notifications (for Admin view).
 * @returns {Promise<Array>}
 */
const getAllNotifications = async () => {
  return await Notification.find({})
    .sort({ sentAt: -1 })
    .populate('recipient', 'name email role')
    .populate('ticket', 'title status');
};

module.exports = {
  sendNotification,
  getUserNotifications,
  getAllNotifications
};
