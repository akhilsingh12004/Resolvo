import mongoose from 'mongoose';

const releaseSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  version: { type: String, required: true, trim: true, maxlength: 40 },
  description: { type: String, trim: true, maxlength: 3000, default: '' },
  targetDate: { type: Date, default: null },
  coverage: { type: Number, min: 0, max: 100, default: null },
  ciPassed: { type: Boolean, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

releaseSchema.index({ project: 1, version: 1 }, { unique: true });

export default mongoose.models.Release || mongoose.model('Release', releaseSchema);
