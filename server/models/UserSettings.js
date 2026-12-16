import mongoose from 'mongoose';

const userSettingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  reminderEnabled: { type: Boolean, default: true },
  reminderDaysBefore: { type: Number, min: 1, max: 14, default: 3 },
  browserNotificationEnabled: { type: Boolean, default: false },
  pushSubscriptions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  chatbotHistoryEnabled: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('UserSettings', userSettingsSchema);
