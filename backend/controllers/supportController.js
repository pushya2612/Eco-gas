import SupportConversation, {
  SUPPORT_CATEGORIES,
  SUPPORT_STATUSES,
} from '../models/SupportConversation.js';
import { createNotification } from './notificationController.js';

const serializeConversation = (c) => ({
  id: c._id.toString(),
  ticketId: c.ticketId,
  userId: c.user?._id ? c.user._id.toString() : c.user?.toString?.() || '',
  userName: c.userName || c.user?.firstName || c.user?.name || 'Member',
  userPhone: c.user?.phone || '',
  subject: c.subject,
  category: c.category,
  status: c.status,
  unreadByUser: c.unreadByUser || 0,
  unreadByAdmin: c.unreadByAdmin || 0,
  lastMessageAt: c.lastMessageAt,
  lastMessagePreview: c.lastMessagePreview || '',
  messages: (c.messages || []).map((m) => ({
    id: m._id?.toString() || '',
    senderRole: m.senderRole,
    senderName: m.senderName,
    body: m.body,
    timestamp: m.timestamp,
  })),
  createdAt: c.createdAt,
});

// @desc    Get authenticated user's support conversations
// @route   GET /api/support/conversations
// @access  Private (role === 'user')
export const getMyConversations = async (req, res, next) => {
  try {
    const conversations = await SupportConversation.find({ user: req.user._id })
      .sort({ lastMessageAt: -1 })
      .limit(50)
      .lean();

    return res.status(200).json({
      success: true,
      conversations: conversations.map(serializeConversation),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Start a new support conversation (User only)
// @route   POST /api/support/conversations
// @access  Private (role === 'user')
export const createConversation = async (req, res, next) => {
  try {
    const subject = String(req.body?.subject || '').trim();
    const category = SUPPORT_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : 'Other Queries';
    const messageText = String(req.body?.message || '').trim();

    if (!subject || !messageText) {
      return res.status(400).json({
        success: false,
        message: 'Subject and initial message are required.',
        detail: 'Subject and initial message are required.',
      });
    }

    const displayName = req.user.firstName || req.user.name || req.user.username;
    const ticketId = `SUP-${Math.floor(100000 + Math.random() * 900000)}`;

    const conversation = await SupportConversation.create({
      ticketId,
      user: req.user._id,
      userName: displayName,
      subject,
      category,
      status: 'Open',
      unreadByUser: 0,
      unreadByAdmin: 1,
      lastMessageAt: new Date(),
      lastMessagePreview: messageText.slice(0, 140),
      messages: [
        {
          senderRole: 'user',
          senderId: req.user._id,
          senderName: displayName,
          body: messageText,
          timestamp: new Date(),
        },
      ],
    });

    await createNotification({
      audience: 'admin',
      title: 'New Customer Support Query',
      message: `${displayName} opened #${ticketId} (${category}): "${subject}"`,
      type: 'support',
    });

    return res.status(201).json({
      success: true,
      message: `Support ticket #${ticketId} created.`,
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Reply to a conversation (Owning User or Admin only)
// @route   POST /api/support/conversations/:id/messages
// @access  Private
export const replyToConversation = async (req, res, next) => {
  try {
    const body = String(req.body?.message || '').trim();
    if (!body) {
      return res.status(400).json({
        success: false,
        message: 'Message text cannot be empty.',
        detail: 'Message text cannot be empty.',
      });
    }

    const isAdmin = req.user.role === 'admin';
    const filter = isAdmin
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };

    const conversation = await SupportConversation.findOne(filter);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Support conversation not found.',
        detail: 'Support conversation not found.',
      });
    }

    const senderName = isAdmin
      ? `${req.user.firstName || 'Admin'} (Support Team)`
      : req.user.firstName || req.user.name || req.user.username;

    conversation.messages.push({
      senderRole: isAdmin ? 'admin' : 'user',
      senderId: req.user._id,
      senderName,
      body,
      timestamp: new Date(),
    });
    conversation.lastMessageAt = new Date();
    conversation.lastMessagePreview = body.slice(0, 140);

    if (isAdmin) {
      conversation.unreadByUser = (conversation.unreadByUser || 0) + 1;
      conversation.unreadByAdmin = 0;
      if (conversation.status === 'Open') {
        conversation.status = 'In Progress';
      }
    } else {
      conversation.unreadByAdmin = (conversation.unreadByAdmin || 0) + 1;
      conversation.unreadByUser = 0;
      if (conversation.status === 'Resolved') {
        conversation.status = 'Open';
      }
    }

    await conversation.save();

    if (isAdmin) {
      await createNotification({
        user: conversation.user,
        audience: 'user',
        title: `Support Reply (#${conversation.ticketId})`,
        message: `Admin replied to "${conversation.subject}": ${body.slice(0, 80)}`,
        type: 'support',
      });
    } else {
      await createNotification({
        audience: 'admin',
        title: `Customer Message (#${conversation.ticketId})`,
        message: `${conversation.userName} replied on "${conversation.subject}".`,
        type: 'support',
      });
    }

    return res.status(201).json({
      success: true,
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Mark conversation read by current user or admin
// @route   PATCH /api/support/conversations/:id/read
// @access  Private
export const markConversationRead = async (req, res, next) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const filter = isAdmin
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };
    const update = isAdmin ? { unreadByAdmin: 0 } : { unreadByUser: 0 };

    const conversation = await SupportConversation.findOneAndUpdate(
      filter,
      { $set: update },
      { new: true },
    );
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found.',
        detail: 'Conversation not found.',
      });
    }

    return res.status(200).json({
      success: true,
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin lists all support conversations
// @route   GET /api/admin/support/conversations
// @access  Private (Admin)
export const adminGetConversations = async (req, res, next) => {
  try {
    const conversations = await SupportConversation.find()
      .populate('user', 'firstName name username phone')
      .sort({ lastMessageAt: -1 })
      .limit(150)
      .lean();

    return res.status(200).json({
      success: true,
      conversations: conversations.map(serializeConversation),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin updates support ticket status (Open / In Progress / Resolved)
// @route   PATCH /api/admin/support/conversations/:id/status
// @access  Private (Admin)
export const adminUpdateConversationStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!SUPPORT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid support status.',
        detail: 'Invalid support status.',
      });
    }

    const conversation = await SupportConversation.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true },
    )
      .populate('user', 'firstName name username phone')
      .lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Support conversation not found.',
        detail: 'Support conversation not found.',
      });
    }

    await createNotification({
      user: conversation.user?._id || conversation.user,
      audience: 'user',
      title: `Support Ticket ${status}`,
      message: `Ticket #${conversation.ticketId} ("${conversation.subject}") is now marked as ${status}.`,
      type: 'support',
    });

    return res.status(200).json({
      success: true,
      conversation: serializeConversation(conversation),
    });
  } catch (error) {
    return next(error);
  }
};
