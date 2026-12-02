const dns = require('dns');
const mongoose = require('mongoose');
const logger = require('./logger');

let mongodInstance = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tracely';
  const isAtlasSrv = uri.startsWith('mongodb+srv://');

  // Local Windows c-ares DNS can refuse SRV queries; use public DNS for Atlas SRV locally
  if (isAtlasSrv && !process.env.VERCEL) {
    try {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    } catch (dnsErr) {
      logger.warn(`Unable to override DNS servers: ${dnsErr.message}`);
    }
  }

  try {
    logger.info(`Attempting connection to MongoDB at: ${uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@')}`);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: isAtlasSrv ? 10000 : 2500,
    });
    logger.success(`MongoDB Connected Successfully: ${mongoose.connection.host}`);
  } catch (err) {
    if (process.env.VERCEL) {
      logger.error(`MongoDB connection failed in Vercel environment: ${err.message}`);
      throw err;
    }

    logger.warn(`Could not connect to external MongoDB: ${err.message}`);
    logger.info('Initializing embedded In-Memory MongoDB for zero-config demonstration mode...');

    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongodInstance = await MongoMemoryServer.create();
      const memoryUri = mongodInstance.getUri();
      
      await mongoose.connect(memoryUri);
      logger.success(`In-Memory MongoDB Connected at: ${memoryUri}`);

      // Seed data automatically if using memory server so everything is populated
      const { autoSeedIfEmpty } = require('../utils/seedData');
      setTimeout(async () => {
        try {
          await autoSeedIfEmpty();
        } catch (seedErr) {
          logger.warn(`Auto-seed warning: ${seedErr.message}`);
        }
      }, 500);

    } catch (memErr) {
      logger.error(`Critical: Failed to launch In-Memory MongoDB: ${memErr.message}`);
      process.exit(1);
    }
  }
};

module.exports = { connectDB };
