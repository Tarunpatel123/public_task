const mongoose = require('mongoose');
const logger = require('../utils/logger');

let mongod = null;

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/project_task';
    logger.info(`Attempting connection to MongoDB at: ${mongoUri}`);
    
    // Attempt connection with a short timeout to prevent hang if local MongoDB is not running
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 4000
    });
    
    logger.success(`MongoDB Connected: ${mongoose.connection.host}`);
  } catch (error) {
    logger.warn(`Could not connect to real MongoDB: ${error.message}`);
    logger.info('Falling back to MongoMemoryServer...');
    
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongod = await MongoMemoryServer.create();
      const inMemoryUri = mongod.getUri();
      
      await mongoose.connect(inMemoryUri);
      logger.success(`In-Memory MongoDB Server Connected successfully at: ${inMemoryUri}`);
    } catch (inMemError) {
      logger.error('Failed to initialize In-Memory MongoDB fallback:', inMemError.message);
      process.exit(1);
    }
  }
};

module.exports = connectDB;
