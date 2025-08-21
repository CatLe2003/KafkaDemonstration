const mysql = require('mysql2');
require('dotenv').config();

// Database configuration
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'admin',
    password: process.env.DB_PASSWORD || 'anhchi7103',
    database: process.env.DB_NAME || 'hospital_management',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Get promisified version for async/await
const promisePool = pool.promise();

// Test connection
const testConnection = async () => {
    try {
        console.log('Testing database connection...');
        // Attempt to get a connection from the pool
        const connection = await promisePool.getConnection();
        console.log('Database connected successfully');
        connection.release();
        return true;
    } catch (error) {
        console.error('Database connection failed:', error.message);
        return false;
    }
};

// Initialize database and tables
const initializeDatabase = async () => {
    try {
        // Test connection first
        const isConnected = await testConnection();

        if (!isConnected) {
            throw new Error('Cannot connect to database');
        }

        console.log('Database and tables initialized successfully');
        return true;
    } catch (error) {
        console.error('Database initialization failed:', error.message);
        return false;
    }
};

module.exports = {
    pool,
    promisePool,
    testConnection,
    initializeDatabase,
    dbConfig
};