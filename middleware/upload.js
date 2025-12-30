const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');
const path = require('path');

// Small helper
const isImageMimetype = (mimetype) => mimetype && mimetype.startsWith('image/');
const resourceTypeFor = (mimetype) => (isImageMimetype(mimetype) ? 'image' : 'raw');
// ==========================
// Vendor Registration Upload (NEW - ADD THIS)
// ==========================
const uploadVendorRegistration = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      console.log('📤 VENDOR REGISTRATION: Upload detected:', {
        fieldname: file.fieldname,
        originalName: file.originalname,
        mimetype: file.mimetype
      });

      const isImage = isImageMimetype(file.mimetype);
      const resource_type = resourceTypeFor(file.mimetype);
      
      // Vendor registration specific folder
      const folder = 'propload/vendor/registration-documents';
      
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 15);
      const originalName = file.originalname
        .split('.')[0]
        .replace(/[^a-zA-Z0-9]/g, '_');
      const public_id = `vendor_${originalName}_${timestamp}_${random}`;
      
    const params = {
  folder,
  public_id,
  resource_type: 'raw',
  type: 'upload' // ✅ PUBLIC
};
      // For images, apply transformations
      if (isImage) {
        params.format = 'webp';
        params.transformation = [
          { width: 1200, height: 800, crop: 'limit' },
          { quality: 'auto' }
        ];
      }
      
      console.log('VENDOR REGISTRATION: Cloudinary params:', params);
      return params;
    }
  }),
  fileFilter: (req, file, cb) => {
    console.log('🔍 VENDOR REGISTRATION: Checking file type:', file.mimetype);
    
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'image/jpg'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      console.log('✅ VENDOR REGISTRATION: Document accepted');
      cb(null, true);
    } else {
      console.log('❌ VENDOR REGISTRATION: Document rejected');
      cb(new Error('Only PDF, Word documents (DOC/DOCX), JPG, and PNG files are allowed for vendor registration'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 1 // Only one file for MOA document
  }
});
// ==========================
// Main Cloudinary storage
// ==========================
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    console.log('=== UPLOAD DEBUG ===');
    console.log('Request baseUrl:', req.baseUrl);
    console.log('Request path:', req.path);
    console.log('File mimetype:', file.mimetype);
    console.log('File originalname:', file.originalname);

    let folder = 'propload/misc';

    // Seller routes
    if (req.baseUrl && req.baseUrl.includes('/seller')) {
      if (req.path.includes('update-profile-image') || req.originalUrl.includes('profile-image')) {
        folder = 'propload/profiles/seller';
        console.log('Detected seller profile image upload');
      } else if (req.path.includes('upload-document') || req.originalUrl.includes('document')) {
        folder = 'propload/seller/documents';
        console.log('Detected seller document upload');
      } else if (file.mimetype.startsWith('image/')) {
        folder = 'propload/seller/images';
        console.log('Detected seller image upload');
      } else if (
        file.mimetype.includes('pdf') ||
        file.mimetype.includes('document') ||
        file.mimetype.includes('msword') ||
        file.mimetype.includes('wordprocessingml')
      ) {
        folder = 'propload/seller/documents';
        console.log('Detected seller document upload');
      } else {
        folder = 'propload/seller/misc';
      }
    }
   else if (req.path.includes('/registerVendor') || 
    req.originalUrl.includes('registerVendor') || 
    (req.baseUrl && req.baseUrl.includes('/auth/registerVendor'))) {
  folder = 'propload/vendor/registration-documents';
  console.log('Detected vendor registration upload');
}
    // Customer routes
    else if (req.baseUrl && req.baseUrl.includes('/customer')) {
      if (req.path.includes('update-profile-image') || req.originalUrl.includes('profile-image')) {
        folder = 'propload/profiles/customer';
        console.log('Detected customer profile image upload');
      } else if (file.mimetype.startsWith('image/')) {
        folder = 'propload/projects/images';
        console.log('Detected project image upload');
      } else if (
        file.mimetype.includes('pdf') ||
        file.mimetype.includes('document') ||
        file.mimetype.includes('msword') ||
        file.mimetype.includes('wordprocessingml')
      ) {
        folder = 'propload/projects/documents';
        console.log('Detected project document upload');
      } else {
        folder = 'propload/projects/misc';
      }
    }

    // General profile routes
    else if (req.baseUrl && req.baseUrl.includes('/profile')) {
      folder = 'propload/profiles';
      console.log('Detected general profile upload');
    }

    // Contract routes (grouped condition)
    else if (
      (req.baseUrl && req.baseUrl.includes('/contract')) ||
      req.path.includes('upload-contract') ||
      req.path.includes('customer-contract')
    ) {
      folder = 'propload/contracts';
      console.log('Detected contract upload');
    }

    // Auth routes (registration documents)
    else if (req.baseUrl && req.baseUrl.includes('/auth')) {
      if (file.mimetype.startsWith('image/')) {
        folder = 'propload/auth/images';
      } else {
        folder = 'propload/auth/documents';
      }
      console.log('Detected auth upload');
    }

    console.log('Final folder:', folder);

    // Unique public_id
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const originalName = file.originalname
      .split('.')[0]
      .replace(/[^a-zA-Z0-9]/g, '_');
    const public_id = `${originalName}_${timestamp}_${random}`;

    const isImage = isImageMimetype(file.mimetype);
    const resource_type = resourceTypeFor(file.mimetype);

    const params = {
      folder,
      public_id,
      resource_type,  // 🔥 critical: PDFs/docs become raw
    };

    // Add transformations only for images
    if (isImage) {
      params.format = 'webp';
      params.transformation = [
        { width: 1200, height: 800, crop: 'limit' },
        { quality: 'auto' }
      ];
      console.log('Applied image transformations');
    }

    console.log('Final Cloudinary params:', params);
    return params;
  }
});

// ==========================
// Global file filter
// ==========================
const fileFilter = (req, file, cb) => {
  console.log('File filter checking:', file.mimetype, file.originalname);

  if (file.mimetype.startsWith('image/')) {
    console.log('✓ Image file accepted');
    cb(null, true);
  } else if (file.mimetype === 'application/pdf') {
    console.log('✓ PDF file accepted');
    cb(null, true);
  } else if (
    file.mimetype === 'application/msword' ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    console.log('✓ Word document accepted');
    cb(null, true);
  } else {
    console.log('✗ Invalid file type rejected:', file.mimetype);
    cb(
      new Error('Invalid file type. Only images, PDFs, and Word documents are allowed.'),
      false
    );
  }
};

// ==========================
// Main upload config
// ==========================
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 15
  }
});



// const storage = multer.memoryStorage();

const signatureUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  }
});


// ==========================
// Profile image upload
// ==========================
const uploadProfileImage = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: 'propload/profiles',
      format: 'webp',
      resource_type: 'image',
      transformation: [
        { width: 500, height: 500, crop: 'fill', gravity: 'face' },
        { quality: 'auto' }
      ]
    }
  }),
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      console.log('✓ Profile image accepted');
      cb(null, true);
    } else {
      console.log('✗ Profile image rejected - not an image');
      cb(new Error('Only image files are allowed for profile pictures'), false);
    }
  },
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB
    files: 1
  }
});

// ==========================
// Project images upload
// ==========================
const uploadImages = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: 'propload/projects/images',
      format: 'webp',
      resource_type: 'image',
      transformation: [
        { width: 1200, height: 800, crop: 'limit' },
        { quality: 'auto' }
      ]
    }
  }),
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      console.log('✓ Project image accepted');
      cb(null, true);
    } else {
      console.log('✗ Project image rejected - not an image');
      cb(new Error('Only image files are allowed'), false);
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10
  }
});

// ==========================
// Generic documents upload
// ==========================
const uploadDocuments = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      const isImage = isImageMimetype(file.mimetype);
      const resource_type = resourceTypeFor(file.mimetype);

      const baseName = path
        .basename(file.originalname, path.extname(file.originalname))
        .replace(/[^a-zA-Z0-9]/g, '_');
      const timestamp = Date.now();
      const public_id = `${baseName}_${timestamp}`;

      const params = {
        folder: 'propload/documents',
        public_id,
        resource_type,
      };

      if (isImage) {
        params.format = 'webp';
        params.transformation = [
          { width: 1200, height: 800, crop: 'limit' },
          { quality: 'auto' }
        ];
      }

      console.log('Generic documents params:', params);
      return params;
    }
  }),
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'image/jpg'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      console.log('✓ Document accepted:', file.mimetype);
      cb(null, true);
    } else {
      console.log('✗ Document rejected:', file.mimetype);
      cb(new Error('Only PDF, Word documents, and images are allowed'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 5
  }
});

// ==========================
// Single file upload (generic)
// ==========================
const uploadSingle = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

// ==========================
// Contract documents upload
// ==========================
const uploadContracts = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      console.log('📤 Contract upload detected:', {
        originalName: file.originalname,
        mimetype: file.mimetype
      });

      const isImage = isImageMimetype(file.mimetype);
      const resource_type = resourceTypeFor(file.mimetype);

      const folder = 'propload/contracts';

      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 15);
      const baseName = path
        .basename(file.originalname, path.extname(file.originalname))
        .replace(/[^a-zA-Z0-9]/g, '_');

      const userType = req.baseUrl?.includes('/customer')
        ? 'customer'
        : req.baseUrl?.includes('/seller')
        ? 'seller'
        : 'unknown';

      const public_id = `contract_${userType}_${baseName}_${timestamp}_${random}`;

      console.log('Generated public_id:', public_id, 'resource_type:', resource_type);

      const params = {
        folder,
        resource_type,
        public_id,
        format: path.extname(file.originalname).slice(1) || undefined
      };

      // If you ever want image contracts transformed, you can add it here
      if (isImage) {
        params.transformation = [
          { width: 1200, height: 800, crop: 'limit' },
          { quality: 'auto' }
        ];
      }

      return params;
    }
  }),
  fileFilter: (req, file, cb) => {
    console.log('🔍 Contract file filter checking:', file.mimetype, file.originalname);

    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/jpg',
      'image/png'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      console.log('✅ Contract document accepted:', file.mimetype);
      cb(null, true);
    } else {
      console.log('❌ Contract document rejected:', file.mimetype);
      cb(
        new Error('Only PDF, Word documents (DOC/DOCX), and images are allowed for contracts'),
        false
      );
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1
  }
});

// ==========================
// Bid attachments upload
// ==========================
const uploadBidAttachments = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      const isImage = isImageMimetype(file.mimetype);
      const resource_type = resourceTypeFor(file.mimetype);

      const timestamp = Date.now();
      const projectId = req.params.id || 'unknown';
      const baseName = path
        .basename(file.originalname, path.extname(file.originalname))
        .replace(/[^a-zA-Z0-9]/g, '_');

      const public_id = `bid_attachment_${projectId}_${baseName}_${timestamp}`;

      const params = {
        folder: 'propload/bid-attachments',
        public_id,
        resource_type
      };

      if (isImage) {
        params.format = 'webp';
        params.transformation = [
          { width: 1200, height: 800, crop: 'limit' },
          { quality: 'auto' }
        ];
      }

      console.log('Bid attachment params:', params);
      return params;
    }
  }),
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5
  }
});
// In your upload configuration file, add this export:
const uploadProjectUpdates = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
      const projectId = req.params.id || 'unknown-project';
      
      let folder = 'propload/projects';
      const resource_type = file.mimetype.startsWith('image/') ? 'image' : 'raw';
      
      if (file.fieldname === 'projectImage') {
        folder = `propload/projects/${projectId}/featured`;
      } else if (file.fieldname === 'documents') {
        folder = `propload/projects/${projectId}/documents`;
      }
      
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 15);
      const originalName = file.originalname.split('.')[0].replace(/[^a-zA-Z0-9]/g, '_');
      const public_id = `${originalName}_${timestamp}_${random}`;
      
      const params = {
        folder,
        public_id,
        resource_type,
      };
      
      if (resource_type === 'image') {
        params.format = 'webp';
        params.transformation = [
          { width: 1200, height: 800, crop: 'limit' },
          { quality: 'auto' }
        ];
      }
      
      return params;
    }
  }),
  fileFilter: (req, file, cb) => {
    // Accept images, PDFs, and Word documents
    const allowedTypes = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only images, PDFs, and Word documents are allowed.'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 15
  }
});



// ==========================
// Exports
// ==========================
module.exports = {
  upload,
  uploadImages,
  uploadDocuments,
  uploadSingle,
   uploadProjectUpdates,
  uploadProfileImage,
  uploadContracts,
  uploadBidAttachments,
  signatureUpload,  uploadVendorRegistration
};
