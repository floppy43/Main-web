// Configuration and utility functions for the e-commerce marketplace

const config = {
  // Commission rates
  PLATFORM_COMMISSION_RATE: parseFloat(process.env.COMMISSION_RATE) || 0.10,
  
  // Tax configuration
  TAX_RATE: 0.10,
  
  // Share configuration
  SHARES_PER_UNIT: 100, // 1 share per 100 currency units
  
  // Payment timeouts
  PAYMENT_TIMEOUT: 15 * 60 * 1000, // 15 minutes
  SESSION_TIMEOUT: 15 * 60 * 1000,
  
  // Order statuses
  ORDER_STATUSES: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
  
  // Payment methods
  PAYMENT_METHODS: ['stripe', 'paypal', 'bank_transfer', 'mobile_money'],
  
  // Supported languages
  SUPPORTED_LANGUAGES: ['en', 'es', 'fr', 'de', 'pt'],
  DEFAULT_LANGUAGE: 'en',
  
  // API endpoints
  API_BASE_URL: process.env.APP_URL || 'http://localhost:5000',
  
  // Database
  DB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce-marketplace'
};

// Utility functions for earnings calculation
const earningsCalculator = {
  // Calculate platform commission
  calculateCommission(amount) {
    return amount * config.PLATFORM_COMMISSION_RATE;
  },
  
  // Calculate seller earnings
  calculateSellerEarnings(amount) {
    const commission = this.calculateCommission(amount);
    return amount - commission;
  },
  
  // Calculate shares from earnings
  calculateShares(earnings) {
    return Math.floor(earnings / config.SHARES_PER_UNIT);
  },
  
  // Calculate remaining balance after share allocation
  calculateRemainingBalance(earnings) {
    return earnings % config.SHARES_PER_UNIT;
  },
  
  // Calculate full order total with tax
  calculateOrderTotal(subtotal) {
    const tax = subtotal * config.TAX_RATE;
    return subtotal + tax;
  },
  
  // Get detailed order breakdown
  getOrderBreakdown(subtotal) {
    const tax = subtotal * config.TAX_RATE;
    const total = subtotal + tax;
    
    return {
      subtotal,
      tax,
      taxRate: `${(config.TAX_RATE * 100).toFixed(2)}%`,
      total,
      platformCommissionRate: `${(config.PLATFORM_COMMISSION_RATE * 100).toFixed(2)}%`
    };
  },
  
  // Get seller earnings breakdown
  getSellerBreakdown(orderTotal, items, sellerId) {
    let sellerTotal = 0;
    
    items.forEach(item => {
      if (item.sellerId === sellerId) {
        sellerTotal += item.price * item.quantity;
      }
    });
    
    const commission = this.calculateCommission(sellerTotal);
    const netEarnings = this.calculateSellerEarnings(sellerTotal);
    const shares = this.calculateShares(netEarnings);
    
    return {
      grossAmount: sellerTotal,
      commissionAmount: commission,
      commissionRate: `${(config.PLATFORM_COMMISSION_RATE * 100).toFixed(2)}%`,
      netEarnings,
      potentialShares: shares,
      remainingBalance: this.calculateRemainingBalance(netEarnings)
    };
  }
};

// Validation utilities
const validators = {
  // Validate email
  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },
  
  // Validate amount
  isValidAmount(amount) {
    return typeof amount === 'number' && amount > 0;
  },
  
  // Validate order status
  isValidOrderStatus(status) {
    return config.ORDER_STATUSES.includes(status);
  },
  
  // Validate payment method
  isValidPaymentMethod(method) {
    return config.PAYMENT_METHODS.includes(method);
  },
  
  // Validate language
  isValidLanguage(language) {
    return config.SUPPORTED_LANGUAGES.includes(language);
  },
  
  // Validate currency
  isValidCurrency(currency) {
    const validCurrencies = ['usd', 'eur', 'gbp', 'cad', 'aud'];
    return validCurrencies.includes(currency.toLowerCase());
  },
  
  // Validate card details
  isValidCardDetails(cardNumber, expiryDate, cvv) {
    // Basic Luhn algorithm check
    const luhnRegex = /^[0-9]{13,19}$/;
    const expiryRegex = /^(0[1-9]|1[0-2])\/\d{2}$/; // MM/YY format
    const cvvRegex = /^[0-9]{3,4}$/;
    
    return (
      luhnRegex.test(cardNumber.replace(/\s/g, '')) &&
      expiryRegex.test(expiryDate) &&
      cvvRegex.test(cvv)
    );
  },
  
  // Validate address
  isValidAddress(address) {
    return (
      address.street &&
      address.city &&
      address.zip &&
      address.country
    );
  }
};

// Response formatting utilities
const responseFormatter = {
  // Success response
  success(data, message = 'Operation successful') {
    return {
      success: true,
      message,
      data,
      timestamp: new Date().toISOString()
    };
  },
  
  // Error response
  error(message = 'An error occurred', statusCode = 500, details = null) {
    return {
      success: false,
      message,
      statusCode,
      details,
      timestamp: new Date().toISOString()
    };
  },
  
  // Paginated response
  paginated(data, page, pageSize, total) {
    const totalPages = Math.ceil(total / pageSize);
    return {
      success: true,
      data,
      pagination: {
        currentPage: page,
        pageSize,
        totalItems: total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1
      },
      timestamp: new Date().toISOString()
    };
  }
};

// Logger utility
const logger = {
  // Info log
  info(message, data = null) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] INFO: ${message}`, data || '');
  },
  
  // Error log
  error(message, error = null) {
    const timestamp = new Date().toISOString();
    console.error(`[${timestamp}] ERROR: ${message}`, error || '');
  },
  
  // Warning log
  warn(message, data = null) {
    const timestamp = new Date().toISOString();
    console.warn(`[${timestamp}] WARN: ${message}`, data || '');
  },
  
  // Debug log
  debug(message, data = null) {
    if (process.env.NODE_ENV === 'development') {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] DEBUG: ${message}`, data || '');
    }
  }
};

// API request utilities
const apiUtils = {
  // Generate request ID for tracking
  generateRequestId() {
    return `REQ-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },
  
  // Generate transaction ID
  generateTransactionId() {
    return `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },
  
  // Generate order ID
  generateOrderId() {
    return `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },
  
  // Generate session ID
  generateSessionId() {
    return `SES-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
};

// Rate limiting helper
const rateLimiter = {
  attempts: new Map(),
  
  // Check if request should be allowed
  isAllowed(identifier, maxAttempts = 5, windowMs = 60000) {
    const key = `rate-limit-${identifier}`;
    const now = Date.now();
    
    if (!this.attempts.has(key)) {
      this.attempts.set(key, []);
    }
    
    const timestamps = this.attempts.get(key);
    const recentAttempts = timestamps.filter(t => now - t < windowMs);
    
    if (recentAttempts.length >= maxAttempts) {
      return false;
    }
    
    recentAttempts.push(now);
    this.attempts.set(key, recentAttempts);
    return true;
  },
  
  // Reset attempts for identifier
  reset(identifier) {
    const key = `rate-limit-${identifier}`;
    this.attempts.delete(key);
  }
};

module.exports = {
  config,
  earningsCalculator,
  validators,
  responseFormatter,
  logger,
  apiUtils,
  rateLimiter
};
