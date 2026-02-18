const express = require('express');
const router = express.Router();

// Mock database - replace with MongoDB later
const sellerEarnings = new Map();
const commissionRate = 0.10; // 10% platform commission

// Calculate and distribute seller earnings
router.post('/process-earnings', async (req, res) => {
  try {
    const { orderId, sellerId, orderTotal, items } = req.body;

    if (!orderId || !sellerId || !orderTotal || !items) {
      return res.status(400).json({
        success: false,
        message: 'Order ID, Seller ID, Order Total, and Items are required'
      });
    }

    // Calculate earnings breakdown
    let sellerEarningsAmount = 0;
    let commissionAmount = 0;

    // Calculate commission per item
    items.forEach(item => {
      if (item.sellerId === sellerId) {
        const itemTotal = item.price * item.quantity;
        const itemCommission = itemTotal * commissionRate;
        const itemEarnings = itemTotal - itemCommission;

        sellerEarningsAmount += itemEarnings;
        commissionAmount += itemCommission;
      }
    });

    const earningRecord = {
      orderId,
      sellerId,
      grossAmount: sellerEarningsAmount + commissionAmount,
      commissionAmount,
      netEarnings: sellerEarningsAmount,
      commissionRate: (commissionRate * 100).toFixed(2) + '%',
      status: 'pending',
      createdAt: new Date(),
      processedAt: null
    };

    // Store or update seller earnings
    if (!sellerEarnings.has(sellerId)) {
      sellerEarnings.set(sellerId, {
        sellerId,
        totalGross: 0,
        totalCommission: 0,
        totalNet: 0,
        transactions: []
      });
    }

    const seller = sellerEarnings.get(sellerId);
    seller.totalGross += earningRecord.grossAmount;
    seller.totalCommission += earningRecord.commissionAmount;
    seller.totalNet += earningRecord.netEarnings;
    seller.transactions.push(earningRecord);
    sellerEarnings.set(sellerId, seller);

    res.status(201).json({
      success: true,
      message: 'Earnings processed successfully',
      earningRecord: earningRecord,
      sellerSummary: {
        totalGross: seller.totalGross,
        totalCommission: seller.totalCommission,
        totalNet: seller.totalNet
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to process earnings',
      error: error.message
    });
  }
});

// Get seller earnings summary
router.get('/summary/:sellerId', (req, res) => {
  try {
    const { sellerId } = req.params;
    const seller = sellerEarnings.get(sellerId);

    if (!seller) {
      return res.json({
        success: true,
        message: 'No earnings found for this seller',
        sellerId,
        totalGross: 0,
        totalCommission: 0,
        totalNet: 0,
        transactions: []
      });
    }

    res.json({
      success: true,
      sellerId,
      totalGross: seller.totalGross.toFixed(2),
      totalCommission: seller.totalCommission.toFixed(2),
      totalNet: seller.totalNet.toFixed(2),
      commissionRate: (commissionRate * 100).toFixed(2) + '%',
      transactionCount: seller.transactions.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch earnings summary',
      error: error.message
    });
  }
});

// Get detailed transaction history
router.get('/transactions/:sellerId', (req, res) => {
  try {
    const { sellerId } = req.params;
    const seller = sellerEarnings.get(sellerId);

    if (!seller) {
      return res.json({
        success: true,
        sellerId,
        transactions: []
      });
    }

    res.json({
      success: true,
      sellerId,
      count: seller.transactions.length,
      transactions: seller.transactions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transactions',
      error: error.message
    });
  }
});

// Request payout
router.post('/request-payout', (req, res) => {
  try {
    const { sellerId, amount, payoutMethod } = req.body;

    if (!sellerId || !amount || !payoutMethod) {
      return res.status(400).json({
        success: false,
        message: 'Seller ID, Amount, and Payout Method are required'
      });
    }

    const seller = sellerEarnings.get(sellerId);
    if (!seller) {
      return res.status(404).json({
        success: false,
        message: 'Seller not found'
      });
    }

    if (seller.totalNet < amount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance for payout',
        availableBalance: seller.totalNet.toFixed(2),
        requestedAmount: amount
      });
    }

    const payoutRequest = {
      payoutId: `PAYOUT-${Date.now()}`,
      sellerId,
      amount,
      payoutMethod,
      status: 'pending',
      requestedAt: new Date(),
      processedAt: null
    };

    // Deduct from seller balance
    seller.totalNet -= amount;
    sellerEarnings.set(sellerId, seller);

    res.status(201).json({
      success: true,
      message: 'Payout request submitted',
      payoutRequest,
      newBalance: seller.totalNet.toFixed(2)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to request payout',
      error: error.message
    });
  }
});

// Get seller shares (if applicable)
router.get('/shares/:sellerId', (req, res) => {
  try {
    const { sellerId } = req.params;
    const seller = sellerEarnings.get(sellerId);

    if (!seller) {
      return res.json({
        success: true,
        message: 'No shares found for this seller',
        sellerId,
        shares: 0
      });
    }

    // Calculate shares based on earnings (1 share per 100 units earned)
    const shares = Math.floor(seller.totalNet / 100);

    res.json({
      success: true,
      sellerId,
      totalEarnings: seller.totalNet.toFixed(2),
      shares,
      sharesValue: (seller.totalNet % 100).toFixed(2)
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch shares',
      error: error.message
    });
  }
});

// Get all sellers earnings (admin)
router.get('/', (req, res) => {
  try {
    const allSellers = Array.from(sellerEarnings.values());

    res.json({
      success: true,
      count: allSellers.length,
      sellers: allSellers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch seller data',
      error: error.message
    });
  }
});

module.exports = router;
