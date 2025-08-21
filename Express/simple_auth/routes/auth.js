const express = require('express');
const { sendLog } = require('../infrastructure/kafka');
const { EventFactory, EventType, EventStatus, HospitalEvent } = require('../model/eventSchema');

const router = express.Router();

// Mock user database (thay bằng DB thật khi dùng production)
const users = [];

/**
 * @swagger
 * tags:
 *   name: Authentication
 *   description: User authentication and management endpoints
 */

// ===== Signup =====
router.post('/signup', async (req, res) => {
  try {
    const { username, password } = req.query;
    console.log(users);
    console.log('Received signup request:', { username, password });

    if (!username || !password) {
      const event = new HospitalEvent({
        eventType: EventType.USER_REGISTER,
        userId: username,
        message: `User registration failed: Missing required fields - ${username}`,
        data: {
          username,
          registrationMethod: 'local',
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          errorCode: 'VALIDATION_ERROR',
          errorMessage: 'Username and password are required'
        },
        status: EventStatus.FAILED,
        traceId: req.headers['x-trace-id'],
        sessionId: req.sessionID
      });
      await sendLog(event);
      return res.status(400).json({ message: 'Username and password are required' });
    }

    // Kiểm tra user tồn tại
    if (users.find(u => u.username === username)) {
      const event = new HospitalEvent({
        eventType: EventType.USER_REGISTER,
        userId: username,
        message: `User registration failed: User already exists - ${username}`,
        data: {
          username,
          registrationMethod: 'local',
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          errorCode: 'USER_EXISTS',
          errorMessage: 'User already exists'
        },
        status: EventStatus.FAILED,
        traceId: req.headers['x-trace-id'],
        sessionId: req.sessionID
      });
      await sendLog(event);
      return res.status(400).json({ message: 'User already exists' });
    }
    const newUser = {
      id: users.length + 1,
      username,
      password
    };
    users.push(newUser);

    const successEvent = new HospitalEvent({
      eventType: EventType.USER_REGISTER,
      userId: newUser.id.toString(),
      message: `User registered successfully: ${username}`,
      data: {
        username,
        userId: newUser.id,
        registrationMethod: 'local',
        ip: req.ip,
        userAgent: req.get('User-Agent')
      },
      status: EventStatus.SUCCESS,
      traceId: req.headers['x-trace-id'],
      sessionId: req.sessionID
    });
    await sendLog(successEvent);

    res.status(201).json({ message: 'User created successfully' });

  } catch (error) {
    const errorEvent = new HospitalEvent({
      eventType: EventType.USER_REGISTER,
      userId: req.body.username,
      message: 'User registration failed due to server error',
      data: {
        username: req.body.username,
        errorCode: 'SERVER_ERROR',
        errorMessage: error.message
      },
      status: EventStatus.FAILED
    });
    await sendLog(errorEvent);
    res.status(500).json({ message: 'Server error' });
  }
});

// ===== Login =====
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.query;

    console.log(username);
    console.log(users);

    const user = users.find(u => u.username === username);
    if (!user) {
      const event = EventFactory.createUserLoginEvent(
        username,
        {
          loginKey: username,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          sessionId: req.sessionID,
          failureReason: 'USER_NOT_FOUND'
        },
        EventStatus.FAILED
      );
      await sendLog(event);
      return res.status(401).json({ message: 'Invalid credentials here' });
    }

    if (user.password !== password) {
      const event = EventFactory.createUserLoginEvent(
        username,
        {
          loginKey: username,
          ip: req.ip,
          userAgent: req.get('User-Agent'),
          sessionId: req.sessionID,
          failureReason: 'INVALID_PASSWORD'
        },
        EventStatus.FAILED
      );
      await sendLog(event);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const successEvent = EventFactory.createUserLoginEvent(
      user.id.toString(),
      {
        loginKey: username,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        sessionId: req.sessionID
      },
      EventStatus.SUCCESS
    );
    await sendLog(successEvent);

    res.json({ message: 'Login successful' });

  } catch (error) {
    const errorEvent = new HospitalEvent({
      eventType: EventType.USER_LOGIN,
      userId: req.body.username,
      message: 'Login failed due to server error',
      data: {
        errorCode: 'SERVER_ERROR',
        errorMessage: error.message
      },
      status: EventStatus.FAILED
    });
    await sendLog(errorEvent);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;