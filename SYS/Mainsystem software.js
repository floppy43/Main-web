require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const i18next = require('i18next');
const i18nextFsBackend = require('i18next-fs-backend');

// Import route modules
const paymentRoutes = require('./Backend/Payment/Payment');
const orderRoutes = require('./Backend/Order reciever/Order reciever');
const ownerRoutes = require('./Backend/Owner reciever/Owner money reciever');
const languageRoutes = require('./Backend/Language support/Language support');

const app = express();

// Middleware setup
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize i18next for internationalization
i18next
  .use(i18nextFsBackend)
  .init({
    fallbackLng: 'en',
    backend: {
      loadPath: './locales/{{lng}}/{{ns}}.json'
    },
    ns: ['translation'],
    defaultNS: 'translation'
  });

// Custom i18n middleware for language detection
app.use((req, res, next) => {
  const lang = req.query.lang || req.headers['accept-language']?.split(',')[0]?.split('-')[0] || 'en';
  req.language = lang;
  req.t = (key) => i18next.t(key, { lng: lang });
  next();
});

// Database Connection
const connectDB = async () => {
  try {
    const dbURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce-marketplace';
    await mongoose.connect(dbURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('Database connected successfully');
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }
};

connectDB();

// Routes
app.use('/api/language', languageRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/owners', ownerRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'Server is running', timestamp: new Date() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`E-commerce Marketplace Server running on port ${PORT}`);
});

module.exports = app;
