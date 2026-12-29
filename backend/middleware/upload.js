const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const { BadRequestError } = require('../utils/errors');

const uploadDir = path.join(__dirname, '..', 'uploads', 'products');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIMES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, uploadDir);
  },
  filename(_req, file, cb) {
    const ext = ALLOWED_MIMES.get(file.mimetype);
    if (!ext) {
      return cb(new BadRequestError('Unsupported image format. Allowed: JPEG, PNG, WebP, GIF'));
    }
    const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, name);
  },
});

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIMES.has(file.mimetype)) {
    return cb(new BadRequestError('Only image files (JPEG, PNG, WebP, GIF) are allowed'));
  }
  const origExt = path.extname(file.originalname || '').toLowerCase();
  const validExts = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  if (!validExts.includes(origExt)) {
    return cb(new BadRequestError('Invalid image file extension'));
  }
  cb(null, true);
}

const uploadProductImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.uploadMaxSizeMb * 1024 * 1024,
    files: 5,
  },
});

module.exports = { uploadProductImages, uploadDir };
