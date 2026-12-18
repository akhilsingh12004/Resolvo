import mongoose from 'mongoose';

/**
 * Connect to MongoDB using Mongoose.
 * @param {string} uri - MongoDB connection URI
 * @returns {Promise<void>}
 * @throws {Error} If connection fails
 */
export async function connectDB(uri) {
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  if (process.env.NODE_ENV === 'development') {
    console.log('MongoDB connected successfully');
  }
}

/**
 * Disconnect from MongoDB (useful for testing).
 * @returns {Promise<void>}
 */
export async function disconnectDB() {
  await mongoose.disconnect();
  if (process.env.NODE_ENV === 'development') {
    console.log('MongoDB disconnected');
  }
}

export default { connectDB, disconnectDB };
