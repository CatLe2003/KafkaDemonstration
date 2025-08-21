require('dotenv').config();

var express = require('express');
var path = require('path');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var cors = require('cors');
var session = require('express-session');
var rateLimit = require('express-rate-limit');
var helmet = require('helmet');
var swaggerUi = require('swagger-ui-express');
var swaggerSpec = require('./infrastructure/swagger');
const crypto = require('crypto');
const { connectKafka, disconnectKafka } = require('./infrastructure/kafka');
const { requestLogger, errorLogger } = require('./middleware/kafkaLogger');

// Import database config and initialize
const { testConnection, initializeDatabase } = require('./model/config');

var indexRouter = require('./routes/auth');

var app = express();

// Security middleware
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'anhchi7103',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
// app.use(cors({
//     origin: 'http://localhost:' + (process.env.GATEWAY_PORT || '3001'),  // Replace with your port number
//     methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//     allowedHeaders: ['Content-Type', 'Authorization'],
//     credentials: true,  // Allow cookies to be sent with requests
//     maxAge: 86400  // Cache preflight request results for 24 hours (in seconds)
// }));

app.use('/', indexRouter);
// app.use('/users', usersRouter);

// Swagger API documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Hospital Auth API Documentation'
}));

// // API spec endpoint
// app.get('/api-docs.json', (req, res) => {
//   res.setHeader('Content-Type', 'application/json');
//   res.send(swaggerSpec);
// });

// /**
//  * @swagger
//  * /:
//  *   get:
//  *     tags: [General]
//  *     summary: API Health Check
//  *     description: Check if the authentication API is running
//  *     responses:
//  *       200:
//  *         description: API is running
//  *         content:
//  *           application/json:
//  *             schema:
//  *               type: object
//  *               properties:
//  *                 message:
//  *                   type: string
//  *                   example: Hospital Authentication API is running
//  *                 version:
//  *                   type: string
//  *                   example: "1.0.0"
//  *                 timestamp:
//  *                   type: string
//  *                   format: date-time
//  */
app.get('/', (req, res) => {
  res.json({ 
    message: 'Hospital Authentication API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'authentication',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Initialize database on startup
(async () => {
  try {
    const isConnected = await testConnection();
    if (isConnected) {
      await initializeDatabase();
      console.log('🚀 Authentication service ready');
    } else {
      console.error('❌ Failed to connect to database');
    }
  } catch (error) {
    console.error('❌ Startup error:', error);
  }
})();

(async () => {
  try {
    // Connect to Kafka first
    await connectKafka();
    
    const isConnected = await testConnection();
    if (isConnected) {
      await initializeDatabase();
      console.log('🚀 Authentication service ready');
    } else {
      console.error('❌ Failed to connect to database');
    }
  } catch (error) {
    console.error('❌ Startup error:', error);
  }
})();

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('🔄 Shutting down gracefully...');
  await disconnectKafka();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('🔄 Shutting down gracefully...');
  await disconnectKafka();
  process.exit(0);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

module.exports = app;
