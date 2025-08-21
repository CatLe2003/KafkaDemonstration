/**
 * Chuẩn hóa cấu trúc Event cho hệ thống Hospital Management
 * Event sẽ được gửi từ Express qua Kafka và nhận bởi Spring để ghi vào MongoDB
 */

const EventType = {
  // Authentication Events
  USER_LOGIN: 'USER_LOGIN',
  USER_LOGOUT: 'USER_LOGOUT',
  USER_REGISTER: 'USER_REGISTER',
  USER_LOGIN_FAILED: 'USER_LOGIN_FAILED',
  USER_PASSWORD_CHANGED: 'USER_PASSWORD_CHANGED',
  
  // API Events
  HTTP_REQUEST: 'HTTP_REQUEST',
  HTTP_RESPONSE: 'HTTP_RESPONSE',
  
  // System Events
  ERROR: 'ERROR',
  SYSTEM_STARTUP: 'SYSTEM_STARTUP',
  SYSTEM_SHUTDOWN: 'SYSTEM_SHUTDOWN',
  
  // Business Events
  DATA_ACCESS: 'DATA_ACCESS',
  PERMISSION_CHECK: 'PERMISSION_CHECK',
  CONFIGURATION_CHANGED: 'CONFIGURATION_CHANGED'
};

const EventStatus = {
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
  PROCESSING: 'PROCESSING',
  PENDING: 'PENDING',
  CANCELLED: 'CANCELLED'
};

const ServiceName = {
  SIMPLE_AUTH: 'simple-auth',
  PATIENT_MANAGEMENT: 'patient-management',
  DOCTOR_MANAGEMENT: 'doctor-management',
  APPOINTMENT: 'appointment',
  BILLING: 'billing',
  NOTIFICATION: 'notification'
};

/**
 * Cấu trúc Event chuẩn
 */
class HospitalEvent {
  constructor({
    eventType,
    sourceService = ServiceName.SIMPLE_AUTH,
    userId = null,
    message = '',
    data = {},
    status = EventStatus.SUCCESS,
    traceId = null,
    correlationId = null,
    sessionId = null
  }) {
    // Required fields
    this.eventId = require('crypto').randomUUID();
    this.eventType = eventType;
    this.sourceService = sourceService;
    this.timestamp = new Date().toISOString();
    this.version = '1.0';
    
    // Optional fields
    this.userId = userId;
    this.message = message;
    this.data = this.sanitizeData(data);
    this.status = status;
    this.traceId = traceId || require('crypto').randomUUID();
    this.correlationId = correlationId;
    this.sessionId = sessionId;
    
    // Metadata
    this.environment = process.env.NODE_ENV || 'development';
    this.hostname = require('os').hostname();
    this.pid = process.pid;
  }
  
  /**
   * Sanitize data to avoid circular references
   */
  sanitizeData(data) {
    if (!data || typeof data !== 'object') {
      return data;
    }
    
    try {
      // Use JSON.parse(JSON.stringify()) to remove circular references
      return JSON.parse(JSON.stringify(data));
    } catch (error) {
      console.warn('Data sanitization failed, using fallback:', error.message);
      // Fallback: create a clean object with primitive values only
      const sanitized = {};
      for (const [key, value] of Object.entries(data)) {
        if (value !== null && typeof value !== 'object' && typeof value !== 'function') {
          sanitized[key] = value;
        } else if (typeof value === 'object' && value !== null) {
          sanitized[key] = '[Object]';
        }
      }
      return sanitized;
    }
  }
  
  /**
   * Validate event structure
   */
  validate() {
    const errors = [];
    
    if (!this.eventType || !Object.values(EventType).includes(this.eventType)) {
      errors.push('Invalid or missing eventType');
      errors.push(`Received: ${this.eventType}`);
    }
    
    if (!this.sourceService || !Object.values(ServiceName).includes(this.sourceService)) {
      errors.push('Invalid or missing sourceService');
      errors.push(`Received: ${this.sourceService}`);
    }
    
    if (!this.status || !Object.values(EventStatus).includes(this.status)) {
      errors.push('Invalid or missing status');
      errors.push(`Received: ${this.status}`);
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }
  
  /**
   * Convert to JSON string for Kafka
   */
  toJSON() {
    const cleanObject = {
      eventId: this.eventId,
      eventType: this.eventType,
      sourceService: this.sourceService,
      timestamp: this.timestamp,
      version: this.version,
      userId: this.userId,
      message: this.message,
      data: this.data,
      status: this.status,
      traceId: this.traceId,
      correlationId: this.correlationId,
      sessionId: this.sessionId,
      environment: this.environment,
      hostname: this.hostname,
      pid: this.pid
    };
    
    return cleanObject;
  }
  
  /**
   * Convert to JSON string
   */
  toString() {
    try {
      return JSON.stringify(this.toJSON());
    } catch (error) {
      console.error('Error stringifying event:', error);
      return JSON.stringify({
        eventId: this.eventId,
        eventType: this.eventType,
        error: 'Serialization failed'
      });
    }
  }
  
  /**
   * Create Kafka message format
   */
  toKafkaMessage() {
    return {
      key: this.userId || this.eventType,
      value: this.toString(),
      timestamp: Date.now(),
      headers: {
        'source-service': this.sourceService,
        'event-type': this.eventType,
        'trace-id': this.traceId || '',
        'correlation-id': this.correlationId || '',
        'event-version': this.version,
        'content-type': 'application/json'
      }
    };
  }
}

/**
 * Factory để tạo các loại event cụ thể
 */
class EventFactory {
  
  static createUserLoginEvent(userId, loginData, status = EventStatus.SUCCESS) {
    return new HospitalEvent({
      eventType: EventType.USER_LOGIN,
      userId,
      message: status === EventStatus.SUCCESS ? 'User logged in successfully' : 'User login failed',
      data: {
        loginKey: loginData.loginKey,
        ip: loginData.ip,
        userAgent: loginData.userAgent,
        loginTime: new Date().toISOString(),
        ...(status === EventStatus.FAILED && { reason: loginData.failureReason })
      },
      status,
      sessionId: loginData.sessionId
    });
  }
  
  static createUserLogoutEvent(userId, sessionData) {
    return new HospitalEvent({
      eventType: EventType.USER_LOGOUT,
      userId,
      message: 'User logged out',
      data: {
        sessionDuration: sessionData.duration,
        logoutTime: new Date().toISOString(),
        ip: sessionData.ip
      },
      status: EventStatus.SUCCESS,
      sessionId: sessionData.sessionId
    });
  }
  
  static createHttpRequestEvent(requestData) {
    return new HospitalEvent({
      eventType: EventType.HTTP_REQUEST,
      userId: requestData.userId || 'anonymous',
      message: `${requestData.method} ${requestData.path}`,
      data: {
        method: requestData.method,
        path: requestData.path,
        query: requestData.query,
        headers: requestData.headers,
        ip: requestData.ip,
        userAgent: requestData.userAgent,
        requestSize: requestData.contentLength || 0
      },
      status: EventStatus.PROCESSING,
      traceId: requestData.traceId,
      sessionId: requestData.sessionId
    });
  }
  
  static createHttpResponseEvent(requestEvent, responseData) {
    return new HospitalEvent({
      eventType: EventType.HTTP_RESPONSE,
      userId: requestEvent.userId,
      message: `${requestEvent.data.method} ${requestEvent.data.path} - ${responseData.statusCode} (${responseData.responseTime}ms)`,
      data: {
        ...requestEvent.data,
        statusCode: responseData.statusCode,
        responseTime: responseData.responseTime,
        responseSize: responseData.responseSize
      },
      status: responseData.statusCode >= 400 ? EventStatus.FAILED : EventStatus.SUCCESS,
      traceId: requestEvent.traceId,
      correlationId: requestEvent.eventId,
      sessionId: requestEvent.sessionId
    });
  }
  
  static createErrorEvent(error, context = {}) {
    return new HospitalEvent({
      eventType: EventType.ERROR,
      userId: context.userId,
      message: error.message,
      data: {
        errorCode: error.code || 'INTERNAL_ERROR',
        errorStack: error.stack,
        context: {
          path: context.path,
          method: context.method,
          params: context.params,
          query: context.query
        }
      },
      status: EventStatus.FAILED,
      traceId: context.traceId,
      sessionId: context.sessionId
    });
  }
  
  static createDataAccessEvent(userId, action, resource, data = {}) {
    return new HospitalEvent({
      eventType: EventType.DATA_ACCESS,
      userId,
      message: `${action} ${resource}`,
      data: {
        action, // CREATE, READ, UPDATE, DELETE
        resource, // users, patients, doctors, etc.
        resourceId: data.resourceId,
        affectedFields: data.affectedFields || [],
        query: data.query
      },
      status: EventStatus.SUCCESS
    });
  }
}

module.exports = {
  HospitalEvent,
  EventFactory,
  EventType,
  EventStatus,
  ServiceName
};
