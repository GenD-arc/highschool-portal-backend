const mysql = require('mysql2');
const logger = require('./logger');

// Create connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'dbhighschoolportal',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0
});

// Get promise-based pool
const promisePool = pool.promise();

// Test connection
pool.getConnection((err, connection) => {
  if (err) {
    logger.error('Error connecting to database:', err.message);
    
    if (err.code === 'PROTOCOL_CONNECTION_LOST') {
      logger.error('Database connection was closed.');
    }
    if (err.code === 'ER_CON_COUNT_ERROR') {
      logger.error('Database has too many connections.');
    }
    if (err.code === 'ECONNREFUSED') {
      logger.error('Database connection was refused.');
    }
  }
  
  if (connection) {
    logger.info('Database connection established');
    connection.release();
  }
  
  return;
});

// Handle pool errors
pool.on('error', (err) => {
  logger.error('Unexpected error on idle database connection', err);
  if (err.code === 'PROTOCOL_CONNECTION_LOST') {
    // Attempt to reconnect
    logger.info('Attempting to reconnect to database...');
  }
});

// Helper function to execute queries with error handling
const query = async (sql, params) => {
  try {
    const [results] = await promisePool.query(sql, params);
    return results;
  } catch (error) {
    logger.error('Database query error:', error.message);
    throw error;
  }
};

// Helper function to execute transactions
const transaction = async (callback) => {
  const connection = await promisePool.getConnection();
  
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    logger.error('Transaction error:', error.message);
    throw error;
  } finally {
    connection.release();
  }
};

// Graceful shutdown
const closePool = () => {
  return new Promise((resolve, reject) => {
    pool.end((err) => {
      if (err) {
        logger.error('Error closing database pool:', err.message);
        reject(err);
      } else {
        logger.info('Database pool closed');
        resolve();
      }
    });
  });
};

module.exports = {
  pool: promisePool,
  query,
  transaction,
  closePool,
  getConnection: () => promisePool.getConnection()
};
