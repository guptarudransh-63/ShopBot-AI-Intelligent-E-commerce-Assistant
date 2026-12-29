const express = require('express');
const ctrl = require('../controllers/cartController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { cartAddSchema, cartUpdateSchema, applyCouponSchema } = require('../utils/validators');

const router = express.Router();

router.get('/coupons', ctrl.listActiveCoupons);

router.use(authenticate);
router.get('/', ctrl.getCart);
router.post('/items', validate(cartAddSchema), ctrl.addItem);
router.put('/items/:itemId', validate(cartUpdateSchema), ctrl.updateItem);
router.delete('/items/:itemId', ctrl.removeItem);
router.post('/coupon', validate(applyCouponSchema), ctrl.applyCoupon);
router.delete('/coupon', ctrl.removeCoupon);

module.exports = router;
