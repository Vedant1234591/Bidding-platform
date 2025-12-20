const multer = require('multer');

const storage = multer.memoryStorage();

const signatureUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB
  }
});

module.exports = signatureUpload;
