const mongoose = require('mongoose');

const contractSchema = new mongoose.Schema({
  // Enhanced Rejection System
  rejectionHistory: [{
    rejectedAt: Date,
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String,
    partyRequired: {
      type: String,
      enum: ['customer', 'seller', 'both', 'none'],
      default: 'none'
    },
    deadline: Date,
    resolved: {
      type: Boolean,
      default: false
    },
    resolvedAt: Date,
    // these fields will be used dynamically
    customerCorrected: Boolean,
    customerCorrectedAt: Date,
    sellerCorrected: Boolean,
    sellerCorrectedAt: Date
  }],
  
  currentRejection: {
    rejectedAt: Date,
    reason: String,
    partyRequired: {
      type: String,
      enum: ['customer', 'seller', 'both', 'none'],
      default: 'none'
    },
    deadline: Date,
    // dynamic flags for correction flow
    customerCorrected: Boolean,
    customerCorrectedAt: Date,
    sellerCorrected: Boolean,
    sellerCorrectedAt: Date
  },

  // EXISTING FIELDS
  bid: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bid',
    required: [true, 'Bid reference is required']
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: [true, 'Project reference is required']
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Customer reference is required']
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Seller reference is required']
  },
  customerTemplate: {
    public_id: String,
    url: String,
    filename: String,
    bytes: Number,
    generatedAt: Date
  },
  sellerTemplate: {
    public_id: String,
    url: String,
    filename: String,
    bytes: Number,
    generatedAt: Date
  },
  customerSignedContract: {
    public_id: String,
    url: String,
    filename: String,
    originalName: String,
    bytes: Number,
    uploadedAt: Date,
    uploadedBy: { type: String, enum: ['admin','customer','none'], default: 'customer' },
    signatureDate: Date,
    ipAddress: String
  },
  sellerSignedContract: {
    public_id: String,
    url: String,
    filename: String,
    originalName: String,
    bytes: Number,
    uploadedAt: Date,
    uploadedBy: { type: String, enum: ['admin','seller','none'], default: 'seller' },
    signatureDate: Date,
    ipAddress: String
  },
  finalCertificate: {
    public_id: String,
    url: String,
    filename: String,
    bytes: Number,
    generatedAt: Date
  },
  customerCertificate: {
    public_id: String,
    url: String,
    filename: String,
    bytes: Number,
    generatedAt: Date
  },
  sellerCertificate: {
    public_id: String,
    url: String,
    filename: String,
    bytes: Number,
    generatedAt: Date
  },
  adminCertificate: {
    public_id: String,
    url: String,
    filename: String,
    bytes: Number,
    generatedAt: Date
  },
  contractValue: { type: Number, required: true },
  terms: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    default: new Map()
  },
  currentStep: {
    type: Number,
    enum: [1, 2, 3, 4],
    default: 1
  },
  status: {
    type: String,
    enum: [
      'pending-customer',
      'pending-seller',
      'pending-admin',
      'completed',
      'rejected',
      'correcting',
      'cancelled'
    ],
    default: 'pending-customer'
  },
  adminApproved: { type: Boolean, default: false },
  adminApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  adminApprovedAt: Date,
  adminNotes: String,
  adminRejectionReason: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Pre-save middleware
contractSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  switch(this.status) {
    case 'pending-customer':
      this.currentStep = 1;
      break;
    case 'pending-seller':
      this.currentStep = 2;
      break;
    case 'pending-admin':
    case 'correcting':
      this.currentStep = 3;
      break;
    case 'completed':
      this.currentStep = 4;
      break;
    default:
      this.currentStep = 1;
  }
  
  next();
});

// Enhanced rejectContract method
contractSchema.methods.rejectContract = function(adminId, reason, partyRequired = 'both', deadlineHours = 48) {
  const rejectionRecord = {
    rejectedAt: new Date(),
    rejectedBy: adminId,
    reason: reason,
    partyRequired: partyRequired,
    deadline: new Date(Date.now() + deadlineHours * 60 * 60 * 1000),
    resolved: false,
    customerCorrected: false,
    sellerCorrected: false
  };

  this.rejectionHistory.push(rejectionRecord);
  this.currentRejection = rejectionRecord;
  this.status = 'correcting';
  
  // Reset only the required party's upload info (keep uploadedBy valid)
  if (partyRequired === 'customer' || partyRequired === 'both') {
    this.customerSignedContract = this.customerSignedContract || {};
    this.customerSignedContract.url = undefined;
    this.customerSignedContract.public_id = undefined;
    this.customerSignedContract.filename = undefined;
    this.customerSignedContract.originalName = undefined;
    this.customerSignedContract.bytes = undefined;
    this.customerSignedContract.uploadedAt = undefined;
    this.customerSignedContract.signatureDate = undefined;
    this.customerSignedContract.ipAddress = undefined;
    this.customerSignedContract.uploadedBy = 'customer';
  }
  if (partyRequired === 'seller' || partyRequired === 'both') {
    this.sellerSignedContract = this.sellerSignedContract || {};
    this.sellerSignedContract.url = undefined;
    this.sellerSignedContract.public_id = undefined;
    this.sellerSignedContract.filename = undefined;
    this.sellerSignedContract.originalName = undefined;
    this.sellerSignedContract.bytes = undefined;
    this.sellerSignedContract.uploadedAt = undefined;
    this.sellerSignedContract.signatureDate = undefined;
    this.sellerSignedContract.ipAddress = undefined;
    this.sellerSignedContract.uploadedBy = 'seller';
  }
  
  return this.save();
};

// resolveRejection: ALWAYS go to pending-admin
contractSchema.methods.resolveRejection = function() {
  if (this.rejectionHistory.length > 0) {
    const lastRejection = this.rejectionHistory[this.rejectionHistory.length - 1];
    lastRejection.resolved = true;
    lastRejection.resolvedAt = new Date();
  }
  
  this.currentRejection = undefined;
  this.status = 'pending-admin';
  this.currentStep = 3;
  return this.save();
};

contractSchema.methods.isRejectionExpired = function() {
  if (!this.currentRejection || !this.currentRejection.deadline) {
    return false;
  }
  return new Date() > this.currentRejection.deadline;
};

contractSchema.methods.getRemainingCorrectionTime = function() {
  if (!this.currentRejection || !this.currentRejection.deadline) {
    return null;
  }
  
  const now = new Date();
  const deadline = this.currentRejection.deadline;
  const diffMs = deadline - now;
  
  if (diffMs <= 0) return 'EXPIRED';
  
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  
  return `${diffHours}h ${diffMinutes}m`;
};

// Approve contract by admin
contractSchema.methods.approveByAdmin = async function(adminId, notes = '') {
  const PDFGenerator = require('../services/pdfGenerator');
  
  try {
    // Generate certificates
    let customerCertificate, sellerCertificate, finalCertificate;
    
    try {
      customerCertificate = await PDFGenerator.generateCertificate(
        this.bid,
        this.project,
        this.customer,
        this.seller,
        'customer'
      );
      
      sellerCertificate = await PDFGenerator.generateCertificate(
        this.bid,
        this.project,
        this.customer,
        this.seller,
        'seller'
      );
      
      finalCertificate = await PDFGenerator.generateCertificate(
        this.bid,
        this.project,
        this.customer,
        this.seller,
        'final'
      );
    } catch (pdfError) {
      console.error('Certificate generation failed, using placeholders:', pdfError);
      customerCertificate = { public_id: 'placeholder_customer', secure_url: '/documents/customer-certificate.pdf', bytes: 0 };
      sellerCertificate = { public_id: 'placeholder_seller', secure_url: '/documents/seller-certificate.pdf', bytes: 0 };
      finalCertificate = { public_id: 'placeholder_final', secure_url: '/documents/final-certificate.pdf', bytes: 0 };
    }

    this.customerCertificate = {
      public_id: customerCertificate.public_id,
      url: customerCertificate.secure_url,
      filename: `customer_certificate_${this._id}.pdf`,
      bytes: customerCertificate.bytes,
      generatedAt: new Date()
    };

    this.sellerCertificate = {
      public_id: sellerCertificate.public_id,
      url: sellerCertificate.secure_url,
      filename: `seller_certificate_${this._id}.pdf`,
      bytes: sellerCertificate.bytes,
      generatedAt: new Date()
    };

    this.finalCertificate = {
      public_id: finalCertificate.public_id,
      url: finalCertificate.secure_url,
      filename: `final_certificate_${this._id}.pdf`,
      bytes: finalCertificate.bytes,
      generatedAt: new Date()
    };

    this.status = 'completed';
    this.currentStep = 4;
    this.adminApproved = true;
    this.adminApprovedBy = adminId;
    this.adminApprovedAt = new Date();
    this.adminNotes = notes;
    this.currentRejection = undefined;
    
    return this.save();
  } catch (error) {
    console.error('Error in approveByAdmin:', error);
    throw error;
  }
};

// When can parties upload (used if you want)
contractSchema.methods.canCustomerUpload = function() {
  if (this.status === 'pending-customer') return true;
  if (this.status === 'correcting' && this.currentRejection) {
    return (
      this.currentRejection.partyRequired === 'customer' ||
      this.currentRejection.partyRequired === 'both'
    );
  }
  return false;
};

contractSchema.methods.canSellerUpload = function() {
  if (this.status === 'pending-seller') {
    // initial flow: need customer file first
    return !!(this.customerSignedContract && this.customerSignedContract.url);
  }
  if (this.status === 'correcting' && this.currentRejection) {
    // in correction flow, seller can upload even if customer hasn't yet,
    // when admin selected 'seller' or 'both'
    return (
      this.currentRejection.partyRequired === 'seller' ||
      this.currentRejection.partyRequired === 'both'
    );
  }
  return false;
};

// For completeness – now consistent with direct resolveRejection logic
contractSchema.methods.completeCustomerStep = async function() {
  if (!this.customerSignedContract || !this.customerSignedContract.url) return this;

  if (this.status === 'correcting' && this.currentRejection) {
    this.currentRejection.customerCorrected = true;
    this.currentRejection.customerCorrectedAt = new Date();

    const party = this.currentRejection.partyRequired;

    if (party === 'customer') {
      await this.resolveRejection();
    } else if (party === 'both') {
      if (this.currentRejection.sellerCorrected) {
        await this.resolveRejection();
      } else {
        this.status = 'correcting';
        this.currentStep = 3;
        await this.save();
      }
    }
  } else {
    this.status = 'pending-seller';
    this.currentStep = 2;
    await this.save();
  }

  return this;
};

contractSchema.methods.completeSellerStep = async function() {
  if (!this.sellerSignedContract || !this.sellerSignedContract.url) return this;

  if (this.status === 'correcting' && this.currentRejection) {
    this.currentRejection.sellerCorrected = true;
    this.currentRejection.sellerCorrectedAt = new Date();

    const party = this.currentRejection.partyRequired;

    if (party === 'seller') {
      await this.resolveRejection();
    } else if (party === 'both') {
      if (this.currentRejection.customerCorrected) {
        await this.resolveRejection();
      } else {
        this.status = 'correcting';
        this.currentStep = 3;
        await this.save();
      }
    }
  } else {
    this.status = 'pending-admin';
    this.currentStep = 3;
    await this.save();
  }

  return this;
};

contractSchema.methods.getCurrentStep = function() {
  if (this.status === 'pending-customer') return 1;
  if (this.status === 'pending-seller') return 2;
  if (this.status === 'pending-admin' || this.status === 'correcting') return 3;
  if (this.status === 'completed') return 4;
  return 1;
};

// Static method to create contract from bid
contractSchema.statics.createFromBid = async function(bid) {
  const Contract = mongoose.model('Contract');
  
  const contract = new Contract({
    bid: bid._id,
    project: bid.project,
    customer: bid.customer,
    seller: bid.seller,
    contractValue: bid.amount,
    status: 'pending-customer',
    currentStep: 1
  });
  
  await contract.save();
  
  bid.contractCreated = true;
  await bid.save();
  
  return contract;
};

// Indexes
contractSchema.index({ bid: 1 });
contractSchema.index({ status: 1 });
contractSchema.index({ 'currentRejection.deadline': 1 });
contractSchema.index({ customer: 1, status: 1 });
contractSchema.index({ seller: 1, status: 1 });

module.exports = mongoose.model('Contract', contractSchema);
