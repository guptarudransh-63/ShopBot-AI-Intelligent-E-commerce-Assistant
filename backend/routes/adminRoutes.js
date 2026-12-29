const express = require('express');
const ctrl = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { couponCreateSchema } = require('../utils/validators');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/dashboard', ctrl.getDashboard);
router.get('/customers', ctrl.listCustomers);
router.put('/users/:id', ctrl.updateUserStatus);
router.get('/coupons', ctrl.listCoupons);
router.post('/coupons', validate(couponCreateSchema), ctrl.createCoupon);
router.patch('/coupons/:id/toggle', ctrl.toggleCoupon);
router.get('/reservations', ctrl.getInventoryReservations);
router.post('/reservations/sweep', ctrl.sweepExpiredReservations);
router.get('/audit-logs', ctrl.listAuditLogs);

module.exports = router;
