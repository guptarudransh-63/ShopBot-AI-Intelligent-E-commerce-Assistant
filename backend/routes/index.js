const express = require('express');
const { supportsTransactions } = require('../config/db');
const { isGeminiConfigured } = require('../ai/assistant');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'shopbot-ai-backend',
      timestamp: new Date().toISOString(),
      transactionsSupported: supportsTransactions(),
      aiProvider: isGeminiConfigured() ? 'gemini' : 'deterministic_fallback',
    },
  });
});

router.use('/auth', require('./authRoutes'));
router.use('/products', require('./productRoutes'));
router.use('/categories', require('./categoryRoutes'));
router.use('/cart', require('./cartRoutes'));
router.use('/orders', require('./orderRoutes'));
router.use('/chat', require('./chatRoutes'));
router.use('/support', require('./supportRoutes'));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
