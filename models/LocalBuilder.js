const mongoose = require('mongoose');

const localBuilderSchema = new mongoose.Schema({
    // Profile Information
    profileImage: {
        type: String,
        default: '/images/builder-default.png'
    },
    businessName: {
        type: String,
        required: true,
        trim: true
    },
    ownerName: {
        type: String,
        required: true,
        trim: true
    },
    
    // Role & Expertise
    role: {
        type: String,
        enum: ['Labor Contractor', 'Equipment Rental', 'Transport Contractor', 'Documentation Specialist', 'Government Liaison', 'Full-service Coordinator'],
        required: true
    },
    
    // Contact Information
    contactPerson: {
        type: String,
        required: true,
        trim: true
    },
    designation: {
        type: String,
        trim: true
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
    
    // Business Information
    yearsOfOperation: {
        type: Number,
        min: 0
    },
    gstNo: {
        type: String,
        trim: true
    },
    panNo: {
        type: String,
        trim: true
    },
    
    // ========== SERVICES PROVIDED ==========
    
    // 1. LABOR FORCE (Detailed breakdown)
    laborForce: {
        available: {
            type: Boolean,
            default: false
        },
        types: [{
            category: String, // Mason, Carpenter, Electrician, Plumber, Painter, Helper, Supervisor
            count: Number,
            dailyRate: Number,
            experience: String // Beginner/Intermediate/Expert
        }],
        totalWorkers: {
            type: Number,
            default: 0
        }
    },
    
    // 2. TRANSPORTATION SERVICES
    transportation: {
        available: {
            type: Boolean,
            default: false
        },
        vehicles: [{
            type: String, // Truck, Tipper, Pickup, Tempo, Crane Truck, Mixer Truck
            count: Number,
            capacity: String, // 10-ton, 20-ton, etc.
            dailyRental: Number,
            operatorIncluded: Boolean
        }],
        materialHandling: [String] // Sand, Gravel, Cement, Steel, Bricks, etc.
    },
    
    // 3. EQUIPMENT & MACHINERY RENTAL
    equipmentRental: {
        available: {
            type: Boolean,
            default: false
        },
        categories: [{
            category: String, // Excavation, Concrete, Lifting, Compaction, etc.
            items: [{
                name: String, // JCB, Excavator, Crane, Concrete Mixer, Vibrator, etc.
                count: Number,
                hourlyRate: Number,
                dailyRate: Number,
                operatorProvided: Boolean
            }]
        }]
    },
    
    // 4. GOVERNMENT LIAISON & DOCUMENTATION
    governmentLiaison: {
        available: {
            type: Boolean,
            default: false
        },
        services: [{
            type: String,
            enum: [
                'Building Permit',
                'Municipal Approval',
                'Fire NOC',
                'Pollution Control',
                'Water Connection',
                'Electricity Connection',
                'Sewage Connection',
                'Structural Stability Certificate',
                'Completion Certificate',
                'Occupancy Certificate'
            ]
        }],
        municipalitiesCovered: [String],
        typicalTimeframe: String, // 15 days, 1 month, etc.
        successRate: Number, // Percentage
        charges: {
            type: String // Fixed/Percentage/Negotiable
        }
    },
    
    // 5. CONTRACT & AGREEMENT SERVICES
    contractServices: {
        available: {
            type: Boolean,
            default: false
        },
        documentTypes: [{
            type: String,
            enum: [
                'Work Contract',
                'Labor Agreement',
                'Material Supply Contract',
                'Equipment Rental Agreement',
                'Sub-contractor Agreement',
                'Payment Terms Agreement',
                'Quality Assurance Agreement',
                'Safety Compliance Agreement'
            ]
        }],
        lawyerOnRetainer: Boolean,
        documentPreparationFee: Number
    },
    
    // 6. LOCAL MATERIAL PROCUREMENT
    materialProcurement: {
        available: {
            type: Boolean,
            default: false
        },
        materials: [{
            type: String,
            enum: [
                'Cement',
                'Steel/Rebar',
                'Bricks/Blocks',
                'Sand',
                'Aggregate',
                'Tiles',
                'Paint',
                'Electrical Items',
                'Plumbing Items',
                'Wood/Timber',
                'Glass',
                'Sanitary Ware'
            ]
        }],
        supplierNetworkSize: Number,
        discountAvailable: Boolean,
        deliveryArrangement: Boolean
    },
    
    // 7. WASTE MANAGEMENT & SITE CLEARANCE
    wasteManagement: {
        available: {
            type: Boolean,
            default: false
        },
        services: [{
            type: String,
            enum: [
                'Construction Debris Removal',
                'Dumping Ground Access',
                'Recycling Services',
                'Site Cleaning',
                'Waste Disposal Permits'
            ]
        }],
        vehiclesForDebris: Number,
        dailyCapacity: String // cubic meters/tonnes
    },
    
    // 8. SECURITY & SITE SUPERVISION
    siteServices: {
        available: {
            type: Boolean,
            default: false
        },
        services: [{
            type: String,
            enum: [
                '24/7 Security Guard',
                'Site Supervisor',
                'Quality Checker',
                'Safety Officer',
                'Progress Photographer',
                'Daily Reporting'
            ]
        }],
        staffAvailable: Number,
        reportingFormat: String // Daily/Weekly/Monthly
    },
    
    // ========== OPERATIONAL DETAILS ==========
    
    // Area of Operation
    operationalArea: {
        cities: [String],
        districts: [String],
        radius: String // 50km radius, etc.
    },
    
    // Address Information
    officeAddress: {
        type: String,
        required: true,
        trim: true
    },
    storageYardAddress: {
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
    
    // ========== GOVERNMENT CONNECTIONS ==========
    
    governmentContacts: {
        municipalityContacts: [{
            department: String,
            contactPerson: String,
            position: String,
            phone: String
        }],
        localPoliceStation: String,
        fireStationContact: String,
        laborDepartmentContact: String
    },
    
    // ========== FINANCIAL INFORMATION ==========
    
    paymentTerms: {
        advancePercentage: Number,
        milestonePayments: Boolean,
        creditPeriod: Number, // days
        paymentMethods: [String] // Cash, Cheque, Bank Transfer, UPI
    },
    
    // ========== CERTIFICATIONS & INSURANCE ==========
    
    certifications: [{
        type: String,
        enum: [
            'MSME Registered',
            'GST Registered',
            'Labor License',
            'Police Verification',
            'Bank Verified',
            'Chamber of Commerce Member'
        ]
    }],
    
    insurance: {
        hasInsurance: Boolean,
        types: [String], // Worker Compensation, Equipment Insurance, Third Party
        insuranceCompany: String,
        policyNo: String,
        validUpto: Date
    },
    
    // ========== REFERENCES & PAST PROJECTS ==========
    
    pastProjects: [{
        clientName: String,
        projectType: String,
        servicesProvided: [String],
        duration: String,
        value: Number,
        clientContact: String,
        rating: Number
    }],
    
    // ========== DOCUMENTS ==========
    
    documents: {
        registrationProof: String,
        panCard: String,
        gstCertificate: String,
        bankProof: String,
        policeVerification: String,
        pastWorkPhotos: [String],
        agreementsTemplates: [String]
    },
    
    // ========== STATUS & RATINGS ==========
    
    status: {
        type: String,
        enum: ['Active', 'Inactive', 'Verified', 'Blacklisted'],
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
    responseTime: String, // Hours
    
    // ========== ADDITIONAL INFORMATION ==========
    
    description: {
        type: String,
        trim: true
    },
    
    availability: {
        type: String,
        enum: ['Immediately Available', 'Available in 1 week', 'Available in 2 weeks', 'Currently Booked'],
        default: 'Immediately Available'
    },
    
    languagesSpoken: [String],
    
    // ========== AUDIT TRAIL ==========
    
    createdBy: {
        type: String,
        default: 'Admin'
    },
    updatedBy: {
        type: String,
        default: 'Admin'
    },
    
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Update the updatedAt timestamp before saving
localBuilderSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

// Virtual for full address
localBuilderSchema.virtual('fullAddress').get(function() {
    return `${this.officeAddress}, ${this.city}, ${this.district}, ${this.state} - ${this.pincode}`;
});

// Virtual for total services count
localBuilderSchema.virtual('totalServices').get(function() {
    let count = 0;
    if (this.laborForce.available) count++;
    if (this.transportation.available) count++;
    if (this.equipmentRental.available) count++;
    if (this.governmentLiaison.available) count++;
    if (this.contractServices.available) count++;
    if (this.materialProcurement.available) count++;
    if (this.wasteManagement.available) count++;
    if (this.siteServices.available) count++;
    return count;
});

module.exports = mongoose.model('LocalBuilder', localBuilderSchema);