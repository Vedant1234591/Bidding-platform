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
const { sendProjectCreatedMail,sendBidDefectedSellerMail,sendRound2SelectedSellerMail ,sendBidWonSellerMail  } = require("../services/emailService");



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

    // Force status update before showing dashboard
    await statusAutomation.updateAllProjectStatuses();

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

    // Notices: use the customerId (session user id) as the targetId if notices are per-customer
    // If your notices use a different field replace `targetId` accordingly.
    // Update the notice query in dashboard too
    const latestNotices = await Notice.find({
      $and: [
        {
          $or: [
            { targetId: new mongoose.Types.ObjectId(customerId) },
            { specificUser: new mongoose.Types.ObjectId(customerId) },
            { specificEmail: req.session.user?.email?.toLowerCase() },
            { targetAudience: { $in: ["all", "customer"] } }
          ]
        },
        {
          isActive: true,
          startDate: { $lte: new Date() }
        },
        {
          $or: [
            { endDate: { $gte: new Date() } },
            { endDate: null }
          ]
        }
      ]
    })
    .sort({ createdAt: -1 })
    .limit(10)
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

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/project-details", {
      user: userData,
      currentPage: "projects",
      project,
      bids: project.bids || [],
      contract: contract || null,
      moment: moment,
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
    res.redirect("/customer/profile/edit/business-details");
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

    // Query for notices that apply to this customer
    const notices = await Notice.find({
      $and: [
        {
          $or: [
            // Notices targeted to all users
            { targetAudience: "all" },
            // Notices targeted to customers
            { targetAudience: "customer" },
            // Notices specifically for this customer by ID
            { targetId: customerId },
            { specificUser: customerId },
            // Notices for this customer by email
            { specificEmail: userData.email?.toLowerCase() }
          ]
        },
        {
          isActive: true,
          startDate: { $lte: new Date() }
        },
        {
          $or: [
            { endDate: { $gte: new Date() } },
            { endDate: null }
          ]
        }
      ]
    })
    .sort({ 
      priority: -1, // Urgent/high priority first
      createdAt: -1 
    })
    .lean();

    res.render("customer/notices", {
      user: userData,
      currentPage: "notices",
      notices: notices || [],
      moment: require("moment")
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

    // Store step 1 data in session
    req.session.projectData = {
      ...req.session.projectData,
      title: req.body.title,
      description: req.body.description,
      phone: req.body.phone,
      address: req.body.address,
      city: req.body.city,
      state: req.body.state,
      zipCode: req.body.zipCode,
      category: category,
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

    // console.log("=== STEP 2 DEBUG ===");
    // console.log("Request body:", req.body);
    // console.log("Files:", req.files);

    // Process Cloudinary uploads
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

exports.editProject = async (req, res) => {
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

    // FIXED: Allow both "drafted" AND "defected" projects to be edited
    if (project.status !== "drafted" && project.status !== "defected") {
      req.flash("error", "Only drafted or defected projects can be edited");
      return res.redirect("/customer/my-projects");
    }

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/project-edit", {
      user: userData,
      currentPage: "projects",
      project,
      category: project.category,
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Edit project error:", error);
    req.flash("error", "Error loading project for editing");
    res.redirect("/customer/my-projects");
  }
};
exports.updateProject = async (req, res) => {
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

    console.log('Original project status:', project.status);
    console.log('Original adminStatus:', project.adminStatus);
    console.log('Resubmit value:', req.body.resubmit);

    // Update basic fields
    project.title = req.body.title;
    project.description = req.body.description;
    project.requirements = req.body.requirements;
    
    // Update contact
    project.contact.phone = req.body.phone;
    
    // Update location
    project.location = {
      address: req.body.address,
      city: req.body.city,
      state: req.body.state,
      zipCode: req.body.zipCode
    };

    // Update specifications
    if (req.body.specifications) {
      for (const [key, value] of Object.entries(req.body.specifications)) {
        project.specifications.set(key, value);
      }
    }

    // Handle new image uploads (if using Cloudinary)
    if (req.files && req.files.images) {
      const images = Array.isArray(req.files.images) ? req.files.images : [req.files.images];
      
      for (const image of images) {
        // Upload to cloudinary or your storage service
        const result = await cloudinary.uploader.upload(image.tempFilePath, {
          folder: `projects/${project._id}`
        });
        
        project.images.push({
          url: result.secure_url,
          public_id: result.public_id
        });
      }
    }

    // Handle resubmission - FIXED LOGIC
    if (req.body.resubmit === 'true') {
      console.log('Processing resubmission...');
      project.adminStatus = 'pending';
      project.status = 'submitted'; // Changed from 'in-progress' to 'submitted'
      project.adminRemarks = ''; // Clear previous remarks
      project.resubmittedAt = new Date();
      req.flash("success", "Project updated and resubmitted for verification");
    } else {
      // Regular update - keep current status
      console.log('Regular update, maintaining status:', project.status);
      req.flash("success", "Project updated successfully");
    }

    console.log('Final project status after update:', project.status);
    console.log('Final adminStatus after update:', project.adminStatus);

    await project.save();
    res.redirect("/customer/my-projects");

  } catch (error) {
    console.error("Update project error:", error);
    
    // More detailed error logging
    if (error.name === 'ValidationError') {
      console.error('Validation errors:', error.errors);
      req.flash("error", `Validation error: ${Object.values(error.errors).map(e => e.message).join(', ')}`);
    } else {
      req.flash("error", "Error updating project");
    }
    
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
// Fix the uploadCustomerContract method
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
      const match = bidId.match(/ObjectId\("([a-f0-9]+)"\)/);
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

    const bid = await Bid.findOne({ _id: actualBidId }).populate("project");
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

    let sentToAdmin = false;
    const Notice = require("../models/Notice");

    // 4) Determine next status
    if (isInitialUpload) {
      // FIRST TIME: pending-customer -> pending-seller
      contract.status = "pending-seller";
      contract.currentStep = 2;
      contract.updatedAt = new Date();
      await contract.save();

      // Notify seller to upload their contract
      await Notice.create({
        title: `Customer Contract Uploaded - ${bid.project.title}`,
        content:
          "Customer has uploaded their signed contract. You can now download the template and upload your signed contract.",
        targetAudience: "seller",
        specificUser: bid.seller,
        noticeType: "info",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      req.flash(
        "success",
        "Contract uploaded successfully! Seller will now upload their contract."
      );
    } else if (isCorrectionFlow) {
      // CORRECTION FLOW (status === 'correcting')
      if (!contract.currentRejection) {
        contract.currentRejection = {};
      }
      contract.currentRejection.customerCorrected = true;
      contract.currentRejection.customerCorrectedAt = new Date();

      const requiredParty = partyReq || contract.currentRejection.partyRequired;

      // Rule: status goes directly from correcting -> pending-admin
      // once all required parties have corrected
      let readyForAdmin = false;
      if (requiredParty === "customer") {
        readyForAdmin = true;
      } else if (requiredParty === "both") {
        readyForAdmin = !!contract.currentRejection.sellerCorrected;
      }

      if (readyForAdmin) {
        console.log("✅ Customer correction complete; sending to admin review.");
        await contract.resolveRejection();
        sentToAdmin = true;
      } else {
        // stay in correcting, waiting for seller correction
        contract.status = "correcting";
        contract.currentStep = 3;
        contract.updatedAt = new Date();
        await contract.save();
      }

      // Notices for correction flow
      if (sentToAdmin) {
        await Notice.create({
          title: `Corrected Contract Ready - ${bid.project.title}`,
          content:
            "Customer has uploaded the corrected signed contract. Contract is now ready for admin approval.",
          targetAudience: "admin",
          noticeType: "warning",
          isActive: true,
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });
        req.flash(
          "success",
          "Corrected contract uploaded successfully! Waiting for admin approval."
        );
      } else {
        // partyRequired === 'both', seller still pending
        await Notice.create({
          title: `Customer Corrected Contract - ${bid.project.title}`,
          content:
            "Customer has uploaded the corrected contract. Waiting for seller's corrected contract.",
          targetAudience: "seller",
          specificUser: bid.seller,
          noticeType: "info",
          isActive: true,
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });
        req.flash(
          "success",
          "Corrected contract uploaded! Now waiting for seller to upload their corrected contract."
        );
      }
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
  // ✅ Make category accessible everywhere (even inside catch)
  const category =
    req.params.category ||
    req.body.category ||
    req.query.category ||
    req.session.projectData?.category ||
    "general"; // fallback if missing

  try {
    const customerId = req.session.userId;

    console.log("=== PROJECT STEP 3 DEBUG ===");
    console.log("Session projectData:", req.session.projectData);
    console.log("Request body:", req.body);
    console.log("Customer ID:", customerId);
    console.log("Category:", category);

    if (!req.session.projectData) {
      req.flash("error", "Project data not found. Please start over.");
      return res.redirect("/customer/add-project");
    }

    // Validate required fields
    const requiredFields = ["startingBid", "bidEndDate", "endDate"];
    const missingFields = requiredFields.filter((field) => !req.body[field]);

    if (missingFields.length > 0) {
      req.flash("error", `Missing required fields: ${missingFields.join(", ")}`);
      return res.redirect(`/customer/project-form/${category}?step=3`);
    }

   // const bidEndDate = moment(req.body.bidEndDate, "YYYY-MM-DDTHH:mm").toDate();

    // const startDate = new Date(req.body.startDate);
    // Keep Date object for all calculations
// const startDate = new Date(Date.now() + 3 * 60 * 1000);

// Only for logs (optional)
    const bidEndDate = moment(req.body.bidEndDate).utc().toDate();
const endDate = moment(req.body.endDate).utc().toDate();
const startDate = moment().add(3, "minutes").utc().toDate();

console.log("This is START date", startDate.toISOString().slice(0, 16));


    // console.log("This is stART date",startDate)

    // const endDate = new Date(req.body.endDate);
    const now = new Date();

    if (bidEndDate <= now) {
      req.flash("error", "Bid end date must be in the future.");
      return res.redirect(`/customer/project-form/${category}?step=3`);
    }

    if (startDate <= now) {
      req.flash("error", "Project start date must be in the future.");
      return res.redirect(`/customer/project-form/${category}?step=3`);
    }

    if (endDate <= startDate) {
      req.flash("error", "Project end date must be after start date.");
      return res.redirect(`/customer/project-form/${category}?step=3`);
    }

    const durationDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));

    const specificationsMap = new Map();
    if (req.session.projectData.specifications) {
      Object.entries(req.session.projectData.specifications).forEach(([key, value]) => {
        if (value && value.trim() !== "") specificationsMap.set(key, value.trim());
      });
    }

    // ✅ Use 'submitted' (valid enum value)
    const projectData = {
      title: req.session.projectData.title?.trim(),
      description: req.session.projectData.description?.trim(),
      category,
      customer: customerId,
      status: "submitted", // ✅ FIXED here
      adminStatus: "pending", // ✅ still okay
      timeline: { startDate, endDate, duration: durationDays },
      bidSettings: {
        startingBid: parseFloat(req.body.startingBid),
        bidEndDate,
        isActive: false,
        autoSelectWinner: req.body.autoSelectWinner === "true",
      },
      location: {
        address: req.session.projectData.address?.trim(),
        city: req.session.projectData.city?.trim(),
        state: req.session.projectData.state?.trim(),
        zipCode: req.session.projectData.zipCode?.trim(),
      },
      contact: {
        phone: req.session.projectData.phone?.trim(),
        email: req.session.user?.email || "",
      },
      requirements: req.session.projectData.requirements?.trim(),
      specifications: specificationsMap,
      images: req.session.projectData.images || [],
      documents: req.session.projectData.documents || [],
      isPublic: false,
      biddingRounds: {
        round1: { startDate: null, endDate: bidEndDate, status: "pending", selectedBids: [] },
        round2: { startDate: null, endDate: null, status: "pending", selectedBids: [] },
        currentRound: 1,
      },
    };

    if (!projectData.title || !projectData.description) {
      req.flash("error", "Project title and description are required.");
      return res.redirect(`/customer/project-form/${category}?step=3`);
    }

    const project = new Project(projectData);
    await project.save();

    console.log("✅ Project created successfully:", project._id);

//send email for project creation 

const customerEmail = req.session.user?.email;

if (customerEmail) {
  try {
    await sendProjectCreatedMail(customerEmail, project);
    // console.log("Project creation email sent to customer");
  } catch (err) {
    console.error("❌ Error sending project creation email:", err.message);
  }
}



const userData = req.session.user
    const Notice = require("../models/Notice");
    await Notice.create({
      targetId :userData._id ,
      title: `New Project Submitted - ${project.title}`,
      content: `A new project "${project.title}" has been submitted for verification.`,
      targetAudience: "admin",
      noticeType: "info",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    delete req.session.projectData;
    req.flash("success", "Project submitted successfully for admin verification!");
    res.redirect("/customer/my-projects");
  } catch (error) {
    console.error("❌ Project creation error:", error);

    if (error.name === "ValidationError") {
      const errors = Object.values(error.errors).map((err) => err.message);
      req.flash("error", `Validation error: ${errors.join(", ")}`);
    } else if (error.code === 11000) {
      req.flash("error", "A project with similar details already exists.");
    } else {
      req.flash("error", "Error creating project: " + error.message);
    }

    // ✅ No crash here because category always defined
    res.redirect(`/customer/project-form/${category}?step=3`);
  }
};

// NEW: Edit and resubmit rejected project
exports.editAndResubmitProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const customerId = req.session.userId;

    const project = await Project.findById(projectId);
    
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    if (project.adminStatus !== 'rejected') {
      req.flash("error", "Only rejected projects can be edited and resubmitted");
      return res.redirect("/customer/my-projects");
    }

    // Use the new method from Project model to resubmit
    await project.resubmitForVerification();

    // Notify admin
    const Notice = require("../models/Notice");
    await Notice.create({
      title: `Project Resubmitted - ${project.title}`,
      content: `Project "${project.title}" has been edited and resubmitted for verification.`,
      targetAudience: "admin",
      noticeType: "info",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    req.flash("success", "Project edited and resubmitted for verification successfully!");
    res.redirect("/customer/my-projects");
  } catch (error) {
    console.error("Edit and resubmit project error:", error);
    req.flash("error", "Error resubmitting project for verification");
    res.redirect("/customer/my-projects");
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
  console.log("📥 downloadSellerContract called");

  try {
    const { bidId } = req.params;
    const customerId = req.session.userId;

   

    // 1️⃣ Validate access
    const bid = await Bid.findOne({ _id: bidId }).populate("project");
    if (!bid || bid.project.customer.toString() !== customerId) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/customer/my-projects");
    }

    // 2️⃣ Fetch contract record
    const contract = await Contract.findOne({ bid: bidId });
    if (!contract || !contract.sellerSignedContract?.url) {
      req.flash("error", "Seller contract not available yet");
      return res.redirect("/customer/my-projects");
    }

    // 3️⃣ Extract Cloudinary public_id safely
    let publicId = contract.sellerSignedContract.public_id;
    if (!publicId) {
      const urlPart = contract.sellerSignedContract.url.split("/upload/")[1];
      publicId = urlPart?.split(".pdf")[0];
    }

    // console.log("📂 Extracted publicId:", publicId);

    // 4️⃣ Generate signed Cloudinary URL for download
    // Use type=upload because your uploadContracts uses that (not authenticated)
    const signedUrl = cloudinary.utils.private_download_url(publicId, null, {
      resource_type: "raw",
      type: "upload", // ✅ matches your uploader config
      attachment: true, // ✅ forces browser download
    });

    // console.log("🔗 Signed URL generated:", signedUrl);

    // 5️⃣ Set headers for clean file download
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="seller_contract_${bidId}.pdf"`
    );
    res.setHeader("Content-Type", "application/pdf");

    // console.log("✅ Redirecting to signed Cloudinary download URL...");
    return res.redirect(signedUrl);

  } catch (error) {
    console.error("❌ Download seller contract error:", error);
    req.flash("error", "Error downloading seller contract: " + error.message);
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

//     // Use the project method directly - this will handle contract creation via statusAutomation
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
    let project = await Project.findById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    // Use the project method directly - this will handle contract creation via statusAutomation
    project = await project.completeRound2(); // returns updated project
    
    console.log(`✅ Round 2 completed and contract initialized for project ${projectId}`);

    // 🔔 EMAIL: Inform winning service provider
    try {
      if (project.finalWinner && project.finalWinner.bid) {
        const winningBid = await Bid.findById(project.finalWinner.bid).populate("seller");
        if (winningBid && winningBid.seller && winningBid.seller.email) {
          await sendBidWonSellerMail(winningBid.seller.email, project, winningBid);
          console.log("📩 Winner email sent (autoCompleteRound2) to:", winningBid.seller.email);
        } else {
          console.warn("⚠ Could not find seller email for winning bid (autoCompleteRound2)");
        }
      } else {
        console.warn("⚠ No finalWinner recorded on project after completeRound2");
      }
    } catch (emailErr) {
      console.error("❌ Error sending winner email (autoCompleteRound2):", emailErr.message);
    }

    req.flash("success", "Final round completed! Winner selected and contract process started.");
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Auto complete Round 2 error:", error);
    req.flash("error", error.message || "Error completing final round");
    res.redirect("/customer/my-projects");
  }
};




// exports.selectWinner = async (req, res) => {
//   try {
//     const { projectId } = req.params;
//     const { winningBidId } = req.body;
//     const customerId = req.session.userId;

//     const project = await Project.findById(projectId);
//     if (!project || project.customer.toString() !== customerId) {
//       req.flash("error", "Project not found or unauthorized");
//       return res.redirect("/customer/my-projects");
//     }

//     // Validate winning bid
//     const winningBid = await Bid.findOne({
//       _id: winningBidId,
//       project: projectId,
//       round: 2,
//       selectionStatus: 'selected-round2'
//     });

//     if (!winningBid) {
//       req.flash("error", "Invalid winning bid selection");
//       return res.redirect(`/customer/project/${projectId}/round2-selection`);
//     }

//     // Use the new method from Project model
//     await project.completeRound2(winningBidId);

//     // Update winning bid
//     await winningBid.markAsWon();

//     // Mark other bids as lost
//     await Bid.updateMany(
//       {
//         project: projectId,
//         round: 2,
//         _id: { $ne: winningBidId },
//         selectionStatus: 'selected-round2'
//       },
//       { selectionStatus: 'lost' }
//     );

//     // Initialize contract using statusAutomation
//     const statusAutomation = require('../services/statusAutomation');
//     await statusAutomation.initializeContractForWinner(project, winningBid, {});

//     req.flash("success", `Winning bid selected successfully! Contract process has started with ${winningBid.seller.companyName || winningBid.seller.name}`);
//     res.redirect(`/customer/project/${projectId}`);
//   } catch (error) {
//     console.error("Select winner error:", error);
//     req.flash("error", "Error selecting winning bid");
//     res.redirect("/customer/my-projects");
//   }
// };

// ============ BID DETAILS & PROFILE VIEWS ============

// View Bid Details

// ============ REAL-TIME STATUS UPDATES ============

// Manual status update endpoint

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

    // Validate winning bid (populate seller to get email)
    const winningBid = await Bid.findOne({
      _id: winningBidId,
      project: projectId,
      round: 2,
      selectionStatus: 'selected-round2'
    }).populate("seller");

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

    // 🔔 EMAIL: Inform winning service provider
    try {
      if (winningBid.seller && winningBid.seller.email) {
        await sendBidWonSellerMail(winningBid.seller.email, project, winningBid);
        console.log("📩 Winner email sent (selectWinner) to:", winningBid.seller.email);
      } else {
        console.warn("⚠ No seller email found for winning bid (selectWinner)");
      }
    } catch (emailErr) {
      console.error("❌ Error sending winner email (selectWinner):", emailErr.message);
    }

    const sellerName = winningBid.seller.companyName || winningBid.seller.name || "selected seller";

    req.flash(
      "success",
      `Winning bid selected successfully! Contract process has started with ${sellerName}`
    );
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Select winner error:", error);
    req.flash("error", "Error selecting winning bid");
    res.redirect("/customer/my-projects");
  }
};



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

    console.log('🔍 Project bidding rounds:', {
      currentRound: project.biddingRounds.currentRound,
      round1Status: project.biddingRounds.round1.status,
      autoSelectionCompleted: project.biddingRounds.round1.autoSelectionCompleted,
      projectStatus: project.status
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

    // Handle expired resubmissions
    await project.handleExpiredResubmissions();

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
// Mark Bid as Defected
// exports.defectBid = async (req, res) => {
//   try {
//     const { projectId, bidId } = req.params;
//     const { remarks } = req.body;
//     const customerId = req.session.userId;

//     console.log(`🚨 Marking bid ${bidId} as defected for project ${projectId}`);

//     const project = await Project.findById(projectId);
//     if (!project || project.customer.toString() !== customerId) {
//       req.flash("error", "Project not found or unauthorized");
//       return res.redirect("/customer/my-projects");
//     }

//     // Use project method to defect bid
//     await project.defectBid(bidId, remarks, customerId);

//     req.flash("success", "Bid marked as defected. Seller has 24 hours to resubmit.");
//     res.redirect(`/customer/project/${projectId}/round1-selection`);
//   } catch (error) {
//     console.error("Defect bid error:", error);
//     req.flash("error", "Error processing defect: " + error.message);
//     res.redirect(`/customer/project/${projectId}/round1-selection`);
//   }
// };

exports.defectBid = async (req, res) => {
  try {
    const { projectId, bidId } = req.params;
    const { remarks } = req.body;
    const customerId = req.session.userId;

    console.log(`🚨 Marking bid ${bidId} as defected for project ${projectId}`);

    const project = await Project.findById(projectId);
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    // 1) Mark bid as defected using project method
    await project.defectBid(bidId, remarks, customerId);

    // 2) Fetch updated bid with seller info (to send email)
    try {
      const updatedBid = await Bid.findById(bidId).populate("seller");

      if (!updatedBid || !updatedBid.seller || !updatedBid.seller.email) {
        // console.warn("⚠ Could not find seller email for defected bid:", bidId);
      } else {
        const sellerEmail = updatedBid.seller.email;
        const resubmissionDeadline = updatedBid.resubmissionDeadline; // set inside model

        await sendBidDefectedSellerMail(
          sellerEmail,
          project,
          updatedBid,
          remarks,
          resubmissionDeadline
        );

        // console.log("📩 Defected bid email sent to seller:", sellerEmail);
      }
    } catch (emailErr) {
      console.error("❌ Error sending defected bid email:", emailErr.message);
    }

    req.flash(
      "success",
      "Bid marked as defected. Seller has 24 hours to resubmit."
    );
    res.redirect(`/customer/project/${projectId}/round1-selection`);
  } catch (error) {
    console.error("Defect bid error:", error);
    req.flash("error", "Error processing defect: " + error.message);
    res.redirect(`/customer/project/${projectId}/round1-selection`);
  }
};

// Select Top 3 for Round 2 - FIXED VERSION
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
//     const validSelections = project.round1Selections.top3.filter(selection =>
//       selectedBids.includes(selection.bid.toString()) && 
//       (selection.status === 'selected' || selection.status === 'resubmitted')
//     );

//     if (validSelections.length !== 3) {
//       req.flash("error", "Invalid bid selection. Please select 3 active bids from the top 3.");
//       return res.redirect(`/customer/project/${projectId}/round1-selection`);
//     }

//     // Start Round 2 with selected bids
//     await project.selectTop3ForRound2(selectedBids);

//     // Notify selected sellers
//     const Notice = require("../models/Notice");
//     for (const bidId of selectedBids) {
//       const bid = await Bid.findById(bidId).populate('seller');
//       if (bid && bid.seller) {
//         await Notice.create({
//           title: `Selected for Final Round - ${project.title}`,
//           content: `Congratulations! Your bid has been selected for the final 24-hour round. You can update your bid multiple times before the deadline.`,
//           targetAudience: "seller",
//           specificUser: bid.seller._id,
//           noticeType: "success",
//           isActive: true,
//           startDate: new Date(),
//           endDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
//         });

//         // Update bid status to selected-round2
//         bid.selectionStatus = 'selected-round2';
//         bid.round = 2;
//         bid.isActiveInRound = true;
        
//         // Initialize round2Bid with current bid data
//         if (!bid.round2Bid) {
//           bid.round2Bid = {
//             amount: bid.amount,
//             proposal: bid.proposal,
//             submittedAt: new Date(),
//             revisionCount: 0,
//             lastUpdatedAt: new Date()
//           };
//         }
        
//         await bid.save();
//       }
//     }

//     // Mark all waiting queue bids as lost
//     const waitingBids = await Bid.find({
//       project: projectId,
//       selectionStatus: 'waiting-queue'
//     });

//     for (const bid of waitingBids) {
//       bid.selectionStatus = 'lost';
//       bid.status = 'lost';
//       bid.isActiveInRound = false;
//       bid.isInWaitingQueue = false;
//       bid.queuePosition = null;
//       await bid.save();

//       // Notify waiting queue sellers
//       await Notice.create({
//         title: `Project Completed - ${project.title}`,
//         content: 'The project has moved to Round 2 and your bid in waiting queue is now marked as lost.',
//         targetAudience: "seller",
//         specificUser: bid.seller,
//         noticeType: "info",
//         isActive: true,
//         startDate: new Date(),
//         endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//       });
//     }

//     req.flash("success", "Top 3 bids selected successfully! Final 24-hour round has started.");
//     res.redirect(`/customer/project/${projectId}`);
//   } catch (error) {
//     console.error("Select top 3 error:", error);
//     req.flash("error", "Error selecting top 3 bids: " + error.message);
//     res.redirect(`/customer/project/${projectId}/round1-selection`);
//   }
// };

exports.selectTop3 = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { selectedBids } = req.body;
    const customerId = req.session.userId;

    console.log(`🎯 Selecting top 3 for project ${projectId}:`, selectedBids);

    const project = await Project.findById(projectId);
    if (!project || project.customer.toString() !== customerId) {
      req.flash("error", "Project not found or unauthorized");
      return res.redirect("/customer/my-projects");
    }

    if (!selectedBids || !Array.isArray(selectedBids) || selectedBids.length !== 3) {
      req.flash("error", "Please select exactly 3 bids for Round 2");
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // Validate that selected bids are from top3 and are active
    const validSelections = project.round1Selections.top3.filter(selection =>
      selectedBids.includes(selection.bid.toString()) && 
      (selection.status === 'selected' || selection.status === 'resubmitted')
    );

    if (validSelections.length !== 3) {
      req.flash("error", "Invalid bid selection. Please select 3 active bids from the top 3.");
      return res.redirect(`/customer/project/${projectId}/round1-selection`);
    }

    // Start Round 2 with selected bids (this also sets round2 start/end)
    const updatedProject = await project.selectTop3ForRound2(selectedBids);

    // Notify selected sellers
    const Notice = require("../models/Notice");
    for (const bidId of selectedBids) {
      const bid = await Bid.findById(bidId).populate('seller');
      if (bid && bid.seller) {
        await Notice.create({
          title: `Selected for Final Round - ${updatedProject.title}`,
          content: `Congratulations! Your bid has been selected for the final 24-hour round. You can update your bid multiple times before the deadline.`,
          targetAudience: "seller",
          specificUser: bid.seller._id,
          noticeType: "success",
          isActive: true,
          startDate: new Date(),
          endDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });

        // Update bid status to selected-round2
        bid.selectionStatus = 'selected-round2';
        bid.round = 2;
        bid.isActiveInRound = true;
        
        // Initialize round2Bid with current bid data
        if (!bid.round2Bid) {
          bid.round2Bid = {
            amount: bid.amount,
            proposal: bid.proposal,
            submittedAt: new Date(),
            revisionCount: 0,
            lastUpdatedAt: new Date()
          };
        }
        
        await bid.save();

        // 🔔 EMAIL: Inform seller about Top 3 & final bid fight
        try {
          const sellerEmail = bid.seller.email;
          await sendRound2SelectedSellerMail(
            sellerEmail,
            updatedProject,
            bid,
            updatedProject.biddingRounds?.round2?.endDate
          );
          console.log("📩 Round 2 selection email sent to:", sellerEmail);
        } catch (emailErr) {
          console.error("❌ Error sending round 2 selection email:", emailErr.message);
        }
      }
    }

    // Mark all waiting queue bids as lost
    const waitingBids = await Bid.find({
      project: projectId,
      selectionStatus: 'waiting-queue'
    });

    for (const bid of waitingBids) {
      bid.selectionStatus = 'lost';
      bid.status = 'lost';
      bid.isActiveInRound = false;
      bid.isInWaitingQueue = false;
      bid.queuePosition = null;
      await bid.save();

      // Notify waiting queue sellers
      await Notice.create({
        title: `Project Completed - ${updatedProject.title}`,
        content: 'The project has moved to Round 2 and your bid in waiting queue is now marked as lost.',
        targetAudience: "seller",
        specificUser: bid.seller,
        noticeType: "info",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
    }

    req.flash("success", "Top 3 bids selected successfully! Final 24-hour round has started.");
    res.redirect(`/customer/project/${projectId}`);
  } catch (error) {
    console.error("Select top 3 error:", error);
    req.flash("error", "Error selecting top 3 bids: " + error.message);
    res.redirect(`/customer/project/${projectId}/round1-selection`);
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

    const { projectId, bidId } = req.params;
    const customerId = req.session.userId;

    // Fetch project and verify ownership
    const project = await Project.findById(projectId);
    const bid = await Bid.findById(bidId).populate("seller");

    if (!project || !bid) {
      req.flash("error", "Project or bid not found");
      return res.redirect("back");
    }

    if (project.customer.toString() !== customerId) {
      req.flash("error", "Unauthorized access");
      return res.redirect("back");
    }

    // USER MODEL seller
    const userSeller = bid.seller;

    // SELLER MODEL details
    const sellerDetails = await Seller.findOne({ userId: userSeller._id });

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
          }
        : {
            // fallback defaults
            PersonalDetails: [],
            BusinessDetails: [],
            officeLocations: [],
            taxAssessments: [],
            Aadhaar: null,
            Pancard: null,
            BusinessName: userSeller.companyName || "",
            BusinessType: "",
          }),
    };

    const userData = req.session.user || { name: "Customer", email: "" };

    res.render("customer/seller-profile", {
      user: userData,
      currentPage: "projects",
      project,
      bid,
      seller: finalSeller,
      moment: require("moment"),
    });

 
};




module.exports = exports;













