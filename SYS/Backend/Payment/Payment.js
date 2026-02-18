const express = require('express');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_example');
const paypal = require('paypal-rest-sdk');

// Configure PayPal
paypal.configure({
  mode: process.env.PAYPAL_MODE || 'sandbox',
  client_id: process.env.PAYPAL_CLIENT_ID || 'example_client_id',
  client_secret: process.env.PAYPAL_CLIENT_SECRET || 'example_secret'
});

// Process payment with Stripe
router.post('/stripe/charge', async (req, res) => {
  try {
    const { amount, currency, token, description, sellerId, orderId } = req.body;

    if (!amount || !token) {
      return res.status(400).json({
        success: false,
        message: 'Amount and payment token are required'
      });
    }

    const charge = await stripe.charges.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: currency || 'usd',
      source: token,
      description: description || `Order ${orderId}`,
      metadata: {
        orderId: orderId,
        sellerId: sellerId
      }
    });

    res.json({
      success: true,
      message: 'Payment processed successfully',
      transactionId: charge.id,
      amount: amount,
      currency: currency || 'usd',
      status: charge.status
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Payment processing failed',
      error: error.message
    });
  }
});

// Create Stripe payment intent for modern flow
router.post('/stripe/intent', async (req, res) => {
  try {
    const { amount, currency, orderId, sellerId } = req.body;

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100),
      currency: currency || 'usd',
      metadata: {
        orderId: orderId,
        sellerId: sellerId
      }
    });

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      intentId: paymentIntent.id
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create payment intent',
      error: error.message
    });
  }
});

// Process payment with PayPal
router.post('/paypal/execute', async (req, res) => {
  try {
    const { paymentId, payerId, amount, orderId, sellerId } = req.body;

    const executePayment = {
      payer_id: payerId,
      transactions: [{
        amount: {
          total: amount.toString(),
          currency: 'USD',
          details: {
            subtotal: amount.toString()
          }
        }
      }]
    };

    paypal.payment.execute(paymentId, executePayment, (error, payment) => {
      if (error) {
        return res.status(500).json({
          success: false,
          message: 'PayPal payment execution failed',
          error: error.message
        });
      }

      res.json({
        success: true,
        message: 'PayPal payment processed successfully',
        transactionId: payment.id,
        status: payment.state,
        orderId: orderId,
        sellerId: sellerId
      });
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'PayPal payment failed',
      error: error.message
    });
  }
});

// Create PayPal payment
router.post('/paypal/create', (req, res) => {
  try {
    const { amount, orderId, sellerId, returnUrl, cancelUrl } = req.body;

    const payment = {
      intent: 'sale',
      payer: {
        payment_method: 'paypal'
      },
      redirect_urls: {
        return_url: returnUrl || `${process.env.APP_URL}/payment/success`,
        cancel_url: cancelUrl || `${process.env.APP_URL}/payment/cancel`
      },
      transactions: [{
        amount: {
          total: amount.toString(),
          currency: 'USD',
          details: {
            subtotal: amount.toString()
          }
        },
        description: `Order ${orderId}`,
        metadata: {
          orderId: orderId,
          sellerId: sellerId
        }
      }]
    };

    paypal.payment.create(payment, (error, payment) => {
      if (error) {
        return res.status(500).json({
          success: false,
          message: 'Failed to create PayPal payment',
          error: error.message
        });
      }

      const redirectUrl = payment.links.find(link => link.rel === 'approval_url').href;

      res.json({
        success: true,
        message: 'PayPal payment created',
        paymentId: payment.id,
        redirectUrl: redirectUrl
      });
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'PayPal payment creation failed',
      error: error.message
    });
  }
});

// Verify payment status
router.get('/verify/:transactionId', async (req, res) => {
  try {
    const { transactionId } = req.params;
    const { provider } = req.query;

    if (provider === 'stripe') {
      const charge = await stripe.charges.retrieve(transactionId);
      return res.json({
        success: true,
        provider: 'stripe',
        status: charge.status,
        amount: charge.amount / 100,
        currency: charge.currency
      });
    }

    // Add PayPal verification logic here if needed
    res.json({
      success: true,
      message: 'Payment verification in progress'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Payment verification failed',
      error: error.message
    });
  }
});

// ===== STRIPE SUBSCRIPTION ENDPOINTS =====

// Create Stripe Customer
router.post('/stripe/create-customer', async (req, res) => {
  try {
    const { email, name, metadata } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const customer = await stripe.customers.create({
      email: email,
      name: name || '',
      metadata: metadata || {}
    });

    res.json({
      success: true,
      customerId: customer.id,
      email: customer.email,
      message: 'Customer created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create customer',
      error: error.message
    });
  }
});

// Create Payment Intent with Customer
router.post('/stripe/create-intent', async (req, res) => {
  try {
    const { amount, currency, customerId, description, metadata } = req.body;

    if (!amount || !customerId) {
      return res.status(400).json({
        success: false,
        message: 'Amount and customerId are required'
      });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: currency || 'usd',
      customer: customerId,
      description: description || 'Marketplace payment',
      metadata: metadata || {},
      automatic_payment_methods: {
        enabled: true
      }
    });

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      intentId: paymentIntent.id,
      customerId: customerId
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create payment intent',
      error: error.message
    });
  }
});

// Create Subscription
router.post('/stripe/create-subscription', async (req, res) => {
  try {
    const { customerId, priceId, paymentMethodId, metadata } = req.body;

    if (!customerId || !priceId) {
      return res.status(400).json({
        success: false,
        message: 'customerId and priceId are required'
      });
    }

    // Attach payment method to customer if provided
    let attachedPaymentMethod = null;
    if (paymentMethodId) {
      attachedPaymentMethod = await stripe.paymentMethods.attach(paymentMethodId, {
        customer: customerId
      });

      // Set as default payment method
      await stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId
        }
      });
    }

    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [
        {
          price: priceId
        }
      ],
      metadata: metadata || {},
      expand: ['latest_invoice.payment_intent']
    });

    res.json({
      success: true,
      subscriptionId: subscription.id,
      status: subscription.status,
      currentPeriodStart: subscription.current_period_start,
      currentPeriodEnd: subscription.current_period_end,
      metadata: subscription.metadata,
      message: 'Subscription created successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create subscription',
      error: error.message
    });
  }
});

// Get Subscription Details
router.get('/stripe/subscription/:subscriptionId', async (req, res) => {
  try {
    const { subscriptionId } = req.params;

    const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['latest_invoice.payment_intent']
    });

    res.json({
      success: true,
      subscriptionId: subscription.id,
      status: subscription.status,
      customerId: subscription.customer,
      currentPeriodStart: subscription.current_period_start,
      currentPeriodEnd: subscription.current_period_end,
      items: subscription.items.data,
      latestInvoice: subscription.latest_invoice,
      metadata: subscription.metadata
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve subscription',
      error: error.message
    });
  }
});

// Update Subscription
router.put('/stripe/subscription/:subscriptionId', async (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const { items, metadata, paymentMethodId } = req.body;

    const updateData = {};
    if (items) updateData.items = items;
    if (metadata) updateData.metadata = metadata;

    const subscription = await stripe.subscriptions.update(subscriptionId, updateData);

    res.json({
      success: true,
      subscriptionId: subscription.id,
      status: subscription.status,
      message: 'Subscription updated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update subscription',
      error: error.message
    });
  }
});

// Cancel Subscription
router.post('/stripe/cancel-subscription', async (req, res) => {
  try {
    const { subscriptionId, immediate } = req.body;

    if (!subscriptionId) {
      return res.status(400).json({
        success: false,
        message: 'subscriptionId is required'
      });
    }

    // If immediate is true, cancel at end of period; if false, cancel immediately
    const subscription = await stripe.subscriptions.del(subscriptionId);

    res.json({
      success: true,
      subscriptionId: subscription.id,
      status: subscription.status,
      canceledAt: subscription.canceled_at,
      message: 'Subscription cancelled successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to cancel subscription',
      error: error.message
    });
  }
});

// List Customer Subscriptions
router.get('/stripe/customer/:customerId/subscriptions', async (req, res) => {
  try {
    const { customerId } = req.params;

    const subscriptions = await stripe.subscriptions.list({
      customer: customerId,
      limit: 100
    });

    res.json({
      success: true,
      subscriptions: subscriptions.data,
      count: subscriptions.data.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve subscriptions',
      error: error.message
    });
  }
});

// Stripe Webhook Handler
router.post('/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return res.status(400).json({
        success: false,
        message: 'Webhook secret not configured'
      });
    }

    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: `Webhook error: ${err.message}`
      });
    }

    // Handle different event types
    switch (event.type) {
      case 'payment_intent.succeeded':
        console.log('Payment intent succeeded:', event.data.object);
        // Update order status to paid
        break;

      case 'payment_intent.payment_failed':
        console.log('Payment failed:', event.data.object);
        // Update order status to failed
        break;

      case 'customer.subscription.created':
        console.log('Subscription created:', event.data.object);
        // Handle subscription creation
        break;

      case 'customer.subscription.updated':
        console.log('Subscription updated:', event.data.object);
        // Handle subscription update
        break;

      case 'customer.subscription.deleted':
        console.log('Subscription cancelled:', event.data.object);
        // Handle subscription cancellation
        break;

      case 'invoice.payment_succeeded':
        console.log('Invoice payment succeeded:', event.data.object);
        // Handle successful invoice payment
        break;

      case 'invoice.payment_failed':
        console.log('Invoice payment failed:', event.data.object);
        // Handle failed invoice payment
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Webhook processing failed',
      error: error.message
    });
  }
});

module.exports = router;
