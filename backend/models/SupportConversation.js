import mongoose from 'mongoose';

export const SUPPORT_CATEGORIES = [
  'Waste Collection',
  'Reward and UPI Payment',
  'Wallet Issues',
  'Fertilizer Orders',
  'Account Problems',
  'Technical Issues',
  'Other Queries',
];

export const SUPPORT_STATUSES = ['Open', 'In Progress', 'Resolved'];

const messageSchema = new mongoose.Schema(
  {
    senderRole: {
      type: String,
      enum: ['user', 'admin'],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    senderName: {
      type: String,
      required: true,
      trim: true,
    },
    body: {
      type: String,
      required: [true, 'Message text is required'],
      trim: true,
      maxlength: 2000,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const supportConversationSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      maxlength: 200,
    },
    category: {
      type: String,
      enum: SUPPORT_CATEGORIES,
      default: 'Other Queries',
    },
    status: {
      type: String,
      enum: SUPPORT_STATUSES,
      default: 'Open',
    },
    unreadByUser: {
      type: Number,
      default: 0,
      min: 0,
    },
    unreadByAdmin: {
      type: Number,
      default: 1,
      min: 0,
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    lastMessagePreview: {
      type: String,
      default: '',
    },
    messages: [messageSchema],
  },
  {
    timestamps: true,
  }
);

supportConversationSchema.index({ user: 1, lastMessageAt: -1 });
supportConversationSchema.index({ status: 1, lastMessageAt: -1 });

export const SupportConversation = mongoose.model('SupportConversation', supportConversationSchema);
export default SupportConversation;
