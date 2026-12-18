import mongoose from 'mongoose';

const periodRecordSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, default: null },
  duration: { type: Number, min: 1, max: 100, default: null },
  flowIntensity: { type: String, enum: ['light', 'medium', 'heavy', null], default: null },
  symptoms: { type: [String], default: [] },
  symptomSeverity: { type: String, enum: ['mild', 'moderate', 'severe', null], default: null },
  symptomDate: { type: Date, default: null },
  notes: { type: String, maxlength: 1000, default: '' },
}, { timestamps: true });

periodRecordSchema.index({ userId: 1, startDate: -1 });
export default mongoose.model('PeriodRecord', periodRecordSchema);
