import mongoose from 'mongoose';

const userSettingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  language: { type: String, enum: ['en', 'hi'], default: 'en' },
  reminderEnabled: { type: Boolean, default: true },
  reminderDaysBefore: { type: Number, min: 1, max: 14, default: 3 },
  upcomingPeriodReminders: { type: Boolean, default: true },
  expectedPeriodReminders: { type: Boolean, default: true },
  latePeriodReminders: { type: Boolean, default: true },
  customReminders: {
    type: [{
      title: { type: String, required: true, maxlength: 120 },
      message: { type: String, required: true, maxlength: 500 },
      date: { type: Date, required: true },
      enabled: { type: Boolean, default: true },
    }],
    default: [],
  },
  browserNotificationEnabled: { type: Boolean, default: false },
  pushSubscriptions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  chatbotHistoryEnabled: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('UserSettings', userSettingsSchema);
