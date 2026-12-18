import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxlength: 120 },
  message: { type: String, required: true, maxlength: 500 },
  notificationType: { type: String, enum: ['upcoming-period', 'prediction-passed', 'period-late', 'period-started', 'record-reminder', 'custom-reminder'], required: true },
  scheduledDate: { type: Date, default: Date.now },
  isRead: { type: Boolean, default: false },
  uniqueNotificationKey: { type: String, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

notificationSchema.index({ userId: 1, uniqueNotificationKey: 1 }, { unique: true });
export default mongoose.model('Notification', notificationSchema);
