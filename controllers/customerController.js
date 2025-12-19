const mongoose = require("mongoose");
const Project = require("../models/Project");
const Bid = require("../models/Bid");
const User = require("../models/User");
const Notice = require("../models/Notice");
const Contract = require("../models/Contract");
const Agreement = require('../models/Agreement');
const cloudinary = require("../config/cloudinary");
const moment = require("moment");
const statusAutomation = require("../services/statusAutomation");
const axios = require('axios');
const mime = require('mime-types');
const Seller = require("../models/Seller");
const EmailService = require("../services/emailServices");

exports.getDashboard = async (req, res) => {
  try {
    console.log("=== DASHBOARD DEBUG ===");
    console.log("Session user:", req.session.user);
    console.log("Req.user:", req.user);

    const customerId = req.session.userId;
    if (!customerId) {
      console.log("No customerId found in session");
      req.flash("error", "Please log in to access dashboard");
      return res.redirect("/auth/login");
    }
    console.log("Customer ID:", customerId);



    // Aggregation that computes exactly the six status counts you want
    const agg = await Project.aggregate([
      { $match: { customer: new mongoose.Types.ObjectId(customerId) } },
      {
        $group: {
          _id: null,
          submitted: {
            $sum: { $cond: [{ $eq: ["$status", "submitted"] }, 1, 0] }
          },
          defected: {
            // count when adminStatus is 'defected' OR status is 'defected'
            $sum: {
              $cond: [
                {
                  $or: [
                    { $eq: ["$adminStatus", "defected"] },
                    { $eq: ["$status", "defected"] }
                  ]
                },
                1,
                0
              ]
            }
          },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] }
          },
          active: {
            $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] }
          },
          awarded: {
            $sum: { $cond: [{ $eq: ["$status", "awarded"] }, 1, 0] }
          },
          failed: {
            $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] }
          },
          total: { $sum: 1 }
        }
      }
    ]);

    const computed = agg && agg[0] ? agg[0] : {
      submitted: 0, defected: 0, completed: 0, active: 0, awarded: 0, failed: 0, total: 0
    };

    // Build stats object exactly as your EJS expects
    const statusCounts = {
      submitted: computed.submitted || 0,
      defected: computed.defected || 0,
      completed: computed.completed || 0,
      active: computed.active || 0,
      awarded: computed.awarded || 0,
      failed: computed.failed || 0,
      total: computed.total || 0
    };

    console.log("Computed statusCounts:", statusCounts);

    // Get customer's project ids
    const customerProjects = await Project.find({ customer: customerId }).select("_id").lean();
    const projectIds = customerProjects.map(p => p._id);

    // Latest bids for these projects
    const latestBids = await Bid.find({ project: { $in: projectIds } })
      .populate("project", "title featuredImage")
      .populate("seller", "name companyName profileImage")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

     const now = new Date();
    const customerObjectId = new mongoose.Types.ObjectId(customerId);
    const customerEmail = req.session.user?.email?.toLowerCase() || null;

    const latestNotices = await Notice.find({
      isActive: true,
      startDate: { $lte: now },
      $and: [
        // 1️⃣ Active within date range
        {
          $or: [
            { endDate: null },
            { endDate: { $gte: now } }
          ]
        },
        // 2️⃣ Global customer notices OR personal customer notices
        {
          $or: [
            // 🌍 Global: for all customers / all users
            {
              targetAudience: { $in: ["all", "customer"] },
              specificUser: null,
              specificEmail: null,
              targetId: null
            },
            // 👤 Personal: only this customer
            { specificUser: customerObjectId },
            { targetId: customerObjectId },
            { specificEmail: customerEmail }
          ]
        }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();


    // Projects with pending contracts (your existing logic)
    const projectsWithPendingContracts = await Project.find({
      customer: customerId,
      selectedBid: { $exists: true },
      status: "in-progress"
    }).populate("selectedBid").lean();

    const pendingContracts = [];
    for (const project of projectsWithPendingContracts) {
      const contract = await Contract.findOne({
        project: project._id,
        status: { $in: ["pending-customer", "pending-seller", "pending-admin"] }
      }).lean();
      if (contract) {
        pendingContracts.push({ project, contract });
      }
    }

    // Debug logs (server-side)
    console.log("projects count:", projectIds.length);
    console.log("latestBids count:", latestBids.length);
    console.log("latestNotices count:", latestNotices.length);
    console.log("pendingContracts count:", pendingContracts.length);

    // Render view (pass stats object that matches your template)
    const userData = req.session.user || { name: "Customer", email: "", _id: customerId };

    return res.render("customer/dashboard", {
      user: userData,
      currentPage: "dashboard",
      stats: statusCounts,           // IMPORTANT: same keys your EJS reads
      latestBids: latestBids || [],
      latestNotices: latestNotices || [],
      notices: (latestNotices || []).slice(0, 5),
      pendingContracts: pendingContracts || [],
      moment
    });

  } catch (error) {
    console.error("Dashboard error:", error);
    req.flash("error", "Error loading dashboard");
    return res.redirect("/auth/login");
  }
};


// Dashboard - ENHANCED with automatic processing
// exports.getDashboard = async (req, res) => {
//   try {
//     console.log("=== DASHBOARD DEBUG ===");
//     console.log("Session user:", req.session.user);
//     console.log("Req.user:", req.user);

//     const customerId = req.session.userId;

//     if (!customerId) {
//       console.log("No customerId found in session");
//       req.flash("error", "Please log in to access dashboard");
//       return res.redirect("/auth/login");
//     }

//     console.log("Customer ID:", customerId);

//     // ✅ Force status update before showing dashboard
//     await statusAutomation.updateAllProjectStatuses();

//     // Get project statistics
//     const stats = await Project.aggregate([
//       { $match: { customer: new mongoose.Types.ObjectId(customerId) } },
//       {
//         $group: {
//           _id: "$status",
//           count: { $sum: 1 },
//         },
//       },
//     ]);

//     // Initialize status counts with ALL possible statuses
//     const statusCounts = {
//       drafted: 0,
//       "in-progress": 0,
//       "half-partial": 0,
//       "full-partial": 0,
//       "half-completed": 0,
//       completed: 0,
//       failed: 0,
//       cancelled: 0,
//     };

//     // Convert aggregation result to status counts
//     stats.forEach((stat) => {
//       if (statusCounts.hasOwnProperty(stat._id)) {
//         statusCounts[stat._id] = stat.count;
//       }
//     });

//     // Get latest bids (ONLY for this customer's projects)
//     const customerProjects = await Project.find({
//       customer: customerId,
//     }).select("_id");
//     const projectIds = customerProjects.map((p) => p._id);

//     const latestBids = await Bid.find({ project: { $in: projectIds } })
//       .populate("project", "title featuredImage")
//       .populate("seller", "name companyName profileImage")
//       .sort({ createdAt: -1 })
//       .limit(10);




//   const userData = req.session.user || { name: "Customer", email: "" };

//     // Get latest notices for customers
//     const latestNotices = await Notice.find({
//       targetId :userData._id ,
//       isActive: true,
//       startDate: { $lte: new Date() },
//       $or: [{ endDate: { $gte: new Date() } }, { endDate: null }],
//     })
//       .sort({ createdAt: -1 })
//       .limit(10);

//     // NEW: Get projects with pending contracts
//     const projectsWithPendingContracts = await Project.find({
//       customer: customerId,
//       selectedBid: { $exists: true },
//       status: "in-progress",
//     }).populate("selectedBid");

//     const pendingContracts = [];
//     for (const project of projectsWithPendingContracts) {
//       const contract = await Contract.findOne({
//         project: project._id,
//         status: {
//           $in: ["pending-customer", "pending-seller", "pending-admin"],
//         },
//       });
//       if (contract) {
//         pendingContracts.push({
//           project: project,
//           contract: contract,
//         });
//       }
//     }

//     // Use session user data for the template
  

//     res.render("customer/dashboard", {
//       user: userData,
//       currentPage: "dashboard",
//       stats: statusCounts,
//       latestBids: latestBids || [],
//       latestNotices: latestNotices || [],
//       notices: latestNotices.slice(0,5) || [],
//       pendingContracts: pendingContracts || [],
//       moment: moment,
//     });
//   } catch (error) {
//     console.error("Dashboard error:", error);
//     req.flash("error", "Error loading dashboard");
//     res.redirect("/auth/login");
//   }
// };

// Enhanced getProjectDetails - Add status update and contract info
// exports.getProjectDetails = async (req, res) => {
//   try {
//     // Force status update before showing project details
//     await statusAutomation.updateAllProjectStatuses();

//     const project = await Project.findById(req.params.id)
//       .populate("customer")
//       .populate({
//         path: "bids",
//         populate: {
//           path: "seller",
//           select: "name companyName email phone rating profileImage",

//         },
//       })
//       .populate({
//         path: "selectedBid", // ✅ This should be the ObjectId, not the full bid object
//         select: "_id", // ✅ Only select the _id to avoid serialization issues
//       });

//     if (!project) {
//       req.flash("error", "Project not found");
//       return res.redirect("/customer/my-projects");
//     }

//     if (project.customer._id.toString() !== req.session.userId.toString()) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/customer/my-projects");
//     }

//     // Get contract information
//     const contract = await Contract.findOne({ project: req.params.id })
//       .populate("seller", "name companyName email phone")
//       .populate("bid", "amount proposal");

//     const userData = req.session.user || { name: "Customer", email: "" };

//     res.render("customer/project-details", {
//       user: userData,
//       currentPage: "projects",
//       project,
//       bids: project.bids || [],
//       contract: contract || null,
//       moment: moment,
      
      

//     });
//   } catch (error) {
//     console.error("Get project details error:", error);
//     req.flash("error", "Error loading project details");
//     res.redirect("/customer/my-projects");
//   }
// };

// exports.getProjectDetails = async (req, res) => {
//   try {
//     // Force status update before showing project details
//     await statusAutomation.updateAllProjectStatuses();

//     const project = await Project.findById(req.params.id)
//       .populate("customer")
//       .populate({
//         path: "bids",
//         populate: {
//           path: "seller",
//           select: "name companyName email phone rating profileImage",
//         },
//       })
//       .populate({
//         path: "selectedBid",
//         select: "_id amount seller", // Include seller info
//         populate: {
//           path: "seller",
//           select: "name companyName email phone"
//         }
//       });

//     if (!project) {
//       req.flash("error", "Project not found");
//       return res.redirect("/customer/my-projects");
//     }

//     if (project.customer._id.toString() !== req.session.userId.toString()) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/customer/my-projects");
//     }

//     // Get contract information - FIXED QUERY
//     const contract = await Contract.findOne({ 
//       project: req.params.id,
//       bid: project.selectedBid // Make sure we get the contract for the selected bid
//     })
//       .populate("seller", "name companyName email phone")
//       .populate("bid", "amount proposal");

//     console.log(`📋 Project ${project._id} - Contract found:`, !!contract);
//     if (contract) {
//       console.log(`📋 Contract status: ${contract.status}, Customer signed: ${!!contract.customerSignedContract?.url}, Seller signed: ${!!contract.sellerSignedContract?.url}`);
//     }

//     const userData = req.session.user || { name: "Customer", email: "" };

//     res.render("customer/project-details", {
//       user: userData,
//       currentPage: "projects",
//       project,
//       bids: project.bids || [],
//       contract: contract || null,
//       moment: moment,
//     });
//   } catch (error) {
//     console.error("Get project details error:", error);
//     req.flash("error", "Error loading project details");
//     res.redirect("/customer/my-projects");
//   }
// };
exports.getProjectDetails = async (req, res) => {
  try {
    // Force status update before showing project details
    await statusAutomation.updateAllProjectStatuses();

    const project = await Project.findById(req.params.id)
      .populate("customer")
      .populate({
        path: "bids",
        populate: {
          path: "seller",
          select: "name companyName email phone rating profileImage",
        },
      })
      .populate({
        path: "selectedBid",
        populate: {
          path: "seller",
          select: "name companyName email phone"
        }
      });

    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/customer/my-projects");
    }

    if (project.customer._id.toString() !== req.session.userId.toString()) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    // Get contract information - FIXED QUERY
    const contract = await Contract.findOne({ 
      project: req.params.id 
    })
      .populate("seller", "name companyName email phone")
      .populate("bid", "amount proposal");

    console.log(`📄 Contract search for project ${project._id}:`, {
      projectId: req.params.id,
      contractFound: !!contract,
      contractStatus: contract ? contract.status : 'N/A',
      projectStatus: project.status,
      selectedBid: project.selectedBid ? project.selectedBid._id : 'N/A'
    });

    // Convert project to object for easier manipulation
    const projectObj = project.toObject();
    
    // Process documents to generate download URLs
    if (projectObj.documents && Array.isArray(projectObj.documents)) {
      projectObj.documents = projectObj.documents.map((doc, index) => {
        // Extract file extension from original name or format
        let fileExtension = '';
        let originalFileName = '';
        
        if (doc.originalName) {
          originalFileName = doc.originalName;
          const match = doc.originalName.match(/\.(\w+)$/);
          fileExtension = match ? match[1] : '';
        } else if (doc.filename) {
          originalFileName = doc.filename;
          const match = doc.filename.match(/\.(\w+)$/);
          fileExtension = match ? match[1] : '';
        }
        
        if (!fileExtension && doc.format) {
          fileExtension = doc.format.toLowerCase();
        }
        
        // Generate download URL with fl_attachment transformation
        let downloadUrl = doc.url;
        if (originalFileName || fileExtension) {
          const filename = originalFileName || `document_${index + 1}.${fileExtension}`;
          // Create download URL with Cloudinary's fl_attachment transformation
          downloadUrl = doc.url.replace('/upload/', `/upload/fl_attachment:${encodeURIComponent(filename)}/`);
        }
        
        // Generate preview URL (original URL for viewing)
        let previewUrl = doc.url;
        
        // For PDFs, we can add .pdf extension to help browsers recognize it
        if (fileExtension === 'pdf' && !previewUrl.endsWith('.pdf')) {
          previewUrl = doc.url + '.pdf';
        }
        
        return {
          ...doc,
          downloadUrl: downloadUrl,
          previewUrl: previewUrl,
          fileExtension: fileExtension
        };
      });
    }

    // Process images to ensure consistent structure
    if (projectObj.images && Array.isArray(projectObj.images)) {
      projectObj.images = projectObj.images.map(img => ({
        url: img.url || '',
        public_id: img.public_id || '',
        filename: img.filename || '',
        format: img.format || '',
        bytes: img.bytes || 0,
        width: img.width || 0,
        height: img.height || 0,
        createdAt: img.createdAt || project.createdAt || new Date()
      }));
    }

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/project-details", {
      user: userData,
      currentPage: "projects",
      project: projectObj, // Use processed object
      bids: projectObj.bids || [],
      contract: contract || null,
      moment: require('moment'),
    });
  } catch (error) {
    console.error("Get project details error:", error);
    req.flash("error", "Error loading project details");
    res.redirect("/customer/my-projects");
  }
};
// Get Bids Page - ENHANCED with automatic processing
exports.getBids = async (req, res) => {
  try {
    const customerId = req.session.userId;

    // ✅ Force status update before showing bids
    await statusAutomation.updateAllProjectStatuses();

    // Get customer's projects
    const customerProjects = await Project.find({
      customer: customerId,
    }).select("_id");
    const projectIds = customerProjects.map((p) => p._id);

    // Get all bids for customer's projects
    const bids = await Bid.find({ project: { $in: projectIds } })
      .populate("project", "title category featuredImage bidSettings")
      .populate("seller", "name companyName email phone rating profileImage")
      .sort({ createdAt: -1 });

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/bids", {
      user: userData,
      currentPage: "bids",
      bids: bids || [],
      moment: moment,
    });
  } catch (error) {
    console.error("Get bids error:", error);
    req.flash("error", "Error loading bids");
    res.redirect("/customer/dashboard");
  }
};

// NEW: Get project bids specifically
exports.getProjectBids = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId);
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    const bids = await Bid.find({ project: projectId })
      .populate("seller", "name companyName email phone rating profileImage")
      .sort({ amount: -1 });

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/project-bids", {
      user: userData,
      currentPage: "projects",
      project: project,
      bids: bids,
      moment: moment,
    });
  } catch (error) {
    console.error("Get project bids error:", error);
    req.flash("error", "Error loading project bids");
    res.redirect("/customer/my-projects");
  }
};

// NEW: Get won projects with contracts
exports.getWonProjects = async (req, res) => {
  try {
    const customerId = req.session.userId;

    // Get projects where customer has selected a bid or bid was auto-won
    const wonProjects = await Project.find({
      customer: customerId,
      selectedBid: { $exists: true },
      status: { $in: ["in-progress", "completed"] },
    })
      .populate("selectedBid")
      .populate({
        path: "selectedBid",
        populate: {
          path: "seller",
          select: "name companyName email phone",
        },
      })
      .sort({ updatedAt: -1 });

    // Get contract information for each project
    const projectsWithContracts = [];
    for (const project of wonProjects) {
      const contract = await Contract.findOne({ project: project._id });
      projectsWithContracts.push({
        project: project,
        contract: contract,
      });
    }

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/won-projects", {
      user: userData,
      currentPage: "won-projects",
      projects: projectsWithContracts,
      moment: moment,
    });
  } catch (error) {
    console.error("Get won projects error:", error);
    req.flash("error", "Error loading won projects");
    res.redirect("/customer/dashboard");
  }
};


exports.getContractStatus = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    // Basic auth check
    if (!customerId) {
      req.flash('error', 'Please log in to view contract status');
      return res.redirect('/auth/login');
    }

    // Find project and authorize
    const project = await Project.findById(projectId).populate('customer');
    if (!project) {
      req.flash('error', 'Project not found');
      return res.redirect('/customer/my-projects');
    }
    if (String(project.customer._id) !== String(customerId)) {
      req.flash('error', 'Unauthorized');
      return res.redirect('/customer/my-projects');
    }

    // Get contract for this project (if any)
    // Contracts may be linked by project or selectedBid; adapt as per your data model.
    // Try both: by project first, then by selectedBid.
    let contract = await Contract.findOne({ project: projectId })
      .populate('customer seller')
      .lean();

    if (!contract && project.selectedBid) {
      contract = await Contract.findOne({ bid: project.selectedBid })
        .populate('customer seller')
        .lean();
    }

    // Get all bids for the project so template can show "Download your contract" for the winning bid(s)
    // Limit fields to what's needed to keep query lightweight
    const bids = await Bid.find({ project: projectId })
      .select('_id seller selectionStatus amount createdAt') // add fields if template needs them
      .populate('seller', 'name companyName')
      .lean();

    // Compute currentStep for contract progress visualization (fallbacks included)
    // Steps: 1 Download Template, 2 Upload Customer Signed, 3 Seller Uploads, 4 Admin Approval, 5 Completed
    let currentStep = 0;
    if (!contract) {
      currentStep = 0;
    } else {
      const status = contract.status; // pending-customer, pending-seller, pending-admin, completed, correcting, etc.
      if (status === 'pending-customer') currentStep = 1;
      else if (status === 'pending-seller') currentStep = 2;
      else if (status === 'pending-admin') currentStep = 3;
      else if (status === 'completed') currentStep = 5;
      else if (status === 'correcting') {
        // If correcting, determine who is required
        const party = contract.currentRejection && contract.currentRejection.partyRequired;
        if (party === 'customer') currentStep = 2;
        else if (party === 'seller') currentStep = 3;
        else currentStep = 3;
      } else {
        // default fallback
        currentStep = 1;
      }
    }

    // Prepare view model and render
    const userData = req.session.user || { name: 'Customer', email: '' };
    return res.render('customer/contract-status', {
      user: userData,
      currentPage: 'projects',
      project,
      contract,
      bids,           // <-- important: now template has `bids`
      currentStep,    // <-- use this in template instead of contract.getCurrentStep()
      moment: require('moment'),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });

  } catch (err) {
    console.error('getContractStatus error:', err);
    req.flash('error', 'Error loading contract status: ' + (err.message || err));
    return res.redirect('/customer/my-projects');
  }
};


// // Get Profile Page
// exports.getProfile = async (req, res) => {
//   try {
//     const user = await User.findById(req.session.userId);

//     if (!user) {
//       req.flash("error", "User not found");
//       return res.redirect("/customer/dashboard");
//     }

//     const userData = req.session.user || { name: "Customer", email: "" };

//     res.render("customer/profile", {
//       user: userData,
//       currentPage: "profile",
//       profile: user,
//     });
//   } catch (error) {
//     console.error("Get profile error:", error);
//     req.flash("error", "Error loading profile");
//     res.redirect("/customer/dashboard");
//   }
// };
// Get Profile Page
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/customer/dashboard");
    }

    // Calculate profile completion if not set
    if (!user.profileCompletion?.percentage) {
      user.calculateProfileCompletion();
      await user.save();
    }

    // If profile type not selected, redirect to selection
    if (!user.profileType) {
      return res.redirect("/customer/profile/select-type");
    }

    res.render("customer/profile", {
      user: req.session.user,
      currentPage: "profile",
      profile: user,
    });
  } catch (error) {
    console.error("Get profile error:", error);
    req.flash("error", "Error loading profile");
    res.redirect("/customer/dashboard");
  }
};

// Profile Type Selection
exports.getProfileTypeSelection = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    
    if (user.profileType) {
      return res.redirect("/customer/profile");
    }

    res.render("customer/profile-type-select");
  } catch (error) {
    console.error("Profile type selection error:", error);
    req.flash("error", "Error loading page");
    res.redirect("/customer/dashboard");
  }
};

exports.postProfileTypeSelection = async (req, res) => {
  try {
    const { profileType } = req.body;
    
    console.log('=== PROFILE TYPE SELECTION DEBUG ===');
    console.log('Session userId:', req.session.userId);
    console.log('Request body:', req.body);

    if (!profileType) {
      req.flash("error", "Please select a profile type");
      return res.redirect("/customer/profile/select-type");
    }

    const user = await User.findById(req.session.userId);
    
    if (!user) {
      console.error('User not found for ID:', req.session.userId);
      req.flash("error", "User not found. Please log in again.");
      return res.redirect("/auth/login");
    }

    console.log('Found user:', user.email);
    
    // Set profile type
    user.profileType = profileType;
    
    // Initialize profile completion
    user.initializeProfileCompletion();
    
    // Calculate initial completion percentage
    user.calculateProfileCompletion();
    
    await user.save();
    
    console.log('Profile type saved successfully:', user.profileType);
    console.log('Profile completion:', user.profileCompletion.percentage + '%');

    req.flash("success", `Profile type set to ${profileType}`);
    res.redirect("/customer/profile/edit/basic");
    
  } catch (error) {
    console.error("❌ Profile type selection error:", error);
    console.error("Error details:", error.message);
    console.error("Error stack:", error.stack);
    
    let errorMessage = "Error saving profile type";
    
    if (error.name === 'ValidationError') {
      errorMessage = "Invalid profile type selected";
    } else if (error.name === 'CastError') {
      errorMessage = "Invalid user session. Please log in again.";
    }
    
    req.flash("error", errorMessage);
    res.redirect("/customer/profile/select-type");
  }
};
// Individual Profile Step Handlers
exports.getBasicInfoForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render("customer/profile-steps/basic-info", { user });
  } catch (error) {
    console.error("Basic info form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};
// controllers/customer/profileController.js

// Get Professional Details Form
exports.getProfessionalDetailsForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render("customer/profile-steps/professional-details", { user });
  } catch (error) {
    console.error("Professional details form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postProfessionalDetailsForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    
    if (user.profileType === 'individual') {
      const { qualification, institution, year, specialization } = req.body;
      
      user.individualProfile.education = {
        qualification,
        institution,
        year: parseInt(year)
      };
      
      if (specialization) {
        user.specialization = [specialization];
      }
    } else {
      // Handle company team members
      const { teamMembers } = req.body;
      
      if (teamMembers && Array.isArray(teamMembers)) {
        user.companyProfile.keyPersonnel = teamMembers.map(member => ({
          name: member.name,
          designation: member.designation,
          email: member.email,
          phone: member.phone,
          isPrimary: member.isPrimary === 'on'
        }));
      }
    }
    
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Professional details updated successfully");
    res.redirect("/customer/profile/upload-photo");
  } catch (error) {
    console.error("Professional details save error:", error);
    req.flash("error", "Error saving professional details");
    res.redirect("/customer/profile/edit/professional");
  }
};

// Get Photo Upload Form
exports.getPhotoUploadForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render("customer/profile-steps/upload-photo", { user });
  } catch (error) {
    console.error("Photo upload form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postPhotoUploadForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    
    if (!req.file) {
      req.flash("error", "Please select a photo to upload");
      return res.redirect("/customer/profile/upload-photo");
    }

    // Handle file upload (you'll need to integrate with your file upload service)
    const profileImage = {
      public_id: req.file.filename,
      url: req.file.path,
      filename: req.file.originalname,
      bytes: req.file.size,
      uploadedAt: new Date()
    };

    user.profileImage = profileImage;
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Profile photo uploaded successfully");
    res.redirect("/customer/profile");
  } catch (error) {
    console.error("Photo upload error:", error);
    req.flash("error", "Error uploading photo");
    res.redirect("/customer/profile/upload-photo");
  }
};

exports.postBasicInfoForm = async (req, res) => {
  try {
    const { name, phone } = req.body;
    
    const user = await User.findById(req.session.userId);
    user.name = name;
    user.phone = phone;
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Basic information updated successfully");
    res.redirect("/customer/profile/edit/contact");
  } catch (error) {
    console.error("Basic info save error:", error);
    req.flash("error", "Error saving basic information");
    res.redirect("/customer/profile/edit/basic");
  }
};

exports.getContactInfoForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render("customer/profile-steps/contact-info", { user });
  } catch (error) {
    console.error("Contact info form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postContactInfoForm = async (req, res) => {
  try {
    const { street, city, state, zipCode, country } = req.body;
    
    const user = await User.findById(req.session.userId);
    user.address = { street, city, state, zipCode, country };
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Contact information updated successfully");
    
    // Redirect based on profile type
    if (user.profileType === 'individual') {
      res.redirect("/customer/profile/edit/personal");
    } else {
      res.redirect("/customer/profile/edit/company");
    }
  } catch (error) {
    console.error("Contact info save error:", error);
    req.flash("error", "Error saving contact information");
    res.redirect("/customer/profile/edit/contact");
  }
};

// Individual Personal Details
exports.getPersonalDetailsForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render("customer/profile-steps/personal-details", { user });
  } catch (error) {
    console.error("Personal details form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postPersonalDetailsForm = async (req, res) => {
  try {
    const { dateOfBirth, gender, occupation, annualIncome, maritalStatus, familyMembers } = req.body;
    
    const user = await User.findById(req.session.userId);
    user.individualProfile = {
      dateOfBirth,
      gender,
      occupation,
      annualIncome,
      maritalStatus,
      familyMembers: parseInt(familyMembers)
    };
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Personal details updated successfully");
    res.redirect("/customer/profile/edit/professional");
  } catch (error) {
    console.error("Personal details save error:", error);
    req.flash("error", "Error saving personal details");
    res.redirect("/customer/profile/edit/personal");
  }
};

// Company Details Form
exports.getCompanyDetailsForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    res.render("customer/profile-steps/company-details", { user });
  } catch (error) {
    console.error("Company details form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postCompanyDetailsForm = async (req, res) => {
  try {
    const { companyType, registrationNumber, registrationDate, turnover, employeeCount, businessNature } = req.body;
    
    const user = await User.findById(req.session.userId);
    user.companyProfile = {
      companyType,
      registrationNumber,
      registrationDate,
      turnover: parseInt(turnover),
      employeeCount: parseInt(employeeCount),
      businessNature
    };
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Company details updated successfully");
    res.redirect("/customer/profile/edit/team");
  } catch (error) {
    console.error("Company details save error:", error);
    req.flash("error", "Error saving company details");
    res.redirect("/customer/profile/edit/company");
  }
};

// Get Team Management Form
exports.getTeamManagementForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    
    if (user.profileType !== 'company') {
      req.flash("error", "This section is for company profiles only");
      return res.redirect("/customer/profile");
    }

    res.render("customer/profile-steps/team-management", { user });
  } catch (error) {
    console.error("Team management form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postTeamManagementForm = async (req, res) => {
  try {
    const { teamMembers } = req.body;
    
    const user = await User.findById(req.session.userId);
    
    if (user.profileType !== 'company') {
      req.flash("error", "Invalid profile type");
      return res.redirect("/customer/profile");
    }

    if (!teamMembers || !Array.isArray(teamMembers) || teamMembers.length === 0) {
      req.flash("error", "Please add at least one team member");
      return res.redirect("/customer/profile/edit/team");
    }

    // Process team members
    const processedTeamMembers = teamMembers.map(member => ({
      name: member.name,
      designation: member.designation,
      email: member.email || '',
      phone: member.phone || '',
      isPrimary: member.isPrimary === 'true'
    }));

    // Ensure only one primary contact
    const primaryCount = processedTeamMembers.filter(member => member.isPrimary).length;
    if (primaryCount !== 1) {
      // If no primary or multiple primaries, set first one as primary
      processedTeamMembers.forEach((member, index) => {
        member.isPrimary = index === 0;
      });
    }

    user.companyProfile.keyPersonnel = processedTeamMembers;
    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Team details updated successfully");
    res.redirect("/customer/profile/upload-photo");
  } catch (error) {
    console.error("Team management save error:", error);
    req.flash("error", "Error saving team details");
    res.redirect("/customer/profile/edit/team");
  }
};

// Get Preferences Form
exports.getPreferencesForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    
    if (user.profileType !== 'individual') {
      req.flash("error", "This section is for individual profiles only");
      return res.redirect("/customer/profile");
    }

    res.render("customer/profile-steps/preferences", { user });
  } catch (error) {
    console.error("Preferences form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postPreferencesForm = async (req, res) => {
  try {
    const { minBudget, maxBudget, preferredLocations, projectTypes, timelinePreference, projectSize } = req.body;
    
    const user = await User.findById(req.session.userId);
    
    if (user.profileType !== 'individual') {
      req.flash("error", "Invalid profile type");
      return res.redirect("/customer/profile");
    }

    // Handle array fields
    const locations = Array.isArray(preferredLocations) ? preferredLocations : 
                     (preferredLocations ? [preferredLocations] : []);
    
    const types = Array.isArray(projectTypes) ? projectTypes : 
                 (projectTypes ? [projectTypes] : []);

    user.individualProfile.preferences = {
      budgetRange: {
        min: parseInt(minBudget),
        max: parseInt(maxBudget)
      },
      preferredLocations: locations,
      projectTypes: types,
      timelinePreference,
      projectSize
    };

    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Preferences updated successfully");
    res.redirect("/customer/profile");
  } catch (error) {
    console.error("Preferences save error:", error);
    req.flash("error", "Error saving preferences");
    res.redirect("/customer/profile/edit/preferences");
  }
};

// Get Business Details Form
exports.getBusinessDetailsForm = async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    
    if (user.profileType !== 'company') {
      req.flash("error", "This section is for company profiles only");
      return res.redirect("/customer/profile");
    }

    res.render("customer/profile-steps/business-details", { user });
  } catch (error) {
    console.error("Business details form error:", error);
    req.flash("error", "Error loading form");
    res.redirect("/customer/profile");
  }
};

exports.postBusinessDetailsForm = async (req, res) => {
  try {
    const { 
      businessNature, 
      specializations, 
      yearsOfExperience, 
      annualTurnover, 
      employeeCount,
      maxProjectSize,
      avgProjectDuration,
      serviceAreas,
      certifications
    } = req.body;
    
    const user = await User.findById(req.session.userId);
    
    if (user.profileType !== 'company') {
      req.flash("error", "Invalid profile type");
      return res.redirect("/customer/profile");
    }

    // Handle specializations array
    const specializationArray = Array.isArray(specializations) ? specializations : 
                               (specializations ? [specializations] : []);

    // Update user data
    user.companyProfile.businessNature = businessNature;
    user.companyProfile.turnover = parseInt(annualTurnover);
    user.companyProfile.employeeCount = employeeCount;
    user.companyProfile.maxProjectSize = maxProjectSize ? parseInt(maxProjectSize) : null;
    user.companyProfile.avgProjectDuration = avgProjectDuration;
    user.companyProfile.serviceAreas = serviceAreas;
    user.companyProfile.certifications = certifications;
    
    user.specialization = specializationArray;
    user.yearsOfExperience = parseInt(yearsOfExperience);

    user.calculateProfileCompletion();
    await user.save();

    req.flash("success", "Business details updated successfully");
    res.redirect("/customer/profile");
  } catch (error) {
    console.error("Business details save error:", error);
    req.flash("error", "Error saving business details");
    res.redirect("/customer/profile/edit/business-details");
  }
};

// Update Profile Image
exports.updateProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      req.flash("error", "Please select an image to upload");
      return res.redirect("/customer/profile");
    }

    const user = await User.findById(req.session.userId);

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/customer/profile");
    }

    // Delete old profile image from Cloudinary if exists
    if (user.profileImage && user.profileImage.public_id) {
      try {
        await cloudinary.uploader.destroy(user.profileImage.public_id);
      } catch (error) {
        console.error("Error deleting old profile image:", error);
      }
    }

    // Update user with new profile image
    user.profileImage = {
      public_id: req.file.filename,
      url: req.file.path,
      filename: req.file.originalname,
      bytes: req.file.size,
      width: req.file.width,
      height: req.file.height,
      uploadedAt: new Date(),
    };

    await user.save();

    // Update session user data
    req.session.user.profileImage = user.profileImage;

    req.flash("success", "Profile image updated successfully!");
    res.redirect("/customer/profile");
  } catch (error) {
    console.error("Update profile image error:", error);
    req.flash("error", "Error updating profile image: " + error.message);
    res.redirect("/customer/profile");
  }
};

// Get Messages Page
exports.getMessages = async (req, res) => {
  try {
    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/messages", {
      user: userData,
      currentPage: "messages",
      messages: [],
    });
  } catch (error) {
    console.error("Get messages error:", error);
    req.flash("error", "Error loading messages");
    res.redirect("/customer/dashboard");
  }
};

exports.getNotices = async (req, res) => {
  try {
    const customerId = req.session.userId;

    if (!customerId) {
      req.flash("error", "Please log in to view notices");
      return res.redirect("/auth/login");
    }

    const userData = req.session.user || { name: "Customer", email: "" };
    const customerObjectId = new mongoose.Types.ObjectId(customerId);
    const customerEmail = userData.email?.toLowerCase() || null;
    const now = new Date();

    // ✅ Global + personal notices for THIS customer
    const notices = await Notice.find({
      isActive: true,
      startDate: { $lte: now },
      $and: [
        // 1️⃣ Active in date range
        {
          $or: [
            { endDate: null },
            { endDate: { $gte: now } }
          ]
        },
        // 2️⃣ Global customer notices OR personal customer notices
        {
          $or: [
            // 🌍 Global: for all customers (or all users), no specific targeting
            {
              targetAudience: { $in: ["all", "customer"] },
              specificUser: null,
              specificEmail: null,
              targetId: null
            },
            // 👤 Personal: only this customer
            { specificUser: customerObjectId },
            { targetId: customerObjectId },
            { specificEmail: customerEmail }
          ]
        }
      ]
    })
      .sort({
        priority: -1,
        createdAt: -1
      })
      .lean();

    res.render("customer/notices", {
      user: userData,
      currentPage: "notices",
      notices: notices || [],
      moment
    });
  } catch (error) {
    console.error("Get notices error:", error);
    req.flash("error", "Error loading notices: " + error.message);
    res.redirect("/customer/dashboard");
  }
};


//get support
exports.getSupport = async (req,res)=>{
  res.render("customer/support")
}

// Project Management
exports.getAddProject = async (req, res) => {
  try {
    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/add-project", {
      user: userData,
      currentPage: "add-project",
      categories: [
        "electrification",
        "architecture",
        "interior-design",
        "general-construction",
      ],
    });
  } catch (error) {
    console.error("Get add project error:", error);
    req.flash("error", "Error loading project form");
    res.redirect("/customer/dashboard");
  }
};

// Get Project Form with step parameter
exports.getProjectForm = async (req, res) => {
  try {
    const { category } = req.params;
    const { step = 1 } = req.query;

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/project-form", {
      user: userData,
      currentPage: "add-project",
      category,
      step: parseInt(step),
      projectData: req.session.projectData || {},
    });
  } catch (error) {
    console.error("Get project form error:", error);
    req.flash("error", "Error loading project form");
    res.redirect("/customer/add-project");
  }
};

exports.postProjectStep1 = async (req, res) => {
  try {
    const { category } = req.params;

    console.log("=== STEP 1 DEBUG ===");
    console.log("Request body:", req.body);

    const {
      title,
      description,
      phone,
      address,
      city,
      state,
      zipCode,
    } = req.body;

    req.session.projectData = {
      ...(req.session.projectData || {}),
      title: title?.trim(),
      description: description?.trim(),
      category,

      contact: {
        ...(req.session.projectData?.contact || {}),
        phone: phone?.trim(),
      },

      location: {
        ...(req.session.projectData?.location || {}),
        address: address?.trim(),
        city: city?.trim(),
        state: state?.trim(),
        zipCode: zipCode?.trim(),
      },
    };

    console.log("Session data after step 1:", req.session.projectData);

    res.redirect(`/customer/project-form/${category}?step=2`);
  } catch (error) {
    console.error("Project step 1 error:", error);
    req.flash("error", "Error saving project details");
    res.redirect("back");
  }
};


exports.postProjectStep2 = async (req, res) => {
  try {
    const { category } = req.params;

    console.log("=== STEP 2 DEBUG ===");
    console.log("Request body:", req.body);
    console.log("Files:", req.files);

    const imageFiles = req.files?.images || [];
    const documentFiles = req.files?.documents || [];

    const processedImages = imageFiles.map((file) => ({
      public_id: file.filename,
      url: file.path,
      filename: file.originalname,
      format: file.format,
      bytes: file.size,
      width: file.width,
      height: file.height,
      createdAt: new Date(),
    }));

    const processedDocuments = documentFiles.map((file) => ({
      public_id: file.filename,
      url: file.path,
      filename: file.originalname,
      format: file.format,
      bytes: file.size,
      originalName: file.originalname,
      uploadedAt: new Date(),
    }));

    req.session.projectData = {
      ...req.session.projectData,
      requirements: req.body.requirements,
      specifications: req.body.specifications || {},
      images: processedImages,
      documents: processedDocuments,
    };

    console.log("Session data after step 2:", req.session.projectData);

    res.redirect(`/customer/project-form/${category}?step=3`);
  } catch (error) {
    console.error("Project step 2 error:", error);
    req.flash("error", "Error uploading files: " + error.message);
    res.redirect("back");
  }
};


// Bid Management
exports.selectBid = async (req, res) => {
  try {
    const { bidId } = req.params;

    const bid = await Bid.findById(bidId)
      .populate("project")
      .populate("seller");

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("back");
    }

    // Check if project belongs to customer
    if (bid.project.customer.toString() !== req.session.userId.toString()) {
      req.flash("error", "Unauthorized action");
      return res.redirect("back");
    }

    // Update bid status to won
    bid.status = "won";
    bid.isSelected = true;
    await bid.save();

    // Update other bids for this project to lost
    await Bid.updateMany(
      {
        project: bid.project._id,
        _id: { $ne: bidId },
        status: "submitted",
      },
      { status: "lost" }
    );

    // Update project with selected bid and change status
    const project = await Project.findById(bid.project._id);
    project.selectedBid = bidId;
    project.status = "in-progress";
    await project.save();

    req.flash(
      "success",
      `Bid selected successfully! ${
        bid.seller.companyName || bid.seller.name
      } has been awarded the project.`
    );
    res.redirect(`/customer/project/${bid.project._id}`);
  } catch (error) {
    console.error("Bid selection error:", error);
    req.flash("error", "Error selecting bid");
    res.redirect("back");
  }
};
// Controller function to render edit project form
exports.editProject = async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log('🔍 EDIT PROJECT REQUEST - ID:', id);
    
    // Validate project ID
    if (!id) {
      console.log('❌ No project ID provided');
      req.flash("error", "Project ID is required");
      return res.redirect("/customer/my-projects");
    }
    
    // Check if it's a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.log('❌ Invalid MongoDB ObjectId:', id);
      req.flash("error", "Invalid project ID format");
      return res.redirect("/customer/my-projects");
    }

    // Find the project with populated data
    const project = await Project.findById(id)
      .populate('customer', 'name email');
    
    if (!project) {
      console.log('❌ Project not found in database');
      req.flash("error", "Project not found");
      return res.redirect("/customer/my-projects");
    }

    console.log('✅ Project found:', {
      id: project._id,
      title: project.title,
      status: project.status,
      adminStatus: project.adminStatus
    });

    // Check if user owns the project
    const userId = req.session.userId || req.user?._id;
    if (!userId) {
      console.log('❌ User not logged in');
      req.flash("error", "Please log in to edit projects");
      return res.redirect("/login");
    }
    
    if (project.customer._id.toString() !== userId.toString()) {
      console.log('❌ Unauthorized access attempt');
      req.flash("error", "You do not own this project");
      return res.redirect("/customer/my-projects");
    }

    // Allow only drafted or defected projects to be edited
    if (project.status !== "drafted" && project.status !== "defected") {
      console.log('❌ Project not in editable state:', project.status);
      req.flash("error", "Only drafted or defected projects can be edited");
      return res.redirect("/customer/my-projects");
    }

    // Get user data
    const userData = req.session.user || req.user || { name: "Customer", email: "" };

    // Render the edit form
    res.render("customer/project-edit", {
      title: `Edit ${project.title}`,
      user: userData,
      currentPage: "projects",
      project: project,
      category: project.category,
      csrfToken: req.csrfToken ? req.csrfToken() : '',
      messages: req.flash()
    });
    
  } catch (error) {
    console.error("❌ Edit project error:", error);
    req.flash("error", "Error loading project: " + error.message);
    res.redirect("/customer/my-projects");
  }
};
// Controller function to update project with file handling
// Controller function to update project with file handling
exports.updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    const files = req.files || {};

    console.log('🔍 UPDATE PROJECT REQUEST:');
    console.log('Project ID:', id);
    console.log('Body keys:', Object.keys(updateData));
    console.log('Files:', {
      images: files.images?.length || 0,
      documents: files.documents?.length || 0,
      projectImage: files.projectImage?.length || 0
    });

    // Validate project ID
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      console.log('❌ Invalid project ID');
      req.flash("error", "Invalid project ID");
      return res.redirect("/customer/my-projects");
    }

    // Find project
    const project = await Project.findById(id);
    
    if (!project) {
      console.log('❌ Project not found');
      req.flash("error", "Project not found");
      return res.redirect("/customer/my-projects");
    }

    console.log('✅ Project found:', project.title);

    // Check ownership
    const userId = req.session.userId || req.user?._id;
    if (project.customer.toString() !== userId.toString()) {
      console.log('❌ Unauthorized update attempt');
      req.flash("error", "You are not authorized to update this project");
      return res.redirect("/customer/my-projects");
    }

    // Only allow drafted or defected projects to be updated
    if (project.status !== "drafted" && project.status !== "defected") {
      console.log('❌ Project not in editable state:', project.status);
      req.flash("error", "Only drafted or defected projects can be edited");
      return res.redirect("/customer/my-projects");
    }

    // ============ HANDLE FILE UPLOADS ============
    
    // Handle images - REPLACE ALL existing images
    if (files.images && files.images.length > 0) {
      console.log('📸 Processing', files.images.length, 'new images');
      
      // Delete old images from cloudinary
      if (project.images && project.images.length > 0) {
        console.log(`🗑️ Deleting ${project.images.length} old images`);
        for (const img of project.images) {
          try {
            await cloudinary.uploader.destroy(img.public_id);
            console.log(`✅ Deleted old image: ${img.public_id}`);
          } catch (err) {
            console.warn(`⚠️ Could not delete old image:`, err.message);
          }
        }
      }
      
      // Upload new images
      const newImages = [];
      for (const file of files.images) {
        try {
          console.log(`📤 Uploading image: ${file.originalname}`);
          
          const result = await cloudinary.uploader.upload(file.path, {
            folder: 'project_images',
            resource_type: 'image',
            width: 1200,
            height: 800,
            crop: 'limit'
          });
          
          newImages.push({
            public_id: result.public_id,
            url: result.secure_url,
            filename: file.originalname,
            format: result.format,
            bytes: result.bytes,
            width: result.width,
            height: result.height,
            createdAt: new Date()
          });
          
          console.log(`✅ Uploaded: ${result.public_id}`);
        } catch (uploadErr) {
          console.error('❌ Image upload error:', uploadErr);
        }
      }
      
      if (newImages.length > 0) {
        project.images = newImages;
        console.log(`✅ Replaced with ${newImages.length} new images`);
      }
    }

    // Handle projectImage (featured image)
    if (files.projectImage && files.projectImage.length > 0) {
      console.log('🌟 Processing featured image');
      const file = files.projectImage[0];
      
      try {
        // If there's an existing featured image, delete it
        if (project.featuredImage && project.featuredImage.public_id) {
          try {
            await cloudinary.uploader.destroy(project.featuredImage.public_id);
            console.log(`🗑️ Deleted old featured image: ${project.featuredImage.public_id}`);
          } catch (err) {
            console.warn(`⚠️ Could not delete old featured image:`, err.message);
          }
        }
        
        const result = await cloudinary.uploader.upload(file.path, {
          folder: 'project_featured',
          resource_type: 'image',
          width: 800,
          height: 600,
          crop: 'fill'
        });
        
        // Set as featured image
        project.featuredImage = {
          public_id: result.public_id,
          url: result.secure_url,
          updatedAt: new Date()
        };
        
        console.log('✅ Updated featured image');
        
        // Also add to images array if not already there
        if (!project.images.some(img => img.public_id === result.public_id)) {
          project.images.push({
            public_id: result.public_id,
            url: result.secure_url,
            filename: file.originalname,
            format: result.format,
            bytes: result.bytes,
            width: result.width,
            height: result.height,
            createdAt: new Date()
          });
        }
      } catch (uploadErr) {
        console.error('❌ Featured image upload error:', uploadErr);
      }
    }

    // Handle documents - REPLACE ALL existing documents
    if (files.documents && files.documents.length > 0) {
      console.log('📄 Processing', files.documents.length, 'new documents');
      
      // Delete old documents from cloudinary
      if (project.documents && project.documents.length > 0) {
        console.log(`🗑️ Deleting ${project.documents.length} old documents`);
        for (const doc of project.documents) {
          try {
            await cloudinary.uploader.destroy(doc.public_id, {
              resource_type: 'raw'
            });
            console.log(`✅ Deleted old document: ${doc.public_id}`);
          } catch (err) {
            console.warn(`⚠️ Could not delete old document:`, err.message);
          }
        }
      }
      
      // Upload new documents
      const newDocuments = [];
      for (const file of files.documents) {
        try {
          console.log(`📤 Uploading document: ${file.originalname}`);
          
          const result = await cloudinary.uploader.upload(file.path, {
            folder: 'project_documents',
            resource_type: 'raw'
          });
          
          newDocuments.push({
            public_id: result.public_id,
            url: result.secure_url,
            filename: file.originalname,
            format: file.mimetype.split('/')[1] || 'pdf',
            bytes: file.size,
            originalName: file.originalname,
            uploadedAt: new Date()
          });
          
          console.log(`✅ Uploaded: ${result.public_id}`);
        } catch (uploadErr) {
          console.error('❌ Document upload error:', uploadErr);
        }
      }
      
      if (newDocuments.length > 0) {
        project.documents = newDocuments;
        console.log(`✅ Replaced with ${newDocuments.length} new documents`);
      }
    }

    // ============ UPDATE BASIC FIELDS ============
    
    // Basic text fields
    const basicFields = [
      'title', 'description', 'requirements', 'phone'
    ];
    
    basicFields.forEach(field => {
      if (updateData[field] !== undefined && updateData[field] !== '') {
        if (field === 'phone') {
          // Update contact phone
          project.contact = project.contact || {};
          project.contact.phone = updateData[field];
        } else {
          project[field] = updateData[field];
        }
        console.log(`📝 Updated ${field}: ${updateData[field]}`);
      }
    });

    // Update location
    if (updateData.address || updateData.city || updateData.state || updateData.zipCode) {
      project.location = project.location || {};
      if (updateData.address) project.location.address = updateData.address;
      if (updateData.city) project.location.city = updateData.city;
      if (updateData.state) project.location.state = updateData.state;
      if (updateData.zipCode) project.location.zipCode = updateData.zipCode;
      console.log('📍 Updated location');
    }

    // Update category and specifications
    if (updateData.category) {
      project.category = updateData.category;
      
      // Handle category-specific fields
      if (updateData.category === 'electrification') {
        if (!project.specifications) project.specifications = new Map();
        if (updateData['specifications[voltage]']) {
          project.specifications.set('voltage', updateData['specifications[voltage]']);
        }
        if (updateData['specifications[wiringType]']) {
          project.specifications.set('wiringType', updateData['specifications[wiringType]']);
        }
      } else if (updateData.category === 'architecture') {
        if (!project.specifications) project.specifications = new Map();
        if (updateData['specifications[buildingType]']) {
          project.specifications.set('buildingType', updateData['specifications[buildingType]']);
        }
        if (updateData['specifications[floorArea]']) {
          project.specifications.set('floorArea', updateData['specifications[floorArea]']);
        }
      }
    }

    // Update timestamps
    project.updatedAt = new Date();

    // ============ HANDLE RESUBMISSION ============
    
    // Check if this is a resubmission (after rejection/defect)
    if (updateData.resubmit === 'true' && 
        (project.adminStatus === 'rejected' || project.adminStatus === 'defected')) {
      
      console.log('🔄 Resubmitting project for admin review');
      
      // Reset admin status
      project.adminStatus = 'pending';
      project.adminRemarks = '';
      project.adminVerifiedAt = null;
      project.adminVerifiedBy = null;
      project.status = 'submitted'; // Change status to submitted
      
      console.log('✅ Project marked for resubmission');
    }

    // Save the project
    await project.save();
    
    console.log('✅ Project updated successfully!');
    
    // ============ ADD NOTICE AND EMAIL LOGIC ============
    
    // Check if this is a resubmission to notify admin
    if (updateData.resubmit === 'true' && 
        (project.adminStatus === 'pending' && project.status === 'submitted')) {
      
      console.log('📧 Sending resubmission notification to admin...');
      
      try {
    
        
        // Get customer info (populate if not already populated)
        let customerInfo;
        if (project.customer && typeof project.customer === 'object' && project.customer.name) {
          customerInfo = project.customer;
        } else {
          // Populate customer if needed
          const populatedProject = await Project.findById(project._id).populate('customer', 'name email');
          customerInfo = populatedProject.customer;
        }
        
        // 1. Send email to all admins
        const adminUsers = await User.find({ role: 'admin' }).select('_id email name');
        
        if (adminUsers && adminUsers.length > 0) {
          console.log(`📧 Found ${adminUsers.length} admin(s) to notify`);
          
          for (const admin of adminUsers) {
            try {
              await EmailService.sendProjectResubmitted(
                admin.email,
                project.title,
                customerInfo?.name || 'Customer'
              );
              console.log(`✅ Email sent to admin: ${admin.email}`);
            } catch (emailErr) {
              console.error(`❌ Failed to send email to ${admin.email}:`, emailErr.message);
            }
          }
        } else {
          // Fallback to ADMIN_EMAIL from environment if no admin users found
          const adminEmail = process.env.ADMIN_EMAIL;
          if (adminEmail) {
            try {
              await EmailService.sendProjectResubmitted(
                adminEmail,
                project.title,
                customerInfo?.name || 'Customer'
              );
              console.log(`✅ Email sent to admin email from env: ${adminEmail}`);
            } catch (emailErr) {
              console.error(`❌ Failed to send email to ${adminEmail}:`, emailErr.message);
            }
          } else {
            console.warn('⚠️ No admin users found and ADMIN_EMAIL not set in environment');
          }
        }
        
        // 2. Create notice for admin users
        try {
          const notice = new Notice({
            title: `Project Resubmitted: ${project.title}`,
            content: `The project "${project.title}" has been updated and resubmitted by ${customerInfo?.name || 'a customer'} for admin review.`,
            type: 'update',
            targetAudience: ['admin'],
            priority: 'medium',
            createdBy: customerInfo?._id || userId,
            startDate: new Date(),
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Show for 7 days
          });
          
          await notice.save();
          console.log(`📋 Notice created for admin users: ${notice.title}`);
        } catch (noticeErr) {
          console.error('❌ Failed to create notice:', noticeErr.message);
        }
        
      } catch (notificationErr) {
        // Don't break the main flow if notification fails
        console.error('⚠️ Error in notification process:', notificationErr.message);
      }
    }
    
    // ============ END NOTICE AND EMAIL LOGIC ============
    
    // Set success flash message
    if (updateData.resubmit === 'true') {
      req.flash("success", "Project updated and resubmitted for admin review!");
    } else {
      req.flash("success", "Project updated successfully!");
    }
    
    res.redirect("/customer/my-projects");

  } catch (error) {
    console.error('❌ Error updating project:', error);
    
    req.flash("error", "Error updating project: " + error.message);
    res.redirect("/customer/my-projects");
  }
};
exports.deleteProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/customer/my-projects");
    }

    if (project.customer.toString() !== req.session.userId.toString()) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    // Only allow deletion of drafted or defected projects
    if (project.status !== "drafted" && project.status !== "defected") {
      req.flash("error", "Only drafted or defected projects can be deleted");
      return res.redirect("/customer/my-projects");
    }

    // Delete associated images from cloudinary
    for (const image of project.images) {
      await cloudinary.uploader.destroy(image.public_id);
    }

    await Project.findByIdAndDelete(req.params.id);

    req.flash("success", "Project deleted successfully");
    res.redirect("/customer/my-projects");
  } catch (error) {
    console.error("Delete project error:", error);
    req.flash("error", "Error deleting project");
    res.redirect("/customer/my-projects");
  }
};

exports.removeImage = async (req, res) => {
  try {
    const { projectId, imageId } = req.params;
    
    const project = await Project.findById(projectId);

    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/customer/my-projects");
    }

    if (project.customer.toString() !== req.session.userId.toString()) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    // Find the image to remove
    const imageIndex = project.images.findIndex(img => img.public_id === imageId);
    
    if (imageIndex === -1) {
      req.flash("error", "Image not found");
      return res.redirect(`/customer/edit-project/${projectId}`);
    }

    // Remove from cloudinary
    await cloudinary.uploader.destroy(imageId);
    
    // Remove from project
    project.images.splice(imageIndex, 1);
    await project.save();

    req.flash("success", "Image removed successfully");
    res.redirect(`/customer/edit-project/${projectId}`);
  } catch (error) {
    console.error("Remove image error:", error);
    req.flash("error", "Error removing image");
    res.redirect("/customer/my-projects");
  }
};

// Add Image to Project
exports.addProjectImage = async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!req.file) {
      req.flash("error", "Please select an image to upload");
      return res.redirect("back");
    }

    const project = await Project.findById(projectId);

    if (
      !project ||
      project.customer.toString() !== req.session.userId.toString()
    ) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("back");
    }

    if (project.status !== "drafted") {
      req.flash("error", "Only drafted projects can be modified");
      return res.redirect("back");
    }

    const imageData = {
      public_id: req.file.filename,
      url: req.file.path,
      filename: req.file.originalname,
      format: req.file.format,
      bytes: req.file.size,
      width: req.file.width,
      height: req.file.height,
    };

    await project.addImage(imageData);

    req.flash("success", "Image added successfully!");
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Add project image error:", error);
    req.flash("error", "Error adding image: " + error.message);
    res.redirect("back");
  }
};

// Remove Image from Project
exports.removeProjectImage = async (req, res) => {
  try {
    const { projectId, publicId } = req.params;

    const project = await Project.findById(projectId);

    if (
      !project ||
      project.customer.toString() !== req.session.userId.toString()
    ) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("back");
    }

    if (project.status !== "drafted") {
      req.flash("error", "Only drafted projects can be modified");
      return res.redirect("back");
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(publicId);

    // Remove from database
    await project.removeImage(publicId);

    req.flash("success", "Image removed successfully!");
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Remove project image error:", error);
    req.flash("error", "Error removing image: " + error.message);
    res.redirect("back");
  }
};

// Remove Document from Project
exports.removeProjectDocument = async (req, res) => {
  try {
    const { projectId, publicId } = req.params;

    const project = await Project.findById(projectId);

    if (
      !project ||
      project.customer.toString() !== req.session.userId.toString()
    ) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("back");
    }

    if (project.status !== "drafted") {
      req.flash("error", "Only drafted projects can be modified");
      return res.redirect("back");
    }

    // Delete from Cloudinary
    await cloudinary.uploader.destroy(publicId);

    // Remove from database
    project.documents = project.documents.filter(
      (doc) => doc.public_id !== publicId
    );
    await project.save();

    req.flash("success", "Document removed successfully!");
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Remove project document error:", error);
    req.flash("error", "Error removing document: " + error.message);
    res.redirect("back");
  }
};
// In customerController.js - Enhance uploadCustomerContract function

exports.downloadContract = async (req, res) => {
  try {
    const { bidId } = req.params;

    const bid = await Bid.findById(bidId)
      .populate("project")
      .populate("seller")
      .populate("customer");

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("back");
    }

    // Check if contract already exists and has final version
    const existingContract = await Contract.findOne({ bid: bidId });

    if (existingContract && existingContract.finalContract?.url) {
      return res.redirect(existingContract.finalContract.url);
    }

    if (existingContract && existingContract.customerSignedContract?.url) {
      return res.redirect(existingContract.customerSignedContract.url);
    }

    // Generate contract template
    const contractContent = this.generateContractTemplate(bid);

    // Set response headers for download
    res.setHeader("Content-Type", "text/plain");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=contract-${bidId}.txt`
    );
    res.send(contractContent);
  } catch (error) {
    console.error("Contract download error:", error);
    req.flash("error", "Error generating contract");
    res.redirect("back");
  }
};
exports.uploadCustomerContract = async (req, res) => {
  try {
    const { bidId } = req.body;
    const customerId = req.session.userId;

    console.log("=== UPLOAD CUSTOMER CONTRACT DEBUG ===");
    console.log("Raw bidId from request:", bidId);
    console.log("Customer ID:", customerId);
    console.log("File received:", req.file);

    if (!req.file) {
      req.flash("error", "Please select a signed contract file");
      return res.redirect("back");
    }

    // 1) Normalize bidId
    let actualBidId = bidId;

    if (typeof bidId === "string" && bidId.includes("ObjectId")) {
      console.log("⚠️ Detected stringified bid object, extracting _id...");
      const match = bidId.match(/ObjectId\\(\"([a-f0-9]+)\"\\)/);
      if (match && match[1]) {
        actualBidId = match[1];
        console.log("✅ Extracted bidId:", actualBidId);
      } else {
        throw new Error("Invalid bidId format");
      }
    }

    if (!mongoose.Types.ObjectId.isValid(actualBidId)) {
      console.error("❌ Invalid bidId:", actualBidId);
      req.flash("error", "Invalid bid identifier");
      return res.redirect("/customer/my-projects");
    }

    console.log("🔍 Searching for bid with ID:", actualBidId);

    // Populate project + seller so we can send notices & emails
    const bid = await Bid.findOne({ _id: actualBidId })
      .populate("project")
      .populate("seller", "name email");

    if (!bid) {
      console.error("❌ Bid not found with ID:", actualBidId);
      req.flash("error", "Bid not found");
      return res.redirect("/customer/my-projects");
    }

    // Check ownership
    if (bid.project.customer.toString() !== customerId) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    const contract = await Contract.findOne({ bid: actualBidId });
    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/customer/my-projects");
    }

    const status = contract.status;
    const rejection = contract.currentRejection || null;
    const partyReq = rejection?.partyRequired;

    const isInitialUpload = status === "pending-customer";
    const isCorrectionFlow = status === "correcting";

    if (!isInitialUpload && !isCorrectionFlow) {
      console.log("❌ Customer tried uploading in invalid status:", status);
      req.flash("error", "You cannot upload contract at this stage.");
      return res.redirect("/customer/my-projects");
    }

    if (isCorrectionFlow) {
      if (!rejection) {
        req.flash("error", "No active correction request found.");
        return res.redirect("/customer/my-projects");
      }

      const customerCorrectionRequired =
        partyReq === "customer" || partyReq === "both";

      if (!customerCorrectionRequired) {
        req.flash(
          "error",
          "No corrections are currently required from you for this contract."
        );
        return res.redirect("/customer/my-projects");
      }
    }

    // 2) Delete old customer file if any (Cloudinary cleanup)
    if (
      contract.customerSignedContract &&
      contract.customerSignedContract.public_id
    ) {
      const oldPublicId = contract.customerSignedContract.public_id;
      console.log("🧹 Deleting old customer contract from Cloudinary:", oldPublicId);
      try {
        await cloudinary.uploader.destroy(oldPublicId, { resource_type: "raw" });
      } catch (eRaw) {
        try {
          await cloudinary.uploader.destroy(oldPublicId, { resource_type: "image" });
        } catch (eImg) {
          console.warn(
            "⚠️ Could not delete old Cloudinary customer contract:",
            eRaw?.message || eRaw,
            eImg?.message || eImg
          );
        }
      }
    }

    // 3) Save NEW customer signed contract
    contract.customerSignedContract = {
      public_id: req.file.filename || req.file.public_id,
      url: req.file.path || req.file.secure_url,
      filename: req.file.originalname,
      bytes: req.file.size,
      uploadedAt: new Date(),
      signatureDate: new Date(),
      uploadedBy: "customer",
    };

    const customerSession = req.session.user || {};
    const customerName =
      customerSession.name || customerSession.email || "Customer";

    // 4) Determine next status + notices + emails
    if (isInitialUpload) {
      // FIRST TIME: pending-customer -> pending-seller
      contract.status = "pending-seller";
      contract.currentStep = 2;
      contract.updatedAt = new Date();
      await contract.save();

      // Notice for seller
      await Notice.create({
        title: `Customer Contract Uploaded - ${bid.project.title}`,
        content:
          `Customer ${customerName} has uploaded their signed contract for "${bid.project.title}". ` +
          `You can now download the template and upload your signed contract.`,
        targetAudience: ["seller"],
        specificUser: bid.seller?._id || null,
        specificEmail: bid.seller?.email ? bid.seller.email.toLowerCase() : null,
        type: "info",
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: customerId,
      });

      // Email to seller
      if (bid.seller?.email) {
        await EmailService.sendCustomerSignedContractToSeller(
          bid.seller.email,
          bid.project.title,
          customerName
        );
      }

      req.flash(
        "success",
        "Contract uploaded successfully! Seller will now upload their contract."
      );
    } else if (isCorrectionFlow) {
      // ✅ SIMPLIFIED CORRECTION FLOW:
      // customer re-uploads -> ALWAYS go to pending-admin (no waiting for seller)
      if (!contract.currentRejection) {
        contract.currentRejection = {};
      }

      contract.currentRejection.customerCorrected = true;
      contract.currentRejection.customerCorrectedAt = new Date();

      console.log("✅ Customer correction complete; sending to admin review.");
      await contract.resolveRejection();

      // Notice for admin
      await Notice.create({
        title: `Corrected Contract Ready - ${bid.project.title}`,
        content:
          `Customer ${customerName} has uploaded the corrected signed contract for "${bid.project.title}". ` +
          `The contract is now ready for admin approval.`,
        targetAudience: ["admin"],
        type: "warning",
        priority: "high",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: customerId,
      });

      // Email to admin
      await EmailService.sendCorrectedContractReadyToAdmin(bid.project.title);

      req.flash(
        "success",
        "Corrected contract uploaded successfully! Waiting for admin approval."
      );
    }

    return res.redirect(`/customer/project/${bid.project._id}`);
  } catch (error) {
    console.error("❌ Upload customer contract error:", error);
    req.flash("error", "Error uploading contract: " + error.message);
    return res.redirect("back");
  }
};



exports.generateContractTemplate = (bid) => {
  // Add null checks for timeline
  const timelineText =
    bid.timeline && bid.timeline.startDate && bid.timeline.endDate
      ? `${new Date(bid.timeline.startDate).toDateString()} to ${new Date(
          bid.timeline.endDate
        ).toDateString()}`
      : "To be determined";

  return `
CONTRACT AGREEMENT

This Agreement is made on ${new Date().toDateString()} between:

Customer: ${bid.customer?.name || "Customer"}
Email: ${bid.customer?.email || "N/A"}

AND

Service Provider: ${
    bid.seller?.companyName || bid.seller?.name || "Service Provider"
  }
Email: ${bid.seller?.email || "N/A"}

PROJECT: ${bid.project?.title || "Project"}
AGREED AMOUNT: $${bid.amount || "0"}
TIMELINE: ${timelineText}

Terms and Conditions:
1. The Service Provider agrees to complete the work as described in the project requirements.
2. The Customer agrees to make payments as scheduled.
3. Both parties agree to resolve disputes through mediation.
4. This contract is binding upon both parties.

Signatures:

_________________________
Customer Signature

_________________________
Service Provider Signature

Date: ___________________
    `;
};

// View Contract
exports.viewContract = async (req, res) => {
  try {
    const { projectId } = req.params;

    const contract = await Contract.findOne({ project: projectId })
      .populate("customer", "name email")
      .populate("seller", "name companyName email")
      .populate("project", "title description requirements")
      .populate("bid", "amount proposal timeline");

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect(`/customer/project/${projectId}`);
    }

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("/customer/contract-view", {
      user: userData,
      currentPage: "projects",
      contract,
      moment: require("moment"),
    });
  } catch (error) {
    console.error("View contract error:", error);
    req.flash("error", "Error loading contract");
    res.redirect("back");
  }
};

// Download Certificate - NEW
exports.downloadCertificate = async (req, res) => {
  try {
    const { bidId } = req.params;
    const customerId = req.session.userId;

    const bid = await Bid.findOne({ _id: bidId, customer: customerId });
    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/customer/my-projects");
    }

    if (!bid.certificateGenerated || !bid.certificateUrl) {
      req.flash("error", "Certificate not yet generated");
      return res.redirect("/customer/my-projects");
    }

    // Redirect to certificate URL
    res.redirect(bid.certificateUrl);
  } catch (error) {
    console.error("Download certificate error:", error);
    req.flash("error", "Error downloading certificate: " + error.message);
    res.redirect("/customer/my-projects");
  }
};

// Update Profile Information
exports.getupdateProfile= async (req, res) => {
  try {
    const user = await User.findById(req.session.userId);
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/customer/profile");
    }

    res.render('customer/editProfile', { user });
  } catch (error) {
    console.error("Get profile edit error:", error);
    req.flash("error", "Error loading profile edit page");
    res.redirect("/customer/profile");
  }
};


// Update Profile Information
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, address, city, state, zipCode, bio } = req.body;

    const user = await User.findById(req.session.userId);

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/customer/profile");
    }

    user.name = name;
    user.phone = phone;
    user.bio = bio;
    user.address = {
      street: address,
      city: city,
      state: state,
      zipCode: zipCode,
    };

    await user.save();

    // Update session
    req.session.user.name = user.name;
    req.session.user.phone = user.phone;

    req.flash("success", "Profile updated successfully!");
    res.redirect("/customer/profile");
  } catch (error) {
    console.error("Update profile error:", error);
    req.flash("error", "Error updating profile: " + error.message);
    res.redirect("/customer/profile");
  }
};

exports.changePasswordPage = (req, res) => {
  res.render('customer/changePassword', { messages: req.flash(), user: req.session.user });
}


// Change Password
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (newPassword !== confirmPassword) {
      req.flash("error", "New passwords do not match");
      return res.redirect("/customer/profile");
    }

    if (newPassword.length < 6) {
      req.flash("error", "Password must be at least 6 characters long");
      return res.redirect("/customer/profile");
    }

    const user = await User.findById(req.session.userId);

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/customer/profile");
    }

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      req.flash("error", "Current password is incorrect");
      return res.redirect("/customer/profile");
    }

    // Update password
    user.password = newPassword;
    await user.save();

    req.flash("success", "Password changed successfully!");
    res.redirect("/customer/profile");
  } catch (error) {
    console.error("Change password error:", error);
    req.flash("error", "Error changing password: " + error.message);
    res.redirect("/customer/profile");
  }
};

exports.downloadContractTemplate = async (req, res) => {
  try {
    const { bidId } = req.params;
    const customerId = req.session.userId;

    console.log("=== 📥 DOWNLOAD CONTRACT TEMPLATE REQUEST START ===");
    console.log("Raw req.params.bidId:", bidId);
    console.log("Customer ID from session:", customerId);

    // ✅ Handle weird bidId formats (string or object-like string)
    let extractedBidId;
    if (typeof bidId === "string") {
      const match = bidId.match(/ObjectId\("([a-f0-9]+)"\)/i);
      extractedBidId = match ? match[1] : bidId;
    } else if (bidId && typeof bidId === "object" && bidId._id) {
      extractedBidId = bidId._id.toString();
    } else {
      extractedBidId = bidId?.toString?.() || bidId;
    }

    console.log("🆔 Extracted Bid ID:", extractedBidId);

    // ✅ Fetch bid
    const bid = await Bid.findOne({ _id: extractedBidId }).populate("project");
    console.log("📄 Bid fetched:", bid ? "✅ Found" : "❌ Not Found");

    if (!bid) {
      console.log("❌ No bid found for ID:", extractedBidId);
      req.flash("error", "Bid not found");
      return res.redirect("/customer/my-projects");
    }

    console.log("📂 Bid.project:", bid.project ? "✅ Present" : "❌ Missing");
    if (bid.project) {
      console.log("🔗 bid.project.customer:", bid.project.customer);
      console.log("🧍 Customer to compare:", customerId);
      console.log(
        "Comparison Result:",
        bid.project.customer?.toString() === customerId
      );
    }

    // ✅ Access control
    if (!bid.project || bid.project.customer.toString() !== customerId) {
      console.log("🚫 Unauthorized access detected!");
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    // ✅ Fetch contract
    const contract = await Contract.findOne({ bid: extractedBidId });
    console.log("📄 Contract fetched:", contract ? "✅ Found" : "❌ Not Found");

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/customer/my-projects");
    }

    if (!contract.customerTemplate || !contract.customerTemplate.url) {
      console.log("❌ Contract template missing");
      req.flash("error", "Contract template not available yet");
      return res.redirect("/customer/my-projects");
    }

    const publicId = contract.customerTemplate.public_id
      ? contract.customerTemplate.public_id
      : contract.customerTemplate.url.split("/upload/")[1]?.split(".pdf")[0];

    console.log("📂 Extracted publicId:", publicId);

    // ✅ Generate signed private download URL
    const signedUrl = cloudinary.utils.private_download_url(publicId, "pdf", {
      resource_type: "raw", // Required for PDFs
      type: "authenticated", // Since file was uploaded as authenticated
      attachment: true, // Force download
    });

    console.log("🔗 Cloudinary Signed Download URL:", signedUrl);

    // ✅ Set headers for download (optional)
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="contract_template_${extractedBidId}.pdf"`
    );
    res.setHeader("Content-Type", "application/pdf");

    console.log("✅ Redirecting user to signed Cloudinary URL...");
    console.log("=== ✅ DOWNLOAD CONTRACT TEMPLATE END ===\n");

    return res.redirect(signedUrl);
  } catch (error) {
    console.error("❌ Download contract template error:", error);
    req.flash("error", "Error downloading contract template: " + error.message);
    return res.redirect("/customer/my-projects");
  }
};

// NEW: Submit project for admin verification
exports.submitForVerification = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId);
    
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    if (project.adminStatus !== 'pending' && project.adminStatus !== 'rejected') {
      req.flash("error", "Project cannot be submitted for verification");
      return res.redirect("/customer/my-projects");
    }

    project.adminStatus = 'pending';
    project.status = 'pending';
    await project.save();

    // Notify admin
    const Notice = require("../models/Notice");
    await Notice.create({
      title: `Project Submitted for Verification - ${project.title}`,
      content: `Project "${project.title}" has been submitted for admin verification.`,
      targetAudience: "admin",
      noticeType: "info",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    req.flash("success", "Project submitted for admin verification successfully!");
    res.redirect("/customer/my-projects");
  } catch (error) {
    console.error("Submit for verification error:", error);
    req.flash("error", "Error submitting project for verification");
    res.redirect("/customer/my-projects");
  }
};

// NEW: Get top 10 bids for round 1 selection

// NEW: Get round 2 bids for winner selection
exports.getRound2Bids = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId);
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    if (project.biddingRounds.currentRound !== 2.5) {
      req.flash("error", "Round 2 not completed yet");
      return res.redirect(`/customer/project/${projectId}`);
    }

    const round2Bids = await Bid.find({
      project: projectId,
      round: 2,
      selectionStatus: 'top3'
    })
    .populate("seller", "name companyName email phone rating profileImage yearsOfExperience specialization companyDocuments")
    .sort({ amount: -1 });

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/round2-selection", {
      user: userData,
      currentPage: "projects",
      project: project,
      bids: round2Bids,
      moment: require("moment")
    });
  } catch (error) {
    console.error("Get round 2 bids error:", error);
    req.flash("error", "Error loading round 2 bids");
    res.redirect("/customer/my-projects");
  }
};

exports.postProjectStep3 = async (req, res) => {
  const category =
    req.params.category ||
    req.body.category ||
    req.query.category ||
    req.session.projectData?.category ||
    "general";

  try {
    const customerId = req.session.userId;

    if (!req.session.projectData) {
      req.flash("error", "Project data not found.");
      return res.redirect("/customer/add-project");
    }

    const location = req.session.projectData.location;

    if (
      !location ||
      !location.address ||
      !location.city ||
      !location.state ||
      !location.zipCode
    ) {
      req.flash("error", "Please complete all location details in Step 1.");
      return res.redirect(`/customer/project-form/${category}`);
    }

    const bidEndDate = moment(req.body.bidEndDate).utc().toDate();
    const endDate = moment(req.body.endDate).utc().toDate();
    const startDate = moment().add(3, "minutes").utc().toDate();

    const projectData = {
      title: req.session.projectData.title?.trim(),
      description: req.session.projectData.description?.trim(),
      category,
      customer: customerId,

      status: "submitted",
      adminStatus: "pending",

      timeline: { startDate, endDate },

      bidSettings: {
        startingBid: parseFloat(req.body.startingBid),
        bidEndDate,
        isActive: false,
      },

      location: location,

      contact: {
        phone: req.session.projectData.contact?.phone,
        email: req.session.user?.email || "",
      },

      requirements: req.session.projectData.requirements,
      specifications: req.session.projectData.specifications,

      images: req.session.projectData.images || [],
      documents: req.session.projectData.documents || [],

      isPublic: false,
    };

    const project = new Project(projectData);
    await project.save();

    const userData = req.session.user;

    await Notice.create({
      title: `New Project Submitted - ${project.title}`,
      content: `A new project "${project.title}" has been submitted by ${
        userData.name || userData.email
      } for admin verification.`,
      targetAudience: ["admin"],
      type: "info",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: userData._id,
    });

    const admins = await User.find({ role: "admin" })

    for (const admin of admins) {
      await EmailService.sendAdminProjectSubmitted(
        admin.email,
        project.title,
        userData.name || userData.email
      );
    }

    delete req.session.projectData;

    req.flash("success", "Project submitted successfully for admin verification!");
    res.redirect("/customer/my-projects");

  } catch (error) {
    console.error("Project creation error:", error);
    req.flash("error", "Error creating project");
    res.redirect(`/customer/project-form/${category}?step=3`);
  }
};


// NEW: Edit and resubmit rejected project
exports.editAndResubmitProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId).populate("customer", "name");

    if (!project || project.customer._id.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    if (project.adminStatus !== "rejected") {
      req.flash("error", "Only rejected projects can be edited and resubmitted");
      return res.redirect("/customer/my-projects");
    }

    // ✅ Resubmit project
    await project.resubmitForVerification();

    // ===============================
    // 🔔 CREATE NOTICE (ALL ADMINS)
    // ===============================
    await Notice.create({
      title: `Project Resubmitted - ${project.title}`,
      content: `
Project "${project.title}" has been edited and resubmitted for verification.

Customer: ${project.customer.name}
      `,
      targetAudience: ["admin"], // ✅ ALL ADMINS
      type: "info",
      priority: "high",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    // ===============================
    // 📧 EMAIL ALL ADMINS
    // ===============================
 

    await EmailService.sendProjectResubmittedToAllAdmins(
      project.title,
      project.customer.name
    );

    req.flash("success", "Project edited and resubmitted successfully!");
    return res.redirect("/customer/my-projects");

  } catch (error) {
    console.error("Edit and resubmit project error:", error);
    req.flash("error", "Error resubmitting project for verification");
    return res.redirect("/customer/my-projects");
  }
};


exports.getMyProjects = async (req, res) => {
    try {
        const customerId = req.session.userId;
        console.log('🔍 Loading projects for customer:', customerId);

        // ✅ Fetch all non-deleted projects for this customer
        const projects = await Project.find({ 
            customer: customerId,
            status: { $ne: 'deleted' }  // optional safeguard
        })
            .populate('selectedBid')
            .populate('bids')
            .sort({ createdAt: -1 });

        console.log(`📋 Found ${projects.length} projects for customer`);

        const projectsWithContracts = await Promise.all(
            projects.map(async (project) => {
                let contract = null;
                let projectStatus = project.status;

                if (project.selectedBid) {
                    contract = await Contract.findOne({ bid: project.selectedBid._id })
                        .populate('customer', 'name email')
                        .populate('seller', 'name companyName email')
                        .populate('bid', 'amount proposal');

                    if (contract && contract.status === 'completed') {
                        projectStatus = 'completed';
                    }
                }

                return {
                    ...project.toObject(),
                    contract,
                    displayStatus: projectStatus,
                    isCompleted: projectStatus === 'completed',
                    hasContract: !!contract
                };
            })
        );

        const stats = {
            total: projects.length,
            active: projectsWithContracts.filter(p => p.displayStatus === 'active' || p.displayStatus === 'in-progress').length,
            pending: projectsWithContracts.filter(p => p.displayStatus === 'pending').length,
            completed: projectsWithContracts.filter(p => p.displayStatus === 'completed').length
        };

        const userData = req.session.user || { name: "Customer", email: "" };

        res.render('customer/my-projects', {
            user: userData,
            currentPage: 'my-projects',
            projects: projectsWithContracts,
            stats,
            moment: require('moment')
        });

    } catch (error) {
        console.error('❌ Get my projects error:', error);
        req.flash('error', 'Error loading projects: ' + error.message);
        res.redirect('/customer/dashboard');
    }
};

exports.getActiveProjects = async (req, res) => {
  try {
    const customerId = req.session.userId;
    console.log('🟢 Loading active projects for customer:', customerId);

    const projects = await Project.find({
      customer: customerId,
      status: { $ne: 'deleted' }
    })
      .populate('selectedBid')
      .populate('bids')
      .sort({ createdAt: -1 });

    console.log(`📋 Found ${projects.length} total projects`);

    const projectsWithContracts = await Promise.all(
      projects.map(async (project) => {
        let contract = null;

        if (project.selectedBid) {
          contract = await Contract.findOne({ bid: project.selectedBid._id })
            .populate('customer', 'name email')
            .populate('seller', 'name companyName email')
            .populate('bid', 'amount proposal');
        }

        return {
          ...project.toObject(),
          contract,
          hasContract: !!contract
        };
      })
    );

    // ✅ Only keep projects that have a contract that is *completed or active*
    const activeProjects = projectsWithContracts.filter(p => 
      p.contract && 
      ['active', 'in-progress', 'completed'].includes(p.contract.status)
    );

    console.log(`✅ Found ${activeProjects.length} active projects`);

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render('customer/ActiveProjects', {
      user: userData,
      currentPage: 'active-projects',
      projects: activeProjects,
      moment: require('moment')
    });

  } catch (error) {
    console.error('❌ Get active projects error:', error);
    req.flash('error', 'Error loading active projects: ' + error.message);
    res.redirect('/customer/dashboard');
  }
};



exports.downloadCustomerCertificate = async (req, res) => {
  try {
    const { bidId } = req.params;
    const customerId = req.session.userId;
    console.log("📌 Starting downloadCustomerCertificate");
    console.log("Bid ID:", bidId);
    console.log("Customer ID (session):", customerId);

    const bid = await Bid.findById(bidId).populate('project');
    console.log("Bid fetched:", bid ? "✅ Found" : "❌ Not found");

    if (!bid || !bid.project) {
      console.error("❌ Bid or project not found");
      req.flash('error', 'Bid or project not found');
      return res.redirect('/seller/my-bids');
    }

    if (bid.project.customer.toString() !== customerId) {
      console.error("❌ Unauthorized access: Project customer mismatch");
      req.flash('error', 'Unauthorized access');
      return res.redirect('/seller/my-bids');
    }

    const contract = await Contract.findOne({ bid: bidId });
    console.log("Contract fetched:", contract ? "✅ Found" : "❌ Not found");

    if (!contract?.customerCertificate?.url) {
      console.error("❌ Customer certificate not available");
      req.flash('error', 'Certificate not available');
      return res.redirect('/seller/my-bids');
    }

    // Convert to raw URL if uploaded via image/upload
    // const fileUrl = contract.customerCertificate.url.replace('/image/upload/', '/raw/upload/');
    // console.log("Streaming file from URL:", fileUrl);
    // console.log("Expected filename:", contract.customerCertificate.filename);
 const fileUrl = contract.customerSignedContract.url.replace('/image/upload/', '/raw/upload/');
    console.log("Streaming from raw URL:", fileUrl);
    const axios = require('axios');
    const response = await axios.get(fileUrl, { responseType: 'stream' });
    console.log("✅ Cloudinary stream response received");

    res.setHeader('Content-Disposition', `attachment; filename="${contract.customerCertificate.filename}"`);
    res.setHeader('Content-Type', 'application/pdf');

    response.data.on('error', (streamErr) => {
      console.error("❌ Error while streaming PDF:", streamErr);
      req.flash('error', 'Error streaming certificate');
      return res.redirect('/seller/my-bids');
    });

    response.data.pipe(res);
    console.log("📌 Streaming started successfully");

  } catch (err) {
    console.error('❌ Download error caught in catch block:', err);
    req.flash('error', 'Failed to download certificate');
    res.redirect('/seller/my-bids');
  }
};

// Download Seller Certificate
exports.downloadSellerCertificate = async (req, res) => {
    try {
        const { bidId } = req.params;
        const customerId = req.session.userId;

        const bid = await Bid.findById(bidId).populate('project');
        if (!bid || bid.project.customer.toString() !== customerId) {
            req.flash('error', 'Unauthorized access');
            return res.redirect('/customer/my-projects');
        }

        const contract = await Contract.findOne({ bid: bidId });
        if (!contract?.sellerCertificate?.url) {
            req.flash('error', 'Seller certificate not available');
            return res.redirect('/customer/my-projects');
        }

        res.redirect(contract.sellerCertificate.url);
    } catch (err) {
        console.error(err);
        req.flash('error', 'Error downloading seller certificate');
        res.redirect('/customer/my-projects');
    }
};
exports.downloadFinalCertificate = async (req, res) => {
  try {
    const { bidId } = req.params;
    const userId = req.session.userId;

    const bid = await Bid.findById(bidId)
      .populate("customer")
      .populate("seller");

    if (!bid) return res.redirect("back");

    if (
      bid.customer._id.toString() !== userId &&
      bid.seller._id.toString() !== userId
    ) {
      req.flash("error", "Unauthorized");
      return res.redirect("back");
    }

    const contract = await Contract.findOne({ bid: bidId });

    if (!contract?.finalCertificate?.url) {
      req.flash("error", "Certificate not generated yet");
      return res.redirect("back");
    }

    return res.redirect(contract.finalCertificate.url);

  } catch (err) {
    console.error(err);
    req.flash("error", "Download failed");
    res.redirect("back");
  }
};








// Download Customer Contract
// exports.downloadCustomerContract = async (req, res) => {

//   console.log("Debugging downloading customer contract")
//     try {
//         const { bidId } = req.params;
//         const customerId = req.session.userId;

//   console.log("Debugging downloading customer contract 1")


//         const bid = await Bid.findOne({ _id: bidId }).populate('project');
//         if (!bid || bid.project.customer.toString() !== customerId) {
//             req.flash('error', 'Unauthorized access');
//             return res.redirect('/customer/my-projects');
//         }

//         const contract = await Contract.findOne({ bid: bidId });
//         if (!contract || !contract.customerSignedContract?.url) {
//             req.flash('error', 'Customer contract not available');
//             return res.redirect('/customer/my-projects');
//         }

//         console.log("The url",contract.customerSignedContract.url)

//         res.redirect(contract.customerSignedContract.url);
//     } catch (error) {
//         console.error('❌ Download customer contract error:', error);
//         req.flash('error', 'Error downloading customer contract');
//   console.log("Debugging downloading customer contract 2")

//         res.redirect('/customer/my-projects');
//     }
// };

// const cloudinary = require('cloudinary').v2; // Make sure cloudinary is configured

// exports.downloadCustomerContract = async (req, res) => {
//   console.log("📥 downloadCustomerContract called");

//   try {
//     const { bidId } = req.params;
//     const customerId = req.session.userId;

//     console.log("🔹 bidId:", bidId);
//     console.log("🔹 customerId from session:", customerId);

//     const bid = await Bid.findOne({ _id: bidId }).populate('project');
//     if (!bid || bid.project.customer.toString() !== customerId) {
//       req.flash('error', 'Unauthorized access');
//       return res.redirect('/customer/my-projects');
//     }

//     const contract = await Contract.findOne({ bid: bidId });
//     if (!contract || !contract.customerSignedContract?.url) {
//       console.log("❌ Customer contract missing");
//       req.flash("error", "Customer contract not available yet");
//       return res.redirect("/customer/my-projects");
//     }

//     // Extract public_id
//      const publicId = contract.customerSignedContract.public_id
//     // const publicId = contract.customerSignedContract.public_id
//     //   ? contract.customerSignedContract.public_id
//     //   : contract.customerSignedContract.url.split("/upload/")[1]?.split(".pdf")[0];

//     console.log("📂 Extracted publicId:", publicId);

//     // Generate signed Cloudinary URL for authenticated download
//   const signedUrl = cloudinary.utils.private_download_url(publicId, null, {
//   resource_type: "raw",
//   type: "authenticated",
//   attachment: true,
// });


//     console.log("🔗 Signed URL generated:", signedUrl);

//     // Set headers (optional)
//     res.setHeader(
//       "Content-Disposition",
//       `attachment; filename="customer_contract_${bidId}.pdf"`
//     );
//     res.setHeader("Content-Type", "application/pdf");

//     console.log("✅ Redirecting to signed URL...");
//     return res.redirect(signedUrl);

//   } catch (error) {
//     console.error("❌ Download customer contract error:", error);
//     req.flash("error", "Error downloading customer contract: " + error.message);
//     return res.redirect("/customer/my-projects");
//   }
// };





// Download Seller Contract


exports.downloadCustomerContract = async (req, res) => {
  console.log("📥 downloadCustomerContract called");

  try {
    const { bidId } = req.params;
    const customerId = req.session.userId;



    const bid = await Bid.findOne({ _id: bidId }).populate("project");
    if (!bid || bid.project.customer.toString() !== customerId) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    const contract = await Contract.findOne({ bid: bidId });
    if (!contract || !contract.customerSignedContract?.url) {
      console.log("❌ Customer contract missing");
      req.flash("error", "Customer contract not available yet");
      return res.redirect("/customer/my-projects");
    }

    // Use exact public_id from Cloudinary
    const publicId = contract.customerSignedContract.public_id;
    // console.log("📂 Extracted publicId:", publicId);

    // Generate signed Cloudinary URL (no format argument)
    const signedUrl = cloudinary.utils.private_download_url(publicId, null, {
      resource_type: "raw",       // must be "raw" for PDF
      type: "upload",      // file is private
      attachment: true,           // force download
    });

    // console.log("🔗 Signed URL generated:", signedUrl);

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="customer_contract_${bidId}.pdf"`
    );
    res.setHeader("Content-Type", "application/pdf");

    // console.log("✅ Redirecting to signed Cloudinary download URL...");
    return res.redirect(signedUrl);
  } catch (error) {
    console.error("❌ Download customer contract error:", error);
    req.flash("error", "Error downloading customer contract: " + error.message);
    return res.redirect("/customer/my-projects");
  }
};








exports.downloadSellerContract = async (req, res) => {
  console.log("📥 Customer downloading seller contract");

  try {
    const { bidId } = req.params;
    const customerId = req.session.userId;

    // 1️⃣ Validate access
    const bid = await Bid.findById(bidId).populate("project");
    if (!bid || bid.project.customer.toString() !== customerId.toString()) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    // 2️⃣ Fetch contract
    const contract = await Contract.findOne({ bid: bidId });
    if (!contract || !contract.sellerSignedContract) {
      req.flash("error", "Seller contract not available yet");
      return res.redirect("/customer/my-projects");
    }

    const file = contract.sellerSignedContract;

    // 3️⃣ Resolve public_id safely (SAME AS SELLER)
    let publicId = file.public_id || file.publicId || null;
    if (!publicId && file.url) {
      publicId = extractPublicIdFromUrl(file.url);
      console.log("Extracted public_id:", publicId);
    }

    if (!publicId) {
      if (file.url) return res.redirect(file.url);
      req.flash("error", "No downloadable contract available");
      return res.redirect("/customer/my-projects");
    }

    // 4️⃣ Detect resource type (raw / image)
    let resourceType = "raw";
    let resourceInfo;

    try {
      resourceInfo = await cloudinary.api.resource(publicId, { resource_type: "raw" });
      resourceType = "raw";
    } catch {
      try {
        resourceInfo = await cloudinary.api.resource(publicId, { resource_type: "image" });
        resourceType = "image";
      } catch {
        if (file.url) return res.redirect(file.url);
        req.flash("error", "Contract asset not found in cloud storage");
        return res.redirect("/customer/my-projects");
      }
    }

    // 5️⃣ Determine correct format (CRITICAL FIX)
    const format = file.format || resourceInfo?.format || "pdf";

    // 6️⃣ Generate signed Cloudinary download URL
    const signedUrl = cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType,
      type: "upload",
      attachment: true
    });

    console.log("🔗 Signed customer download URL:", signedUrl);

    // 7️⃣ Redirect (Cloudinary handles streaming)
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="seller_contract_${bidId}.${format}"`
    );

    return res.redirect(signedUrl);

  } catch (error) {
    console.error("❌ Customer download error:", error);
    req.flash("error", "Error downloading seller contract");
    return res.redirect("/customer/my-projects");
  }
};



// Configure Cloudinary

// Fix Round 2 completion to select HIGHEST bid






// Get Round 2 selection page
exports.getRound2Selection = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId)
      .populate({
        path: 'biddingRounds.round2.selectedBids',
        populate: {
          path: 'seller',
          select: 'name companyName profileImage rating yearsOfExperience specialization'
        }
      });

    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    if (project.biddingRounds.currentRound !== 2.5) {
      req.flash("error", "Round 2 selection not available yet");
      return res.redirect(`/customer/project/${projectId}`);
    }

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/round2-selection", {
      user: userData,
      currentPage: "projects",
      project: project,
      moment: require("moment"),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Get round 2 selection error:", error);
    req.flash("error", "Error loading round 2 selection");
    res.redirect("/customer/my-projects");
  }
};



// View contract details
exports.viewContractDetails = async (req, res) => {
  try {
    const { contractId } = req.params;
    const customerId = req.session.userId;

    const contract = await Contract.findById(contractId)
      .populate('customer', 'name email phone')
      .populate('seller', 'name companyName email phone')
      .populate('project', 'title description category')
      .populate('bid', 'amount proposal timeline');

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/customer/my-projects");
    }

    // Verify the contract belongs to this customer
    if (contract.customer._id.toString() !== customerId) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/contract-details", {
      user: userData,
      currentPage: "contracts",
      contract: contract,
      moment: require("moment")
    });
  } catch (error) {
    console.error("View contract details error:", error);
    req.flash("error", "Error loading contract details");
    res.redirect("/customer/my-projects");
  }
};

// Get notifications
exports.getNotifications = async (req, res) => {
  try {
    const customerId = req.session.userId;

    const notices = await Notice.find({
      $or: [
        { targetAudience: "customer" },
        { specificUser: customerId },
        { targetId: customerId }
      ],
      isActive: true,
      startDate: { $lte: new Date() },
      $or: [{ endDate: { $gte: new Date() } }, { endDate: null }],
    })
    .sort({ createdAt: -1 });

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/notifications", {
      user: userData,
      currentPage: "notifications",
      notices: notices || [],
      moment: require("moment")
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    req.flash("error", "Error loading notifications");
    res.redirect("/customer/dashboard");
  }
};






// Auto-complete Round 2 and select winner
// exports.autoCompleteRound2 = async (req, res) => {
//   try {
//     const { projectId } = req.params;
//     const customerId = req.session.userId;

//     const Project = require('../models/Project');
//     const statusAutomation = require('../services/statusAutomation');
    
//     // Get the project first
//     const project = await Project.findById(projectId);
//     if (!project) {
//       throw new Error('Project not found');
//     }

//     // Use the project method directly instead of statusAutomation
//     await project.completeRound2();
    
//     // Get the winning bid to initialize contract
//     const winningBid = await Bid.findById(project.finalWinner.bid);
//     if (winningBid) {
//       await statusAutomation.initializeContractForWinner(project, winningBid, {});
//     }

//     req.flash("success", "Final round completed! Winner selected and contract process started.");
//     res.redirect(`/customer/project/${projectId}`);
//   } catch (error) {
//     console.error("Auto complete Round 2 error:", error);
//     req.flash("error", error.message || "Error completing final round");
//     res.redirect("/customer/my-projects");
//   }
// };
// Auto-complete Round 2 and select winner
// exports.autoCompleteRound2 = async (req, res) => {
//   try {
//     const { projectId } = req.params;
//     const customerId = req.session.userId;

//     const Project = require('../models/Project');
//     const Bid = require('../models/Bid'); // ADD THIS IMPORT
//     const statusAutomation = require('../services/statusAutomation');
    
//     // Get the project first
//     const project = await Project.findById(projectId);
//     if (!project) {
//       throw new Error('Project not found');
//     }

//     // Use the project method directly instead of statusAutomation
//     await project.completeRound2();
    
//     // Get the updated project to ensure we have the latest data
//     const updatedProject = await Project.findById(projectId);
    
//     // Check if project was successfully awarded and get winning bid
//     if (updatedProject.status === 'awarded' && updatedProject.finalWinner && updatedProject.finalWinner.bid) {
//       const winningBid = await Bid.findById(updatedProject.finalWinner.bid);
//       if (winningBid) {
//         // Initialize contract for winner
//         await statusAutomation.initializeContractForWinner(updatedProject, winningBid, {});
        
//         console.log(`✅ Contract initialized for project ${projectId}`);
//       }
//     }

//     req.flash("success", "Final round completed! Winner selected and contract process started.");
//     res.redirect(`/customer/project/${projectId}`);
//   } catch (error) {
//     console.error("Auto complete Round 2 error:", error);
//     req.flash("error", error.message || "Error completing final round");
//     res.redirect("/customer/my-projects");
//   }
// };

// exports.autoCompleteRound2 = async (req, res) => {
//   try {
//     const { projectId } = req.params;
//     const customerId = req.session.userId;

//     const Project = require('../models/Project');
    
//     // Get the project first
//     const project = await Project.findById(projectId);
//     if (!project) {
//       throw new Error('Project not found');
//     }

//     // Use the project method directly - this will handle contract creation
//     await project.completeRound2();
    
//     console.log(`✅ Round 2 completed and contract initialized for project ${projectId}`);

//     req.flash("success", "Final round completed! Winner selected and contract process started.");
//     res.redirect(`/customer/project/${projectId}`);
//   } catch (error) {
//     console.error("Auto complete Round 2 error:", error);
//     req.flash("error", error.message || "Error completing final round");
//     res.redirect("/customer/my-projects");
//   }
// };
exports.autoCompleteRound2 = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const Project = require('../models/Project');
    
    // Get the project first
    const project = await Project.findById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    // Use the project method directly - this will handle contract creation via statusAutomation
    await project.completeRound2();
    
    console.log(`✅ Round 2 completed and contract initialized for project ${projectId}`);

    req.flash("success", "Final round completed! Winner selected and contract process started.");
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Auto complete Round 2 error:", error);
    req.flash("error", error.message || "Error completing final round");
    res.redirect("/customer/my-projects");
  }
};
exports.selectWinner = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { winningBidId } = req.body;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId);
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    // Validate winning bid
    const winningBid = await Bid.findOne({
      _id: winningBidId,
      project: projectId,
      round: 2,
      selectionStatus: 'selected-round2'
    });

    if (!winningBid) {
      req.flash("error", "Invalid winning bid selection");
      return res.redirect(`/customer/project/${projectId}/round2-selection`);
    }

    // Use the new method from Project model
    await project.completeRound2(winningBidId);

    // Update winning bid
    await winningBid.markAsWon();

    // Mark other bids as lost
    await Bid.updateMany(
      {
        project: projectId,
        round: 2,
        _id: { $ne: winningBidId },
        selectionStatus: 'selected-round2'
      },
      { selectionStatus: 'lost' }
    );

    // Initialize contract using statusAutomation
    const statusAutomation = require('../services/statusAutomation');
    await statusAutomation.initializeContractForWinner(project, winningBid, {});

    req.flash("success", `Winning bid selected successfully! Contract process has started with ${winningBid.seller.companyName || winningBid.seller.name}`);
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Select winner error:", error);
    req.flash("error", "Error selecting winning bid");
    res.redirect("/customer/my-projects");
  }
};

// ============ BID DETAILS & PROFILE VIEWS ============

// View Bid Details

// ============ REAL-TIME STATUS UPDATES ============

// Manual status update endpoint
exports.updateStatuses = async (req, res) => {
  try {
    const statusAutomation = require('../services/statusAutomation');
    
    // Update all project statuses
    await statusAutomation.updateAllProjectStatuses();
    
    // Handle expired resubmissions
    await statusAutomation.handleExpiredResubmissions();
    
    // Handle completed rounds
    // await statusAutomation.updateAllProjectStatuses();

    req.flash('success', 'Status updates completed successfully!');
    res.redirect('/customer/dashboard');
  } catch (error) {
    console.error('Status update error:', error);
    req.flash('error', 'Error updating statuses: ' + error.message);
    res.redirect('/customer/my-projects');
  }
};








// Get Round 1 Selection Page - ENHANCED VERSION
exports.getRound1Selection = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    console.log('🎯 Loading Round 1 selection for project:', projectId);

    // Get project with populated round1 selections
    let project = await Project.findById(projectId)
      .populate({
        path: 'round1Selections.top3.bid',
        populate: [
          {
            path: 'seller',
            select: 'name companyName profileImage rating yearsOfExperience specialization companyDocuments'
          }
        ]
      })
      .populate({
        path: 'round1Selections.waitingQueue.bid',
        populate: [
          {
            path: 'seller',
            select: 'name companyName profileImage rating yearsOfExperience specialization'
          }
        ]
      });

    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    console.log('🔍 Project status:', {
      currentRound: project.biddingRounds.currentRound,
      round1Status: project.biddingRounds.round1.status,
      projectStatus: project.status,
      top3Count: project.round1Selections?.top3?.length || 0,
      waitingQueueCount: project.round1Selections?.waitingQueue?.length || 0
    });

    // Check if Round 1 end date has passed but auto-selection hasn't happened
    const now = new Date();
    if (project.biddingRounds.round1.status === 'active' && 
        project.biddingRounds.round1.endDate < now &&
        !project.round1Selections.autoSelectionCompleted) {
      
      console.log('🔄 Round 1 ended, triggering auto-selection...');
      try {
        await project.completeRound1();
        
        // Reload project after auto-selection
        project = await Project.findById(projectId)
          .populate({
            path: 'round1Selections.top3.bid',
            populate: [
              {
                path: 'seller',
                select: 'name companyName profileImage rating yearsOfExperience specialization companyDocuments'
              }
            ]
          })
          .populate({
            path: 'round1Selections.waitingQueue.bid',
            populate: [
              {
                path: 'seller',
                select: 'name companyName profileImage rating yearsOfExperience specialization'
              }
            ]
          });

        console.log('✅ Auto-selection completed after round end');
      } catch (error) {
        console.error("Auto-selection error:", error);
        req.flash("error", "Could not automatically select bids: " + error.message);
      }
    }

    // Handle automatic top 3 selection if round 1 just ended
    if (project.biddingRounds.round1.status === 'completed' && 
        !project.round1Selections.autoSelectionCompleted &&
        project.status !== 'failed') {
      try {
        console.log('🔄 Auto-selecting top 3 and waiting queue...');
        await project.completeRound1();
        
        // Reload project after auto-selection
        project = await Project.findById(projectId)
          .populate({
            path: 'round1Selections.top3.bid',
            populate: [
              {
                path: 'seller',
                select: 'name companyName profileImage rating yearsOfExperience specialization companyDocuments'
              }
            ]
          })
          .populate({
            path: 'round1Selections.waitingQueue.bid',
            populate: [
              {
                path: 'seller',
                select: 'name companyName profileImage rating yearsOfExperience specialization'
              }
            ]
          });

        // Check if project failed after auto-selection
        if (project.status === 'failed') {
          req.flash("error", "Project failed - no eligible bids were available for selection");
          return res.redirect(`/customer/project/${projectId}`);
        }

        console.log('✅ Auto-selection completed');
      } catch (error) {
        console.error("Auto-selection error:", error);
        req.flash("error", "Could not automatically select bids: " + error.message);
      }
    }

    // IMPORTANT: DO NOT call handleExpiredResubmissions here
    // This should only be called by the status automation service

    // Check if project has any top 3 selections
    if (!project.round1Selections.top3 || project.round1Selections.top3.length === 0) {
      console.log('❌ No top 3 selections found');
      
      // Check if there are any bids for this project
      const bidCount = await Bid.countDocuments({ 
        project: projectId,
        status: { $in: ['submitted', 'selected'] }
      });
      console.log(`📊 Total bids for project: ${bidCount}`);
      
      if (bidCount === 0) {
        req.flash("error", "No bids were submitted for this project in Round 1");
      } else {
        req.flash("error", "No eligible bids available for selection. The project may have failed due to insufficient valid bids.");
      }
      return res.redirect(`/customer/project/${projectId}`);
    }

    // Get agreements for display
    const agreements = await Agreement.findOne({ category: project.category });

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/round1-selection", {
      user: userData,
      currentPage: "projects",
      project: project,
      agreements: agreements,
      moment: require("moment"),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Get round 1 selection error:", error);
    req.flash("error", "Error loading round 1 selection");
    res.redirect("/customer/my-projects");
  }
};
exports.defectBid = async (req, res) => {
  const { projectId, bidId } = req.params;
  const customerId = req.session.userId;

  try {
    const { remarks } = req.body;

    console.log(`🚨 Marking bid ${bidId} as defected for project ${projectId} at ${new Date().toISOString()}`);

    // 1) Verify project belongs to logged-in customer
    const project = await Project.findById(projectId).populate("customer", "name email");
    if (!project) {
      console.log("❌ Project not found:", projectId);
      req.flash("error", "Project not found");
      return res.redirect("/customer/my-projects");
    }

    if (project.customer._id.toString() !== customerId.toString()) {
      console.log("❌ Unauthorized defect attempt.");
      req.flash("error", "You are not authorized to modify this project");
      return res.redirect("/customer/my-projects");
    }

    // 2) Check if bid is in top 3
    const isInTop3 = project.round1Selections?.top3?.some(
      s => s.bid && s.bid.toString() === bidId.toString()
    );
    
    if (!isInTop3) {
      console.log("❌ Bid not in top 3, cannot defect");
      req.flash("error", "This bid is not in the top 3 selection");
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // 3) Load bid + seller
    const bid = await Bid.findOne({ _id: bidId, project: projectId }).populate("seller", "name email");
    if (!bid) {
      console.log("❌ Bid not found or not part of this project:", bidId);
      req.flash("error", "Bid not found or does not belong to this project");
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // 4) Verify bid is currently selected (not already defected)
    if (bid.selectionStatus === 'defected') {
      console.log("❌ Bid is already defected");
      req.flash("error", "This bid is already marked as defected");
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // 5) Mark bid & project as defected
    await project.defectBid(bidId, remarks, customerId);

    // 6) Create Notice ONLY for that Seller
    const seller = bid.seller;
    if (seller && seller._id) {
      await Notice.create({
        title: `Your Bid Was Marked Defected - ${project.title}`,
        content:
          `Your bid on project "${project.title}" has been marked as defected` +
          (remarks && remarks.trim() ? ` with the following remarks from the customer: "${remarks.trim()}".` : ".") +
          " You have 3 minutes to resubmit your bid.",
        targetAudience: ["seller"],
        specificUser: seller._id,
        specificEmail: seller.email ? seller.email.toLowerCase() : null,
        targetId: seller._id,
        type: "warning",
        priority: "high",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 3 * 60 * 1000),
        createdBy: customerId,
      });

      console.log("✅ Defect notice created for seller:", seller._id.toString());
    }

    // 7) Send Email ONLY to that Seller
    try {
      if (seller && seller.email) {
        await EmailService.sendBidDefectedSeller(
          seller.email,
          project.title,
          project.customer?.name || project.customer?.email || "a customer",
          remarks || ""
        );
        console.log("✅ Defect email sent to seller:", seller.email);
      }
    } catch (emailErr) {
      console.error("❌ Error sending defect email:", emailErr.message);
    }

    req.flash("success", "Bid marked as defected. Seller has 3 minutes to resubmit.");
    return res.redirect(`/customer/project/${projectId}/round1-selection`);
  } catch (error) {
    console.error("❌ Defect bid error:", error);
    req.flash("error", "Error processing defect: " + error.message);
    return res.redirect(`/customer/project/${projectId}/round1-selection`);
  }
};
// 2) UPDATED: Select Top 3 for Round 2 - with proper notices + emails
// Make sure at top of file:
// const Notice = require("../models/Notice");
// const EmailService = require("../services/EmailService");

// exports.selectTop3 = async (req, res) => {
//   try {
//     const { projectId } = req.params;
//     const { selectedBids } = req.body;
//     const customerId = req.session.userId;

//     console.log(`🎯 Selecting top 3 for project ${projectId}:`, selectedBids);

//     const project = await Project.findById(projectId);
//     if (!project || project.customer.toString() !== customerId) {
//       req.flash("error", "Project not found or unauthorized");
//       return res.redirect("/customer/my-projects");
//     }

//     if (!selectedBids || !Array.isArray(selectedBids) || selectedBids.length !== 3) {
//       req.flash("error", "Please select exactly 3 bids for Round 2");
//       return res.redirect(`/customer/project/${projectId}/round1-selection`);
//     }

//     // Validate that selected bids are from top3 and are active
//     const validSelections = project.round1Selections.top3.filter(
//       (selection) =>
//         selectedBids.includes(selection.bid.toString()) &&
//         (selection.status === "selected" || selection.status === "resubmitted")
//     );

//     if (validSelections.length !== 3) {
//       req.flash(
//         "error",
//         "Invalid bid selection. Please select 3 active bids from the top 3."
//       );
//       return res.redirect(`/customer/project/${projectId}/round1-selection`);
//     }

//     // Start Round 2 with selected bids (your model logic)
//     await project.selectTop3ForRound2(selectedBids);

//     // Notify selected sellers + update bids
//     for (const bidId of selectedBids) {
//       const bid = await Bid.findById(bidId).populate("seller", "name email");
//       if (bid && bid.seller) {
//         // In-app notice
//         await Notice.create({
//           title: `Selected for Final Round - ${project.title}`,
//           content:
//             "Congratulations! Your bid has been selected for the final 24-hour round. " +
//             "You can update your bid multiple times before the deadline.",
//           targetAudience: ["seller"],
//           specificUser: bid.seller._id,
//           specificEmail: bid.seller.email
//             ? bid.seller.email.toLowerCase()
//             : null,
//           targetId: bid.seller._id,
//           type: "success",
//           priority: "high",
//           isActive: true,
//           startDate: new Date(),
//           endDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
//           createdBy: req.session.user?._id || null,
//         });

//         // Email to selected seller
//         await EmailService.sendSelectedForFinalRoundSeller(
//           bid.seller.email,
//           project.title
//         );

//         // Update bid status to selected-round2
//         bid.selectionStatus = "selected-round2";
//         bid.round = 2;
//         bid.isActiveInRound = true;

//         // Initialize round2Bid with current bid data
//         if (!bid.round2Bid) {
//           bid.round2Bid = {
//             amount: bid.amount,
//             proposal: bid.proposal,
//             submittedAt: new Date(),
//             revisionCount: 0,
//             lastUpdatedAt: new Date(),
//           };
//         }

//         await bid.save();
//       }
//     }

//     // Mark all waiting queue bids as lost
//     const waitingBids = await Bid.find({
//       project: projectId,
//       selectionStatus: "waiting-queue",
//     }).populate("seller", "name email");

//     for (const bid of waitingBids) {
//       bid.selectionStatus = "lost";
//       bid.status = "lost";
//       bid.isActiveInRound = false;
//       bid.isInWaitingQueue = false;
//       bid.queuePosition = null;
//       await bid.save();

//       // In-app notice to waiting sellers
//       await Notice.create({
//         title: `Project Moved to Round 2 - ${project.title}`,
//         content:
//           "The project has moved to Round 2 and your bid in the waiting queue is now marked as lost.",
//         targetAudience: ["seller"],
//         specificUser: bid.seller?._id || null,
//         specificEmail: bid.seller?.email
//           ? bid.seller.email.toLowerCase()
//           : null,
//         targetId: bid.seller?._id || null,
//         type: "info",
//         priority: "medium",
//         isActive: true,
//         startDate: new Date(),
//         endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//         createdBy: req.session.user?._id || null,
//       });

//       // Email to waiting seller about lost status
//       await EmailService.sendWaitingBidLostAfterRound2Seller(
//         bid.seller?.email,
//         project.title
//       );
//     }

//     req.flash(
//       "success",
//       "Top 3 bids selected successfully! Final 24-hour round has started."
//     );
//     res.redirect(`/customer/project/${projectId}`);
//   } catch (error) {
//     console.error("Select top 3 error:", error);
//     req.flash("error", "Error selecting top 3 bids: " + error.message);
//     res.redirect(`/customer/project/${projectId}/round1-selection`);
//   }
// };
// controllers/whateverController.js (where selectTop3 lives)


exports.selectTop3 = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    if (!customerId) {
      req.flash('error', 'Unauthorized');
      return res.redirect('/auth/login');
    }

    // Normalize selectedBids (can be string, array, or undefined)
    let { selectedBids } = req.body;
    let selectedArray = [];

    if (!selectedBids) {
      selectedArray = [];
    } else if (Array.isArray(selectedBids)) {
      selectedArray = selectedBids;
    } else {
      selectedArray = [selectedBids];
    }

    console.log(
      `🎯 Selecting top bids for project ${projectId}:`,
      selectedArray
    );

    // Load project doc
    const project = await Project.findById(projectId);
    if (!project) {
      req.flash('error', 'Project not found');
      return res.redirect('/customer/my-projects');
    }

    // Authorization
    if (project.customer.toString() !== customerId.toString()) {
      req.flash('error', 'Project not found or unauthorized');
      return res.redirect('/customer/my-projects');
    }

    // Validate selection count: 1..3
    if (selectedArray.length < 1 || selectedArray.length > 3) {
      req.flash(
        'error',
        'Please select between 1 and 3 bids for the final round.'
      );
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // Get active top3 from project (status selected/resubmitted)
    const top3 = (project.round1Selections && project.round1Selections.top3) || [];
    const activeTop3 = top3.filter(
      s => s && (s.status === 'selected' || s.status === 'resubmitted')
    );
    const activeTop3Ids = activeTop3.map(s => s.bid.toString());

    // Validate all selected bids are from active top3
    const allValid = selectedArray.every(id =>
      activeTop3Ids.includes(id.toString())
    );
    if (!allValid) {
      req.flash(
        'error',
        'Invalid bid selection. Please select active bids from the Top 3 only.'
      );
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // Top3 bids that were NOT selected
    const notSelectedTop3Ids = activeTop3Ids.filter(
      id => !selectedArray.includes(id.toString())
    );

    // Waiting queue bids BEFORE we mutate anything (for notifications)
    const waitingBids = await Bid.find({
      project: projectId,
      selectionStatus: 'waiting-queue'
    }).populate('seller', 'name email');

    // 🔥 Start Round 2 using model method (handles marking waiting bids lost)
    await project.selectTop3ForRound2(selectedArray);

    // =============================
    // 1) Notify & finalize SELECTED bids
    // =============================
    for (const bidId of selectedArray) {
      const bid = await Bid.findById(bidId).populate('seller', 'name email');
      if (!bid || !bid.seller) continue;

      // In-app notice
      await Notice.create({
        title: `Selected for Final Round - ${project.title}`,
        content:
          'Congratulations! Your bid has been selected for the final round. ' +
          'You can update your bid multiple times before the deadline.',
        targetAudience: ['seller'],
        specificUser: bid.seller._id,
        specificEmail: bid.seller.email
          ? bid.seller.email.toLowerCase()
          : null,
        targetId: bid.seller._id,
        type: 'success',
        priority: 'high',
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        createdBy: req.session.user?._id || null
      });

      // Email to selected seller
      if (bid.seller.email) {
        await EmailService.sendSelectedForFinalRoundSeller(
          bid.seller.email,
          project.title
        );
      }
    }

    // =============================
    // 2) Mark NOT-SELECTED Top3 as LOST + notify them
    // =============================
    if (notSelectedTop3Ids.length > 0) {
      const notSelectedBids = await Bid.find({
        _id: { $in: notSelectedTop3Ids }
      }).populate('seller', 'name email');

      for (const bid of notSelectedBids) {
        // Status update
        bid.selectionStatus = 'lost';
        bid.status = 'lost';
        bid.isActiveInRound = false;
        bid.isInWaitingQueue = false;
        bid.queuePosition = null;
        await bid.save();

        if (!bid.seller) continue;

        // In-app notice
        await Notice.create({
          title: `Not Selected for Final Round - ${project.title}`,
          content:
            'Your bid was in the Top 3 but was not selected to move to the final round. ' +
            'Your bid is now marked as lost.',
          targetAudience: ['seller'],
          specificUser: bid.seller._id,
          specificEmail: bid.seller.email
            ? bid.seller.email.toLowerCase()
            : null,
          targetId: bid.seller._id,
          type: 'info',
          priority: 'medium',
          isActive: true,
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          createdBy: req.session.user?._id || null
        });

        // Email to not-selected top3 seller
        // 👉 Implement this function or rename to your existing one
        if (bid.seller.email && EmailService.sendTop3NotSelectedForFinalRoundSeller) {
          await EmailService.sendTop3NotSelectedForFinalRoundSeller(
            bid.seller.email,
            project.title
          );
        }
      }
    }

    // =============================
    // 3) Waiting queue bids: notify them they are lost
    // =============================
    for (const bid of waitingBids) {
      // Status (the model method already set them lost, but this is a safe overwrite)
      bid.selectionStatus = 'lost';
      bid.status = 'lost';
      bid.isActiveInRound = false;
      bid.isInWaitingQueue = false;
      bid.queuePosition = null;
      await bid.save();

      if (!bid.seller) continue;

      // In-app notice
      await Notice.create({
        title: `Project Moved to Final Round - ${project.title}`,
        content:
          'The project has moved to the final round and your bid in the waiting queue is now marked as lost.',
        targetAudience: ['seller'],
        specificUser: bid.seller._id,
        specificEmail: bid.seller.email
          ? bid.seller.email.toLowerCase()
          : null,
        targetId: bid.seller._id,
        type: 'info',
        priority: 'medium',
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: req.session.user?._id || null
      });

      // Email to waiting seller about lost status
      if (bid.seller.email) {
        await EmailService.sendWaitingBidLostAfterRound2Seller(
          bid.seller.email,
          project.title
        );
      }
    }

    req.flash(
      'success',
      `Final round started with ${selectedArray.length} bid(s). Waiting queue bids are marked as lost, and non-selected Top 3 bids are also marked as lost.`
    );
    return res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error('Select top 3 error:', error);
    req.flash('error', 'Error selecting bids: ' + error.message);
    return res.redirect(`/customer/project/${req.params.projectId}/round1-selection`);
  }
};



exports.viewBidDetails = async (req, res) => {
  try {
    const { projectId, bidId } = req.params;
    const customerId = req.session.userId;

    if (!customerId) {
      req.flash('error', 'Please log in');
      return res.redirect('/auth/login');
    }

    if (!projectId || !bidId) {
      req.flash('error', 'Missing params');
      return res.redirect('/customer/my-projects');
    }

    const project = await Project.findById(projectId).populate('customer', 'name email companyName');
    if (!project || String(project.customer._id) !== String(customerId)) {
      req.flash('error', 'Project not found or unauthorized');
      return res.redirect('/customer/my-projects');
    }

    const bid = await Bid.findById(bidId)
      .populate('seller', 'name companyName profileImage rating yearsOfExperience specialization companyDocuments')
      .populate('customer', 'name email');

    if (!bid) {
      req.flash('error', 'Bid not found');
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // Agreements for project category
    const agreements = await Agreement.findOne({ category: project.category });

    // Build clauseId -> response map for template
    const responseMap = {};
    if (bid.agreementResponses && Array.isArray(bid.agreementResponses.responses)) {
      bid.agreementResponses.responses.forEach(r => {
        if (r && r.clauseId) responseMap[String(r.clauseId)] = r;
      });
    }

    const userData = req.session.user || { name: 'Customer', email: '' };
    const bidCount = await Bid.countDocuments({ seller: bid.seller ? bid.seller._id : null, status: 'submitted' });

    res.render('customer/bid-details', {
      user: userData,
      currentPage: 'projects',
      project,
      bid,
      agreements,
      responseMap,
      moment: require('moment'),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });

  } catch (err) {
    console.error('viewBidDetails error:', err);
    req.flash('error', 'Error loading bid details');
    return res.redirect('/customer/my-projects');
  }
};



// View Seller Profile
// exports.viewSellerProfile = async (req, res) => {
//   try {
//     const { projectId, bidId } = req.params;
//     const customerId = req.session.userId;

//     const project = await Project.findById(projectId);
//     const bid = await Bid.findById(bidId).populate('seller');
    
//     if (!project || !bid) {
//       req.flash('error', 'Project or bid not found');
//       return res.redirect('back');
//     }

//     // Verify customer owns the project
//     if (project.customer.toString() !== customerId) {
//       req.flash('error', 'Unauthorized access');
//       return res.redirect('back');
//     }

//     const userData = req.session.user || { name: "Customer", email: "" };

//     res.render('customer/seller-profile', {
//       user: userData,
//       currentPage: "projects",
//       project,
//       bid,
//       seller: bid.seller,
      
//       moment: require("moment")
//     });
//   } catch (error) {
//     console.error('Error viewing seller profile:', error);
//     req.flash('error', 'Failed to load seller profile');
//     res.redirect('back');
//   }
// };




exports.viewSellerProfile = async (req, res) => {
    try {
        const { projectId, bidId } = req.params;
        const customerId = req.session.userId;

        console.log('🔍 View Seller Profile Debug:');
        console.log('Project ID:', projectId);
        console.log('Bid ID:', bidId);
        console.log('Customer ID:', customerId);

        // Fetch project and verify ownership
        const project = await Project.findById(projectId);
        const bid = await Bid.findById(bidId).populate("seller");

        console.log('Bid seller ID:', bid?.seller?._id);
        console.log('Bid seller populated:', bid?.seller?.name);

        if (!project || !bid) {
            req.flash("error", "Project or bid not found");
            return res.redirect("back");
        }

        if (project.customer.toString() !== customerId) {
            req.flash("error", "Unauthorized access");
            return res.redirect("back");
        }

        // USER MODEL seller (from the bid)
        const userSeller = bid.seller;
        console.log('User Seller ID:', userSeller._id);

        // SELLER MODEL details
        const sellerDetails = await Seller.findOne({ userId: userSeller._id });
        console.log('Seller Details found:', sellerDetails ? 'Yes' : 'No');

        // Build final safe seller
        const finalSeller = {
            ...userSeller.toObject(),   // base user details

            ...(sellerDetails
                ? {
                    // merge seller schema data
                    ...sellerDetails.toObject(),

                    PersonalDetails: sellerDetails.PersonalDetails || [],
                    BusinessDetails: sellerDetails.BusinessDetails || [],
                    officeLocations: sellerDetails.officeLocations || [],
                    taxAssessments: sellerDetails.taxAssessments || [],
                    Aadhaar: sellerDetails.Aadhaar || null,
                    Pancard: sellerDetails.Pancard || null,
                    BusinessName: sellerDetails.BusinessName || userSeller.companyName || userSeller.name,
                    BusinessType: sellerDetails.BusinessType || "",
                    adminVerified: sellerDetails.adminVerified || false
                }
                : {
                    // fallback defaults
                    PersonalDetails: [],
                    BusinessDetails: [],
                    officeLocations: [],
                    taxAssessments: [],
                    Aadhaar: null,
                    Pancard: null,
                    BusinessName: userSeller.companyName || userSeller.name,
                    BusinessType: "",
                    adminVerified: false
                }),
        };

        console.log('Final Seller ID for template:', finalSeller._id);

        const userData = req.session.user || { name: "Customer", email: "" };

        res.render("customer/seller-profile", {
            user: userData,
            currentPage: "projects",
            project,
            bid,
            seller: finalSeller,
            moment: require("moment"),
        });

    } catch (error) {
        console.error('Error viewing seller profile:', error);
        req.flash('error', 'Error loading seller profile');
        res.redirect('back');
    }
};

// Customer download seller document function
// Customer download seller document function
// Customer download seller document function
exports.downloadSellerDocument = async (req, res) => {
    try {
        const { projectId, bidId, sellerId, docType } = req.params;
        const { taxIndex, docIndex } = req.query;
        const customerId = req.session.userId;

        console.log('📥 CUSTOMER DOWNLOAD REQUEST DETAILS:');
        console.log('====================================');
        console.log('Params:', req.params);
        console.log('Query:', req.query);
        console.log('Customer ID:', customerId);
        console.log('====================================\n');

        // Check if customer is logged in
        if (!customerId) {
            console.log('❌ No customer ID in session');
            req.flash('error', 'Please login to download documents');
            return res.redirect('/customer/login');
        }

        // Find the project and verify ownership
        const project = await Project.findById(projectId);
        console.log('Project found:', project ? 'Yes' : 'No');
        
        if (!project) {
            console.log('❌ Project not found');
            req.flash('error', 'Project not found');
            return res.redirect('/customer/dashboard');
        }

        console.log('Project customer ID:', project.customer.toString());
        console.log('Session customer ID:', customerId);

        // IMPORTANT: Compare as strings
        if (project.customer.toString() !== customerId.toString()) {
            console.log('❌ Customer does not own project');
            req.flash('error', 'Unauthorized access to project');
            return res.redirect('/customer/dashboard');
        }

        // Find the bid and verify it belongs to the project and the seller
        const bid = await Bid.findById(bidId);
        console.log('Bid found:', bid ? 'Yes' : 'No');
        
        if (!bid) {
            console.log('❌ Bid not found');
            req.flash('error', 'Bid not found');
            return res.redirect(`/customer/projects/${projectId}`);
        }

        console.log('Bid project ID:', bid.project.toString());
        console.log('Bid seller ID:', bid.seller.toString());
        console.log('URL seller ID:', sellerId);

        // FIX: Compare properly - both as strings
        if (bid.project.toString() !== projectId.toString()) {
            console.log('❌ Bid does not belong to project');
            req.flash('error', 'Bid does not match the project');
            return res.redirect(`/customer/projects/${projectId}`);
        }

        if (bid.seller.toString() !== sellerId.toString()) {
            console.log('❌ Bid seller mismatch');
            console.log('Bid seller:', bid.seller.toString());
            console.log('URL seller:', sellerId);
            req.flash('error', 'Bid does not match the seller');
            return res.redirect(`/customer/projects/${projectId}`);
        }

        // Find the user seller
        const userSeller = await User.findById(sellerId);
        console.log('User seller found:', userSeller ? 'Yes' : 'No');
        
        if (!userSeller) {
            console.log('❌ Seller user not found');
            req.flash('error', 'Seller not found');
            return res.redirect(`/customer/projects/${projectId}`);
        }

        if (userSeller.role !== 'seller') {
            console.log('❌ User is not a seller');
            req.flash('error', 'This user is not a seller');
            return res.redirect(`/customer/projects/${projectId}`);
        }

        // Find seller profile
        const seller = await Seller.findOne({ userId: sellerId });
        console.log('Seller profile found:', seller ? 'Yes' : 'No');
        
        if (!seller) {
            console.log('❌ Seller profile not found');
            req.flash('error', 'Seller profile not found');
            return res.redirect(`/customer/projects/${projectId}`);
        }

        // Handle different document types
        let fileData;
        let fileName = '';

        if (docType === 'aadhaar') {
            console.log('Downloading Aadhaar document');
            fileData = seller.Aadhaar;
            fileName = `aadhaar_${userSeller.name.replace(/\s+/g, '_')}_${userSeller._id}`;
        } else if (docType === 'pan') {
            console.log('Downloading PAN document');
            fileData = seller.Pancard;
            fileName = `pan_${userSeller.name.replace(/\s+/g, '_')}_${userSeller._id}`;
        } else if (docType === 'tax') {
            console.log('Downloading Tax document');
            if (taxIndex === undefined || docIndex === undefined) {
                console.log('❌ Missing taxIndex or docIndex');
                req.flash('error', 'Tax document requires taxIndex and docIndex parameters');
                return res.redirect(`/customer/projects/${projectId}/bids/${bidId}/seller-profile`);
            }
            
            const taxIdx = parseInt(taxIndex);
            const docIdx = parseInt(docIndex);
            console.log('Tax Index:', taxIdx, 'Doc Index:', docIdx);
            
            if (!seller.taxAssessments || 
                !seller.taxAssessments[taxIdx] || 
                !seller.taxAssessments[taxIdx].documents ||
                !seller.taxAssessments[taxIdx].documents[docIdx]) {
                console.log('❌ Tax document not found at specified indices');
                req.flash('error', 'Tax document not found');
                return res.redirect(`/customer/projects/${projectId}/bids/${bidId}/seller-profile`);
            }
            
            fileData = seller.taxAssessments[taxIdx].documents[docIdx];
            const taxAss = seller.taxAssessments[taxIdx];
            fileName = `tax_${taxAss.pan || 'document'}_${taxAss.assessmentYear || ''}_${docIdx + 1}`;
        } else {
            console.log('❌ Invalid document type:', docType);
            req.flash('error', 'Invalid document type');
            return res.redirect(`/customer/projects/${projectId}/bids/${bidId}/seller-profile`);
        }

        console.log('File data:', fileData ? 'Exists' : 'Null');
        console.log('File URL:', fileData?.secure_url);
        
        if (!fileData || !fileData.secure_url) {
            console.log('❌ File data or secure_url missing');
            req.flash('error', 'Document not found or not available for download');
            return res.redirect(`/customer/projects/${projectId}/bids/${bidId}/seller-profile`);
        }

        const fileUrl = fileData.secure_url;
        console.log(`✅ Downloading ${docType} from: ${fileUrl}`);

        // Download using axios
        const axios = require('axios');
        console.log('Making axios request to:', fileUrl);
        
        const response = await axios({
            method: 'GET',
            url: fileUrl,
            responseType: 'stream', // Use stream instead of arraybuffer for better memory
            timeout: 30000
        });
        
        // Determine content type from headers if available
        const contentType = response.headers['content-type'] || 
                           (fileUrl.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 
                            fileUrl.toLowerCase().endsWith('.jpg') || fileUrl.toLowerCase().endsWith('.jpeg') ? 'image/jpeg' :
                            fileUrl.toLowerCase().endsWith('.png') ? 'image/png' : 'application/octet-stream');
        
        // Get file extension from URL or content type
        let extension = 'pdf';
        if (contentType.includes('jpeg') || contentType.includes('jpg')) {
            extension = 'jpg';
        } else if (contentType.includes('png')) {
            extension = 'png';
        } else if (contentType.includes('pdf')) {
            extension = 'pdf';
        }
        
        const finalFileName = `${fileName}.${extension}`;
        
        console.log(`✅ Sending as: ${finalFileName} (${contentType})`);
        
        // Set headers
        res.setHeader('Content-Type', contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${finalFileName}"`);
        
        // If content-length is available, set it
        if (response.headers['content-length']) {
            res.setHeader('Content-Length', response.headers['content-length']);
        }
        
        // Stream the response
        response.data.pipe(res);
        
    } catch (error) {
        console.error('❌ Customer document download error:', error.message);
        console.error('Error stack:', error.stack);
        
        if (error.code === 'ENOTFOUND') {
            req.flash('error', 'Cannot connect to document server. Please try again later.');
        } else if (error.code === 'ECONNABORTED') {
            req.flash('error', 'Download timeout. Please try again.');
        } else if (error.response) {
            console.error('Response status:', error.response.status);
            if (error.response.status === 404) {
                req.flash('error', 'Document not found on server');
            } else {
                req.flash('error', `Server error: ${error.response.status}`);
            }
        } else {
            req.flash('error', 'Error downloading document: ' + error.message);
        }
        
        res.redirect('back');
    }
};


module.exports = exports;













