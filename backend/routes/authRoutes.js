const express = require('express');
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');
const { registerSchema, loginSchema, updateProfileSchema, addAddressSchema } = require('../utils/validators');

const router = express.Router();

router.post('/register', authLimiter, validate(registerSchema), ctrl.register);
router.post('/login', authLimiter, validate(loginSchema), ctrl.login);
router.post('/logout', authenticate, ctrl.logout);
router.get('/me', authenticate, ctrl.me);
router.put('/profile', authenticate, validate(updateProfileSchema), ctrl.updateProfile);
router.post('/addresses', authenticate, validate(addAddressSchema), ctrl.addAddress);
router.delete('/addresses/:addressId', authenticate, ctrl.deleteAddress);

module.exports = router;
