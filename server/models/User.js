import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, index: true },
  password: { type: String, required: true, select: false },
  tokenVersion: { type: Number, default: 0, select: false },
  periodMutationToken: { type: String, default: null, select: false },
  periodMutationExpiresAt: { type: Date, default: null, select: false },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
