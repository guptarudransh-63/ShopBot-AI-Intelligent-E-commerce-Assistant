const express = require('express');
const ctrl = require('../controllers/productController');
const { authenticate, optionalAuth, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { uploadProductImages } = require('../middleware/upload');
const { productCreateSchema, productUpdateSchema, reviewCreateSchema } = require('../utils/validators');

const router = express.Router();

router.get('/', ctrl.listProducts);
router.get('/highlights', ctrl.getFeaturedAndTrending);
router.get('/recommendations', optionalAuth, ctrl.getRecommendations);
router.get('/compare', ctrl.compareProducts);
router.get('/:idOrSlug', ctrl.getProduct);

router.post('/:id/reviews', authenticate, validate(reviewCreateSchema), ctrl.createReview);

// Admin only mutations
router.post('/upload', authenticate, authorize('admin'), uploadProductImages.array('images', 5), ctrl.uploadImages);
router.post('/', authenticate, authorize('admin'), validate(productCreateSchema), ctrl.createProduct);
router.put('/:id', authenticate, authorize('admin'), validate(productUpdateSchema), ctrl.updateProduct);
router.delete('/:id', authenticate, authorize('admin'), ctrl.deleteProduct);

module.exports = router;
