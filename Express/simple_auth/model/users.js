const mysql = require('mysql2/promise');
const dbConfig = require('../infrastructure/database');

// Create a connection pool
const pool = mysql.createPool(dbConfig);

/*
SQL to create users table:
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('admin', 'user') DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
*/

const userModel = {
    // Create a new user
    async create(userData) {
        const [result] = await pool.execute(
            'INSERT INTO users (username, password, email, full_name, role) VALUES (?, ?, ?, ?, ?)',
            [userData.username, userData.password, userData.email, userData.fullName, userData.role || 'user']
        );
        return result.insertId;
    },

    // Find user by ID
    async findById(id) {
        const [rows] = await pool.execute('SELECT * FROM users WHERE id = ?', [id]);
        return rows[0];
    },

    // Find user by username
    async findByUsername(username) {
        const [rows] = await pool.execute('SELECT * FROM users WHERE username = ?', [username]);
        return rows[0];
    },

    // Update user
    async update(id, userData) {
        const [result] = await pool.execute(
            'UPDATE users SET username = ?, email = ?, full_name = ?, role = ? WHERE id = ?',
            [userData.username, userData.email, userData.fullName, userData.role, id]
        );
        return result.affectedRows > 0;
    },

    // Delete user
    async delete(id) {
        const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);
        return result.affectedRows > 0;
    },

    // Get all users
    async findAll() {
        const [rows] = await pool.execute('SELECT * FROM users');
        return rows;
    }
};

module.exports = userModel;