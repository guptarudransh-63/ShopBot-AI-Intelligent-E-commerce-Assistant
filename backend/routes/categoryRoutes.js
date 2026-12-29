const express = require('express');
const ctrl = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { categoryCreateSchema } = require('../utils/validators');

const router = express.Router();

router.get('/', ctrl.listCategories);
router.post('/', authenticate, authorize('admin'), validate(categoryCreateSchema), ctrl.createCategory);
router.put('/:id', authenticate, authorize('admin'), ctrl.updateCategory);

module.exports = router;
