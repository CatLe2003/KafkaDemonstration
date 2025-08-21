const crypto = require('crypto');
const { sendLog } = require('../infrastructure/kafka');
const { EventFactory } = require('../model/eventSchema');

// Middleware để log tất cả requests qua Kafka
const requestLogger = async (req, res, next) => {
  const startTime = Date.now();
  
  // Tạo trace ID nếu chưa có
  req.traceId = req.headers['x-trace-id'] || crypto.randomUUID();
  
  try {
    // Log request bằng EventFactory
    const requestEvent = EventFactory.createHttpRequestEvent({
      method: req.method,
      path: req.path,
      query: req.query,
      headers: {
        'user-agent': req.get('User-Agent'),
        'content-type': req.get('Content-Type'),
        'authorization': req.get('Authorization') ? 'Bearer ***' : undefined
      },
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id,
      traceId: req.traceId,
      sessionId: req.sessionID,
      contentLength: req.get('Content-Length')
    });
    
    // Validate request event trước khi gửi
    const validation = requestEvent.validate();
    if (!validation.isValid) {
      console.error('Invalid request event structure:', validation.errors);
      console.error('Event data:', requestEvent);
    } else {
      // Lưu request event để sử dụng cho response
      req.requestEvent = requestEvent;
      await sendLog(requestEvent);
    }
  } catch (error) {
    console.error('Error creating request event:', error);
  }
  
  // Override res.json để log response
  const originalJson = res.json;
  res.json = function(body) {
    const responseTime = Date.now() - startTime;
    
    try {
      // Log response bằng EventFactory
      const responseEvent = EventFactory.createHttpResponseEvent(
        req.requestEvent,
        {
          statusCode: res.statusCode,
          responseTime,
          responseSize: JSON.stringify(body).length
        }
      );
      
      // Validate response event trước khi gửi
      const validation = responseEvent.validate();
      if (!validation.isValid) {
        console.error('Invalid response event structure:', validation.errors);
        console.error('Event data:', responseEvent);
      } else {
        sendLog(responseEvent);
      }
    } catch (error) {
      console.error('Error creating response event:', error);
    }
    
    return originalJson.call(this, body);
  };
  
  next();
};

// Middleware để log errors
const errorLogger = async (err, req, res, next) => {
  console.error(err.stack);
  
  try {
    // Log error bằng EventFactory
    const errorEvent = EventFactory.createErrorEvent(err, {
      path: req.path,
      method: req.method,
      userId: req.user?.id,
      traceId: req.traceId,
      sessionId: req.sessionID,
      params: req.params,
      query: req.query
    });
    
    // Validate error event trước khi gửi
    const validation = errorEvent.validate();
    if (!validation.isValid) {
      console.error('Invalid error event structure:', validation.errors);
      console.error('Event data:', errorEvent);
    } else {
      await sendLog(errorEvent);
    }
  } catch (error) {
    console.error('Error creating error event:', error);
  }
  
  res.status(500).json({ error: 'Something went wrong!' });
};

// Function để log custom events
const logEvent = async (eventType, data, status = 'SUCCESS') => {
  const { HospitalEvent } = require('../model/eventSchema');
  
  const event = new HospitalEvent({
    eventType,
    status,
    ...data
  });
  
  // Validate event trước khi gửi
  const validation = event.validate();
  if (!validation.isValid) {
    console.error('Invalid event structure:', validation.errors);
    return;
  }
  
  await sendLog(event);
};

module.exports = {
  requestLogger,
  errorLogger,
  logEvent
};