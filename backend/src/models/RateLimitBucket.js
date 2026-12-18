import mongoose from 'mongoose';

const rateLimitBucketSchema = new mongoose.Schema({
  _id: { type: String },
  hits: { type: Number, required: true },
  resetAt: { type: Date, required: true },
}, { versionKey: false });

rateLimitBucketSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.RateLimitBucket
  || mongoose.model('RateLimitBucket', rateLimitBucketSchema);
