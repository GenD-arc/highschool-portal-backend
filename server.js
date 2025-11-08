require('dotenv').config();
require('express-async-errors');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const logger = require('./src/utils/logger');
const { errorHandler } = require('./src/middleware/errorHandler');
const { notFound } = require('./src/middleware/notFound');
const db = require('./src/config/database');

// Import routes
const authRoutes = require('./src/routes/auth.routes');
const studentRoutes = require('./src/routes/student.routes');
const teacherRoutes = require('./src/routes/teacher.routes');
const adviserRoutes = require('./src/routes/adviser.routes');
const adminRoutes = require('./src/routes/admin.routes');
const gradeRoutes = require('./src/routes/grade.routes');

const app = express();
const PORT = process.env.PORT || 5000;
const API_VERSION = process.env.API_VERSION || 'v1';

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.'
});

app.use('/api', limiter);

// Body parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', { stream: logger.stream }));
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV 
  });
});

// API info endpoint
app.get(`/api/${API_VERSION}`, (req, res) => {
  res.status(200).json({
    message: 'High School Grading Portal API',
    version: API_VERSION,
    endpoints: {
      auth: `/api/${API_VERSION}/auth`,
      students: `/api/${API_VERSION}/students`,
      teachers: `/api/${API_VERSION}/teachers`,
      advisers: `/api/${API_VERSION}/advisers`,
      admin: `/api/${API_VERSION}/admin`,
      grades: `/api/${API_VERSION}/grades`
    },
    documentation: 'See README.md for full API documentation'
  });
});

// API routes
app.use(`/api/${API_VERSION}/auth`, authRoutes);
app.use(`/api/${API_VERSION}/students`, studentRoutes);
app.use(`/api/${API_VERSION}/teachers`, teacherRoutes);
app.use(`/api/${API_VERSION}/advisers`, adviserRoutes);
app.use(`/api/${API_VERSION}/admin`, adminRoutes);
app.use(`/api/${API_VERSION}/grades`, gradeRoutes);

// Error handling middleware (must be last)
app.use(notFound);
app.use(errorHandler);

// Test database connection and start server
db.getConnection()
  .then(connection => {
    logger.info('Database connected successfully');
    connection.release();
    
    app.listen(PORT, () => {
      logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
      logger.info(`API available at http://localhost:${PORT}/api/${API_VERSION}`);
      logger.info('Available routes:');
      logger.info(`  - Authentication: /api/${API_VERSION}/auth`);
      logger.info(`  - Students: /api/${API_VERSION}/students`);
      logger.info(`  - Teachers: /api/${API_VERSION}/teachers`);
      logger.info(`  - Advisers: /api/${API_VERSION}/advisers`);
      logger.info(`  - Admin: /api/${API_VERSION}/admin`);
      logger.info(`  - Grades: /api/${API_VERSION}/grades`);
    });
  })
  .catch(err => {
    logger.error('Unable to connect to the database:', err);
    process.exit(1);
  });

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('UNHANDLED REJECTION! Shutting down...', err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    logger.info('Process terminated');
  });
});

module.exports = app;