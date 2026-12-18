import crypto from 'node:crypto';
import RateLimitBucket from '../models/RateLimitBucket.js';

export class MongoRateLimitStore {
  constructor(namespace) {
    this.namespace = namespace;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async increment(key) {
    const now = new Date();
    const resetAt = new Date(now.getTime() + this.windowMs);
    const id = crypto.createHash('sha256')
      .update(`${this.namespace}\0${key}`)
      .digest('hex');
    const update = [{
      $set: {
        hits: {
          $cond: [
            { $gt: ['$resetAt', now] },
            { $add: [{ $ifNull: ['$hits', 0] }, 1] },
            1,
          ],
        },
        resetAt: {
          $cond: [
            { $gt: ['$resetAt', now] },
            '$resetAt',
            resetAt,
          ],
        },
      },
    }];
    let bucket;
    try {
      bucket = await RateLimitBucket.findOneAndUpdate(
        { _id: id },
        update,
        { upsert: true, returnDocument: 'after', updatePipeline: true },
      ).lean();
    } catch (error) {
      if (error.code !== 11000) throw error;
      bucket = await RateLimitBucket.findOneAndUpdate(
        { _id: id },
        update,
        { returnDocument: 'after', updatePipeline: true },
      ).lean();
      if (!bucket) throw error;
    }
    return { totalHits: bucket.hits, resetTime: bucket.resetAt };
  }

  async decrement(key) {
    const id = crypto.createHash('sha256')
      .update(`${this.namespace}\0${key}`)
      .digest('hex');
    await RateLimitBucket.updateOne({ _id: id, hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(key) {
    const id = crypto.createHash('sha256')
      .update(`${this.namespace}\0${key}`)
      .digest('hex');
    await RateLimitBucket.deleteOne({ _id: id });
  }
}
