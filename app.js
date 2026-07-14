const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Import Routers
const userRouter = require('./router/userRouter');
const ticketRouter = require('./router/ticketRouter');
const notificationRouter = require('./router/notificationRouter');

// Import Error Middleware
const { errorHandler } = require('./middleware/errorMiddleware');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security and utility middlewares
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json());

// API Routes
app.use('/api/users', userRouter);
app.use('/api/tickets', ticketRouter);
app.use('/api/notifications', notificationRouter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' 
  });
});

// Welcome / Status check endpoint
app.get('/', (req, res) => {
  res.json({ message: 'Ticket Management API is running', status: 'ok' });
});

// Fallback for unhandled routes
app.use((req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

// Global Error Handler (must be defined last)
app.use(errorHandler);

async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start the server:', error);
    process.exit(1);
  }
}

// Export app for integration tests
if (require.main === module) {
  startServer();
}

module.exports = app;
