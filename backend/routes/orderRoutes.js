const express = require('express');
const ctrl = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  draftOrderCreateSchema,
  confirmOrderSchema,
  orderStatusUpdateSchema,
  refundRequestSchema,
  refundReviewSchema,
} = require('../utils/validators');

const router = express.Router();

router.use(authenticate);

// Admin & Agent order visibility
router.get('/all', authorize('admin', 'agent'), ctrl.listAllOrders);

// Customer checkout & orders
router.post('/drafts', validate(draftOrderCreateSchema), ctrl.createDraft);
router.get('/drafts/mine', ctrl.getMyDrafts);
router.delete('/drafts/:id', ctrl.cancelDraft);
router.post('/confirm', validate(confirmOrderSchema), ctrl.confirmOrder);
router.get('/mine', ctrl.getMyOrders);
router.get('/:id', ctrl.getOrderById);
router.post('/:id/refund-request', validate(refundRequestSchema), ctrl.requestRefund);

// Admin fulfillment & refunds
router.put('/:id/status', authorize('admin'), validate(orderStatusUpdateSchema), ctrl.updateStatus);
router.post('/:id/refund-review', authorize('admin'), validate(refundReviewSchema), ctrl.reviewRefund);

module.exports = router;
