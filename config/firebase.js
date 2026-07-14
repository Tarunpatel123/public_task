const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');

let firebaseApp = null;
let useMock = true;

try {
  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  
  if (serviceAccountKey) {
    let serviceAccount;
    try {
      if (serviceAccountKey.trim().startsWith('{')) {
        serviceAccount = JSON.parse(serviceAccountKey);
      } else {
        // Assume it's a file path
        const absolutePath = path.isAbsolute(serviceAccountKey)
          ? serviceAccountKey
          : path.join(__dirname, '..', serviceAccountKey);
        serviceAccount = JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
      }
      
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      useMock = false;
      logger.success('Firebase Admin SDK initialized successfully via environment credentials.');
    } catch (err) {
      logger.warn('Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON. Operating in MOCK mode. Error:', err.message);
    }
  } else {
    // Check if the default credentials file exists in root
    const defaultCredPath = path.join(__dirname, '..', 'firebase-service-account.json');
    if (fs.existsSync(defaultCredPath)) {
      try {
        const serviceAccount = JSON.parse(fs.readFileSync(defaultCredPath, 'utf8'));
        firebaseApp = admin.initializeApp({
          credential: admin.credential.cert(serviceAccount)
        });
        useMock = false;
        logger.success('Firebase Admin SDK initialized successfully from firebase-service-account.json file.');
      } catch (err) {
        logger.warn('Error reading default firebase-service-account.json file. Operating in MOCK mode:', err.message);
      }
    } else {
      logger.warn('Firebase credentials not provided. Operating in MOCK push notification mode.');
    }
  }
} catch (error) {
  logger.error('Unexpected error during Firebase initialization:', error.message);
}

module.exports = {
  admin,
  firebaseApp,
  isMock: useMock
};
