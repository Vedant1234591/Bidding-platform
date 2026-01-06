const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  // Admin Verification Fields
  adminStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'defected'],
    default: 'pending'
  },
  adminRemarks: String,
  adminVerifiedAt: Date,
  adminVerifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  // Bidding Round Fields - ENHANCED FOR 2-ROUND SYSTEM
  biddingRounds: {
    round1: {
      startDate: Date,
      endDate: Date,
      status: {
        type: String,
        enum: ['pending', 'active', 'completed'],
        default: 'pending'
      },
      autoSelectionCompleted: {
        type: Boolean,
        default: false
      }
    },
    round2: {
      startDate: Date,
      endDate: Date,
      status: {
        type: String,
        enum: ['pending', 'active', 'completed'],
        default: 'pending'
      },
      selectedBids: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bid'
      }],
      winnerSelected: {
        type: Boolean,
        default: false
      }
    },
    currentRound: {
      type: Number,
      enum: [1, 1.5, 2,3],
      default: 1
    },
    selectionDeadline: Date, // 24 hours for customer to select top 3
    round1Completed: { type: Boolean, default: false },
    round2Completed: { type: Boolean, default: false }
  },

  // Round 1 Selection Management - ENHANCED
  round1Selections: {
    top3: [{
      bid: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bid'
      },
      seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      selectedAt: {
        type: Date,
        default: Date.now
      },
      selectedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      status: {
        type: String,
        enum: ['selected', 'defected', 'resubmitted', 'replaced'],
        default: 'selected'
      },
      defectRemarks: String,
      defectCount: {
        type: Number,
        default: 0
      },
      defectHistory: [{
        remarks: String,
        defectedAt: Date,
        resubmittedAt: Date
      }],
      lastDefectedAt: Date,
      resubmissionDeadline: Date
    }],
    waitingQueue: [{
      bid: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bid'
      },
      seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      position: Number,
      originalAmount: Number,
      addedToQueueAt: {
        type: Date,
        default: Date.now
      },
      promotedAt: Date
    }],
    maxQueueSize: {
      type: Number,
      default: 7
    },
    queuePositionCounter: {
      type: Number,
      default: 4
    },
     promotions: [{
      defectedBid: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bid'
      },
      promotedBid: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bid'
      },
      promotedSeller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      promotedAt: Date,
      noticeSent: {
        type: Boolean,
        default: false
      }
    }]
 },
  // Final Round Winner
  finalWinner: {
    bid: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bid'
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    selectedAt: Date,
    winningAmount: Number,
    round: {
      type: Number,
      default: 2
    }
  },

  // EXISTING FIELDS (keeping all your existing fields)
  title: {
    type: String,
    required: [true, 'Project title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Project description is required'],
    trim: true
  },
  category: {
    type: String,
    enum: ['electrification', 'architecture', 'interior-design', 'general-construction'],
    required: [true, 'Project category is required']
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    address: { type: String, required: [true, 'Address is required'] },
    city: { type: String, required: [true, 'City is required'] },
    state: { type: String, required: [true, 'State is required'] },
    zipCode: { type: String, required: [true, 'ZIP code is required'] },
    coordinates: {
      lat: Number,
      lng: Number
    }
  },
  contact: {
    phone: { type: String, required: [true, 'Contact phone is required'] },
    email: String
  },
  timeline: {
    startDate: { type: Date, required: [true, 'Start date is required'] },
    endDate: { 
      type: Date, 
      required: [true, 'End date is required']
    },
    duration: Number
  },
  requirements: {
    type: String,
    required: [true, 'Project requirements are required']
  },
  specifications: {
    type: Map,
    of: String,
    default: new Map()
  },
  images: [{
    public_id: { type: String, required: true },
    url: { type: String, required: true },
    filename: String,
    format: String,
    bytes: Number,
    width: Number,
    height: Number,
    createdAt: { type: Date, default: Date.now }
  }],
  documents: [{
    public_id: { type: String, required: true },
    url: { type: String, required: true },
    filename: String,
    format: String,
    bytes: Number,
    originalName: String,
    uploadedAt: { type: Date, default: Date.now }
  }],
  status: {
    type: String,
    enum: ['awarded','active','drafted', 'submitted', 'approved', 'rejected','failed', 'defected', 'completed', 'cancelled','pending','in-progress'],
    default: 'drafted'
  },
  bidSettings: {
    startingBid: { 
      type: Number, 
      required: [true, 'Starting bid amount is required'],
      min: [0, 'Starting bid must be positive']
    },
    bidEndDate: { 
      type: Date, 
      required: [true, 'Bid end date is required']
    },
    isActive: { type: Boolean, default: false },
    autoSelectWinner: { type: Boolean, default: true },
    maxBidsPerRound: {
      type: Number,
      default: 10
    }
  },
  bids: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bid'
  }],
  selectedBid: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bid'
  },
  featuredImage: {
    public_id: String,
    url: String
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  viewCount: { type: Number, default: 0 },
  biddingCompleted: { type: Boolean, default: false },
  winnerSelectedAt: Date,
  contractGenerated: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
  completedAt: Date,
  isArchived: { type: Boolean, default: false },
  archivedAt: Date
});
// Pre-save middleware
projectSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Calculate duration in days
  if (this.timeline.startDate && this.timeline.endDate) {
    const durationMs = this.timeline.endDate - this.timeline.startDate;
    this.timeline.duration = Math.ceil(durationMs / (1000 * 60 * 60* 24));
  }
  
  // Set featured image if not set and images exist
  if (!this.featuredImage?.url && this.images.length > 0) {
    this.featuredImage = {
      public_id: this.images[0].public_id,
      url: this.images[0].url
    };
  }
  
  // Handle admin status changes
  if (this.adminStatus === 'approved' && this.status === 'pending') {
    this.status = 'active';
    this.bidSettings.isActive = true;
    this.isPublic = true;
    
    // Start Round 1 bidding
    if (!this.biddingRounds.round1.startDate) {
      this.biddingRounds.round1.startDate = new Date();
      this.biddingRounds.round1.endDate = this.bidSettings.bidEndDate;
      this.biddingRounds.round1.status = 'active';
      this.biddingRounds.currentRound = 1;
    }
  }
  
  // Handle rejected/defected status
  if (this.adminStatus === 'rejected') {
    this.status = 'defected';
    this.bidSettings.isActive = false;
    this.isPublic = false;
  }
  
  next();
});
projectSchema.methods.completeRound1 = async function() {
  const Bid = mongoose.model('Bid');
  
  try {
    console.log('🔄 Starting Round 1 completion for project:', this._id);
    
    // Get all eligible bids for Round 1 - FIXED QUERY
    const eligibleBids = await Bid.find({
      project: this._id,
      $or: [
        { round: 1 },
        { round: { $exists: false } }
      ],
      status: { $in: ['submitted', 'selected'] },
      'agreementResponses.submitted': true
    })
    .sort({ amount: 1 }) // Sort by lowest amount first
    .populate('seller');
    
    console.log(`📊 Found ${eligibleBids.length} eligible bids for Round 1`);
    
    // Log bid details for debugging
    eligibleBids.forEach((bid, index) => {
      console.log(`Bid ${index + 1}:`, {
        id: bid._id,
        amount: bid.amount,
        status: bid.status,
        selectionStatus: bid.selectionStatus,
        round: bid.round,
        seller: bid.seller?.name
      });
    });

    if (eligibleBids.length === 0) {
      console.log('❌ No eligible bids found for Round 1');
      this.biddingRounds.round1.status = 'completed';
      this.biddingRounds.round1Completed = true;
      this.biddingRounds.currentRound = 1.5;
      this.status = 'failed';
      await this.save();
      console.log('✅ Project marked as failed due to no bids');
      return this;
    }
    
     // Take top 10 for selection (top 3 + waiting queue 7)
    const topBids = eligibleBids.slice(0, Math.min(10, eligibleBids.length));
    console.log(`🎯 Selected ${topBids.length} bids for Round 1 processing`);
    
    // Update project status
    this.biddingRounds.round1.status = 'completed';
    this.biddingRounds.round1Completed = true;
    this.biddingRounds.currentRound = 1.5; // Selection phase
    // this.biddingRounds.selectionDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    this.biddingRounds.selectionDeadline = this.timeline.endDate
    // Clear existing selections
    this.round1Selections.top3 = [];
    this.round1Selections.waitingQueue = [];
    
    // Select top 3 for immediate customer review
    const top3Count = Math.min(3, topBids.length);
    const top3Bids = topBids.slice(0, top3Count);
    
    console.log(`🥇 Selecting ${top3Count} bids for top 3`);
    
    for (let i = 0; i < top3Bids.length; i++) {
      const bid = top3Bids[i];
      this.round1Selections.top3.push({
        bid: bid._id,
        seller: bid.seller._id,
        selectedAt: new Date(),
        selectedBy: this.customer,
        status: 'selected',
        defectCount: 0
      });
      
      // Update bid status to selected-round1
      bid.selectionStatus = 'selected-round1';
      bid.status = 'selected';
      bid.isActiveInRound = true;
      bid.round = 1;
      await bid.save();
  
      console.log(`✅ Added bid ${bid._id} to top 3`);
    }
    
    // Add next 7 bids to waiting queue (positions 4-10)
    const waitingBids = topBids.slice(top3Count);
    console.log(`⏳ Adding ${waitingBids.length} bids to waiting queue`);
    
    for (let i = 0; i < waitingBids.length; i++) {
      const bid = waitingBids[i];
      this.round1Selections.waitingQueue.push({
        bid: bid._id,
        seller: bid.seller._id,
        position: i + top3Count + 1,
        originalAmount: bid.amount,
        addedToQueueAt: new Date()
      });
      
      // Update bid status to waiting-queue
      bid.selectionStatus = 'waiting-queue';
      bid.isInWaitingQueue = true;
      bid.queuePosition = i + top3Count + 1;
      bid.round = 1;
      await bid.save();
      
      console.log(`✅ Added bid ${bid._id} to waiting queue at position ${i + top3Count + 1}`);
    }
    
    // Mark remaining bids as lost (outside top 10)
    const remainingBids = eligibleBids.slice(topBids.length);
    if (remainingBids.length > 0) {
      console.log(`❌ Marking ${remainingBids.length} bids as lost`);
      
      for (const bid of remainingBids) {
        bid.selectionStatus = 'lost';
        bid.status = 'lost';
        bid.isActiveInRound = false;
        await bid.save();
      }
    }
    
    this.round1Selections.autoSelectionCompleted = true;
    await this.save();
    
    console.log('✅ Round 1 completion successful');
    return this;
    
  } catch (error) {
    console.error('❌ Error in completeRound1:', error);
    this.status = 'failed';
    await this.save();
    throw error;
  }
};


// Method to promote from waiting queue when a spot opens
// RETURNS: { promotedBidId: string | null }
// ------------------------ promoteFromWaitingQueue ------------------------
projectSchema.methods.promoteFromWaitingQueue = async function() {
  const Bid = mongoose.model('Bid');
  
  if (!this.round1Selections) this.round1Selections = {};
  if (!Array.isArray(this.round1Selections.top3)) this.round1Selections.top3 = [];
  if (!Array.isArray(this.round1Selections.waitingQueue)) this.round1Selections.waitingQueue = [];

  // Count active top3
  const activeTop3Count = (this.round1Selections.top3 || []).filter(s =>
    s.status === 'selected' || s.status === 'resubmitted'
  ).length;

  if (activeTop3Count < 3 && this.round1Selections.waitingQueue.length > 0) {
    const nextInQueue = this.round1Selections.waitingQueue.shift();

    const promotedBidId = nextInQueue.bid ? 
      (nextInQueue.bid._id ? String(nextInQueue.bid._id) : String(nextInQueue.bid)) : 
      null;
    
    const promotedSellerId = nextInQueue.seller ? 
      (nextInQueue.seller._id ? String(nextInQueue.seller._id) : String(nextInQueue.seller)) : 
      null;

    console.log(`⬆️ Promoting bid ${promotedBidId} to top 3`);

    // Add to top3
    this.round1Selections.top3.push({
      bid: promotedBidId,
      seller: promotedSellerId,
      selectedAt: new Date(),
      selectedBy: this.customer || null,
      status: 'selected',
      defectCount: 0
    });

    // Update waiting queue positions
    this.round1Selections.waitingQueue.forEach((item, index) => {
      item.position = index + 4;
    });

    // Update promoted bid document
    if (promotedBidId) {
      const promotedBid = await Bid.findById(promotedBidId);
      if (promotedBid) {
        promotedBid.selectionStatus = 'selected-round1';
        promotedBid.status = 'selected';
        promotedBid.isInWaitingQueue = false;
        promotedBid.queuePosition = null;
        promotedBid.isActiveInRound = true;
        await promotedBid.save();
      }
    }

    await this.save();
    
    return {
      promoted: true,
      promotedBidId: promotedBidId,
      promotedSellerId: promotedSellerId
    };
  }

  return {
    promoted: false,
    promotedBidId: null,
    promotedSellerId: null
  };
};

// Add this method to handle automatic project processing
projectSchema.statics.autoProcessProjects = async function() {
  try {
    console.log('🔄 Auto-processing projects...');
    const statusAutomation = require('../services/statusAutomation');
    return await statusAutomation.updateAllProjectStatuses();
  } catch (error) {
    console.error('❌ Auto-process projects error:', error);
    throw error;
  }
};
// Method to handle resubmission of defected bid - FINAL RECOMMENDED VERSION
projectSchema.methods.handleResubmission = async function (bidId, updatedData = {}) {
  const Model = this.constructor;

  if (!this.round1Selections) this.round1Selections = {};
  if (!Array.isArray(this.round1Selections.top3)) this.round1Selections.top3 = [];

  const selection = this.round1Selections.top3.find(
    (s) => s.bid && s.bid.toString() === bidId.toString()
  );

  if (!selection) {
    console.warn(`⚠️ handleResubmission: Bid ${bidId} not found in round1Selections.top3 for project ${this._id}. Skipping top3 update.`);
    // Save project only (no throw). Bid already updated by bid.resubmitAfterDefect.
    try {
      await this.save();
    } catch (err) {
      if (err.name === "VersionError") {
        console.warn(`⚠️ Project.save() VersionError in handleResubmission for project ${this._id}: ${err.message}. Using updateOne fallback.`);
        await Model.updateOne({ _id: this._id }, { $set: { round1Selections: this.round1Selections } });
      } else {
        console.error(`❌ Error saving project ${this._id} in handleResubmission:`, err);
        throw err;
      }
    }
    return this;
  }

  // Restore selection to selected state (project-side)
  selection.status = "selected";
  selection.resubmissionDeadline = null;

  // Close last defect history entry (project-side) if exists
  if (Array.isArray(selection.defectHistory) && selection.defectHistory.length > 0) {
    const last = selection.defectHistory[selection.defectHistory.length - 1];
    if (last && !last.resubmittedAt) last.resubmittedAt = new Date();
  }

  // Save project with fallback
  try {
    await this.save();
  } catch (err) {
    if (err.name === "VersionError") {
      console.warn(`⚠️ Project.save() VersionError in handleResubmission for project ${this._id}: ${err.message}. Using updateOne fallback.`);
      await Model.updateOne({ _id: this._id }, { $set: { round1Selections: this.round1Selections } });
    } else {
      console.error(`❌ Error saving project ${this._id} in handleResubmission:`, err);
      throw err;
    }
  }

  console.log(`✅ handleResubmission: Bid ${bidId} re-marked as selected on project ${this._id}`);
  return this;
};

// models/Project.js
// Paste inside your projectSchema methods area

// Method to mark a bid as defected - robust version
// Method to mark a bid as defected - robust version
// Method to mark a bid as defected - robust version
// models/Project.js
// Method to mark a bid as defected - CORRECTED VERSION
// ------------------------ defectBid (robust, snapshots promotedAtDefect) ------------------------
// ------------------------ defectBid (fixed, with reliable promotion snapshot) ------------------------
projectSchema.methods.defectBid = async function (bidId, remarks, customerId) {
  const Bid = mongoose.model("Bid");

  console.log(`🔄 defectBid called for bid ${bidId} at ${new Date().toISOString()}`);

  // Initialize if needed
  if (!this.round1Selections) this.round1Selections = {};
  if (!Array.isArray(this.round1Selections.top3)) this.round1Selections.top3 = [];
  if (!Array.isArray(this.round1Selections.waitingQueue)) this.round1Selections.waitingQueue = [];
  if (!Array.isArray(this.round1Selections.promotions)) this.round1Selections.promotions = [];

  // Find the selection in top3
  const selectionIndex = this.round1Selections.top3.findIndex(s => {
    const sid = s && s.bid ? (s.bid._id ? String(s.bid._id) : String(s.bid)) : null;
    return sid && String(sid) === String(bidId);
  });

  if (selectionIndex === -1) {
    throw new Error(`Bid ${bidId} not found in top3 for project ${this._id}`);
  }

  const selection = this.round1Selections.top3[selectionIndex];

  // Mark selection defected
  selection.status = "defected";
  selection.defectRemarks = remarks || "";
  selection.defectCount = (selection.defectCount || 0) + 1;
  selection.lastDefectedAt = new Date();
selection.resubmissionDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000); // 3 minutes

  if (!Array.isArray(selection.defectHistory)) selection.defectHistory = [];
  selection.defectHistory.push({
    remarks: remarks || "",
    defectedAt: new Date(),
    resubmittedAt: null,
    by: customerId || null,
  });

  // Immediately promote from waiting queue
  const promotionResult = await this.promoteFromWaitingQueue();
  
  // Create promotion record
  const promotionRecord = {
    defectedBid: bidId,
    promotedBid: promotionResult.promotedBidId || null,
    promotedSellerId: promotionResult.promotedSellerId || null,
    promotedAt: new Date(),
    noticeSent: false, // Promotion notice NOT sent yet
    lostNoticeSent: false // Lost notice for defected seller NOT sent yet
  };

  this.round1Selections.promotions.push(promotionRecord);
  
  console.log(`📌 Promotion record created for defected bid ${bidId}`);

  // Update Bid document defect state
  const bid = await Bid.findById(bidId);
  if (bid) {
    bid.agreementResponses = bid.agreementResponses || {};
    if (!Array.isArray(bid.agreementResponses.defectHistory)) {
      bid.agreementResponses.defectHistory = [];
    }
    
    bid.agreementResponses.defectHistory.push({
      remarks: remarks || "",
      defectedAt: new Date(),
      resubmittedAt: null,
      adminId: customerId || null,
    });

    bid.agreementResponses.status = "defected";
    bid.agreementResponses.adminRemarks = remarks || "";
    bid.agreementResponses.defectCount = (bid.agreementResponses.defectCount || 0) + 1;
    bid.selectionStatus = "defected";
    bid.status = "defected";
    bid.resubmissionDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await bid.save();
  }

  // Save project
  await this.save();
  
  console.log(`✅ Bid ${bidId} marked as defected.`);
  
  return {
    success: true,
    defectedBidId: bidId,
    promotionResult: promotionResult
  };
};


// models/Project.js
// models/Project.js
// State-only: handleExpiredResubmissions (DO NOT send promotion notices/emails here)
projectSchema.methods.handleExpiredResubmissions = async function () {
  const Bid = mongoose.model('Bid');

  try {
    console.log(`🔍 Project.handleExpiredResubmissions for ${this._id}`);

    // Find expired defected bids
    const expiredBids = await Bid.find({
      project: this._id,
      selectionStatus: 'defected',
      resubmissionDeadline: { $lte: new Date() }
    });

    console.log(`⏰ Found ${expiredBids.length} expired defected bids`);

    const results = [];

    for (const bid of expiredBids) {
      try {
        // Mark bid as lost
        const result = await bid.autoMarkAsLostIfExpired();
        results.push({
          bidId: bid._id,
          promoted: result.promoted,
          promotedBidId: result.promotedBidId
        });
        
        console.log(`✅ Marked bid ${bid._id} as lost`);
      } catch (innerErr) {
        console.error(`❌ Error processing expired bid ${bid._id}:`, innerErr);
      }
    }

    // Save project
    await this.save();
    
    console.log(`✅ Project ${this._id} handled expired resubmissions`);
    
    return results;

  } catch (err) {
    console.error('❌ Project.handleExpiredResubmissions error:', err);
    throw err;
  }
};




// projectSchema.methods.selectTop3ForRound2 = async function (selectedBidIds) {
//   const Bid = mongoose.model('Bid');
  
//   if (!selectedBidIds || !Array.isArray(selectedBidIds) || selectedBidIds.length !== 3) {
//     throw new Error('Exactly 3 bids must be selected for Round 2');
//   }

//   // Validate that all selected bids are in top3
//   const validSelections = this.round1Selections.top3.filter(
//     s =>
//       selectedBidIds.includes(s.bid.toString()) &&
//       (s.status === 'selected' || s.status === 'resubmitted')
//   );

//   if (validSelections.length !== 3) {
//     throw new Error('Invalid bid selection for Round 2');
//   }

//   console.log(`🎯 Starting Round 2 with ${selectedBidIds.length} selected bids`);

//   try {
//     // Start Round 2 (2 minutes for testing)
//     this.biddingRounds.round2.startDate = new Date();
//     this.biddingRounds.round2.endDate = new Date(Date.now() + 2 * 60 * 1000); // 2 minutes
//     this.biddingRounds.round2.status = 'active';
//     this.biddingRounds.round2.selectedBids = selectedBidIds;
//     this.biddingRounds.currentRound = 2;

//     // Update selected bids for Round 2 - ENHANCED STATUS MANAGEMENT
//     for (const bidId of selectedBidIds) {
//       const bid = await Bid.findById(bidId);
//       if (bid) {
//         bid.round = 2;
//         bid.selectionStatus = 'selected-round2';
//         bid.status = 'selected'; // ← Ensure this is set
//         bid.isActiveInRound = true;

//         // Initialize round2Bid with current bid data
//         if (!bid.round2Bid) {
//           bid.round2Bid = {
//             amount: bid.amount,
//             proposal: bid.proposal,
//             submittedAt: new Date(),
//             revisionCount: 0,
//           };
//         }

//         await bid.save();
//         console.log(`✅ Updated bid ${bidId} for Round 2 - status: ${bid.status}, selectionStatus: ${bid.selectionStatus}`);
//       } else {
//         console.log(`❌ Bid ${bidId} not found!`);
//       }
//     }

//     // Mark all waiting queue bids as lost
//     console.log(`❌ Marking ${this.round1Selections.waitingQueue.length} waiting queue bids as lost`);
//     for (const queueItem of this.round1Selections.waitingQueue) {
//       const bid = await Bid.findById(queueItem.bid);
//       if (bid) {
//         bid.selectionStatus = 'lost';
//         bid.status = 'lost';
//         bid.isActiveInRound = false;
//         bid.isInWaitingQueue = false;
//         bid.queuePosition = null;
//         await bid.save();
//       }
//     }

//     // Clear waiting queue
//     this.round1Selections.waitingQueue = [];

//     // Save project updates
//     await this.save();
//     console.log(`🚀 Round 2 started for project ${this._id} (ends in 2 minutes)`);

//     // 🕒 Schedule automatic Round 2 completion - FIXED SCOPE
//     const projectId = this._id;
//     setTimeout(async () => {
//       try {
//         console.log(`🕒 Auto-completing Round 2 for project ${projectId}`);
        
//         // Re-fetch the project to get latest data
//         const currentProject = await mongoose.model('Project').findById(projectId);
//         if (currentProject && currentProject.biddingRounds.currentRound === 2) {
//           await currentProject.completeRound2();
//           console.log(`✅ Auto-completion successful for project ${projectId}`);
//         }
//       } catch (err) {
//         console.error(`❌ Error auto-completing Round 2 for project ${projectId}:`, err.message);
//       }
//     }, 2 * 60 * 1000); // Run after 2 minutes

//     return this;
//   } catch (error) {
//     console.error('Error in selectTop3ForRound2:', error);
//     throw error;
//   }
// };
// In models/Project.js

projectSchema.methods.selectTop3ForRound2 = async function (selectedBidIds) {
  const Bid = mongoose.model('Bid');

  // ✅ Allow 1–3 selections
  if (
    !selectedBidIds ||
    !Array.isArray(selectedBidIds) ||
    selectedBidIds.length < 1 ||
    selectedBidIds.length > 3
  ) {
    throw new Error('You must select between 1 and 3 bids for Round 2');
  }

  // 🔍 Get active top3 selections
  const activeTop3 = this.round1Selections.top3.filter(
    (s) => s.status === 'selected' || s.status === 'resubmitted'
  );

  const activeTop3Ids = activeTop3.map((s) => s.bid.toString());

  // ✅ Ensure all selected bids are in active top3
  const allValid = selectedBidIds.every((id) =>
    activeTop3Ids.includes(id.toString())
  );

  if (!allValid) {
    throw new Error('Invalid bid selection for Round 2');
  }

  // 🔻 Bids in top3 but NOT selected by customer
  const notSelectedTop3Ids = activeTop3Ids.filter(
    (id) => !selectedBidIds.includes(id.toString())
  );

  console.log(`🎯 Starting Round 2 with ${selectedBidIds.length} selected bids`);

  try {
    // Start Round 2 (2 minutes for testing)
    this.biddingRounds.round2.startDate = new Date();
    this.biddingRounds.round2.endDate = new Date(Date.now() + 10 * 60 * 1000); // 2 minutes
    this.biddingRounds.round2.status = 'active';
    this.biddingRounds.round2.selectedBids = selectedBidIds;
    this.biddingRounds.currentRound = 2;

    // ✅ Update selected bids for Round 2
    for (const bidId of selectedBidIds) {
      const bid = await Bid.findById(bidId);
      if (bid) {
        bid.round = 2;
        bid.selectionStatus = 'selected-round2';
        bid.status = 'selected';
        bid.isActiveInRound = true;

        // Initialize round2Bid with current bid data if needed
        if (!bid.round2Bid) {
          bid.round2Bid = {
            amount: bid.amount,
            proposal: bid.proposal,
            submittedAt: new Date(),
            revisionCount: 0,
            lastUpdatedAt: new Date(),
          };
        }

        await bid.save();
        console.log(
          `✅ Updated bid ${bidId} for Round 2 - status: ${bid.status}, selectionStatus: ${bid.selectionStatus}`
        );
      } else {
        console.log(`❌ Bid ${bidId} not found!`);
      }
    }

    // ❌ Mark all waiting queue bids as lost (no promotion now)
    console.log(
      `❌ Marking ${this.round1Selections.waitingQueue.length} waiting queue bids as lost`
    );
    for (const queueItem of this.round1Selections.waitingQueue) {
      const bid = await Bid.findById(queueItem.bid);
      if (bid) {
        bid.selectionStatus = 'lost';
        bid.status = 'lost';
        bid.isActiveInRound = false;
        bid.isInWaitingQueue = false;
        bid.queuePosition = null;
        await bid.save();
      }
    }

    // Clear waiting queue on project
    this.round1Selections.waitingQueue = [];

    // ❌ Mark non-selected top3 bids as lost
    if (notSelectedTop3Ids.length > 0) {
      console.log(
        `❌ Marking ${notSelectedTop3Ids.length} top-3 bids as lost (not selected for Round 2)`
      );

      for (const id of notSelectedTop3Ids) {
        const bid = await Bid.findById(id);
        if (bid) {
          bid.selectionStatus = 'lost';
          bid.status = 'lost';
          bid.isActiveInRound = false;
          bid.isInWaitingQueue = false;
          bid.queuePosition = null;
          await bid.save();
        }

        // Also update project-level selection status to "replaced" (closest semantic)
        const selectionEntry = this.round1Selections.top3.find(
          (s) => s.bid && s.bid.toString() === id.toString()
        );
        if (selectionEntry) {
          selectionEntry.status = 'replaced';
        }
      }
    }

    // Save project updates
    await this.save();
    console.log(
      `🚀 Round 2 started for project ${this._id} (ends in 2 minutes) with ${selectedBidIds.length} bid(s)`
    );

    // 🕒 Schedule automatic Round 2 completion
    const projectId = this._id;
    setTimeout(async () => {
      try {
        console.log(`🕒 Auto-completing Round 2 for project ${projectId}`);

        // Re-fetch the project to get latest data
        const currentProject = await mongoose
          .model('Project')
          .findById(projectId);
        if (currentProject && currentProject.biddingRounds.currentRound === 2) {
          await currentProject.completeRound2();
          console.log(
            `✅ Auto-completion successful for project ${projectId}`
          );
        }
      } catch (err) {
        console.error(
          `❌ Error auto-completing Round 2 for project ${projectId}:`,
          err.message
        );
      }
    }, 10 * 60 * 1000); // Run after 2 minutes

    return this;
  } catch (error) {
    console.error('Error in selectTop3ForRound2:', error);
    throw error;
  }
};




projectSchema.methods.completeRound2 = async function() {
  const Bid = mongoose.model('Bid');
  const statusAutomation = require('../services/statusAutomation');
  
  try {
    console.log(`🏆 Starting Round 2 completion for project: ${this._id}`);
    
    // Get all Round 2 bids with their final amounts
    const round2Bids = await Bid.find({
      _id: { $in: this.biddingRounds.round2.selectedBids },
      $or: [
        { selectionStatus: 'selected-round2' },
        { status: 'selected' },
        { round: 2 }
      ]
    }).populate('seller').populate('customer');

    console.log(`📊 Found ${round2Bids.length} active Round 2 bids`);

    if (round2Bids.length === 0) {
      console.log(`❌ No active bids in Round 2 - marking project as failed`);
      this.status = 'failed';
      this.biddingRounds.round2.status = 'completed';
      this.biddingRounds.round2Completed = true;
      await this.save();
      throw new Error('No active bids found in Round 2');
    }
    
    // Find the lowest bidder (WINNER SELECTION LOGIC)
    const bidsWithAmounts = round2Bids.map(bid => ({
      bid,
      amount: bid.round2Bid?.amount || bid.amount,
      finalAmount: bid.round2Bid?.amount // Prefer round2Bid amount if exists
    }));
    
    // Sort by lowest amount
    bidsWithAmounts.sort((a, b) => a.amount - b.amount);
    const winningBid = bidsWithAmounts[0].bid;
    const winningAmount = bidsWithAmounts[0].finalAmount || bidsWithAmounts[0].amount;
    
    console.log(`🎉 Winner selected: ${winningBid._id} with amount $${winningAmount}`);
    console.log(`👤 Winning seller: ${winningBid.seller._id}`);
    console.log(`👤 Project customer: ${this.customer}`);
    
    // Update project status - CRITICAL: Set to 'awarded'
    this.biddingRounds.round2.status = 'completed';
    this.biddingRounds.round2Completed = true;
    this.biddingRounds.round2.winnerSelected = true;
    this.biddingRounds.currentRound = 3;
    this.selectedBid = winningBid._id;
    this.status = 'awarded'; // This must be 'awarded'
    this.biddingCompleted = true;
    this.winnerSelectedAt = new Date();
    
    // Set final winner
    this.finalWinner = {
      bid: winningBid._id,
      seller: winningBid.seller._id,
      selectedAt: new Date(),
      winningAmount: winningAmount,
      round: 2
    };
    
    // Update winning bid
    winningBid.selectionStatus = 'won';
    winningBid.status = 'won';
    winningBid.isActiveInRound = false;
    await winningBid.save();
    
    // Mark other Round 2 bids as lost
    const otherBids = round2Bids.filter(bid => bid._id.toString() !== winningBid._id.toString());
    console.log(`❌ Marking ${otherBids.length} other bids as lost`);
    
    for (const bid of otherBids) {
      bid.selectionStatus = 'lost';
      bid.status = 'lost';
      bid.isActiveInRound = false;
      await bid.save();
    }
    
    await this.save();
    console.log(`✅ Round 2 successfully completed for project ${this._id}, Status: ${this.status}`);
    
    // 🚀 IMMEDIATELY INITIALIZE CONTRACT PROCESS USING STATUS AUTOMATION
    console.log(`📝 Starting contract initialization for winning bid: ${winningBid._id}`);
    try {
      await statusAutomation.initializeContractForWinner(this, winningBid, {});
      console.log(`✅ Contract process initialized successfully for project ${this._id}`);
    } catch (contractError) {
      console.error(`❌ Contract initialization failed: ${contractError.message}`);
      console.error(contractError.stack);
      // Don't throw error - project is still awarded even if contract init fails
    }
    
    return this;
    
  } catch (error) {
    console.error(`❌ Error in completeRound2 for project ${this._id}:`, error);
    console.error(error.stack);
    
    // Ensure project status is set properly even on error
    this.status = 'failed';
    this.biddingRounds.round2.status = 'completed';
    this.biddingRounds.round2Completed = true;
    await this.save();
    
    throw error;
  }
};

// Method to get current top 3 with populated data
projectSchema.methods.getCurrentTop3 = function() {
  return this.populate({
    path: 'round1Selections.top3.bid',
    populate: {
      path: 'seller',
      select: 'name companyName profileImage rating yearsOfExperience specialization companyDocuments'
    }
  });
};

// Method to get waiting queue with populated data
projectSchema.methods.getWaitingQueue = function() {
  return this.populate({
    path: 'round1Selections.waitingQueue.bid',
    populate: {
      path: 'seller',
      select: 'name companyName profileImage rating yearsOfExperience specialization'
    }
  });
};

// Method to get Round 2 bids with populated data
projectSchema.methods.getRound2Bids = function() {
  return this.populate({
    path: 'biddingRounds.round2.selectedBids',
    populate: {
      path: 'seller',
      select: 'name companyName profileImage rating yearsOfExperience specialization'
    }
  });
};

// Instance Methods
projectSchema.methods.addImage = function(imageData) {
  this.images.push(imageData);
  return this.save();
};

projectSchema.methods.addDocument = function(documentData) {
  this.documents.push(documentData);
  return this.save();
};

projectSchema.methods.removeImage = function(publicId) {
  this.images = this.images.filter(img => img.public_id !== publicId);
  return this.save();
};
// Method to replace all images
projectSchema.methods.replaceImages = function(newImages) {
  if (!Array.isArray(newImages)) {
    throw new Error('Images must be an array');
  }
  
  // Clear existing images
  this.images = [];
  
  // Add new images
  newImages.forEach(imageData => {
    this.images.push({
      public_id: imageData.public_id,
      url: imageData.url,
      filename: imageData.filename || imageData.originalname,
      format: imageData.format || imageData.mimetype?.split('/')[1],
      bytes: imageData.bytes || imageData.size,
      width: imageData.width,
      height: imageData.height,
      createdAt: new Date()
    });
  });
  
  // Update featured image
  if (this.images.length > 0 && this.images[0]) {
    this.featuredImage = {
      public_id: this.images[0].public_id,
      url: this.images[0].url
    };
  } else {
    this.featuredImage = null;
  }
  
  return this.save();
};

// Method to replace all documents
projectSchema.methods.replaceDocuments = function(newDocuments) {
  if (!Array.isArray(newDocuments)) {
    throw new Error('Documents must be an array');
  }
  
  // Clear existing documents
  this.documents = [];
  
  // Add new documents
  newDocuments.forEach(docData => {
    this.documents.push({
      public_id: docData.public_id,
      url: docData.url,
      filename: docData.filename || docData.originalname,
      format: docData.format || docData.mimetype?.split('/')[1],
      bytes: docData.bytes || docData.size,
      originalName: docData.originalName || docData.originalname,
      uploadedAt: new Date()
    });
  });
  
  return this.save();
};

// Method to update project with new data (including images/documents)
projectSchema.methods.updateProject = async function(updateData) {
  const allowedFields = [
    'title', 'description', 'category', 'location', 'contact',
    'timeline', 'requirements', 'specifications', 'bidSettings',
    'isPublic', 'status'
  ];
  
  // Update basic fields
  allowedFields.forEach(field => {
    if (updateData[field] !== undefined) {
      this[field] = updateData[field];
    }
  });
  
  // Handle images if provided
  if (updateData.images && Array.isArray(updateData.images)) {
    this.images = []; // Clear existing
    
    updateData.images.forEach(img => {
      this.images.push({
        public_id: img.public_id,
        url: img.url,
        filename: img.filename,
        format: img.format,
        bytes: img.bytes,
        width: img.width,
        height: img.height,
        createdAt: new Date()
      });
    });
    
    // Update featured image
    if (this.images.length > 0) {
      this.featuredImage = {
        public_id: this.images[0].public_id,
        url: this.images[0].url
      };
    }
  }
  
  // Handle documents if provided
  if (updateData.documents && Array.isArray(updateData.documents)) {
    this.documents = []; // Clear existing
    
    updateData.documents.forEach(doc => {
      this.documents.push({
        public_id: doc.public_id,
        url: doc.url,
        filename: doc.filename,
        format: doc.format,
        bytes: doc.bytes,
        originalName: doc.originalName,
        uploadedAt: new Date()
      });
    });
  }
  
  // Update timestamps
  this.updatedAt = new Date();
  
  return this.save();
};

projectSchema.methods.removeDocument = function(publicId) {
  this.documents = this.documents.filter(doc => doc.public_id !== publicId);
  return this.save();
};// Method to approve project by admin
projectSchema.methods.approveByAdmin = function(adminId) {
  this.adminStatus = 'approved';
  this.status = 'active';
  this.adminVerifiedBy = adminId;
  this.adminVerifiedAt = new Date();
  this.bidSettings.isActive = true;
  this.isPublic = true;
  
  // Start Round 1 bidding
  this.biddingRounds.round1.startDate = new Date();
  this.biddingRounds.round1.endDate = this.bidSettings.bidEndDate;
  this.biddingRounds.round1.status = 'active';
  this.biddingRounds.currentRound = 1;
  
  return this.save();
};

// Method for admin to reject project
projectSchema.methods.rejectByAdmin = function(adminId, remarks) {
  this.adminStatus = 'rejected';
  this.status = 'defected';
  this.adminRemarks = remarks;
  this.adminVerifiedBy = adminId;
  this.adminVerifiedAt = new Date();
  this.bidSettings.isActive = false;
  this.isPublic = false;
  return this.save();
};
// Indexes
projectSchema.index({ 'biddingRounds.currentRound': 1, 'biddingRounds.round1.endDate': 1 });
projectSchema.index({ 'biddingRounds.currentRound': 1, 'biddingRounds.round2.endDate': 1 });
projectSchema.index({ 'round1Selections.top3.status': 1 });
projectSchema.index({ 'round1Selections.top3.resubmissionDeadline': 1 });
projectSchema.index({ customer: 1, status: 1 });
projectSchema.index({ category: 1, status: 1 });
projectSchema.index({ 'bidSettings.bidEndDate': 1 });
projectSchema.index({ createdAt: -1 });
projectSchema.index({ isPublic: 1 });
projectSchema.index({ adminStatus: 1 });
projectSchema.index({ 'biddingRounds.currentRound': 1 });
projectSchema.index({ status: 1, 'bidSettings.isActive': 1 });

module.exports = mongoose.model('Project', projectSchema);

