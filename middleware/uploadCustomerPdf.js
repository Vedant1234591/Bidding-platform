const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'propload/customer/documents',
    resource_type: 'raw',       // 🔥 IMPORTANT
    allowed_formats: ['pdf']
  }
});

module.exports = multer({ storage });
