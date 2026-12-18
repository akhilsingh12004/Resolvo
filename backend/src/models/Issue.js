import mongoose from 'mongoose';

const issueSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  key: { type: String, required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, required: true, trim: true, maxlength: 10000 },
  stepsToReproduce: { type: String, trim: true, maxlength: 10000, default: '' },
  expectedResult: { type: String, trim: true, maxlength: 3000, default: '' },
  actualResult: { type: String, trim: true, maxlength: 3000, default: '' },
  severity: { type: String, required: true, enum: ['critical', 'high', 'medium', 'low'], default: 'medium' },
  priority: { type: String, enum: ['p1', 'p2', 'p3', 'p4'], default: 'p2' },
  status: {
    type: String,
    enum: ['open', 'in_progress', 'ready_for_qa', 'testing', 'resolved', 'closed'],
    default: 'open',
  },
  module: { type: String, trim: true, maxlength: 80, default: '' },
  userImpact: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  release: { type: mongoose.Schema.Types.ObjectId, ref: 'Release', default: null },
  resolution: { type: String, enum: ['fixed', 'duplicate', 'wontfix', 'cannot_reproduce'], default: null },
  duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue', default: null },
  fixDescription: { type: String, maxlength: 3000, default: '' },
  fixedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  verification: {
    testCaseCreated: { type: Boolean, default: false },
    testPassed: { type: Boolean, default: false },
    regressionPassed: { type: Boolean, default: false },
    documentationUpdated: { type: Boolean, default: false },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    comment: { type: String, maxlength: 3000, default: '' },
  },
  verificationHistory: [{
    verifier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    testCaseCreated: { type: Boolean, required: true },
    testPassed: { type: Boolean, required: true },
    regressionPassed: { type: Boolean, required: true },
    documentationUpdated: { type: Boolean, required: true },
    comment: { type: String, maxlength: 3000, default: '' },
    passed: { type: Boolean, required: true },
    createdAt: { type: Date, default: Date.now },
  }],
  reopenCount: { type: Number, default: 0 },
  comments: [{
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, maxlength: 3000 },
    createdAt: { type: Date, default: Date.now },
  }],
  activity: [{
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, maxlength: 80 },
    fromStatus: { type: String, default: null },
    toStatus: { type: String, default: null },
    note: { type: String, maxlength: 500, default: '' },
    createdAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

issueSchema.index({ project: 1, key: 1 }, { unique: true });
issueSchema.index({ project: 1, status: 1, createdAt: -1 });
issueSchema.index({ title: 'text', description: 'text' });

export default mongoose.models.Issue || mongoose.model('Issue', issueSchema);
