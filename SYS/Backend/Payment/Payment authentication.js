const express = require('express');
const router = express.Router();
const bcryptjs = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Mock database - replace with MongoDB later
const paymentAccounts = new Map();
const paymentSessions = new Map();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const SESSION_TIMEOUT = 15 * 60 * 1000; // 15 minutes

// Register payment account
router.post('/register', async (req, res) => {
  try {
    const { userId, email, password, cardDetails, bankDetails } = req.body;

    if (!userId || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'User ID, Email, and Password are required'
      });
    }

    if (paymentAccounts.has(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Payment account already exists for this user'
      });
    }

    // Hash password
    const hashedPassword = await bcryptjs.hash(password, 10);

    const paymentAccount = {
      userId,
      email,
      passwordHash: hashedPassword,
      cardDetails: cardDetails || null,
      bankDetails: bankDetails || null,
      isVerified: false,
      createdAt: new Date(),
      lastLogin: null
    };

    paymentAccounts.set(userId, paymentAccount);

    res.status(201).json({
      success: true,
      message: 'Payment account registered successfully',
      userId
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to register payment account',
      error: error.message
    });
  }
});

// Authenticate payment account
router.post('/login', async (req, res) => {
  try {
    const { userId, password } = req.body;

    if (!userId || !password) {
      return res.status(400).json({
        success: false,
        message: 'User ID and Password are required'
      });
    }

    const account = paymentAccounts.get(userId);
    if (!account) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Verify password
    const isPasswordValid = await bcryptjs.compare(password, account.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      {
        userId,
        email: account.email,
        timestamp: Date.now()
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Create session
    const sessionId = jwt.sign({ userId }, JWT_SECRET, { expiresIn: '15m' });
    paymentSessions.set(sessionId, {
      userId,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + SESSION_TIMEOUT)
    });

    // Update last login
    account.lastLogin = new Date();
    paymentAccounts.set(userId, account);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      sessionId,
      expiresIn: 86400 // 24 hours in seconds
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Authentication failed',
      error: error.message
    });
  }
});

// Verify payment token
router.post('/verify-token', (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Token is required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    res.json({
      success: true,
      message: 'Token is valid',
      userId: decoded.userId,
      email: decoded.email
    });
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Token verification failed',
      error: error.message
    });
  }
});

// Add payment method
router.post('/add-payment-method', (req, res) => {
  try {
    const { userId, methodType, details } = req.body;

    if (!userId || !methodType || !details) {
      return res.status(400).json({
        success: false,
        message: 'User ID, Method Type, and Details are required'
      });
    }

    const account = paymentAccounts.get(userId);
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Payment account not found'
      });
    }

    const validMethodTypes = ['card', 'bank', 'paypal', 'mobilemoney'];
    if (!validMethodTypes.includes(methodType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method type',
        validTypes: validMethodTypes
      });
    }

    if (methodType === 'card') {
      account.cardDetails = {
        ...account.cardDetails,
        ...details,
        addedAt: new Date()
      };
    } else if (methodType === 'bank') {
      account.bankDetails = {
        ...account.bankDetails,
        ...details,
        addedAt: new Date()
      };
    }

    paymentAccounts.set(userId, account);

    res.status(201).json({
      success: true,
      message: 'Payment method added successfully',
      methodType
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to add payment method',
      error: error.message
    });
  }
});

// Verify payment session
router.post('/verify-session', (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID is required'
      });
    }

    const session = paymentSessions.get(sessionId);
    if (!session) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session'
      });
    }

    if (new Date() > session.expiresAt) {
      paymentSessions.delete(sessionId);
      return res.status(401).json({
        success: false,
        message: 'Session expired'
      });
    }

    res.json({
      success: true,
      message: 'Session is valid',
      userId: session.userId,
      expiresAt: session.expiresAt
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Session verification failed',
      error: error.message
    });
  }
});

// Logout / Invalidate session
router.post('/logout', (req, res) => {
  try {
    const { sessionId } = req.body;

    if (sessionId && paymentSessions.has(sessionId)) {
      paymentSessions.delete(sessionId);
    }

    res.json({
      success: true,
      message: 'Logout successful'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Logout failed',
      error: error.message
    });
  }
});

// Middleware for authentication
const authenticatePayment = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Missing or invalid authorization header'
      });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Authentication failed',
      error: error.message
    });
  }
};

module.exports = {
  router,
  authenticatePayment
};
