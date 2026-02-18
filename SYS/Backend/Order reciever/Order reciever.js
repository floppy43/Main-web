const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');

// Mock database - replace with MongoDB later
const orders = new Map();

// Create a new order
router.post('/create', async (req, res) => {
  try {
    const {
      customerId,
      items,
      shippingAddress,
      billingAddress,
      paymentMethod
    } = req.body;

    // Validation
    if (!customerId || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Customer ID and items are required'
      });
    }

    // Calculate order totals
    let subtotal = 0;
    items.forEach(item => {
      subtotal += item.price * item.quantity;
    });

    const tax = subtotal * 0.1; // 10% tax
    const platformFee = subtotal * 0.1; // 10% platform commission
    const total = subtotal + tax;

    const orderId = uuidv4();
    const order = {
      orderId,
      customerId,
      items,
      shippingAddress,
      billingAddress,
      paymentMethod,
      subtotal,
      tax,
      platformFee,
      total,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    orders.set(orderId, order);

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      order: order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create order',
      error: error.message
    });
  }
});

// Get order by ID
router.get('/:orderId', (req, res) => {
  try {
    const { orderId } = req.params;
    const order = orders.get(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      order: order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order',
      error: error.message
    });
  }
});

// Get orders by customer ID
router.get('/customer/:customerId', (req, res) => {
  try {
    const { customerId } = req.params;
    const customerOrders = Array.from(orders.values()).filter(
      order => order.customerId === customerId
    );

    res.json({
      success: true,
      count: customerOrders.length,
      orders: customerOrders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch customer orders',
      error: error.message
    });
  }
});

// Update order status
router.put('/:orderId/status', (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status',
        validStatuses: validStatuses
      });
    }

    const order = orders.get(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    order.status = status;
    order.updatedAt = new Date();
    orders.set(orderId, order);

    res.json({
      success: true,
      message: 'Order status updated',
      order: order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update order status',
      error: error.message
    });
  }
});

// Mark order as paid
router.post('/:orderId/mark-paid', (req, res) => {
  try {
    const { orderId } = req.params;
    const { transactionId, paymentMethod } = req.body;

    const order = orders.get(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    order.paymentStatus = 'completed';
    order.transactionId = transactionId;
    order.paymentMethod = paymentMethod || order.paymentMethod;
    order.paidAt = new Date();
    order.updatedAt = new Date();
    orders.set(orderId, order);

    res.json({
      success: true,
      message: 'Order marked as paid',
      order: order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to mark order as paid',
      error: error.message
    });
  }
});

// Cancel order
router.post('/:orderId/cancel', (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;

    const order = orders.get(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    if (order.status === 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'Cannot cancel a delivered order'
      });
    }

    order.status = 'cancelled';
    order.cancellationReason = reason;
    order.cancelledAt = new Date();
    order.updatedAt = new Date();
    orders.set(orderId, order);

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      order: order
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to cancel order',
      error: error.message
    });
  }
});

// Get all orders (admin)
router.get('/', (req, res) => {
  try {
    const allOrders = Array.from(orders.values());
    res.json({
      success: true,
      count: allOrders.length,
      orders: allOrders
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders',
      error: error.message
    });
  }
});

module.exports = router;
