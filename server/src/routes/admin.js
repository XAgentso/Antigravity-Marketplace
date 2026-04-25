const express = require('express');
const router = express.Router();
const {
  getStats, getVendors, suspendVendor, getTransactions,
  getRefunds, approveRefund, rejectRefund,
} = require('../controllers/adminController');

router.get('/stats', getStats);
router.get('/vendors', getVendors);
router.patch('/vendors/:id/suspend', suspendVendor);
router.get('/transactions', getTransactions);
router.get('/refunds', getRefunds);
router.post('/refunds/:id/approve', approveRefund);
router.post('/refunds/:id/reject', rejectRefund);

module.exports = router;
