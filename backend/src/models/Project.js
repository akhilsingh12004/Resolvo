import mongoose from 'mongoose';

const memberSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['admin', 'developer', 'qa_tester'], required: true },
}, { _id: false });

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  modules: [{ type: String, trim: true, maxlength: 80 }],
  status: { type: String, enum: ['active', 'archived', 'completed'], default: 'active' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  issueSequence: Number,
  members: { type: [memberSchema], required: true },
}, { timestamps: true, optimisticConcurrency: true });

projectSchema.index({ 'members.user': 1, updatedAt: -1 });

export default mongoose.models.Project || mongoose.model('Project', projectSchema);
