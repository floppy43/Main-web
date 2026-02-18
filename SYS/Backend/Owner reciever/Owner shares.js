const express = require('express');
const router = express.Router();

// Mock database - replace with MongoDB later
const sellerShares = new Map();
const platformShares = new Map();

// Allocate shares to seller based on earnings
router.post('/allocate', (req, res) => {
  try {
    const { sellerId, earnings } = req.body;

    if (!sellerId || earnings === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Seller ID and Earnings are required'
      });
    }

    // Calculate shares: 1 share per 100 units earned
    const sharesAllocated = Math.floor(earnings / 100);
    const remainingBalance = earnings % 100;

    const shareRecord = {
      sellerId,
      sharesAllocated,
      earningsUsed: earnings - remainingBalance,
      remainingBalance,
      allocatedAt: new Date(),
      status: 'active'
    };

    if (!sellerShares.has(sellerId)) {
      sellerShares.set(sellerId, {
        sellerId,
        totalShares: 0,
        shareHistory: []
      });
    }

    const seller = sellerShares.get(sellerId);
    seller.totalShares += sharesAllocated;
    seller.shareHistory.push(shareRecord);
    sellerShares.set(sellerId, seller);

    res.status(201).json({
      success: true,
      message: 'Shares allocated successfully',
      shareRecord,
      sellerSummary: {
        sellerId,
        totalShares: seller.totalShares,
        shareCount: seller.shareHistory.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to allocate shares',
      error: error.message
    });
  }
});

// Get seller shares
router.get('/:sellerId', (req, res) => {
  try {
    const { sellerId } = req.params;
    const seller = sellerShares.get(sellerId);

    if (!seller) {
      return res.json({
        success: true,
        sellerId,
        totalShares: 0,
        shareHistory: []
      });
    }

    res.json({
      success: true,
      sellerId,
      totalShares: seller.totalShares,
      shareCount: seller.shareHistory.length,
      shareHistory: seller.shareHistory
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch seller shares',
      error: error.message
    });
  }
});

// Get platform shares summary
router.get('/platform/summary', (req, res) => {
  try {
    const allSellers = Array.from(sellerShares.values());
    const totalPlatformShares = allSellers.reduce((sum, seller) => sum + seller.totalShares, 0);

    res.json({
      success: true,
      totalSellerCount: allSellers.length,
      totalSharesIssued: totalPlatformShares,
      sellers: allSellers.map(seller => ({
        sellerId: seller.sellerId,
        shares: seller.totalShares,
        shareAllocationCount: seller.shareHistory.length
      }))
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch platform shares',
      error: error.message
    });
  }
});

// Transfer shares between sellers (if applicable)
router.post('/transfer', (req, res) => {
  try {
    const { fromSellerId, toSellerId, sharesAmount } = req.body;

    if (!fromSellerId || !toSellerId || !sharesAmount) {
      return res.status(400).json({
        success: false,
        message: 'From Seller ID, To Seller ID, and Shares Amount are required'
      });
    }

    const fromSeller = sellerShares.get(fromSellerId);
    const toSeller = sellerShares.get(toSellerId);

    if (!fromSeller || !toSeller) {
      return res.status(404).json({
        success: false,
        message: 'One or both sellers not found'
      });
    }

    if (fromSeller.totalShares < sharesAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient shares for transfer',
        availableShares: fromSeller.totalShares,
        requestedShares: sharesAmount
      });
    }

    // Perform transfer
    fromSeller.totalShares -= sharesAmount;
    toSeller.totalShares += sharesAmount;

    const transferRecord = {
      fromSellerId,
      toSellerId,
      sharesAmount,
      transferredAt: new Date(),
      status: 'completed'
    };

    fromSeller.shareHistory.push({
      ...transferRecord,
      type: 'transfer_out'
    });

    toSeller.shareHistory.push({
      ...transferRecord,
      type: 'transfer_in'
    });

    sellerShares.set(fromSellerId, fromSeller);
    sellerShares.set(toSellerId, toSeller);

    res.json({
      success: true,
      message: 'Shares transferred successfully',
      transferRecord,
      fromSellerNewBalance: fromSeller.totalShares,
      toSellerNewBalance: toSeller.totalShares
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to transfer shares',
      error: error.message
    });
  }
});

// Redeem shares for cash
router.post('/redeem', (req, res) => {
  try {
    const { sellerId, sharesAmount } = req.body;

    if (!sellerId || !sharesAmount) {
      return res.status(400).json({
        success: false,
        message: 'Seller ID and Shares Amount are required'
      });
    }

    const seller = sellerShares.get(sellerId);
    if (!seller) {
      return res.status(404).json({
        success: false,
        message: 'Seller not found'
      });
    }

    if (seller.totalShares < sharesAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient shares for redemption',
        availableShares: seller.totalShares,
        requestedShares: sharesAmount
      });
    }

    // Calculate redemption value (e.g., 1 share = 100 currency units)
    const redemptionValue = sharesAmount * 100;

    seller.totalShares -= sharesAmount;

    const redemptionRecord = {
      sellerId,
      sharesRedeemed: sharesAmount,
      cashValue: redemptionValue,
      redeemedAt: new Date(),
      status: 'pending'
    };

    seller.shareHistory.push(redemptionRecord);
    sellerShares.set(sellerId, seller);

    res.status(201).json({
      success: true,
      message: 'Shares redemption requested',
      redemptionRecord,
      sellerNewBalance: seller.totalShares,
      cashRedeemed: redemptionValue
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to redeem shares',
      error: error.message
    });
  }
});

module.exports = router;
