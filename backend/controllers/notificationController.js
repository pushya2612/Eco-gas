import Notification from '../models/Notification.js';

export const createNotification = async ({
  user = null,
  audience = 'user',
  title,
  message,
  type = 'system',
  link = '',
}) => {
  try {
    return await Notification.create({
      user,
      audience,
      title,
      message,
      type,
      link,
    });
  } catch (err) {
    console.warn('[Notification] Failed to create notification:', err.message);
    return null;
  }
};

// @desc    Get notifications for authenticated user or admin
// @route   GET /api/notifications
// @access  Private
export const getNotifications = async (req, res, next) => {
  try {
    const query =
      req.user.role === 'admin'
        ? { audience: 'admin' }
        : { audience: 'user', user: req.user._id };

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ ...query, read: false }),
    ]);

    return res.status(200).json({
      success: true,
      unreadCount,
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        title: n.title,
        message: n.message,
        type: n.type,
        read: n.read,
        createdAt: n.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Mark a single notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private
export const markNotificationRead = async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'admin'
        ? { _id: req.params.id, audience: 'admin' }
        : { _id: req.params.id, audience: 'user', user: req.user._id };

    const notification = await Notification.findOneAndUpdate(
      filter,
      { $set: { read: true } },
      { new: true },
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
        detail: 'Notification not found.',
      });
    }

    return res.status(200).json({ success: true, notification });
  } catch (error) {
    return next(error);
  }
};

// @desc    Mark all notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Private
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'admin'
        ? { audience: 'admin', read: false }
        : { audience: 'user', user: req.user._id, read: false };

    await Notification.updateMany(filter, { $set: { read: true } });
    return res.status(200).json({ success: true, message: 'All notifications marked as read.' });
  } catch (error) {
    return next(error);
  }
};
