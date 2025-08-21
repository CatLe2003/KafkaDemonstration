const jwt = require('jsonwebtoken');
const { logEvent } = require('./kafkaLogger');

const JWT_SECRET = process.env.JWT_SECRET || 'anhchi';

// Authentication middleware
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    await logEvent('TOKEN_VALIDATION', {
      message: 'Unauthorized - No token provided',
      data: {
        hasToken: false,
        path: req.path,
        method: req.method,
        ip: req.ip
      },
      errorCode: 'MISSING_TOKEN',
      errorMessage: 'Unauthorized - No token provided'
    }, 'FAILED');
    
    return res.status(401).json({ message: 'Unauthorized' });
  }
  
  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      await logEvent('TOKEN_VALIDATION', {
        message: 'Forbidden - Invalid token',
        data: {
          hasToken: true,
          path: req.path,
          method: req.method,
          ip: req.ip
        },
        errorCode: 'INVALID_TOKEN',
        errorMessage: 'Forbidden - Invalid token'
      }, 'FAILED');
      
      return res.status(403).json({ message: 'Forbidden' });
    }
    
    await logEvent('TOKEN_VALIDATION', {
      userId: user.username,
      message: `Token validated for user: ${user.username}`,
      data: {
        userId: user.id,
        hasToken: true,
        path: req.path,
        method: req.method,
        ip: req.ip
      }
    });
    
    req.user = user;
    next();
  });
};

module.exports = {
  authenticateToken
};