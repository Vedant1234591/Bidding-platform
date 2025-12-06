const mongoose = require('mongoose');

const inspectorSchema = new mongoose.Schema({
    // Profile Information
    profileImage: {
        type: String,
        default: '/images/default-avatar.png'
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        enum: ['Company', 'Individual Engineer'],
        required: true
    },
    
    // Company Information
    companyName: {
        type: String,
        trim: true
    },
    companyRegNo: {
        type: String,
        trim: true
    },
    companyLogo: {
        type: String
    },
    yearEstablished: {
        type: Number
    },
    companyStrength: {
        type: Number
    },
    
    // Personal Information
    title: {
        type: String,
        enum: ['Mr.', 'Ms.', 'Mrs.', 'Dr.', 'Prof.', 'Er.'],
        default: 'Mr.'
    },
    email: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        lowercase: true
    },
    phone: {
        type: String,
        required: true,
        trim: true
    },
    alternatePhone: {
        type: String,
        trim: true
    },
    whatsappNumber: {
        type: String,
        trim: true
    },
    
    // Educational Details
    qualification: {
        type: String,
        trim: true
    },
    university: {
        type: String,
        trim: true
    },
    yearOfPassing: {
        type: Number
    },
    additionalQualifications: [{
        type: String,
        trim: true
    }],
    
    // Professional Information
    experience: {
        type: Number,
        min: 0
    },
    specialization: [{
        type: String,
        trim: true
    }],
    areasOfExpertise: [{
        type: String,
        trim: true
    }],
    projectsCompleted: {
        type: Number,
        default: 0
    },
    
    // Address Information
    officeAddress: {
        type: String,
        required: true,
        trim: true
    },
    correspondenceAddress: {
        type: String,
        trim: true
    },
    pincode: {
        type: String,
        required: true,
        trim: true
    },
    city: {
        type: String,
        required: true,
        trim: true
    },
    district: {
        type: String,
        required: true,
        trim: true
    },
    state: {
        type: String,
        required: true,
        trim: true
    },
    country: {
        type: String,
        default: 'India'
    },
    
    // Licensing and Registration
    licenseNo: {
        type: String,
        trim: true
    },
    licenseAuthority: {
        type: String,
        trim: true
    },
    licenseValidUpto: {
        type: Date
    },
    registrationNo: {
        type: String,
        trim: true
    },
    registrationCouncil: {
        type: String,
        trim: true
    },
    membershipNo: {
        type: String,
        trim: true
    },
    professionalBody: {
        type: String,
        trim: true
    },
    
    // Certifications
    certifications: [{
        type: String,
        trim: true
    }],
    certificationsValidUpto: {
        type: Date
    },
    
    // Insurance Details
    hasInsurance: {
        type: Boolean,
        default: false
    },
    insuranceCompany: {
        type: String,
        trim: true
    },
    insurancePolicyNo: {
        type: String,
        trim: true
    },
    insuranceValidUpto: {
        type: Date
    },
    insuranceAmount: {
        type: Number
    },
    
    // Equipment and Resources
    equipmentAvailable: [{
        type: String,
        trim: true
    }],
    hasTestingLab: {
        type: Boolean,
        default: false
    },
    labAccreditation: {
        type: String,
        trim: true
    },
    vehiclesAvailable: {
        type: Number,
        default: 0
    },
    
    // References
    references: [{
        name: String,
        company: String,
        phone: String,
        email: String
    }],
    
    // Financial Information
    bankName: {
        type: String,
        trim: true
    },
    accountNumber: {
        type: String,
        trim: true
    },
    ifscCode: {
        type: String,
        trim: true
    },
    gstNo: {
        type: String,
        trim: true
    },
    panNo: {
        type: String,
        trim: true
    },
    
    // Online Presence
    website: {
        type: String,
        trim: true
    },
    linkedinProfile: {
        type: String,
        trim: true
    },
    socialMediaLinks: [{
        platform: String,
        url: String
    }],
    
    // Service Information
    serviceArea: [{
        type: String,
        trim: true
    }],
    preferredProjectType: [{
        type: String,
        trim: true
    }],
    hourlyRate: {
        type: Number
    },
    dailyRate: {
        type: Number
    },
    projectRate: {
        type: Number
    },
    
    // Documents (URLs to uploaded documents)
    documents: {
        resume: String,
        degreeCertificate: String,
        licenseCopy: String,
        insuranceCopy: String,
        panCard: String,
        gstCertificate: String,
        companyRegistration: String,
        otherDocuments: [String]
    },
    
    // Status and Ratings
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Suspended', 'Verified'],
        default: 'Active'
    },
    rating: {
        type: Number,
        min: 0,
        max: 5,
        default: 0
    },
    totalReviews: {
        type: Number,
        default: 0
    },
    
    // Audit Trail
    createdBy: {
        type: String,
        default: 'Admin'
    },
    updatedBy: {
        type: String,
        default: 'Admin'
    },
    
    // Timestamps
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    },
    lastActive: {
        type: Date,
        default: Date.now
    },
    
    // Additional Information
    description: {
        type: String,
        trim: true
    },
    notes: {
        type: String,
        trim: true
    },
    termsAccepted: {
        type: Boolean,
        default: false
    }
});

// Update the updatedAt timestamp before saving
inspectorSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

// Virtual for full address
inspectorSchema.virtual('fullAddress').get(function() {
    return `${this.officeAddress}, ${this.city}, ${this.district}, ${this.state} - ${this.pincode}`;
});

// Virtual for experience range
inspectorSchema.virtual('experienceLevel').get(function() {
    if (this.experience < 5) return 'Junior';
    if (this.experience < 10) return 'Mid-Level';
    if (this.experience < 20) return 'Senior';
    return 'Expert';
});

module.exports = mongoose.model('Inspector', inspectorSchema);