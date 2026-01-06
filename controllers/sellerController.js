// controllers/sellerController.js
const Project = require("../models/Project");
const Bid = require("../models/Bid");
const User = require("../models/User");
const Notice = require("../models/Notice");
const Contract = require("../models/Contract");
const Agreement = require('../models/Agreement');
const Seller = require("../models/Seller");
const cloudinary = require("../config/cloudinary");
const { sendBidSubmittedSellerMail } = require("../services/emailService");
// Add these imports at the top
const moment = require("moment");
const Vendor = require("../models/Vendor");
const Cart = require("../models/Cart");
const crypto = require("crypto");
const Category = require("../models/Category");
const Warehouse = require("../models/Warehouse");
const Order = require("../models/Order"); 
const Product = require("../models/Product");
const razorpay = require("../config/razorpay");
// const cloudinary = require("../config/cloudinary");
const mongoose = require("mongoose");

// Import status automation
const statusAutomation = require("../services/statusAutomation");
const EmailService = require("../services/emailServices");

// Seller Dashboard - Enhanced with real-time updates
exports.pendingPage = async (req, res) => {
  res.render("seller/pending");
};


exports.getDashboard = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to access the dashboard");
      return res.redirect("/auth/login");
    }

    const seller = await Seller.findOne({ userId: sellerId });
    if (!seller || !seller.adminVerified) {
      return res.redirect("/seller/pending-approval");
    }

    // update statuses before showing dashboard


    // Aggregate counts by selectionStatus (fallback to status)
    const aggBySelection = await Bid.aggregate([
      { $match: { seller: new mongoose.Types.ObjectId(sellerId) } },
      {
        $group: {
          _id: { $ifNull: ["$selectionStatus", "$status"] },
          count: { $sum: 1 },
          totalAmount: { $sum: { $ifNull: ["$amount", 0] } }
        }
      }
    ]);

    const statusCounts = {
      submitted: 0,
      defected: 0,
      "waiting-queue": 0,
      "selected-round1": 0,
      "selected-round2": 0,
      won: 0,
      lost: 0
    };

    aggBySelection.forEach((row) => {
      const key = String(row._id);
      if (statusCounts.hasOwnProperty(key)) {
        statusCounts[key] = row.count;
      } else {
        if (key === "selected") {
          statusCounts["selected-round1"] += row.count;
        } else if (key === "waiting") {
          statusCounts["waiting-queue"] += row.count;
        }
      }
    });

    const totalBids = Object.values(statusCounts).reduce((s, v) => s + v, 0);

    // latest bids (limit 5)
    const latestBids = await Bid.find({ seller: sellerId })
      .populate("project", "title category status bidSettings")
      .sort({ createdAt: -1 })
      .limit(5);

    // active projects (sample query)
    const activeProjects = await Project.find({
      status: { $in: ["drafted", "in-progress"] },
      "bidSettings.bidEndDate": { $gt: new Date() },
      "bidSettings.isActive": true,
    })
      .populate("customer", "name companyName")
      .sort({ createdAt: -1 })
      .limit(5);

    // pending contracts for won bids
    const wonBids = await Bid.find({
      seller: sellerId,
      selectionStatus: "won",
    }).select("_id project customer");

    const pendingContracts = [];
    for (const wb of wonBids) {
      const contract = await Contract.findOne({
        bid: wb._id,
        status: { $in: ["pending-seller", "pending-admin"] },
      })
        .populate("project", "title")
        .populate("customer", "name email");
      if (contract) pendingContracts.push({ bid: wb, contract });
    }

    // 🔹 ONLY notices relevant for THIS seller (global seller + personal)
    const userEmail = (req.session.user?.email || "").toLowerCase();
    const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
    const now = new Date();

    const latestNotices = await Notice.find({
      isActive: true,
      startDate: { $lte: now },
      $and: [
        // 1️⃣ Active date range
        {
          $or: [
            { endDate: null },
            { endDate: { $gte: now } },
          ],
        },
        // 2️⃣ Global seller OR personal seller notices
        {
          $or: [
            // Global seller (or all) notices with no specific targeting
            {
              targetAudience: { $in: ["seller", "all"] },
              specificUser: null,
              specificEmail: null,
              targetId: null,
            },
            // Personal for this seller
            { specificUser: sellerObjectId },
            { targetId: sellerObjectId },
            { specificEmail: userEmail },
          ],
        },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const userData = req.session.user || { name: "Seller", email: "" };

    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      status: "submitted",
    });

    return res.render("seller/dashboard", {
      user: userData,
      currentPage: "dashboard",
      statusCounts,
      totalBids,
      activeProjects,
      latestBids,
      latestNotices,
      pendingContracts,
      bidCount,
      moment,
    });
  } catch (error) {
    console.error("Seller dashboard error:", error);
    req.flash("error", "Error loading dashboard: " + error.message);
    return res.redirect("/auth/login");
  }
};



// ======================== FIND BIDS PAGE ========================






// Update Bid
exports.updateBid = async (req, res) => {
  try {
    const bidId = req.params.id;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to update bid");
      return res.redirect("/auth/login");
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId });

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    if (bid.status !== "submitted") {
      req.flash("error", "Only submitted bids can be updated");
      return res.redirect("/seller/my-bids");
    }

    // Check if project is still accepting bids
    const project = await Project.findById(bid.project);
    if (
      !project.bidSettings.isActive ||
      new Date() > project.bidSettings.bidEndDate
    ) {
      req.flash("error", "Bidding for this project has closed");
      return res.redirect("/seller/my-bids");
    }

    // Validate amount
    const bidAmount = parseFloat(req.body.amount);
    if (isNaN(bidAmount) || bidAmount < project.bidSettings.startingBid) {
      req.flash(
        "error",
        `Bid amount must be a number and at least $${project.bidSettings.startingBid}`
      );
      return res.redirect("/seller/my-bids");
    }

    // Validate proposal
    if (!req.body.proposal || req.body.proposal.trim().length < 10) {
      req.flash("error", "Proposal must be at least 10 characters long");
      return res.redirect("/seller/my-bids");
    }

    bid.amount = bidAmount;
    bid.proposal = req.body.proposal.trim();
    bid.revisionCount += 1;
    bid.lastRevisedAt = new Date();
    bid.updatedAt = new Date();

    await bid.save();

    req.flash("success", "Bid updated successfully!");
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("Update bid error:", error);
    req.flash("error", "Error updating bid: " + error.message);
    res.redirect("/seller/my-bids");
  }
};

// Withdraw Bid
exports.withdrawBid = async (req, res) => {
  try {
    const bidId = req.params.id;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to withdraw bid");
      return res.redirect("/auth/login");
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId });

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    if (bid.status !== "submitted") {
      req.flash("error", "Only submitted bids can be withdrawn");
      return res.redirect("/seller/my-bids");
    }

    // Check if project is still accepting bids
    const project = await Project.findById(bid.project);
    if (
      !project.bidSettings.isActive ||
      new Date() > project.bidSettings.bidEndDate
    ) {
      req.flash("error", "Bidding for this project has closed");
      return res.redirect("/seller/my-bids");
    }

    bid.status = "cancelled";
    bid.updatedAt = new Date();
    await bid.save();

    // Remove bid reference from project
    await Project.findByIdAndUpdate(bid.project, {
      $pull: { bids: bidId },
    });

    req.flash("success", "Bid withdrawn successfully!");
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("Withdraw bid error:", error);
    req.flash("error", "Error withdrawing bid: " + error.message);
    res.redirect("/seller/my-bids");
  }
};


exports.getProfile = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to view your profile");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(sellerId);
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/seller/dashboard");
    }

    // Fetch Seller details if applicable
    const seller = await Seller.findOne({ userId: sellerId });

    // Fetch bid count for top bar
    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      status: "submitted",
    });

  const office = seller.officeLocations.find((loc) => loc.primary);



console.log("=== SELLER PROFILE DEBUG ===", JSON.stringify(office, null, 2));

    res.render("seller/profile/profile", {
      user, // Base user data
      seller, // Extended seller details (optional)
      bidCount, // For notifications
      currentPage: "profile", // Sidebar active page
    });
  } catch (error) {
    console.error("❌ Error loading seller profile:", error);
    req.flash("error", "Error loading profile: " + error.message);
    res.redirect("/seller/dashboard");
  }
};

// Update Profile
exports.updateProfile = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to update profile");
      return res.redirect("/auth/login");
    }

    const { name, phone, companyName, bio, yearsOfExperience, specialization } =
      req.body;

    const user = await User.findById(sellerId);
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/seller/profile");
    }

    user.name = name;
    user.phone = phone;
    user.companyName = companyName;
    user.bio = bio;
    user.yearsOfExperience = yearsOfExperience;

    // Handle specialization as array
    if (specialization) {
      user.specialization = Array.isArray(specialization)
        ? specialization
        : specialization.split(",").map((s) => s.trim());
    }

    await user.save();

    // Update session user data
    req.session.user.name = name;
    if (companyName) req.session.user.companyName = companyName;

    req.flash("success", "Profile updated successfully!");
    res.redirect("/seller/profile");
  } catch (error) {
    console.error("Update profile error:", error);
    req.flash("error", "Error updating profile: " + error.message);
    res.redirect("/seller/profile");
  }
};

// Update Profile Image
// In sellerController.js - update the file upload functions

// Update Profile Image - FIXED
exports.updateProfileImage = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to update profile image");
      return res.redirect("/auth/login");
    }

    console.log("=== UPDATE PROFILE IMAGE DEBUG ===");
    console.log("File received:", req.file);
    console.log("Request body:", req.body);

    if (!req.file) {
      req.flash("error", "Please select an image to upload");
      return res.redirect("/seller/profile");
    }

    const user = await User.findById(sellerId);

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/seller/profile");
    }

    // Delete old profile image from Cloudinary if exists
    if (user.profileImage && user.profileImage.public_id) {
      try {
        await cloudinary.uploader.destroy(user.profileImage.public_id);
        console.log("Old profile image deleted");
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
      uploadedAt: new Date(),
    };

    await user.save();

    // Update session user data
    req.session.user.profileImage = user.profileImage;

    req.flash("success", "Profile image updated successfully!");
    res.redirect("/seller/profile");
  } catch (error) {
    console.error("Update profile image error:", error);
    req.flash("error", "Error updating profile image: " + error.message);
    res.redirect("/seller/profile");
  }
};

// Upload Company Document - FIXED
exports.uploadCompanyDocument = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to upload documents");
      return res.redirect("/auth/login");
    }

    console.log("=== UPLOAD COMPANY DOCUMENT DEBUG ===");
    console.log("File received:", req.file);
    console.log("Request body:", req.body);

    if (!req.file) {
      req.flash("error", "Please select a document to upload");
      return res.redirect("/seller/profile");
    }

    const user = await User.findById(sellerId);
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/seller/profile");
    }

    const documentData = {
      public_id: req.file.filename,
      url: req.file.path,
      filename: req.file.originalname,
      documentType: req.body.documentType || "other",
      bytes: req.file.size,
      uploadedAt: new Date(),
    };

    // Initialize companyDocuments array if it doesn't exist
    if (!user.companyDocuments) {
      user.companyDocuments = [];
    }

    user.companyDocuments.push(documentData);
    await user.save();

    req.flash("success", "Document uploaded successfully!");
    res.redirect("/seller/profile");
  } catch (error) {
    console.error("Upload document error:", error);
    req.flash("error", "Error uploading document: " + error.message);
    res.redirect("/seller/profile");
  }
};

exports.uploadContract = async (req, res) => {
  try {
    const { bidId } = req.body;
    const sellerId = req.session.userId;

    console.log("=== UPLOAD SELLER CONTRACT DEBUG ===");
    console.log("Bid ID:", bidId);
    console.log("Seller ID:", sellerId);
    console.log("File received:", req.file);

    if (!sellerId) {
      req.flash("error", "Please log in to upload contract");
      return res.redirect("/auth/login");
    }

    if (!req.file) {
      req.flash("error", "Please select a signed contract file");
      return res.redirect("back");
    }

    // Load bid with project + seller info
    const bid = await Bid.findOne({ _id: bidId, seller: sellerId })
      .populate("project")
      .populate("seller", "name email");
    if (!bid) {
      req.flash("error", "Bid not found or unauthorized");
      return res.redirect("/seller/my-bids");
    }

    const contract = await Contract.findOne({ bid: bidId });
    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/seller/my-bids");
    }

    // Also load customer for emails & notices
    const customer = await User.findById(bid.project.customer, "name email");
    const customerName = customer?.name || customer?.email || "Customer";
    const customerEmail = customer?.email || null;

    const sellerSession = req.session.user || {};
    const sellerName =
      sellerSession.name ||
      sellerSession.email ||
      bid.seller?.name ||
      "Seller";

    const status = contract.status;
    const rejection = contract.currentRejection || null;
    const partyReq = rejection?.partyRequired;

    const isInitialUpload = status === "pending-seller";
    const isCorrectionFlow = status === "correcting";

    if (!isInitialUpload && !isCorrectionFlow) {
      console.log("❌ Seller tried uploading in invalid status:", status);
      req.flash(
        "error",
        "You cannot upload contract at this stage. Please contact admin."
      );
      return res.redirect("/seller/my-bids");
    }

    // Initial flow: make sure customer already uploaded
    if (isInitialUpload && !contract.customerSignedContract?.url) {
      req.flash(
        "error",
        "Cannot upload contract yet. Wait for customer to upload their signed contract."
      );
      return res.redirect("/seller/my-bids");
    }

    if (isCorrectionFlow) {
      if (!rejection) {
        req.flash("error", "No active correction request found.");
        return res.redirect("/seller/my-bids");
      }

      const sellerCorrectionRequired =
        partyReq === "seller" || partyReq === "both";

      if (!sellerCorrectionRequired) {
        req.flash(
          "error",
          "No corrections are currently required from you for this contract."
        );
        return res.redirect("/seller/my-bids");
      }
    }

    // DELETE OLD SELLER FILE
    if (
      contract.sellerSignedContract &&
      contract.sellerSignedContract.public_id
    ) {
      const oldPublicId = contract.sellerSignedContract.public_id;
      console.log("🧹 Deleting old seller contract from Cloudinary:", oldPublicId);
      try {
        await cloudinary.uploader.destroy(oldPublicId, {
          resource_type: "raw",
        });
      } catch (eRaw) {
        try {
          await cloudinary.uploader.destroy(oldPublicId, {
            resource_type: "image",
          });
        } catch (eImg) {
          console.warn(
            "⚠️ Could not delete old Cloudinary seller contract:",
            eRaw?.message || eRaw,
            eImg?.message || eImg
          );
        }
      }
    }

    // SAVE NEW SELLER SIGNED CONTRACT
    contract.sellerSignedContract = {
      public_id: req.file.filename || req.file.public_id,
      url: req.file.path || req.file.secure_url,
      filename: req.file.originalname,
      bytes: req.file.size,
      uploadedAt: new Date(),
      signatureDate: new Date(),
      uploadedBy: "seller",
    };

    // DETERMINE NEXT STATUS + NOTICES + EMAILS
    if (isInitialUpload) {
      // FIRST TIME: seller upload -> pending-admin
      contract.status = "pending-admin";
      contract.currentStep = 3;
      contract.updatedAt = new Date();
      await contract.save();

      // 🔔 Notify admin that both contracts are ready
      await Notice.create({
        title: `Contract Ready for Approval - ${bid.project.title}`,
        content:
          `Both customer (${customerName}) and seller (${sellerName}) have uploaded signed contracts ` +
          `for project "${bid.project.title}". Please review and approve.`,
        targetAudience: ["admin"],
        type: "warning",
        priority: "high",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: sellerId,
      });

      // ✉️ Email to admin
      await EmailService.sendSellerSignedContractToAdmin(
        bid.project.title,
        customerName,
        sellerName
      );

      req.flash(
        "success",
        "Contract uploaded successfully! Waiting for admin approval."
      );
    } else if (isCorrectionFlow) {
      // ✅ SIMPLIFIED CORRECTION FLOW:
      // seller re-uploads -> ALWAYS go to pending-admin (no waiting for customer)
      if (!contract.currentRejection) {
        contract.currentRejection = {};
      }

      contract.currentRejection.sellerCorrected = true;
      contract.currentRejection.sellerCorrectedAt = new Date();

      console.log("✅ Seller correction complete; sending to admin review.");
      await contract.resolveRejection();

      // 🔔 Notice for admin
      await Notice.create({
        title: `Corrected Contract Ready - ${bid.project.title}`,
        content:
          `Seller (${sellerName}) has uploaded the corrected signed contract for "${bid.project.title}". ` +
          `The contract is now ready for admin approval.`,
        targetAudience: ["admin"],
        type: "warning",
        priority: "high",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: sellerId,
      });

  
        await EmailService.sendsellerCorrectedContractReadyToAdmin(bid.project.title);
      

      req.flash(
        "success",
        "Corrected contract uploaded successfully! Waiting for admin approval."
      );
    }

    return res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("❌ Upload seller contract error:", error);
    req.flash("error", "Error uploading contract: " + error.message);
    return res.redirect("back");
  }
};


// ✅ Get Seller Notices (ONLY their own + global seller notices)
exports.getNotices = async (req, res) => {
  try {
    const sellerId = req.session.userId;
    const sellerEmail = (req.session.user?.email || "").toLowerCase();
    const now = new Date();

    const notices = await Notice.find({
      isActive: true,
      startDate: { $lte: now },
      $or: [
        { endDate: null },
        { endDate: { $gte: now } }
      ],
      $or: [
        // 1️⃣ Global notices for all sellers
        {
          targetAudience: { $in: ["all", "seller"] },
          specificUser: null,
          specificEmail: null
        },
        // 2️⃣ Personal notices for this seller
        { specificUser: sellerId },
        { specificEmail: sellerEmail }
      ]
    }).sort({ createdAt: -1 });

    res.render("seller/notices", {
      notices
    });
  } catch (err) {
    console.error("Error loading seller notices:", err);
    req.flash("error", "Error loading notices");
    res.redirect("/seller/dashboard");
  }
};


// Upload Contract

// Download Contract






// Download Certificate
exports.downloadCertificate = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to download certificate");
      return res.redirect("/auth/login");
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId });
    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    if (!bid.certificateGenerated || !bid.certificateUrl) {
      req.flash("error", "Certificate not yet generated");
      return res.redirect("/seller/my-bids");
    }

    // Redirect to certificate URL
    res.redirect(bid.certificateUrl);
  } catch (error) {
    console.error("Download certificate error:", error);
    req.flash("error", "Error downloading certificate: " + error.message);
    res.redirect("/seller/my-bids");
  }
};

// Get bid analytics
exports.getBidAnalytics = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to view analytics");
      return res.redirect("/auth/login");
    }

    const analytics = await Bid.aggregate([
      { $match: { seller: new mongoose.Types.ObjectId(sellerId) } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
          avgAmount: { $avg: "$amount" },
        },
      },
    ]);

    const userData = req.session.user || { name: "Seller", email: "" };

    // Get bid count for notifications
    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      status: "submitted",
    });

    res.render("seller/analytics", {
      user: userData,
      currentPage: "analytics",
      analytics: analytics,
      bidCount: bidCount,
    });
  } catch (error) {
    console.error("Bid analytics error:", error);
    req.flash("error", "Error loading analytics: " + error.message);
    res.redirect("/seller/dashboard");
  }
};

// View Contract Details
exports.getContractDetails = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to view contract details");
      return res.redirect("/auth/login");
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId })
      .populate("project", "title category description")
      .populate("customer", "name email phone companyName");

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    const contract = await Contract.findOne({ bid: bidId });
    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/seller/my-bids");
    }

    const userData = req.session.user || { name: "Seller", email: "" };

    // Get bid count for notifications
    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      status: "submitted",
    });

    res.render("seller/contract-details", {
      user: userData,
      currentPage: "my-bids",
      bid: bid,
      contract: contract,
      bidCount: bidCount,
      moment: require("moment"),
    });
  } catch (error) {
    console.error("Contract details error:", error);
    req.flash("error", "Error loading contract details: " + error.message);
    res.redirect("/seller/my-bids");
  }
};
exports.getActiveBids = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to view your active bids");
      return res.redirect("/auth/login");
    }

    // 🔹 Only bids where certificate is generated (admin-approved contract)
    let bids = await Bid.find({
      seller: sellerId,
      certificateGenerated: true   // <-- main filter
    })
      .populate({
        path: "project",
        populate: { path: "bids" } // optional
      })
      .populate("customer")
      .populate("seller");         // ❌ no .populate("contract") here

    const now = new Date();

    // 🔹 Keep only bids whose project end date is in the future
    bids = bids.filter(bid => {
      const endDate =
        bid.project &&
        bid.project.timeline &&
        bid.project.timeline.endDate
          ? new Date(bid.project.timeline.endDate)
          : null;

      return endDate && endDate > now;
    });

    // Optional: debug to see how many active bids are found
    console.log("Active bids for seller", sellerId, "=>", bids.length);

    res.render("seller/activeBids", {
      title: "Active Bids",
      bids,
      moment
    });
  } catch (error) {
    console.error("❌ Error loading active bids:", error);
    req.flash("error", "Error loading active bids: " + error.message);
    res.redirect("/seller/my-bids");
  }
};


// Download final certificate for seller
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


exports.downloadContractTemplate = async (req, res) => {
  try {
    // console.log("=== 📥 SELLER CONTRACT DOWNLOAD START ===");


    let bidId = req.params.bidId;
    const sellerId = req.session.userId;

    // 🧠 If bidId is an object (common bug when passed incorrectly)
    if (typeof bidId === "object" && bidId?._id) {
      console.warn("⚠️ bidId is an object, extracting _id:", bidId._id);
      bidId = bidId._id.toString();
    }

    // console.log("🆔 Normalized bidId:", bidId, "| Type:", typeof bidId);

    if (!mongoose.Types.ObjectId.isValid(bidId)) {
      console.error("❌ Invalid bidId format:", bidId);
      req.flash("error", "Invalid bid ID format");
      return res.redirect("/seller/my-bids");
    }

    // 🔍 Verify bid ownership
    const bid = await Bid.findOne({ _id: bidId, seller: sellerId }).populate(
      "project"
    );
    // console.log("🔎 Bid lookup result:", bid ? "✅ Found" : "❌ Not Found");

    if (!bid) {
      req.flash("error", "Unauthorized or invalid bid");
      return res.redirect("/seller/my-bids");
    }

    // 🔍 Get associated contract
    const contract = await Contract.findOne({ bid: bidId });
  

    if (!contract || !contract.sellerTemplate?.url) {
      console.error("❌ Contract template missing or not yet generated");
      req.flash("error", "Contract template not available yet");
      return res.redirect("/seller/my-bids");
    }

    const fileUrl = contract.sellerTemplate.url;
    // console.log("🔗 Seller Cloudinary file URL:", fileUrl);

    // 🌍 PUBLIC FILES: redirect directly
    if (fileUrl.includes("/upload/")) {
      console.log("🌍 Detected public Cloudinary file. Redirecting directly.");
      return res.redirect(fileUrl);
    }

    // 🔐 PRIVATE FILES: Generate signed download URL
    

    const match = fileUrl.match(/\/v\d+\/(.+?)(?:\.pdf)?$/);

    // console.log("🔍 Full match array:", match);

    if (!match) {
      console.error(
        "❌ Failed to extract public_id from Cloudinary URL:",
        fileUrl
      );
      req.flash("error", "Invalid Cloudinary file path");
      return res.redirect("/seller/my-bids");
    }
    const publicId = contract.sellerTemplate.public_id
      ? contract.sellerTemplate.public_id
      : contract.sellerTemplate.url.split("/upload/")[1]?.split(".pdf")[0];

    // console.log("📂 Extracted publicId:", publicId);

    // const publicId = match[1];
    // console.log("🆔 Extracted public_id:", publicId);

    const signedUrl = cloudinary.utils.private_download_url(publicId, "pdf", {
      resource_type: "raw",
      type: "authenticated",
      attachment: true,
    });

    // 👈 This is important

    // console.log("✅ Signed Cloudinary private download URL:", signedUrl);

    // console.log("=== ✅ SELLER CONTRACT DOWNLOAD END ===");

    return res.redirect(signedUrl);
  } catch (error) {
    console.error("❌ Download seller contract error:", error);
    req.flash("error", "Error downloading seller contract: " + error.message);
    return res.redirect("/seller/my-bids");
  }
};




function extractPublicIdFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    // Find the /upload/ segment
    const idx = url.indexOf('/upload/');
    if (idx === -1) return null;

    // Get everything after /upload/
    let afterUpload = url.substring(idx + '/upload/'.length);

    // Remove query string
    const qIdx = afterUpload.indexOf('?');
    if (qIdx !== -1) afterUpload = afterUpload.substring(0, qIdx);

    // Cloudinary URLs often include v{number}/ as first segment after upload
    // Remove leading vNNNN/ if present
    afterUpload = afterUpload.replace(/^v\d+\//, '');

    // Remove file extension (e.g., .pdf, .jpg) and any transformations (which would be before the file name)
    // If there are transformation segments they appear before public id, separated by '/'
    // We'll strip extension from last segment
    const parts = afterUpload.split('/');
    // join all parts except last extension
    const last = parts.pop();
    const lastWithoutExt = last.replace(/\.[^.]+$/, ''); // remove extension
    parts.push(lastWithoutExt);

    // recombine to public id
    const publicId = parts.join('/');
    // trim and return
    return publicId.trim() || null;
  } catch (err) {
    console.error('extractPublicIdFromUrl error:', err);
    return null;
  }
}


exports.downloadContract = async (req, res) => {
  try {
    const { bidId } = req.params;

    // Fetch contract record
    const contract = await Contract.findOne({ bid: bidId });
    if (!contract) {
      req.flash('error', 'Contract not found');
      return res.redirect('/seller/my-bids');
    }

    const file = contract.sellerSignedContract;
    if (!file) {
      req.flash('error', 'Contract file not available');
      return res.redirect('/seller/my-bids');
    }

    // prefer contract.sellerSignedContract.public_id when available
    let publicId = file.public_id || file.publicId || null;
    if (!publicId && file.url) {
      publicId = extractPublicIdFromUrl(file.url);
      console.log('Extracted public_id from URL:', publicId);
    }

    // If still no publicId, fall back to direct url redirect
    if (!publicId) {
      console.warn('No public_id available; redirecting to stored URL if present.');
      if (file.url) return res.redirect(file.url);
      req.flash('error', 'No downloadable contract available');
      return res.redirect('/seller/my-bids');
    }

    // Determine resource_type. Try raw first (pdf/doc) then fallback to image.
    // We'll attempt cloudinary.api.resource to see if it exists under 'raw' or 'image'.
    let resourceType = 'raw'; // assume raw for docs
    let resourceInfo = null;

    try {
      resourceInfo = await cloudinary.api.resource(publicId, { resource_type: 'raw' });
      resourceType = 'raw';
    } catch (errRaw) {
      // try image
      try {
        resourceInfo = await cloudinary.api.resource(publicId, { resource_type: 'image' });
        resourceType = 'image';
      } catch (errImage) {
        // Not found under raw or image
        console.error('Cloudinary resource not found under raw or image for publicId:', publicId, errRaw && errRaw.message, errImage && errImage.message);
        // fallback to redirecting to stored URL if present
        if (file.url) return res.redirect(file.url);
        req.flash('error', 'Contract asset not found in cloud storage');
        return res.redirect('/seller/my-bids');
      }
    }

    // Format to pass to private_download_url (if present in DB or resourceInfo)
    const format = file.format || (resourceInfo && resourceInfo.format) || 'pdf';

    // Build signed private download URL
    let signedUrl;
    try {
      signedUrl = cloudinary.utils.private_download_url(publicId, format, {
  resource_type: resourceType,
  type: 'upload',        // <-- important
  attachment: true
});
    } catch (err) {
      console.error('Error generating private_download_url:', err);
      // Last fallback: redirect to stored secure URL if available
      if (file.url) return res.redirect(file.url);
      req.flash('error', 'Unable to generate signed download URL');
      return res.redirect('/seller/my-bids');
    }

    // Send the signed URL to browser (redirect), setting content disposition optionally
    res.setHeader('Content-Disposition', `attachment; filename="contract_${bidId}.${format}"`);
    return res.redirect(signedUrl);

  } catch (error) {
    console.error('DOWNLOAD ERROR:', error);
    req.flash('error', 'Download failed: ' + (error.message || error));
    return res.redirect('/seller/my-bids');
  }
}; 


// 2) Download customer-signed contract (customerSignedContract) — seller authorized to download
exports.downloadCustomerContract = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;
    if (!sellerId) {
      req.flash('error', 'Please log in to download contract');
      return res.redirect('/auth/login');
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId }).populate('project');
    if (!bid) {
      req.flash('error', 'Unauthorized or invalid bid access');
      return res.redirect('/seller/my-bids');
    }

    const contract = await Contract.findOne({ bid: bidId });
    if (!contract || !contract.customerSignedContract || !contract.customerSignedContract.url) {
      req.flash('error', 'Customer contract not available yet');
      return res.redirect('/seller/my-bids');
    }

    const fileData = contract.customerSignedContract;
    let publicId = fileData.public_id || extractPublicIdFromUrl(fileData.url);
    if (!publicId) {
      return res.redirect(fileData.url);
    }

    let signedUrl;
    try {
      signedUrl = cloudinary.utils.private_download_url(publicId, null, {
        resource_type: 'raw',
        type: 'upload',
        attachment: true
      });
    } catch (err) {
      console.error('Cloudinary signed url error (customer):', err);
      signedUrl = null;
    }

    if (!signedUrl) return res.redirect(fileData.url);

    res.setHeader('Content-Disposition', `attachment; filename="customer_contract_${bidId}.pdf"`);
    res.setHeader('Content-Type', 'application/pdf');
    return res.redirect(signedUrl);

  } catch (error) {
    console.error('downloadCustomerContract error:', error);
    req.flash('error', 'Error downloading customer contract: ' + error.message);
    return res.redirect('/seller/my-bids');
  }
};




exports.updateBidForRound = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to update bid");
      return res.redirect("/auth/login");
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId })
      .populate('project');

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    // Check if bid is active in current round and round is active
    if (!bid.isActiveInRound || bid.project.biddingRounds.currentRound !== bid.round) {
      req.flash("error", "Cannot update bid in this round");
      return res.redirect("/seller/my-bids");
    }

    // Check if round is still active
    const now = new Date();
    let roundEndDate;
    if (bid.round === 1) {
      roundEndDate = bid.project.biddingRounds.round1.endDate;
    } else if (bid.round === 2) {
      roundEndDate = bid.project.biddingRounds.round2.endDate;
    } else {
      req.flash("error", "Cannot update bid in Round 3");
      return res.redirect("/seller/my-bids");
    }
    
    if (now > roundEndDate) {
      req.flash("error", "Round has ended. Cannot update bid.");
      return res.redirect("/seller/my-bids");
    }

    // Validate amount
    const bidAmount = parseFloat(req.body.amount);
    if (isNaN(bidAmount) || bidAmount < bid.project.bidSettings.startingBid) {
      req.flash(
        "error",
        `Bid amount must be a number and at least $${bid.project.bidSettings.startingBid}`
      );
      return res.redirect("/seller/my-bids");
    }

    // Update bid and add revision
    bid.amount = bidAmount;
    bid.proposal = req.body.proposal.trim();
    await bid.addRevision(bid.round, bidAmount, req.body.proposal.trim());

    req.flash("success", `Bid updated successfully for Round ${bid.round}!`);
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("Update bid error:", error);
    req.flash("error", "Error updating bid: " + error.message);
    res.redirect("/seller/my-bids");
  }
};





// UPDATED: Apply bid with round awareness
exports.postApplyBid = async (req, res) => {
  try {
    const projectId = req.params.id;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to submit a bid");
      return res.redirect("/auth/login");
    }

    // Basic validation
    if (!req.body.amount || !req.body.proposal) {
      req.flash("error", "Bid amount and proposal are required");
      return res.redirect(`/seller/bid-details/${projectId}`);
    }

    // Get project
    const project = await Project.findById(projectId);
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/find-bids");
    }

    // Check if project is approved and in round 1
    if (project.adminStatus !== 'approved' || project.biddingRounds.currentRound !== 1) {
      req.flash("error", "Project is not accepting bids at this time");
      return res.redirect("/seller/find-bids");
    }

    // Check if bidding is open for round 1
    const now = new Date();
    if (project.biddingRounds.round1.status !== 'active' || now > project.biddingRounds.round1.endDate) {
      req.flash("error", "Round 1 bidding has closed");
      return res.redirect("/seller/find-bids");
    }

    // Check for existing bid in current round
    const existingBid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      round: 1
    });

    if (existingBid) {
      req.flash("error", "You have already submitted a bid for this project in Round 1");
      return res.redirect(`/seller/bid-details/${projectId}`);
    }

    // Validate amount
    const bidAmount = parseFloat(req.body.amount);
    if (isNaN(bidAmount) || bidAmount < project.bidSettings.startingBid) {
      req.flash(
        "error",
        `Bid amount must be a number and at least $${project.bidSettings.startingBid}`
      );
      return res.redirect(`/seller/bid-details/${projectId}`);
    }

    // Create bid for round 1
    const bidData = {
      project: projectId,
      seller: sellerId,
      customer: project.customer,
      amount: bidAmount,
      proposal: req.body.proposal.trim(),
      status: "submitted",
      round: 1,
      selectionStatus: "submitted",
      revisions: [{
        round: 1,
        amount: bidAmount,
        proposal: req.body.proposal.trim(),
        revisedAt: new Date()
      }],
      bidSubmittedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const bid = await Bid.create(bidData);

    // Add to project
    project.bids.push(bid._id);
    await project.save();

    req.flash("success", "Bid submitted successfully for Round 1!");
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("❌ Apply bid error:", error);
    req.flash("error", "Error submitting bid: " + error.message);
    res.redirect(`/seller/bid-details/${req.params.id}`);
  }
};

// NEW: Update bid for round 2
exports.updateBidForRound2 = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to update bid");
      return res.redirect("/auth/login");
    }

    const bid = await Bid.findOne({ _id: bidId, seller: sellerId })
      .populate('project');

    if (!bid) {
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    // Check if bid is in round 2 and active
    if (bid.round !== 2 || !bid.isActiveInRound || bid.selectionStatus !== 'selected-round2') {
      req.flash("error", "Cannot update bid in this round");
      return res.redirect("/seller/my-bids");
    }

    // Check if round 2 is still active
    const now = new Date();
    const round2EndDate = bid.project.biddingRounds.round2.endDate;
    
    if (now > round2EndDate) {
      req.flash("error", "Round 2 has ended. Cannot update bid.");
      return res.redirect("/seller/my-bids");
    }

    // Validate amount
    const bidAmount = parseFloat(req.body.amount);
    if (isNaN(bidAmount) || bidAmount < bid.project.bidSettings.startingBid) {
      req.flash(
        "error",
        `Bid amount must be a number and at least $${bid.project.bidSettings.startingBid}`
      );
      return res.redirect("/seller/my-bids");
    }

    // Update bid using the new method
    await bid.updateForRound2(bidAmount, req.body.proposal.trim());

    req.flash("success", "Bid updated successfully for Round 2!");
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("Update bid for round 2 error:", error);
    req.flash("error", "Error updating bid: " + error.message);
    res.redirect("/seller/my-bids");
  }
};


// UPDATED: Find bids - only show approved and active projects
exports.getFindBids = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to view projects");
      return res.redirect("/auth/login");
    }

    const { state, city, category } = req.query;
    const filters = {};

    if (state) filters["location.state"] = new RegExp(state, "i");
    if (city) filters["location.city"] = new RegExp(city, "i");
    if (category) filters.category = category;

    // Only show admin-approved projects in round 1
    const activeProjects = await Project.find({
      ...filters,
      adminStatus: 'approved',
      status: 'active',
      "biddingRounds.currentRound": 1,
      "biddingRounds.round1.status": 'active'
    })
      .populate("customer", "name companyName")
      .populate("bids")
      .sort({ createdAt: -1 });

    const userData = req.session.user || { name: "Seller", email: "" };

    res.render("seller/find-bids", {
      user: userData,
      currentPage: "find-bids",
      projects: activeProjects || [],
      filters: { state, city, category },
      bidCount: await Bid.countDocuments({ seller: sellerId, selectionStatus: "submitted" }),
      moment: require("moment"),
    });
  } catch (error) {
    console.error("Find bids error:", error);
    req.flash("error", "Error loading projects: " + error.message);
    res.redirect("/seller/dashboard");
  }
};
exports.getSupport = async (req, res) => {
  try {
    res.render("seller/support"); 
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
};




// GET: Seller Round 2 bidding page
exports.getSellerRound2Bidding = async (req, res) => {
  try {
    const { projectId } = req.params;
    const sellerId = req.session.userId;

    const project = await Project.findById(projectId);
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/dashboard");
    }

    // Check if seller is in the top 3 for Round 2
    const existingBid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      selectionStatus: 'selected-round2'
    });

    if (!existingBid) {
      req.flash("error", "You are not selected for Round 2 bidding");
      return res.redirect("/seller/dashboard");
    }

    // Check if Round 2 is still active
    if (project.biddingRounds.currentRound !== 2 || 
        project.biddingRounds.round2.status !== 'active') {
      req.flash("error", "Round 2 bidding is not active");
      return res.redirect("/seller/dashboard");
    }

    res.render("seller/round2-bidding", {
      user: req.session.user,
      project: project,
      bid: existingBid,
      moment: require("moment")
    });
  } catch (error) {
    console.error("Get seller round 2 bidding error:", error);
    req.flash("error", "Error loading Round 2 bidding page");
    res.redirect("/seller/dashboard");
  }
};

// POST: Update Round 2 bid
exports.updateRound2Bid = async (req, res) => {
  try {
    const { projectId } = req.params;
    const sellerId = req.session.userId;
    const { amount, proposal } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/dashboard");
    }

    // Check if seller is in top 3 and Round 2 is active
    const existingBid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      selectionStatus: 'selected-round2'
    });

    if (!existingBid) {
      req.flash("error", "You are not selected for Round 2 bidding");
      return res.redirect("/seller/dashboard");
    }

    if (project.biddingRounds.currentRound !== 2 || 
        project.biddingRounds.round2.status !== 'active') {
      req.flash("error", "Round 2 bidding is not active");
      return res.redirect("/seller/dashboard");
    }

    // Check if Round 2 time hasn't expired
    if (new Date() > project.biddingRounds.round2.endDate) {
      req.flash("error", "Round 2 bidding has ended");
      return res.redirect("/seller/dashboard");
    }

    // Update the bid for Round 2
    await existingBid.updateForRound2(parseFloat(amount), proposal);

    req.flash("success", "Bid updated successfully for Round 2!");
    res.redirect("/seller/dashboard");
  } catch (error) {
    console.error("Update Round 2 bid error:", error);
    req.flash("error", "Error updating bid: " + error.message);
    res.redirect("/seller/dashboard");
  }
};


exports.serveSellerDocument = async (req, res) => {
  console.log("📥 serveSellerDocument called with params:", req.params);
  console.log("📥 Query params:", req.query);

  try {
    const { sellerId, docType } = req.params;
    const sessionUserId = req.session.userId;

    // Session check
    if (!sessionUserId) {
      req.flash("error", "Session expired. Please log in again.");
      return res.redirect("/auth/login");
    }

    // Find seller
    const seller = await Seller.findOne({ _id: sellerId, userId: sessionUserId });
    if (!seller) {
      console.log("Seller not found or unauthorized access");
      req.flash("error", "Unauthorized access to seller document.");
      return res.redirect("/seller/profile");
    }

    // Validate document type
    const validDocs = ["aadhaar", "pan", "tax"];
    const requestedDocType = (docType || "").toLowerCase();

    if (!validDocs.includes(requestedDocType)) {
      req.flash("error", "Invalid document type requested.");
      return res.redirect("/seller/profile");
    }

    // Handle tax documents separately
    if (requestedDocType === "tax") {
      const { taxIndex, docIndex } = req.query;
      
      if (taxIndex === undefined || docIndex === undefined) {
        req.flash("error", "Tax document requires taxIndex and docIndex parameters.");
        return res.redirect("/seller/profile");
      }

      const taxIdx = parseInt(taxIndex);
      const docIdx = parseInt(docIndex);

      // Validate indices
      if (!seller.taxAssessments || 
          !seller.taxAssessments[taxIdx] || 
          !seller.taxAssessments[taxIdx].documents ||
          !seller.taxAssessments[taxIdx].documents[docIdx]) {
        req.flash("error", "Tax document not found at the specified index.");
        return res.redirect("/seller/profile");
      }

      const fileData = seller.taxAssessments[taxIdx].documents[docIdx];
      
      if (!fileData) {
        req.flash("error", "Tax document not found.");
        return res.redirect("/seller/profile");
      }

      const fileUrl = fileData.secure_url;
      if (!fileUrl) {
        req.flash("error", "Tax document not found.");
        return res.redirect("/seller/profile");
      }

      console.log(
        `📄 Downloading tax document for seller: ${seller._id}, taxIndex: ${taxIdx}, docIndex: ${docIdx}`,
        { 
          fileUrl,
          bytes: fileData.bytes,
          resource_type: fileData.resource_type,
          format: fileData.format 
        }
      );

      // Check file size
      if (fileData.bytes && fileData.bytes < 5000) {
        console.warn(`⚠️ File is very small (${fileData.bytes} bytes). It might be corrupted or empty.`);
        req.flash("warning", "Document file appears to be very small and might be corrupted. Please re-upload.");
      }

      // Download the file
      const axios = require('axios');
      const response = await axios({
        method: 'GET',
        url: fileUrl,
        responseType: 'arraybuffer',
        timeout: 10000
      });
      
      const buffer = Buffer.from(response.data);
      console.log(`File size received: ${buffer.length} bytes`);
      
      // Determine file type
      let fileType = 'bin';
      let contentType = 'application/octet-stream';
      
      if (buffer.length >= 4) {
        const firstBytes = buffer.slice(0, 4).toString('hex');
        console.log(`First 4 bytes (hex): ${firstBytes}`);
        
        if (firstBytes === '25504446') { // %PDF
          fileType = 'pdf';
          contentType = 'application/pdf';
          console.log("✅ Detected: PDF file");
        } 
        else if (firstBytes.startsWith('ffd8')) { // JPEG
          fileType = 'jpg';
          contentType = 'image/jpeg';
          console.log("✅ Detected: JPEG image");
        }
        else if (firstBytes === '89504e47') { // PNG
          fileType = 'png';
          contentType = 'image/png';
          console.log("✅ Detected: PNG image");
        }
        else {
          console.log(`❓ Unknown file type. First bytes: ${firstBytes}`);
          
          const asText = buffer.toString('utf8', 0, 100);
          if (asText.includes('%PDF')) {
            fileType = 'pdf';
            contentType = 'application/pdf';
            console.log("✅ Found %PDF in text, treating as PDF");
          }
        }
      }
      
      // Create filename with tax assessment info
      const taxAssessment = seller.taxAssessments[taxIdx];
      const fileName = `tax_${taxAssessment.pan || 'document'}_${taxAssessment.assessmentYear || ''}_${docIdx + 1}.${fileType}`;
      
      console.log(`Sending tax document as: ${fileName} (${contentType})`);
      
      // Set headers
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', buffer.length);
      
      // Send the buffer
      return res.send(buffer);
    }

    // Handle Aadhaar and PAN (existing code)
    const fileData = requestedDocType === "aadhaar" ? seller.Aadhaar : seller.Pancard;

    if (!fileData) {
      req.flash("error", `${requestedDocType} document not found.`);
      return res.redirect("/seller/profile");
    }

    const fileUrl = fileData.secure_url;
    if (!fileUrl) {
      req.flash("error", `${requestedDocType} document not found.`);
      return res.redirect("/seller/profile");
    }

    console.log(
      `📄 Downloading ${requestedDocType} document for seller: ${seller._id}`,
      { 
        fileUrl,
        bytes: fileData.bytes,
        resource_type: fileData.resource_type,
        format: fileData.format 
      }
    );

    // Check file size
    if (fileData.bytes < 5000) {
      console.warn(`⚠️ File is very small (${fileData.bytes} bytes). It might be corrupted or empty.`);
      req.flash("warning", "Document file appears to be very small and might be corrupted. Please re-upload.");
    }

    // Download the file
    const axios = require('axios');
    const response = await axios({
      method: 'GET',
      url: fileUrl,
      responseType: 'arraybuffer',
      timeout: 10000
    });
    
    const buffer = Buffer.from(response.data);
    console.log(`File size received: ${buffer.length} bytes`);
    
    // Determine file type
    let fileType = 'bin';
    let contentType = 'application/octet-stream';
    
    if (buffer.length >= 4) {
      const firstBytes = buffer.slice(0, 4).toString('hex');
      console.log(`First 4 bytes (hex): ${firstBytes}`);
      
      if (firstBytes === '25504446') { // %PDF
        fileType = 'pdf';
        contentType = 'application/pdf';
        console.log("✅ Detected: PDF file");
      } 
      else if (firstBytes.startsWith('ffd8')) { // JPEG
        fileType = 'jpg';
        contentType = 'image/jpeg';
        console.log("✅ Detected: JPEG image");
      }
      else if (firstBytes === '89504e47') { // PNG
        fileType = 'png';
        contentType = 'image/png';
        console.log("✅ Detected: PNG image");
      }
      else {
        console.log(`❓ Unknown file type. First bytes: ${firstBytes}`);
        
        const asText = buffer.toString('utf8', 0, 100);
        if (asText.includes('%PDF')) {
          fileType = 'pdf';
          contentType = 'application/pdf';
          console.log("✅ Found %PDF in text, treating as PDF");
        }
      }
    }
    
    // Create filename
    const fileName = `${requestedDocType}_${seller._id}.${fileType}`;
    
    console.log(`Sending as: ${fileName} (${contentType})`);
    
    // Set headers
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', buffer.length);
    
    // Send the buffer
    res.send(buffer);
    
  } catch (error) {
    console.error("❌ serveSellerDocument error:", error);
    
    // Fallback: Create a simple PDF with error message
    try {
      const PDFDocument = require('pdfkit');
      const doc = new PDFDocument();
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="document_error.pdf"`);
      
      doc.pipe(res);
      doc.fontSize(20).text('Document Download Error', 100, 100);
      doc.fontSize(12).text('The requested document could not be downloaded.', 100, 150);
      doc.text(`Error: ${error.message}`, 100, 180);
      doc.text('Please re-upload the document from your profile.', 100, 210);
      doc.end();
    } catch (pdfError) {
      req.flash("error", "Error downloading document: " + error.message);
      res.redirect("/seller/profile");
    }
  }
};
// Helper function to extract public_id from Cloudinary URL
function extractPublicIdFromUrl(url) {
  try {
    // Example URL: https://res.cloudinary.com/damfsli61/raw/upload/v1765323033/propload/auth/documents/file___2025_12_10T023740_1765323031164_llbgccdi04d
    const urlParts = url.split('/');
    
    // Find the index of 'upload'
    const uploadIndex = urlParts.indexOf('upload');
    
    if (uploadIndex !== -1 && uploadIndex + 1 < urlParts.length) {
      // Everything after 'upload' is the public_id (including version and folder)
      const publicIdParts = urlParts.slice(uploadIndex + 1);
      let publicId = publicIdParts.join('/');
      
      // Remove any query parameters
      publicId = publicId.split('?')[0];
      
      // If the first part is a version (v123456...), remove it
      if (publicId.startsWith('v') && /^\d+$/.test(publicId.substring(1, 2))) {
        const afterVersion = publicId.substring(publicId.indexOf('/') + 1);
        return afterVersion;
      }
      
      return publicId;
    }
    
    return null;
  } catch (error) {
    console.error("Error extracting public_id:", error);
    return null;
  }
}




// NEW: Function to automatically complete Round 2 and select winner
// exports.autoCompleteRound2 = async (projectId) => {
//   try {
//     const project = await Project.findById(projectId);
//     if (!project || project.biddingRounds.currentRound !== 2) {
//       return;
//     }

//     console.log(`🕒 Checking Round 2 completion for project: ${projectId}`);

//     // Get all Round 2 bids that were actually submitted (not just selected)
//     const round2Bids = await Bid.find({
//       project: projectId,
//       round: 2,
//       selectionStatus: 'selected-round2'
//     }).sort({ amount: -1 }); // Sort by HIGHEST amount first

//     console.log(`📨 Found ${round2Bids.length} Round 2 bids for project ${projectId}`);

//     if (round2Bids.length > 0) {
//       // Auto-select the HIGHEST bid as winner (since you mentioned highest bid wins)
//       const winningBid = round2Bids[0];
      
//       console.log(`🏆 Selecting winner: ${winningBid._id} with amount: $${winningBid.amount}`);

//       // Use project method to complete round 2
//       await project.completeRound2(winningBid._id);
//       await winningBid.markAsWon();

//       // Mark other bids as lost
//       await Bid.updateMany(
//         {
//           project: projectId,
//           round: 2,
//           _id: { $ne: winningBid._id },
//           selectionStatus: 'selected-round2'
//         },
//         { 
//           selectionStatus: 'lost', 
//           status: 'lost',
//           isActiveInRound: false
//         }
//       );

//       console.log(`✅ Round 2 automatically completed for project ${projectId}. Winner: ${winningBid._id}`);
      
//       // Initialize contract for winner
//       const statusAutomation = require('../services/statusAutomation');
//       await statusAutomation.initializeContractForWinner(project, winningBid, {});

//       // Notify winner
//       const Notice = require("../models/Notice");
//       await Notice.create({
//         title: `You Won! - ${project.title}`,
//         content: `Congratulations! Your bid has been selected as the winner for "${project.title}". Contract process has started.`,
//         targetAudience: "seller",
//         specificUser: winningBid.seller,
//         noticeType: "success",
//         isActive: true,
//         startDate: new Date(),
//         endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//       });

//       // Notify other bidders
//       const losingBids = round2Bids.slice(1);
//       for (const bid of losingBids) {
//         await Notice.create({
//           title: `Bid Result - ${project.title}`,
//           content: `The project "${project.title}" has been awarded to another bidder.`,
//           targetAudience: "seller",
//           specificUser: bid.seller,
//           noticeType: "info",
//           isActive: true,
//           startDate: new Date(),
//           endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//         });
//       }

//     } else {
//       // No bids submitted in Round 2 - project fails
//       await project.markAsFailed();
//       console.log(`❌ Project ${projectId} failed - no bids submitted in Round 2`);
//     }
//   } catch (error) {
//     console.error("Auto complete Round 2 error:", error);
//   }
// };

// exports.autoCompleteRound2 = async (projectId) => {
//   try {
//     const Project = mongoose.model('Project');
//     const Bid = mongoose.model('Bid');
    
//     const project = await Project.findById(projectId);
//     if (!project || project.biddingRounds.currentRound !== 2) {
//       console.log(`Project ${projectId} not found or not in Round 2`);
//       return;
//     }

//     console.log(`🕒 Auto-completing Round 2 for project: ${projectId}`);

//     // Use the project's completeRound2 method directly
//     await project.completeRound2();
    
//     // If project was successfully awarded, initialize contract
//     if (project.status === 'awarded' && project.finalWinner.bid) {
//       const winningBid = await Bid.findById(project.finalWinner.bid);
//       if (winningBid) {
//         const statusAutomation = require('../services/statusAutomation');
//         await statusAutomation.initializeContractForWinner(project, winningBid, {});

//         // Notify winner
//         const Notice = require("../models/Notice");
//         await Notice.create({
//           title: `You Won! - ${project.title}`,
//           content: `Congratulations! Your bid has been selected as the winner for "${project.title}". Contract process has started.`,
//           targetAudience: "seller",
//           specificUser: winningBid.seller,
//           noticeType: "success",
//           isActive: true,
//           startDate: new Date(),
//           endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//         });

//         console.log(`✅ Contract initialized and notifications sent for project ${projectId}`);
//       }
//     }

//     console.log(`🎉 Round 2 auto-completion finished for project ${projectId}`);
    
//   } catch (error) {
//     console.error("Auto complete Round 2 error:", error);
//   }
// };
// exports.autoCompleteRound2 = async (projectId) => {
//   try {
//     const Project = mongoose.model('Project');
//     const Bid = mongoose.model('Bid');
//     const statusAutomation = require('../services/statusAutomation'); // ADD THIS
    
//     const project = await Project.findById(projectId);
//     if (!project || project.biddingRounds.currentRound !== 2) {
//       console.log(`Project ${projectId} not found or not in Round 2`);
//       return;
//     }

//     console.log(`🕒 Auto-completing Round 2 for project: ${projectId}`);

//     // Use the project's completeRound2 method directly
//     await project.completeRound2();
    
//     // Get updated project to check status
//     const updatedProject = await Project.findById(projectId);
    
//     // If project was successfully awarded, initialize contract
//     if (updatedProject.status === 'awarded' && updatedProject.finalWinner && updatedProject.finalWinner.bid) {
//       const winningBid = await Bid.findById(updatedProject.finalWinner.bid).populate('seller');
//       if (winningBid) {
//         await statusAutomation.initializeContractForWinner(updatedProject, winningBid, {});

//         // Notify winner
//         const Notice = require("../models/Notice");
//         await Notice.create({
//           title: `You Won! - ${updatedProject.title}`,
//           content: `Congratulations! Your bid has been selected as the winner for "${updatedProject.title}". Contract process has started. Please wait for customer to upload their signed contract first.`,
//           targetAudience: "seller",
//           specificUser: winningBid.seller,
//           noticeType: "success",
//           isActive: true,
//           startDate: new Date(),
//           endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
//         });

//         console.log(`✅ Contract initialized and notifications sent for project ${projectId}`);
//       }
//     }

//     console.log(`🎉 Round 2 auto-completion finished for project ${projectId}`);
    
//   } catch (error) {
//     console.error("Auto complete Round 2 error:", error);
//   }
// };
exports.autoCompleteRound2 = async (projectId) => {
  try {
    const Project = mongoose.model('Project');
    
    const project = await Project.findById(projectId);
    if (!project || project.biddingRounds.currentRound !== 2) {
      console.log(`Project ${projectId} not found or not in Round 2`);
      return;
    }

    console.log(`🕒 Auto-completing Round 2 for project: ${projectId}`);

    // Use the project's completeRound2 method directly - it will handle everything via statusAutomation
    await project.completeRound2();
    
    console.log(`🎉 Round 2 auto-completion finished for project ${projectId}`);
    
  } catch (error) {
    console.error("Auto complete Round 2 error:", error);
  }
};






// Get waiting queue page
exports.getWaitingQueue = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;

    const bid = await Bid.findById(bidId)
      .populate('project')
      .populate('seller');

    if (!bid || bid.seller._id.toString() !== sellerId) {
      req.flash("error", "Bid not found or unauthorized");
      return res.redirect("/seller/my-bids");
    }

    if (!bid.isInWaitingQueue) {
      req.flash("error", "This bid is not in the waiting queue");
      return res.redirect("/seller/my-bids");
    }

    const userData = req.session.user || { name: "Seller", email: "" };
    const bidCount = await Bid.countDocuments({ 
      seller: sellerId, 
      selectionStatus: "submitted" 
    });

    res.render("seller/waiting-queue", {
      user: userData,
      currentPage: "my-bids",
      bid: bid,
      bidCount: bidCount,
      moment: require("moment"),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Get waiting queue error:", error);
    req.flash("error", "Error loading waiting queue details");
    res.redirect("/seller/my-bids");
  }
};




// Get notifications
exports.getNotifications = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    const notices = await Notice.find({
      $or: [
        { targetAudience: "seller" },
        { specificUser: sellerId },
        { targetId: sellerId }
      ],
      isActive: true,
      startDate: { $lte: new Date() },
      $or: [{ endDate: { $gte: new Date() } }, { endDate: null }],
    })
    .sort({ createdAt: -1 });

    const userData = req.session.user || { name: "Seller", email: "" };

    res.render("seller/notifications", {
      user: userData,
      currentPage: "notifications",
      notices: notices || [],
      moment: require("moment")
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    req.flash("error", "Error loading notifications");
    res.redirect("/seller/dashboard");
  }
};

// ============ BID MANAGEMENT & STATUS ============





// Get My Bids with Enhanced Status Handling


// ============ ROUND 1 BIDDING ============

// Get Round 1 Bidding Form

// ============ DEFECTED BID RESUBMISSION ============


// ============ ROUND 2 BIDDING ============

// Get Round 2 Bidding Form


// ============ REAL-TIME STATUS UPDATES ============

// Manual status update for seller
exports.updateStatuses = async (req, res) => {
  try {
    const sellerId = req.session.userId;
    const statusAutomation = require('../services/statusAutomation');
    
    // Update all project statuses
    await statusAutomation.updateAllProjectStatuses();
    
    // Handle expired resubmissions for this seller
    const expiredBids = await Bid.find({
      seller: sellerId,
      selectionStatus: 'defected',
      resubmissionDeadline: { $lte: new Date() }
    });
    
    for (const bid of expiredBids) {
      await bid.autoMarkAsLostIfExpired();
    }

    req.flash('success', 'Status updates completed successfully!');
    res.redirect('/seller/my-bids');
  } catch (error) {
    console.error('Status update error:', error);
    req.flash('error', 'Error updating statuses: ' + error.message);
    res.redirect('/seller/my-bids');
  }
};

// ============ BID DETAILS VIEW ============

// Get Bid Details with Enhanced Status





// exports.getMyBids = async (req, res) => {
//   try {
//     const sellerId = req.session.userId;

//     if (!sellerId) {
//       req.flash("error", "Please log in to view your bids");
//       return res.redirect("/auth/login");
//     }

//     // Force status update before showing bids
//     await statusAutomation.updateAllProjectStatuses();

//     // Handle expired resubmissions
//     const expiredDefectedBids = await Bid.findExpiredDefectedBids();
//     for (const bid of expiredDefectedBids) {
//       await bid.autoMarkAsLostIfExpired();
//     }

//     const myBids = await Bid.find({ seller: sellerId })
//       .populate({
//         path: "project",
//         select: "title category description location bidSettings timeline status progress biddingRounds adminStatus round1Selections"
//       })
//       .populate("customer", "name email phone")
//       .sort({ createdAt: -1 });

//     console.log(`📊 Found ${myBids.length} total bids for seller ${sellerId}`);

//     // Enhanced grouping with proper multi-round status handling
//     const bidsByStatus = {
//       submitted: myBids.filter(bid => 
//         bid.selectionStatus === 'submitted' && 
//         bid.status === 'submitted' &&
//         bid.isActiveInRound !== false &&
//         bid.round === 1
//       ),
      
//       defected: myBids.filter(bid => 
//         bid.selectionStatus === 'defected' &&
//         bid.agreementResponses?.status === 'defected' &&
//         // Only show defected bids that can still be resubmitted
//         (bid.agreementResponses.defectCount < bid.agreementResponses.maxDefectCount) &&
//         // Check if resubmission deadline hasn't passed
//         (!bid.resubmissionDeadline || new Date(bid.resubmissionDeadline) > new Date())
//       ),
      
//       waitingQueue: myBids.filter(bid => 
//         bid.selectionStatus === 'waiting-queue' && 
//         bid.isInWaitingQueue === true &&
//         bid.isActiveInRound !== false
//       ),
      
//       selectedRound1: myBids.filter(bid => 
//         bid.selectionStatus === 'selected-round1' && 
//         bid.isActiveInRound !== false &&
//         bid.round === 1
//       ),
      
//       selectedRound2: myBids.filter(bid => 
//         bid.selectionStatus === 'selected-round2' && 
//         bid.isActiveInRound !== false &&
//         bid.round === 2
//       ),
      
//       won: myBids.filter(bid => 
//         bid.selectionStatus === 'won' || 
//         bid.status === 'won'
//       ),
      
//       lost: myBids.filter(bid => 
//         (bid.selectionStatus === 'lost' || bid.status === 'lost') &&
//         bid.agreementResponses?.status !== 'defected'
//       )
//     };

//     // Get contracts for won bids
//     const wonBidIds = bidsByStatus.won.map(bid => bid._id);
//     const contracts = await Contract.find({ bid: { $in: wonBidIds } })
//       .populate('customer', 'name email')
//       .populate('seller', 'name companyName')
//       .populate('project', 'title');

//     // Add contract info to won bids
//     bidsByStatus.won.forEach(bid => {
//       const contract = contracts.find(
//         contract => contract.bid && contract.bid.toString() === bid._id.toString()
//       );
//       if (contract) {
//         bid.contract = contract;
//       }
//     });

//     const userData = req.session.user || { name: "Seller", email: "" };

//     // Get bid count for notifications (active bids only)
//     const bidCount = await Bid.countDocuments({
//       seller: sellerId,
//       selectionStatus: { 
//         $in: ['submitted', 'selected-round1', 'selected-round2', 'waiting-queue'] 
//       },
//       status: { $ne: 'lost' }
//     });

//     console.log('📈 Bid counts by status:', {
//       submitted: bidsByStatus.submitted.length,
//       defected: bidsByStatus.defected.length,
//       waitingQueue: bidsByStatus.waitingQueue.length,
//       selectedRound1: bidsByStatus.selectedRound1.length,
//       selectedRound2: bidsByStatus.selectedRound2.length,
//       won: bidsByStatus.won.length,
//       lost: bidsByStatus.lost.length
//     });

//     res.render("seller/my-bids", {
//       user: userData,
//       currentPage: "my-bids",
//       bids: bidsByStatus,
//       bidCount: bidCount,
//       moment: require("moment"),
//       csrfToken: req.csrfToken ? req.csrfToken() : ''
//     });

//   } catch (error) {
//     console.error("❌ My bids error:", error);
//     req.flash("error", "Error loading bids: " + error.message);
//     res.redirect("/seller/dashboard");
//   }
// };

exports.getMyBids = async (req, res) => {
  try {
    const sellerId = req.session.userId;

    if (!sellerId) {
      req.flash("error", "Please log in to view your bids");
      return res.redirect("/auth/login");
    }

    // Force status update before showing bids
    if (statusAutomation && typeof statusAutomation.updateAllProjectStatuses === 'function') {
      await statusAutomation.updateAllProjectStatuses();
    }

    // Handle expired resubmissions
    const expiredDefectedBids = await Bid.findExpiredDefectedBids();
    for (const bid of expiredDefectedBids) {
      try { await bid.autoMarkAsLostIfExpired(); } catch (err) { console.warn('autoMarkAsLostIfExpired error', err); }
    }

    // Fetch seller bids
    const myBids = await Bid.find({ seller: sellerId })
      .populate({
        path: "project",
        select: "title category description location bidSettings timeline status progress biddingRounds adminStatus round1Selections"
      })
      .populate("customer", "name email phone")
      .sort({ createdAt: -1 });

    // console.log(`📊 Found ${myBids.length} total bids for seller ${sellerId}`);

    // Group bids by status with logic for multi-round
    const bidsByStatus = {
      submitted: myBids.filter(bid =>
        bid.selectionStatus === 'submitted' &&
        bid.status === 'submitted' &&
        bid.isActiveInRound !== false &&
        (bid.round === 1 || !bid.round)
      ),

      defected: myBids.filter(bid =>
        bid.selectionStatus === 'defected' &&
        bid.agreementResponses?.status === 'defected'
      ),

      waitingQueue: myBids.filter(bid =>
        bid.selectionStatus === 'waiting-queue' &&
        bid.isInWaitingQueue === true &&
        bid.isActiveInRound !== false
      ),

      selectedRound1: myBids.filter(bid =>
        bid.selectionStatus === 'selected-round1' &&
        bid.isActiveInRound !== false &&
        (bid.round === 1 || !bid.round)
      ),

      selectedRound2: myBids.filter(bid =>
        bid.selectionStatus === 'selected-round2' &&
        bid.isActiveInRound !== false &&
        bid.round === 2
      ),

      won: myBids.filter(bid =>
        bid.selectionStatus === 'won' ||
        bid.status === 'won'
      ),

    lost: myBids.filter(bid =>
  (bid.selectionStatus === 'lost' || bid.status === 'lost')
),

    };

    // -------------------------
    // Fetch contracts for ALL bids and attach them to the bid objects
    // -------------------------
    const allBidIds = myBids.map(b => b._id);
    const allContracts = await Contract.find({
      bid: { $in: allBidIds }
    })
      .populate('customer', 'name email')
      .populate('seller', 'name companyName')
      .populate('project', 'title')
      .populate('bid', 'amount proposal status');

    // console.log(`📄 Found ${allContracts.length} contracts for ${allBidIds.length} bids`);

    // Build map bidId -> contract
    const contractMap = {};
    allContracts.forEach(c => {
      // c.bid may be an object or id; normalize to string
      const bidRef = c.bid && c.bid._id ? String(c.bid._id) : (c.bid ? String(c.bid) : null);
      if (bidRef) contractMap[bidRef] = c;
    });

    // Attach contract to each bid document (so EJS sees bid.contract)
    myBids.forEach(bidDoc => {
      const bidIdStr = String(bidDoc._id);
      const foundContract = contractMap[bidIdStr] || null;
      bidDoc.contract = foundContract;
    });

    // If you want to log sample for debugging
    // console.log('📋 Sample bids with contract attached:', myBids.slice(0, 6).map(b => ({
    //   id: String(b._id),
    //   selectionStatus: b.selectionStatus,
    //   hasContract: !!b.contract,
    //   contractId: b.contract ? String(b.contract._id) : null
    // })));

    const userData = req.session.user || { name: "Seller", email: "" };

    // Unread/active bid count for notifications
    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      selectionStatus: {
        $in: ['submitted', 'selected-round1', 'selected-round2', 'waiting-queue']
      },
      status: { $ne: 'lost' }
    });

   

    res.render("seller/my-bids", {
      user: userData,
      currentPage: "my-bids",
      bids: bidsByStatus,
      bidCount: bidCount,
      moment: require("moment"),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });

    console.log("✅ Rendered my-bids page successfully");

  } catch (error) {
    console.error("❌ My bids error:", error);
    req.flash("error", "Error loading bids: " + error.message);
    res.redirect("/seller/dashboard");
  }
};

// Get Round 1 Bidding Form - FIXED
exports.getRound1BiddingForm = async (req, res) => {
  try {
    const { projectId } = req.params;
    const sellerId = req.session.userId;

    console.log('=== GET ROUND 1 FORM ===');
    console.log('Project ID:', projectId);
    console.log('Seller ID:', sellerId);

    const project = await Project.findById(projectId);
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/find-bids");
    }

    // Check if project is approved and in round 1
    if (project.adminStatus !== 'approved' || project.biddingRounds.currentRound !== 1) {
      req.flash("error", "Project is not accepting Round 1 bids");
      return res.redirect("/seller/find-bids");
    }

    // Check for existing bid
    const existingBid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      round: 1
    });

    console.log('Existing bid found:', existingBid ? existingBid._id : 'None');

    // Get agreements for project category - FIXED QUERY
    let agreements = await Agreement.findOne({ 
      category: project.category,
      isActive: true 
    });
    
    console.log('Agreements found:', agreements ? agreements.clauses.length : 'None');

    // Create default agreements if they don't exist
    if (!agreements) {
      console.log('Creating default agreements for category:', project.category);
      agreements = new Agreement({
        category: project.category,
         project: project._id, 
        clauses: Agreement.getDefaultClauses(project.category)
      });
      await agreements.save();
      console.log('Default agreements created');
    }

    const userData = req.session.user || { name: "Seller", email: "" };

    // Get bid count for notifications
    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      selectionStatus: "submitted"
    });

    res.render("seller/round1-bidding-form", {
      user: userData,
      project: project._id,
      currentPage: "find-bids",
      project: project,
      agreements: agreements,
      existingBid: existingBid,
      bidCount: bidCount,
      moment: moment,
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Get round 1 bidding form error:", error);
    req.flash("error", "Error loading bidding form: " + error.message);
    res.redirect("/seller/find-bids");
  }
};















// GET: /seller/profile
exports.getSellerProfile = async (req, res) => {
  try {
    const userId = req.session.userId;

    if (!userId) {
      req.flash("error", "Please log in first");
      return res.redirect("/auth/login");
    }

    // Get User with specific fields
    const user = await User.findById(userId).select('name email phone companyName taxId profileType createdAt isActive profileImage');
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/");
    }

    // Get Seller with all fields
    const seller = await Seller.findOne({ userId: userId });

    // Create seller if doesn't exist (for migration)
    if (!seller) {
      req.flash(
        "error",
        "Seller profile not found. Please complete your seller registration."
      );
      return res.redirect("/seller/register");
    }

    // Convert to plain object and ensure all fields exist
    const sellerData = seller.toObject ? seller.toObject() : seller;
    
    // Debug: Check what's actually in the database
    console.log("=== DEBUG SELLER DATA ===");
    console.log("Seller ID:", sellerData._id);
    console.log("Office Locations raw:", JSON.stringify(sellerData.officeLocations, null, 2));
    console.log("Tax Assessments raw:", JSON.stringify(sellerData.taxAssessments, null, 2));
    console.log("Aadhaar:", sellerData.Aadhaar ? "Exists" : "Missing");
    console.log("PAN:", sellerData.Pancard ? "Exists" : "Missing");
    console.log("=== END DEBUG ===");

    // Ensure arrays exist and are properly formatted
    const safeSeller = {
      ...sellerData,
      officeLocations: Array.isArray(sellerData.officeLocations) 
        ? sellerData.officeLocations.map(loc => ({
            ...loc,
            address: loc.address || {},
            officeName: loc.officeName || 'Unnamed Office'
          }))
        : [],
      taxAssessments: Array.isArray(sellerData.taxAssessments) 
        ? sellerData.taxAssessments.map(tax => ({
            ...tax,
            documents: tax.documents || []
          }))
        : [],
      PersonalDetails: sellerData.PersonalDetails || [],
      BusinessDetails: sellerData.BusinessDetails || [],
      Aadhaar: sellerData.Aadhaar || null,
      Pancard: sellerData.Pancard || null,
      BusinessName: sellerData.BusinessName || user.companyName || "Not provided",
      BusinessType: sellerData.BusinessType || "Not specified",
      adminVerified: sellerData.adminVerified || false
    };

    // Update profile completion if needed
    if (typeof user.initializeProfileCompletion === "function") {
      user.initializeProfileCompletion();
      await user.save();
    }

    res.render("seller/seller-profile", {
      user,
      seller: safeSeller,
      currentPage: "seller-profile",
      csrfToken: req.csrfToken ? req.csrfToken() : "",
    });
  } catch (error) {
    console.error("getSellerProfile error:", error);
    req.flash("error", "Error loading seller profile: " + error.message);
    res.redirect("/");
  }
};



// POST: /seller/profile/upload-photo
exports.updateSellerProfileImage = async (req, res) => {
  try {
    if (!req.file) {
      req.flash("error", "Please select an image to upload");
      return res.redirect("/seller/profile");
    }

    const user = await User.findById(req.session.userId);

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/seller/profile");
    }

    // ⚠️ If you want to delete old image from Cloudinary / storage,
    // add that logic here (similar to your customer function).

    // Update user with new profile image (same style as your customer function)
    user.profileImage = {
      public_id: req.file.filename,      // or your storage id
      url: req.file.path,                // local path or URL (same as customer)
      filename: req.file.originalname,
      bytes: req.file.size,
      width: req.file.width,             // may be undefined unless you set it
      height: req.file.height,           // may be undefined
      uploadedAt: new Date(),
    };

    // Recalculate profile completion if you use that
    if (typeof user.calculateProfileCompletion === "function") {
      user.calculateProfileCompletion();
    }

    await user.save();

    // Update session user data so navbar/others update immediately
    if (req.session.user) {
      req.session.user.profileImage = user.profileImage;
    }

    req.flash("success", "Profile image updated successfully!");
    res.redirect("/seller/profile");
  } catch (error) {
    console.error("Update seller profile image error:", error);
    req.flash("error", "Error updating profile image: " + error.message);
    res.redirect("/seller/profile");
  }
};

 









// 2) Updated Submit Round 1 Bid controller with notice + email
exports.submitRound1Bid = async (req, res) => {
  try {
    const { projectId } = req.params;
    const sellerId = req.session.userId;
    const { amount, proposal, agreementResponses } = req.body;

    console.log('=== SUBMIT ROUND 1 BID ===');
    console.log('Project ID:', projectId);
    console.log('Seller ID:', sellerId);

    // populate customer name/email so we can notify them
    const project = await Project.findById(projectId).populate("customer", "name email");
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/find-bids");
    }

    // Validate project status
    if (
      project.adminStatus !== "approved" ||
      project.biddingRounds.currentRound !== 1 ||
      project.biddingRounds.round1.status !== "active"
    ) {
      req.flash("error", "Project is not accepting Round 1 bids");
      return res.redirect("/seller/find-bids");
    }

    // Check if bidding time hasn't ended
    if (new Date() > project.biddingRounds.round1.endDate) {
      req.flash("error", "Round 1 bidding has ended");
      return res.redirect("/seller/find-bids");
    }

    // Get agreements for validation
    let agreements = await Agreement.findOne({
      category: project.category,
      isActive: true,
    });

    if (!agreements) {
      agreements = new Agreement({
        category: project.category,
        clauses: Agreement.getDefaultClauses(project.category),
      });
      await agreements.save();
    }

    // Check for existing bid
    let bid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      $or: [{ round: 1 }, { round: { $exists: false } }],
    });

    console.log("Existing bid check:", bid ? "Found" : "Not found");

    if (bid && bid.agreementResponses?.submitted) {
      req.flash("error", "You have already submitted a bid for this project");
      return res.redirect("/seller/my-bids");
    }

    // Validate amount
    const bidAmount = parseFloat(amount);
    if (isNaN(bidAmount) || bidAmount <= 0) {
      req.flash(
        "error",
        `Bid amount must be required and positive`
      );
      return res.redirect(`/seller/project/${projectId}/bid`);
    }

    // Validate proposal)
    if (!proposal ) {
      req.flash("error", "Proposal must be required");
      return res.redirect(`/seller/project/${projectId}/bid`);
    }

    // PROCESS AGREEMENT RESPONSES - FIXED LOGIC
    const processedResponses = [];

    if (agreementResponses && typeof agreementResponses === "object") {
      console.log("Processing agreement responses...");

      for (const [clauseId, responseData] of Object.entries(
        agreementResponses
      )) {
        console.log("Processing clause:", clauseId, responseData);

        if (!mongoose.Types.ObjectId.isValid(clauseId)) {
          console.log("Invalid clause ID:", clauseId);
          continue;
        }

        const clause = agreements.clauses.find(
          (c) => c._id.toString() === clauseId
        );
        if (!clause) {
          console.log("Clause not found in agreement:", clauseId);
          continue;
        }

        const agreed =
          responseData.agreed === "true" || responseData.agreed === true;
        const remarks = responseData.remarks || "";

        console.log(`Clause ${clauseId}: agreed=${agreed}, remarks=${remarks}`);

        if (
          clause.required &&
          !agreed &&
          (!remarks || remarks.trim() === "")
        ) {
          req.flash(
            "error",
            `Remarks are required for disagreed clause: ${clause.title}`
          );
          return res.redirect(`/seller/project/${projectId}/bid`);
        }

        processedResponses.push({
          clauseId: new mongoose.Types.ObjectId(clauseId),
          agreed: agreed,
          remarks: remarks,
          submittedAt: new Date(),
        });
      }
    }

    console.log("Processed responses count:", processedResponses.length);

    // Validate that all required clauses are responded to
    const requiredClauses = agreements.clauses.filter(
      (clause) => clause.required
    );
    const respondedRequiredClauses = processedResponses.filter((response) => {
      const clause = requiredClauses.find(
        (c) => c._id.toString() === response.clauseId.toString()
      );
      return clause !== undefined;
    });

    console.log("Required clauses:", requiredClauses.length);
    console.log(
      "Responded required clauses:",
      respondedRequiredClauses.length
    );

    if (respondedRequiredClauses.length !== requiredClauses.length) {
      req.flash("error", "Please respond to all required agreement clauses");
      return res.redirect(`/seller/project/${projectId}/bid`);
    }

    // Create or update bid - FIXED BID CREATION
    if (!bid) {
      console.log("Creating new bid...");
      bid = new Bid({
        project: projectId,
        seller: sellerId,
        customer: project.customer._id,
        amount: bidAmount,
        proposal: proposal.trim(),
        round: 1,
        status: "submitted",
        selectionStatus: "submitted",
        isActiveInRound: true,
        bidSubmittedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } else {
      console.log("Updating existing bid...");
      bid.amount = bidAmount;
      bid.proposal = proposal.trim();
      bid.status = "submitted";
      bid.selectionStatus = "submitted";
      bid.isActiveInRound = true;
      bid.round = 1;
      bid.updatedAt = new Date();
    }

    // Set agreement responses - FIXED STRUCTURE
    bid.agreementResponses = {
      submitted: true,
      responses: processedResponses,
      submittedAt: new Date(),
      status: "pending",
      defectCount: 0,
      maxDefectCount: 3,
      defectHistory: [],
    };

    // Add initial revision
    bid.revisions = bid.revisions || [];
    bid.revisions.push({
      round: 1,
      amount: bidAmount,
      proposal: proposal.trim(),
      agreementResponses: processedResponses,
      revisedAt: new Date(),
      revisionType: "initial",
    });

    bid.revisionCount = (bid.revisionCount || 0) + 1;
    bid.lastRevisedAt = new Date();

    // SAVE THE BID
    console.log("Saving bid...");
    await bid.save();
    console.log("✅ Bid saved successfully:", bid._id);

    // Add to project bids if not already added
    if (!project.bids.includes(bid._id)) {
      project.bids.push(bid._id);
      await project.save();
      console.log("✅ Bid added to project");
    }

    // 🔔 Create notice for customer whose project got this bid
    const userData = req.session.user || {}; // seller's session data
    const sellerNameOrEmail =
      userData.name || userData.email || "a seller";

    await Notice.create({
      title: `New Round 1 Bid on ${project.title}`,
      content: `A new Round 1 bid has been submitted on your project "${project.title}" by ${sellerNameOrEmail}.`,

      // personal targeting to the project owner
      specificUser: project.customer._id,
      targetId: project.customer._id,
      specificEmail: project.customer.email
        ? project.customer.email.toLowerCase()
        : null,

      targetAudience: ["customer"],

      type: "info",
      priority: "medium",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: sellerId,
    });

    // 📧 Email notification to customer
    await EmailService.sendRound1BidSubmitted(
      project.customer.email,
      project.title,
      sellerNameOrEmail,
      bidAmount
    );

    req.flash("success", "Bid submitted successfully for Round 1!");
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("Submit round 1 bid error:", error);
    console.error("Error details:", error.stack);
    req.flash("error", "Error submitting bid: " + error.message);
    res.redirect(`/seller/project/${projectId}/bid`);
  }
};


// Get Defected Bid Resubmission Form
exports.getDefectedBidResubmission = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;

    const bid = await Bid.findById(bidId)
      .populate('project')
      .populate({
        path: 'agreementResponses.responses.clauseId',
        model: 'Agreement'
      });

    if (!bid || bid.seller.toString() !== sellerId) {
      req.flash("error", "Bid not found or unauthorized");
      return res.redirect("/seller/my-bids");
    }

    if (bid.agreementResponses?.status !== 'defected') {
      req.flash("error", "This bid does not require resubmission");
      return res.redirect("/seller/my-bids");
    }

    // Check if deadline passed
    if (bid.isResubmissionDeadlinePassed && bid.isResubmissionDeadlinePassed()) {
      req.flash("error", "Resubmission deadline has passed");
      return res.redirect("/seller/my-bids");
    }

    // Check max defect count
    if (bid.agreementResponses.defectCount >= bid.agreementResponses.maxDefectCount) {
      req.flash("error", "Maximum resubmission attempts reached");
      return res.redirect("/seller/my-bids");
    }

    // Get agreements
    const agreements = await Agreement.findOne({ category: bid.project.category });

    const userData = req.session.user || { name: "Seller", email: "" };

    // Get bid count for notifications
    const bidCount = await Bid.countDocuments({
      seller: sellerId,
      selectionStatus: "submitted"
    });

    res.render("seller/defected-bid-resubmission", {
      user: userData,
      currentPage: "my-bids",
      bid: bid,
      agreements: agreements,
      bidCount: bidCount,
      moment: moment,
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Get defected bid resubmission error:", error);
    req.flash("error", "Error loading resubmission form: " + error.message);
    res.redirect("/seller/my-bids");
  }
};
// controllers/sellerController.js (or same controllers file where seller handlers exist)

// ✅ Resubmit Defected Bid (Notice + Email to ONLY that Customer)
exports.resubmitDefectedBid = async (req, res) => {
  try {
    const { bidId } = req.params;
    const sellerId = req.session.userId;
    const { amount, proposal } = req.body;

    console.log("=== RESUBMIT DEFECTED BID ===", bidId);

    // 1) Find bid + verify seller + load customer
    const bid = await Bid.findById(bidId).populate("customer", "name email");
    if (!bid) {
      console.log("❌ No bid found with id:", bidId);
      req.flash("error", "Bid not found");
      return res.redirect("/seller/my-bids");
    }

    if (bid.seller.toString() !== sellerId.toString()) {
      console.log("❌ Seller mismatch:", bid.seller.toString(), sellerId);
      req.flash("error", "Unauthorized to resubmit this bid");
      return res.redirect("/seller/my-bids");
    }

    // Must be defected
    if (bid.agreementResponses?.status !== "defected") {
      console.log("❌ Bid is not in 'defected' state. Current status:", bid.agreementResponses?.status);
      req.flash("error", "This bid does not require resubmission");
      return res.redirect("/seller/my-bids");
    }

    // Deadline & max attempts
    if (bid.isResubmissionDeadlinePassed && bid.isResubmissionDeadlinePassed()) {
      console.log("❌ Resubmission deadline passed for bid:", bidId);
      req.flash("error", "Resubmission deadline has passed");
      return res.redirect("/seller/my-bids");
    }

    if (bid.agreementResponses.defectCount >= bid.agreementResponses.maxDefectCount) {
      console.log("❌ Max resubmission attempts reached for bid:", bidId);
      req.flash("error", "Maximum resubmission attempts reached");
      return res.redirect("/seller/my-bids");
    }

    // 2) Load project for info
    const project = await Project.findById(bid.project);
    if (!project) {
      console.log("❌ Project not found for bid:", bid.project);
      req.flash("error", "Related project not found");
      return res.redirect("/seller/my-bids");
    }

    // 3) Validate amount
    const bidAmount = parseFloat(amount);
    if (isNaN(bidAmount) || bidAmount <= 0) {
      console.log("❌ Invalid bid amount for resubmission:", bidAmount);
      req.flash("error", `Bid amount must be required and positive`);
      return res.redirect(`/seller/bid/${bidId}/defected-resubmission`);
    }

    // 4) Process agreement responses
    const processedResponses = [];
    const agreementResponses = req.body.agreementResponses;
    if (agreementResponses && typeof agreementResponses === "object") {
      for (const [clauseId, response] of Object.entries(agreementResponses)) {
        if (clauseId.startsWith("custom_")) continue;
        processedResponses.push({
          clauseId,
          agreed: response.agreed === "true",
          remarks: response.remarks || "",
          supportingDocs: [],
          submittedAt: new Date(),
        });
      }
    }

    // 5) Update Bid via bid method (this saves the Bid)
    await bid.resubmitAfterDefect(bidAmount, proposal.trim(), processedResponses);

    // 6) Sync project selection (safe - will not throw)
    await project.handleResubmission(bidId, {
      amount: bidAmount,
      proposal: proposal.trim(),
      agreementResponses: processedResponses,
    });

    // 7) Prepare and send Notice + Email to Customer only
    const sellerSession = req.session.user || {};
    const sellerName = sellerSession.name || sellerSession.email || "a seller";
    const customerDoc = bid.customer;
    let customerUserId = null;
    let customerEmail = null;
    if (customerDoc && customerDoc._id) {
      customerUserId = customerDoc._id;
      customerEmail = customerDoc.email || null;
    }

    if (customerUserId) {
      await Notice.create({
        title: `Bid Resubmitted on ${project.title}`,
        content: `${sellerName} has resubmitted their bid on your project "${project.title}". Please review the updated bid.`,
        targetAudience: ["customer"],
        specificUser: customerUserId,
        specificEmail: customerEmail ? customerEmail.toLowerCase() : null,
        targetId: customerUserId,
        type: "info",
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: sellerId,
      });
    } else {
      console.warn("⚠️ Could not resolve customerUserId for resubmission notice.");
    }

    try {
      if (customerEmail) {
        await EmailService.sendBidResubmittedCustomer(
          customerEmail,
          project.title,
          sellerName,
          bidAmount
        );
      } else {
        console.warn("⚠️ Customer has no email. Resubmission email will not be sent.");
      }
    } catch (emailErr) {
      console.error("❌ Resubmission email error:", emailErr.message);
    }

    req.flash("success", "Bid resubmitted successfully! Waiting for customer review.");
    return res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("❌ Resubmit defected bid error:", error);
    req.flash("error", "Error while resubmitting bid: " + error.message);
    return res.redirect("/seller/my-bids");
  }
};


// Get Round 2 Bidding Form
exports.getRound2BiddingForm = async (req, res) => {
  try {
    const { projectId } = req.params;
    const sellerId = req.session.userId;

    console.log('🔄 Loading Round 2 bidding form for project:', projectId);

    const project = await Project.findById(projectId);
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/my-bids");
    }

    // Check if project is in Round 2
    if (project.biddingRounds.currentRound !== 2) {
      console.log('❌ Project not in Round 2, current round:', project.biddingRounds.currentRound);
      req.flash("error", "Round 2 bidding not active");
      return res.redirect("/seller/my-bids");
    }

    // Check if Round 2 is still active
    if (new Date() > project.biddingRounds.round2.endDate) {
      req.flash("error", "Round 2 bidding has ended");
      return res.redirect("/seller/my-bids");
    }

    // Check if seller is selected for Round 2
    const bid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      selectionStatus: 'selected-round2'
    });

    if (!bid) {
      console.log('❌ Seller not selected for Round 2');
      req.flash("error", "You are not selected for Round 2");
      return res.redirect("/seller/my-bids");
    }

    const userData = req.session.user || { name: "Seller", email: "" };

    res.render("seller/round2-bidding-form", {
      user: userData,
      currentPage: "my-bids",
      project: project,
      bid: bid,
      bidCount: await Bid.countDocuments({ seller: sellerId, selectionStatus: "submitted" }),
      moment: require("moment"),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });
  } catch (error) {
    console.error("Get round 2 bidding form error:", error);
    req.flash("error", "Error loading round 2 bidding form");
    res.redirect("/seller/my-bids");
  }
};
// Submit Round 2 Bid
exports.submitRound2Bid = async (req, res) => {
  try {
    const { projectId } = req.params;
    const sellerId = req.session.userId;
    const { amount, proposal } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/seller/my-bids");
    }

    // Check if project is in Round 2 and active
    if (project.biddingRounds.currentRound !== 2 || project.biddingRounds.round2.status !== 'active') {
      req.flash("error", "Round 2 bidding not active");
      return res.redirect("/seller/my-bids");
    }

    // Check if Round 2 time hasn't expired
    if (new Date() > project.biddingRounds.round2.endDate) {
      req.flash("error", "Round 2 bidding has ended");
      return res.redirect("/seller/my-bids");
    }

    // Check if seller is selected for Round 2
    const bid = await Bid.findOne({
      project: projectId,
      seller: sellerId,
      selectionStatus: 'selected-round2'
    });

    if (!bid) {
      req.flash("error", "You are not selected for Round 2");
      return res.redirect("/seller/my-bids");
    }

    // Validate amount
    const bidAmount = parseFloat(amount);

    if (isNaN(bidAmount) || bidAmount <= 0) {
      req.flash(
        "error",
        `Bid amount must be required and positive`
      );
    


      return res.redirect(`/seller/project/${projectId}/round2-bidding`);
    }

    // Submit Round 2 bid using model method
    await bid.updateForRound2(bidAmount, proposal?.trim() || bid.proposal);

    req.flash("success", "Round 2 bid updated successfully!");
    res.redirect("/seller/my-bids");
  } catch (error) {
    console.error("Submit round 2 bid error:", error);
    req.flash("error", "Error submitting round 2 bid: " + error.message);
    res.redirect("/seller/my-bids");
  }
};
// controllers/sellerController.js (replace your current getBidDetails)

exports.getBidDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const sellerId = req.session.userId;

    console.log("=== BID DETAILS DEBUG ===");
    console.log("Request params:", req.params);
    console.log("Bid ID from URL:", id);
    console.log("Seller ID from session:", sellerId);

    if (!sellerId) {
      req.flash("error", "Please log in to view bid details");
      return res.redirect("/auth/login");
    }

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      req.flash("error", "Invalid bid ID");
      return res.redirect("/seller/my-bids");
    }

    // Find bid ensuring seller owns it; DO NOT populate clauseId here
    const bid = await Bid.findOne({ _id: id, seller: sellerId })
      .populate({
        path: 'project',
        populate: [{ path: 'customer', select: 'name email companyName' }]
      })
      .populate('seller', '_id name email companyName profileImage rating yearsOfExperience specialization')
      .populate('customer', 'name email phone companyName');

    console.log("Bid found with seller filter:", !!bid);

    if (!bid) {
      console.log("Bid not found or unauthorized:", { bidId: id, sellerId });
      req.flash("error", "Bid not found or you don't have permission to view it");
      return res.redirect("/seller/my-bids");
    }

    // Get agreements for the project category (if exists)
    const agreements = await Agreement.findOne({ category: bid.project ? bid.project.category : null });
    console.log("Agreements found for category:", bid.project ? bid.project.category : null, !!agreements);

    // Build responseMap: clauseId (string) -> response object
    const responseMap = {};
    if (bid.agreementResponses && Array.isArray(bid.agreementResponses.responses)) {
      bid.agreementResponses.responses.forEach(r => {
        if (!r) return;
        if (r.clauseId) responseMap[String(r.clauseId)] = r;
      });
    }

    // Get contract for this bid (if any)
    const contract = await Contract.findOne({ bid: id })
      .populate('customer', 'name email')
      .populate('seller', 'name companyName')
      .populate('project', 'title');

    bid.contract = contract || null;

    const userData = req.session.user || { name: "Seller", email: "" };

    const bidCount = await Bid.countDocuments({ seller: sellerId, status: "submitted" });

    console.log("Rendering seller/bid-details for bid:", id);

    return res.render("seller/bid-details", {
      user: userData,
      currentPage: "my-bids",
      project: bid.project,
      bid,
      agreements,
      responseMap,
      contract,
      bidCount,
      moment: require("moment"),
      csrfToken: req.csrfToken ? req.csrfToken() : ''
    });

  } catch (error) {
    console.error("❌ BID DETAILS ERROR:", error);
    req.flash("error", "Error loading bid details: " + error.message);
    return res.redirect("/seller/my-bids");
  }
};

// In your sellerController.js

exports.viewProjectDetails = async (req, res) => {
    try {
        const { projectId, bidId } = req.params;
        const sellerId = req.session.userId;

        console.log('🔍 Seller viewing project details:', { projectId, bidId, sellerId });

        // Check if seller is logged in
        if (!sellerId) {
            req.flash('error', 'Please login to view project details');
            return res.redirect('/seller/login');
        }

        // Find the project with all details
        const project = await Project.findById(projectId)
            .populate('customer', 'name email companyName')
            .populate('bids');

        if (!project) {
            req.flash('error', 'Project not found');
            return res.redirect('/seller/my-bids');
        }

        // Check if this seller has a bid on this project
        const bid = await Bid.findOne({ 
            _id: bidId,
            project: projectId,
            seller: sellerId 
        });

        if (!bid) {
            req.flash('error', 'Bid not found or unauthorized access');
            return res.redirect('/seller/my-bids');
        }

        // Convert to plain object for EJS rendering
        const projectObj = project.toObject();
        
        // Ensure documents array is properly formatted with download URLs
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
                    url: doc.url || '',
                    public_id: doc.public_id || '',
                    filename: doc.filename || '',
                    originalName: originalFileName || doc.filename || '',
                    format: fileExtension || doc.format || '',
                    bytes: doc.bytes || 0,
                    uploadedAt: doc.uploadedAt || project.createdAt || new Date(),
                    downloadUrl: downloadUrl,
                    previewUrl: previewUrl,
                    fileExtension: fileExtension
                };
            });
        }

        // Ensure images array is properly formatted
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

        // Get seller information
        const seller = await User.findById(sellerId);

        res.render('seller/project-details', {
            user: seller,
            currentPage: 'my-bids',
            project: projectObj,
            bid: bid,
            moment: require('moment')
        });
        
    } catch (error) {
        console.error('Error viewing project details:', error);
        req.flash('error', 'Error loading project details');
        res.redirect('/seller/my-bids');
    }
};





exports.addToCart = async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId).populate("vendor");
    if (!product) {
      req.flash("error", "Product not found");
      return res.redirect("/seller/allProducts");
    }

    let cart = await Cart.findOne({ seller: req.session.userId });

    if (!cart) {
      cart = new Cart({ seller: req.session.userId, items: [] });
    }

    const existingItem = cart.items.find(
      (i) => i.product.toString() === product._id.toString()
    );

    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      cart.items.push({
        product: product._id,
        vendor: product.vendor._id,
        price: product.price,
        quantity: 1,
      });
    }

    await cart.save();
    req.flash("success", "Product added to cart");
    res.redirect("/seller/cart");
  } catch (err) {
    console.error("Add To Cart Error:", err);
    req.flash("error", "Failed to add to cart");
    res.redirect("/seller/allProducts");
  }
};
// In sellerController.js - Add this function
exports.getCartCount = async (req, res) => {
  try {
    const sellerId = req.session.userId;
    
    if (!sellerId) {
      return res.json({ count: 0 });
    }

    const cart = await Cart.findOne({ seller: sellerId });
    
    if (!cart || !cart.items || cart.items.length === 0) {
      return res.json({ count: 0 });
    }
    
    // Calculate total quantity (sum of all item quantities)
    const totalCount = cart.items.reduce((total, item) => {
      return total + (item.quantity || 1);
    }, 0);
    
    return res.json({ count: totalCount });
    
  } catch (error) {
    console.error('Get Cart Count Error:', error);
    return res.json({ count: 0 });
  }
};


exports.viewCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ seller: req.session.userId })
      .populate("items.product")
      .populate("items.vendor")
      .lean();

    if (!cart) {
      req.session.cart = null;
      return res.render("seller/cart", {
        active: "cart",
        cart: null,
        user: req.session.user,
      });
    }

    // 🔑 STORE CART IN SESSION FOR CHECKOUT
    req.session.cart = cart;

    res.render("seller/cart", {
      active: "cart",
      cart,
      user: req.session.user,
    });
  } catch (error) {
    console.error("View Cart Error:", error);
    req.flash("error", "Unable to load cart");
    res.redirect("/seller/products");
  }
};



exports.updateCart = async (req, res) => {
  const { itemId, quantity } = req.body;

  const cart = await Cart.findOne({ seller: req.session.userId });
  const item = cart.items.id(itemId);

  if (item) {
    item.quantity = Math.max(1, quantity);
    await cart.save();
  }

  res.redirect("/seller/cart");
};



exports.removeFromCart = async (req, res) => {
  const cart = await Cart.findOne({ seller: req.session.userId });
  cart.items = cart.items.filter(
    (i) => i._id.toString() !== req.params.itemId
  );

  await cart.save();
  res.redirect("/seller/cart");
};

exports.viewProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate("vendor", "name email")
      .populate("category", "title")
      .lean();

    if (!product) {
      req.flash("error", "Product not found");
      return res.redirect("/seller/allProducts");
    }

    res.render("seller/view_product", {
      active: "products",
      product,
      user: req.session.user,
    });
  } catch (error) {
    console.error("View Product Error:", error);
    req.flash("error", "Unable to load product");
    res.redirect("/seller/allProducts");
  }
};



exports.checkout = async (req, res) => {
  try {
    const cart = req.session.cart;

    if (!cart || !cart.items || cart.items.length === 0) {
      req.flash("error", "Cart is empty");
      return res.redirect("/seller/cart");
    }

    // 1️⃣ Calculate total
    let total = 0;
    cart.items.forEach(item => {
      total += item.price * item.quantity;
    });

    // 2️⃣ Create Razorpay order
    const razorpayOrder = await razorpay.orders.create({
      //  amount: Math.max(1, Math.floor(total / 1000)) * 100,//testing
        amount: total * 100, 
      currency: "INR",
      receipt: `order_rcpt_${Date.now()}`,
      payment_capture: 1
    });

    // 3️⃣ Render checkout page
    res.render("seller/checkout", {
      cart,
      razorpay_key: process.env.RAZORPAY_KEY_ID,
      razorpay_order_id: razorpayOrder.id,
      amount_paisa: total * 100,
      user: req.session.user
    });

  } catch (error) {
    console.error("Checkout Error:", error);
    req.flash("error", "Unable to initiate payment");
    res.redirect("/seller/cart");
  }
};

exports.paymentSuccess = async (req, res) => {
  try {
    const { order_id, payment_id, signature } = req.query;

    if (!order_id || !payment_id || !signature) {
      req.flash("error", "Invalid payment response");
      return res.redirect("/seller/cart");
    }

    // 🔐 VERIFY SIGNATURE
    const body = order_id + "|" + payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    if (expectedSignature !== signature) {
      req.flash("error", "Payment verification failed");
      return res.redirect("/seller/cart");
    }

    // ✅ PAYMENT VERIFIED
    const cart = await Cart.findOne({ seller: req.session.userId })
      .populate("items.product")
      .populate("items.vendor")
      .populate("seller");

    if (!cart || cart.items.length === 0) {
      req.flash("error", "Cart is empty");
      return res.redirect("/seller/products");
    }

    // 💰 CALCULATE TOTAL
    let totalAmount = 0;
    cart.items.forEach(item => {
      totalAmount += item.quantity * item.price;
    });

    // 🧾 CREATE ORDER
    const order = new Order({
      seller: req.session.userId,
      items: cart.items.map(item => ({
        product: item.product._id,
        vendor: item.vendor._id,
        quantity: item.quantity,
        price: item.price,
        productName: item.product.name
      })),
      totalAmount,
      payment: {
        razorpayOrderId: order_id,
        razorpayPaymentId: payment_id,
        razorpaySignature: signature,
        status: "paid",
        amount: totalAmount,
        date: new Date()
      },
      orderDate: new Date(),
      status: "processing"
    });

    await order.save();

    // 📦 GROUP ITEMS BY VENDOR FOR NOTIFICATIONS
    const vendorItemsMap = new Map();
    cart.items.forEach(item => {
      if (item.vendor && item.vendor._id) {
        if (!vendorItemsMap.has(item.vendor._id.toString())) {
          vendorItemsMap.set(item.vendor._id.toString(), {
            vendor: item.vendor,
            items: []
          });
        }
        vendorItemsMap.get(item.vendor._id.toString()).items.push({
          product: item.product.name,
          quantity: item.quantity,
          price: item.price,
          total: item.quantity * item.price
        });
      }
    });

    // 📉 UPDATE PRODUCT STOCK
    for (const item of cart.items) {
      await Product.findByIdAndUpdate(item.product._id, {
        $inc: { stock: -item.quantity }
      });
    }

    // ============ NOTICES FOR ALL PARTIES ============

    // 1️⃣ NOTICE FOR SELLER (Buyer)
    await Notice.create({
      title: "Order Placed Successfully 🎉",
      content: `Your order #${order._id.toString().slice(-8).toUpperCase()} has been placed successfully!\n\nTotal Amount: ₹${totalAmount}\nPayment ID: ${payment_id}\nOrder Date: ${new Date().toLocaleDateString()}\n\nItems: ${cart.items.length} product(s)\nStatus: Processing`,
      type: "success",
      targetAudience: ["seller"],
      specificUser: req.session.userId,
      priority: "high",
      isActive: true,
      startDate: new Date(),
      createdBy: req.session.userId,
      targetId: req.session.userId
    });

    // 2️⃣ NOTICES FOR EACH VENDOR
    for (const [vendorId, vendorData] of vendorItemsMap.entries()) {
      const vendor = vendorData.vendor;
      const items = vendorData.items;
      const vendorTotal = items.reduce((sum, item) => sum + item.total, 0);
      
      await Notice.create({
        title: `New Order Received - Order #${order._id.toString().slice(-8).toUpperCase()}`,
        content: `You have received a new order!\n\nOrder ID: ${order._id.toString().slice(-8).toUpperCase()}\nSeller: ${cart.seller?.name || 'Unknown Seller'}\nTotal Amount from you: ₹${vendorTotal}\n\nItems Ordered:\n${items.map(item => `• ${item.product} x${item.quantity} = ₹${item.total}`).join('\n')}\n\nPlease prepare the items for dispatch.`,
        type: "update",
        targetAudience: ["vendor"],
        specificUser: vendor.user?._id || vendor._id,
        specificEmail: vendor.email,
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        createdBy: req.session.userId,
        targetId: vendor.user?._id || vendor._id
      });
    }

    // 3️⃣ NOTICE FOR ADMIN
    const adminUser = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });
    if (adminUser) {
      await Notice.create({
        title: `New Order Placed - Order #${order._id.toString().slice(-8).toUpperCase()}`,
        content: `A new order has been placed!\n\nOrder ID: ${order._id.toString().slice(-8).toUpperCase()}\nSeller: ${cart.seller?.name || 'Unknown'} (${cart.seller?.email || 'No email'})\nTotal Amount: ₹${totalAmount}\nPayment ID: ${payment_id}\n\nItems: ${cart.items.length} product(s)\nVendors: ${vendorItemsMap.size} vendor(s)\n\nOrder Details:\n${cart.items.map(item => `• ${item.product?.name || 'Product'} (Vendor: ${item.vendor?.companyName || 'Unknown'})`).join('\n')}`,
        type: "info",
        targetAudience: ["admin"],
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        createdBy: req.session.userId,
        targetId: adminUser._id
      });
    }

    // ============ EMAILS FOR ALL PARTIES ============

    // 1️⃣ EMAIL TO SELLER (Buyer)
    if (cart.seller?.email) {
      try {
        await EmailService.sendOrderConfirmationToSeller(
          cart.seller.email,
          {
            orderId: order._id.toString().slice(-8).toUpperCase(),
            sellerName: cart.seller.name,
            orderDate: new Date().toLocaleString(),
            totalAmount: totalAmount,
            paymentId: payment_id,
            items: cart.items.map(item => ({
              name: item.product?.name || 'Product',
              quantity: item.quantity,
              price: item.price,
              vendor: item.vendor?.companyName || 'Vendor'
            })),
            orderLink: `${process.env.APP_URL}/seller/orders/${order._id}`
          }
        );
      } catch (emailError) {
        console.error("❌ Error sending email to seller:", emailError.message);
      }
    }

    // 2️⃣ EMAILS TO EACH VENDOR
    for (const [vendorId, vendorData] of vendorItemsMap.entries()) {
      const vendor = vendorData.vendor;
      const items = vendorData.items;
      
      if (vendor.email) {
        try {
          await EmailService.sendOrderNotificationToVendor(
            vendor.email,
            {
              orderId: order._id.toString().slice(-8).toUpperCase(),
              vendorName: vendor.companyName || vendor.username,
              sellerName: cart.seller?.name || 'Unknown Seller',
              sellerEmail: cart.seller?.email || 'No email',
              orderDate: new Date().toLocaleString(),
              items: items,
              vendorTotal: items.reduce((sum, item) => sum + item.total, 0),
              vendorDashboardLink: `${process.env.APP_URL}/vendor/orders`
            }
          );
        } catch (emailError) {
          console.error(`❌ Error sending email to vendor ${vendor.email}:`, emailError.message);
        }
      }
    }

    // 3️⃣ EMAIL TO ADMIN
    const adminEmail = process.env.ADMIN_EMAIL;
    if (adminEmail) {
      try {
        await EmailService.sendOrderNotificationToAdmin(
          adminEmail,
          {
            orderId: order._id.toString().slice(-8).toUpperCase(),
            sellerName: cart.seller?.name || 'Unknown Seller',
            sellerEmail: cart.seller?.email || 'No email',
            totalAmount: totalAmount,
            paymentId: payment_id,
            orderDate: new Date().toLocaleString(),
            numberOfItems: cart.items.length,
            numberOfVendors: vendorItemsMap.size,
            orderLink: `${process.env.APP_URL}/admin/orders/${order._id}`
          }
        );
      } catch (emailError) {
        console.error("❌ Error sending email to admin:", emailError.message);
      }
    }

    // 🧹 CLEAR CART
    await Cart.deleteOne({ seller: req.session.userId });
    req.session.cart = null;

    req.flash("success", "Payment successful! Order placed.");
    res.redirect("/seller/orders");

  } catch (error) {
    console.error("Payment Success Error:", error);
    req.flash("error", "Something went wrong after payment");
    res.redirect("/seller/cart");
  }
};




exports.allProducts = async (req, res) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      pincode,
      warehouse,
      vendor,
      sortBy = "createdAt",
      sortOrder = "desc",
      rating,
      availability
    } = req.query;

    // Build filter
    const filter = { status: "Enabled" };

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { "vendor.name": { $regex: search, $options: 'i' } }
      ];
    }

    if (category && category !== 'all') {
      filter.category = category;
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }

    // Filter by pincode (warehouse pincode)
    if (pincode) {
      const warehouses = await Warehouse.find({ pincode: pincode }).select('_id');
      const warehouseIds = warehouses.map(w => w._id);
      filter.warehouse = { $in: warehouseIds };
    }

    if (warehouse && warehouse !== 'all') {
      filter.warehouse = warehouse;
    }

    if (vendor && vendor !== 'all') {
      filter.vendor = vendor;
    }

    if (availability === 'inStock') {
      filter.stock = { $gt: 0 };
    } else if (availability === 'outOfStock') {
      filter.stock = 0;
    }

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;

    const [products, totalProducts] = await Promise.all([
      Product.find(filter)
        .populate("vendor", "name email rating")
        .populate("category", "title")
        .populate("warehouse", "name city state pincode")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter)
    ]);

    // Get filter options
    const [categories, vendors, warehouses] = await Promise.all([
      Category.find().lean(),
      User.find({ role: 'vendor' }).select('name email').lean(),
      Warehouse.find().select('name city state pincode').lean()
    ]);

    // Get unique pincodes for filter
    const uniquePincodes = [...new Set(warehouses.map(w => w.pincode))].filter(Boolean);

    // Calculate statistics
    const stats = {
      total: totalProducts,
      inStock: await Product.countDocuments({ ...filter, stock: { $gt: 0 } }),
      averagePrice: products.length > 0 
        ? products.reduce((sum, p) => sum + p.price, 0) / products.length 
        : 0
    };

    res.render("seller/allProducts", {
      active: "products",
      products,
      categories,
      vendors,
      warehouses,
      pincodes: uniquePincodes,
      user: req.session.user,
      filter: req.query,
      stats,
      pagination: {
        page,
        limit,
        total: totalProducts,
        pages: Math.ceil(totalProducts / limit)
      }
    });
  } catch (error) {
    console.error("Seller All Products Error:", error);
    req.flash("error", "Unable to load products");
    res.redirect("/seller/dashboard");
  }
};

/* =========================
   ENHANCED SELLER DASHBOARD
========================= */
exports.dashboard = async (req, res) => {
  try {
    const userId = req.session.userId;

    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();

    // Get recent orders
    const recentOrders = await Order.find({ seller: userId })
      .populate("items.product", "title")
      .populate("items.vendor", "name")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // Get statistics
    const totalOrders = await Order.countDocuments({ seller: userId });
    const totalSpent = await Order.aggregate([
      { $match: { seller: userId, "payment.status": "paid" } },
      { $group: { _id: null, total: { $sum: "$totalAmount" } } }
    ]);

    const favoriteVendors = await Order.aggregate([
      { $match: { seller: userId } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.vendor",
          orderCount: { $sum: 1 },
          totalSpent: { $sum: { $multiply: ["$items.price", "$items.quantity"] } }
        }
      },
      { $sort: { orderCount: -1 } },
      { $limit: 3 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "vendorDetails"
        }
      },
      { $unwind: "$vendorDetails" }
    ]);

    // Get cart count
    const cart = await Cart.findOne({ seller: userId });
    const cartCount = cart ? cart.items.length : 0;

    // Monthly spending
    const monthlySpending = await Order.aggregate([
      { $match: { 
        seller: userId, 
        "payment.status": "paid",
        createdAt: { 
          $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) 
        }
      }},
      { $group: { _id: null, total: { $sum: "$totalAmount" } } }
    ]);

    const stats = {
      totalOrders,
      totalSpent: totalSpent[0]?.total || 0,
      monthlySpent: monthlySpending[0]?.total || 0,
      cartCount,
      favoriteVendors: favoriteVendors.length
    };

    res.render("seller/dashboard", {
      active: "dashboard",
      user,
      stats,
      recentOrders,
      favoriteVendors
    });
  } catch (error) {
    console.error("Seller Dashboard Error:", error);
    req.flash("error", "Unable to load dashboard");
    res.redirect("/");
  }
};

/* =========================
   ENHANCED SELLER ORDERS
========================= */
// controllers/seller/orderController.js
// controllers/sellerController.js
// exports.orders = async (req, res) => {
//   try {
//     const userId = req.session.userId;
//     const { 
//       status, 
//       vendor, 
//       date_from, 
//       date_to, 
//       minAmount, 
//       maxAmount,
//       search,
//       sortBy = "createdAt",
//       sortOrder = "desc",
//       page = 1,
//       limit = 10,
//       payment_status
//     } = req.query;

//     // Build filter for seller
//     const filter = { seller: userId };

//     // Filter by seller status
//     if (status && status !== 'all') {
//       if (status === 'paid') {
//         filter["payment.status"] = "paid";
//       } else {
//         filter.sellerStatus = status;
//       }
//     }

//     // Filter by payment status
//     if (payment_status && payment_status !== 'all') {
//       filter["payment.status"] = payment_status;
//     }

//     if (vendor && vendor !== 'all') {
//       filter["items.vendor"] = vendor;
//     }

//     // Date filter
//     if (date_from || date_to) {
//       filter.createdAt = {};
//       if (date_from) {
//         const fromDate = new Date(date_from);
//         fromDate.setHours(0, 0, 0, 0);
//         filter.createdAt.$gte = fromDate;
//       }
//       if (date_to) {
//         const toDate = new Date(date_to);
//         toDate.setHours(23, 59, 59, 999);
//         filter.createdAt.$lte = toDate;
//       }
//     }

//     if (search) {
//       filter.$or = [
//         { _id: { $regex: search, $options: 'i' } },
//         { "items.product.title": { $regex: search, $options: 'i' } },
//         { "items.vendor.name": { $regex: search, $options: 'i' } }
//       ];
//     }

//     // Amount filter
//     if (minAmount || maxAmount) {
//       filter.totalAmount = {};
//       if (minAmount) filter.totalAmount.$gte = parseFloat(minAmount);
//       if (maxAmount) filter.totalAmount.$lte = parseFloat(maxAmount);
//     }

//     // Build sort
//     const sort = {};
//     sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

//     // Pagination
//     const currentPage = parseInt(page);
//     const pageLimit = parseInt(limit);
//     const skip = (currentPage - 1) * pageLimit;

//     const [orders, totalOrders] = await Promise.all([
//       Order.find(filter)
//         .populate("items.product", "title price image")
//         .populate("items.vendor", "name email")
//         .populate("seller", "name email")
//         .sort(sort)
//         .skip(skip)
//         .limit(pageLimit)
//         .lean(),
//       Order.countDocuments(filter)
//     ]);

//     // Get vendors for filter
//     const vendors = await Order.aggregate([
//       { $match: { seller: userId } },
//       { $unwind: "$items" },
//       { $group: { _id: "$items.vendor" } },
//       {
//         $lookup: {
//           from: "users",
//           localField: "_id",
//           foreignField: "_id",
//           as: "vendor"
//         }
//       },
//       { $unwind: "$vendor" }
//     ]);

//     // Calculate statistics
//     const orderStats = {
//       total: totalOrders,
//       totalSpent: orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0),
//       pending: orders.filter(o => o.sellerStatus === 'pending' || (o.payment?.status === 'pending')).length,
//       paid: orders.filter(o => o.payment?.status === 'paid').length,
//       confirmed: orders.filter(o => o.sellerStatus === 'confirmed').length,
//       delivered: orders.filter(o => o.sellerStatus === 'delivered').length,
//       cancelled: orders.filter(o => o.sellerStatus === 'cancelled').length,
//       refunded: orders.filter(o => o.sellerStatus === 'refunded').length
//     };

//     res.render("seller/orders", {
//       title: "My Orders",
//       active: "orders",
//       orders,
//       vendors,
//       stats: orderStats,
//       user: req.session.user,
//       filters: { // Changed from filter to filters
//         status: status || 'all',
//         vendor: vendor || 'all',
//         date_from: date_from || '',
//         date_to: date_to || '',
//         minAmount: minAmount || '',
//         maxAmount: maxAmount || '',
//         search: search || '',
//         sortBy: sortBy,
//         sortOrder: sortOrder,
//         payment_status: payment_status || 'all',
//         page: page,
//         limit: limit
//       },
//       pagination: {
//         currentPage,
//         totalPages: Math.ceil(totalOrders / pageLimit),
//         totalOrders,
//         hasPrevPage: currentPage > 1,
//         hasNextPage: currentPage < Math.ceil(totalOrders / pageLimit),
//         prevPage: currentPage - 1,
//         nextPage: currentPage + 1
//       }
//     });
//   } catch (error) {
//     console.error("Seller Orders Error:", error);
//     req.flash("error", "Unable to load orders");
//     res.redirect("/seller/dashboard");
//   }
// };
function getDisplayStatus(order) {
  // FINAL STATES (FOREVER)
  if (order.vendorStatus === "cancelled") return "cancelled";
  if (order.payment?.status === "refunded") return "refunded";

  // Seller decision made
  if (
    order.acknowledgment?.taken === true &&
    order.acknowledgment?.sellerDecision === "accepted"
  ) {
    return "delivered";
  }

  if (
    order.acknowledgment?.taken === true &&
    order.acknowledgment?.sellerDecision === "declined"
  ) {
    return "cancelled";
  }

  // Waiting for seller decision
  if (
    order.acknowledgment?.taken === true &&
    order.acknowledgment?.sellerDecision === "pending"
  ) {
    return "decision_required";
  }

  // Vendor is delivering
  if (order.outForDelivery?.status === true) {
    return "out_for_delivery";
  }

  // Logistics
  if (order.vendorStatus === "shipped") return "shipped";
  if (order.vendorStatus === "confirmed") return "confirmed";

  // Payment only
  if (order.payment?.status === "paid") return "paid";

  return "pending";
}



exports.orders = async (req, res) => {
  try {
    const userId = req.session.userId;

    const {
      status,
      vendor,
      date_from,
      date_to,
      minAmount,
      maxAmount,
      search,
      sortBy = "createdAt",
      sortOrder = "desc",
      page = 1,
      limit = 10,
      payment_status
    } = req.query;

    const filter = { seller: userId };

    // ================= STATUS FILTER =================
    if (status && status !== "all") {
      if (status === "paid") {
        filter["payment.status"] = "paid";
      } 
      else if (status === "out_for_delivery") {
        filter["outForDelivery.status"] = true;
      } 
      else if (status === "decision_required") {
        filter["acknowledgment.taken"] = true;
        filter["acknowledgment.sellerDecision"] = "pending";
      } 
      else {
        filter.vendorStatus = status;
      }
    }

    // ================= PAYMENT FILTER =================
    if (payment_status && payment_status !== "all") {
      filter["payment.status"] = payment_status;
    }

    // ================= VENDOR FILTER =================
    if (vendor && vendor !== "all") {
      filter["items.vendor"] = vendor;
    }

    // ================= DATE FILTER =================
    if (date_from || date_to) {
      filter.createdAt = {};
      if (date_from) {
        const from = new Date(date_from);
        from.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = from;
      }
      if (date_to) {
        const to = new Date(date_to);
        to.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = to;
      }
    }

    // ================= SEARCH =================
    if (search) {
      filter.$or = [
        { _id: { $regex: search, $options: "i" } },
        { "items.product.title": { $regex: search, $options: "i" } },
        { "items.vendor.name": { $regex: search, $options: "i" } }
      ];
    }

    // ================= AMOUNT =================
    if (minAmount || maxAmount) {
      filter.totalAmount = {};
      if (minAmount) filter.totalAmount.$gte = Number(minAmount);
      if (maxAmount) filter.totalAmount.$lte = Number(maxAmount);
    }

    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };
    const currentPage = Number(page);
    const pageLimit = Number(limit);
    const skip = (currentPage - 1) * pageLimit;

    const [orders, totalOrders] = await Promise.all([
      Order.find(filter)
        .populate("items.product", "title price image")
        .populate("items.vendor", "name email")
        .sort(sort)
        .skip(skip)
        .limit(pageLimit)
        .lean(),
      Order.countDocuments(filter)
    ]);

    // ================= DISPLAY STATUS =================
    const processedOrders = orders.map(o => ({
      ...o,
      displayStatus: getDisplayStatus(o)
    }));

    // ================= ALL ORDERS FOR STATS =================
    const allOrders = await Order.find({ seller: userId }).lean();

    const stats = {
      total: allOrders.length,

      paid: allOrders.filter(o => o.payment?.status === "paid").length,

      shipped: allOrders.filter(o => o.vendorStatus === "shipped").length,

      outForDelivery: allOrders.filter(o => o.outForDelivery?.status === true).length,

      reachedLocation: allOrders.filter(
        o =>
          o.acknowledgment?.taken === true &&
          o.acknowledgment?.sellerDecision !== "pending"
      ).length,

      cancelled: allOrders.filter(o => o.vendorStatus === "cancelled").length,

      refunded: allOrders.filter(o => o.payment?.status === "refunded").length,

      confirmedOrders: allOrders.filter(
        o => o.acknowledgment?.sellerDecision === "accepted"
      ).length
    };

    // ================= VENDORS FOR FILTER =================
    const vendors = await Order.aggregate([
      { $match: { seller: userId } },
      { $unwind: "$items" },
      { $group: { _id: "$items.vendor" } },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "vendor"
        }
      },
      { $unwind: "$vendor" }
    ]);

    res.render("seller/orders", {
      title: "My Orders",
      active: "orders",
      orders: processedOrders,
      stats,
      vendors,
      user: req.session.user,
      filters: req.query,
      pagination: {
        currentPage,
        totalPages: Math.ceil(totalOrders / pageLimit),
        totalOrders,
        hasPrevPage: currentPage > 1,
        hasNextPage: currentPage < Math.ceil(totalOrders / pageLimit),
        prevPage: currentPage - 1,
        nextPage: currentPage + 1
      }
    });

  } catch (error) {
    console.error("Seller Orders Error:", error);
    req.flash("error", "Unable to load orders");
    res.redirect("/seller/dashboard");
  }
};


exports.orderDetails = async (req, res) => {
  try {
    const userId = req.session.userId;
    const orderId = req.params.id;

    const order = await Order.findById(orderId)
      .populate("seller", "name email phone address")
      .populate("items.product", "title price image description category sku")
      .populate("items.vendor", "name email phone shopName address")
      .lean();

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/seller/orders");
    }

    // Check if seller owns this order
    if (order.seller._id.toString() !== userId) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/seller/orders");
    }

    // Ensure acknowledgment field exists
    const acknowledgment = order.acknowledgment || {
      taken: false,
      sellerDecision: 'pending',
      adminAction: 'pending'
    };

    // Ensure new fields exist
    const shippingUpdates = order.shippingUpdates || [];
    const outForDelivery = order.outForDelivery || { status: false };
    const vendorReached = order.vendorReached || { reached: false };

    // Group items by vendor
    const vendorSummary = {};
    order.items.forEach(item => {
      if (!item.vendor) return;
      
      const vendorId = item.vendor._id.toString();
      if (!vendorSummary[vendorId]) {
        vendorSummary[vendorId] = {
          _id: vendorId,
          name: item.vendor.name,
          email: item.vendor.email,
          phone: item.vendor.phone,
          shopName: item.vendor.shopName,
          address: item.vendor.address,
          items: [],
          total: 0
        };
      }
      vendorSummary[vendorId].items.push(item);
      vendorSummary[vendorId].total += (item.price || 0) * (item.quantity || 0);
    });

    // Convert vendorSummary object to array
    const vendorSummaryArray = Object.values(vendorSummary);

    // Check if seller needs to make a decision
    const needsDecision = 
      acknowledgment.taken && 
      acknowledgment.sellerDecision === 'pending' &&
      order.payment?.status === 'paid'
    ;

    res.render("seller/orderDetails", {
      title: `Order #${order._id.toString().slice(-8)}`,
      active: "orders",
      order: {
        ...order,
        acknowledgment: acknowledgment,
        shippingUpdates: shippingUpdates,
        outForDelivery: outForDelivery,
        vendorReached: vendorReached
      },
      vendorSummary: vendorSummaryArray,
      needsDecision: needsDecision,
      user: req.session.user
    });
  } catch (error) {
    console.error("Order Details Error:", error);
    req.flash("error", "Unable to load order details");
    res.redirect("/seller/orders");
  }
};
// controllers/sellerController.js
// exports.orderDetails = async (req, res) => {
//   try {
//     const userId = req.session.userId;
//     const orderId = req.params.id;

//     const order = await Order.findById(orderId)
//       .populate("seller", "name email phone address")
//       .populate("items.product", "title price image description category sku")
//       .populate("items.vendor", "name email phone shopName address")
//       .lean();

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/seller/orders");
//     }

//     // Check if seller owns this order
//     if (order.seller._id.toString() !== userId) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/seller/orders");
//     }

//     // Ensure acknowledgment field exists
//     const acknowledgment = order.acknowledgment || {
//       taken: false,
//       sellerDecision: 'pending',
//       adminAction: 'pending'
//     };

//     // Group items by vendor
//     const vendorSummary = {};
//     order.items.forEach(item => {
//       if (!item.vendor) return;
      
//       const vendorId = item.vendor._id.toString();
//       if (!vendorSummary[vendorId]) {
//         vendorSummary[vendorId] = {
//           _id: vendorId,
//           name: item.vendor.name,
//           email: item.vendor.email,
//           phone: item.vendor.phone,
//           shopName: item.vendor.shopName,
//           address: item.vendor.address,
//           items: [],
//           total: 0
//         };
//       }
//       vendorSummary[vendorId].items.push(item);
//       vendorSummary[vendorId].total += (item.price || 0) * (item.quantity || 0);
//     });

//     // Convert vendorSummary object to array
//     const vendorSummaryArray = Object.values(vendorSummary);

//     // Check if seller needs to make a decision
//     const needsDecision = 
//       acknowledgment.taken && 
//       acknowledgment.sellerDecision === 'pending' &&
//       order.payment?.status === 'paid'
//     ;

//     res.render("seller/orderDetails", {
//       title: `Order #${order._id.toString().slice(-8)}`,
//       active: "orders",
//       order: {
//         ...order,
//         acknowledgment: acknowledgment
//       },
//       vendorSummary: vendorSummaryArray,
//       needsDecision: needsDecision,
//       user: req.session.user
//     });
//   } catch (error) {
//     console.error("Order Details Error:", error);
//     req.flash("error", "Unable to load order details");
//     res.redirect("/seller/orders");
//   }
// };

exports.makeDecision = async (req, res) => {
  try {
    const sellerId = req.session.userId;
    const orderId = req.params.id;
    const { decision, reason } = req.body;

    if (!["accept", "decline"].includes(decision)) {
      req.flash("error", "Invalid decision");
      return res.redirect(`/seller/orders/${orderId}`);
    }

    // ================= FIND SELLER =================
    const seller = await User.findById(sellerId);
    if (!seller) {
      req.flash("error", "Seller not found");
      return res.redirect("/seller/orders");
    }

    // ================= FIND ORDER =================
    const order = await Order.findById(orderId);
    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/seller/orders");
    }

    // ================= AUTH CHECK =================
    if (order.seller.toString() !== sellerId.toString()) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/seller/orders");
    }

    // ================= ACK CHECK =================
    if (!order.acknowledgment?.taken) {
      req.flash("error", "Acknowledgment not taken yet");
      return res.redirect(`/seller/orders/${orderId}`);
    }

    if (order.acknowledgment.sellerDecision !== "pending") {
      req.flash("error", "Decision already made");
      return res.redirect(`/seller/orders/${orderId}`);
    }

    // ================= GET VENDOR =================
    const vendorUserId = order.acknowledgment.vendor;
    if (!vendorUserId) {
      req.flash("error", "Vendor not identified");
      return res.redirect(`/seller/orders/${orderId}`);
    }

    const vendor = await Vendor.findOne({ user: vendorUserId });
    const adminUser = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });

    // ================= FINAL VENDOR REACHED =================
    order.vendorReached = {
      reached: true,
      reachedAt: new Date()
    };

    // ================= SHIPPING UPDATE (FIXED) =================
    order.shippingUpdates.push({
      vendor: vendorUserId, // ✅ REQUIRED
      action: "reached_location",
      notes: `Seller ${decision === "accept" ? "accepted" : "declined"} the order`,
      timestamp: new Date()
    });

    // ================= ACCEPT =================
    if (decision === "accept") {
      order.sellerStatus = "paid";
      order.vendorStatus = "confirmed";

      order.acknowledgment.sellerDecision = "accepted";
      order.acknowledgment.sellerDecisionAt = new Date();

      order.items.forEach(item => {
        if (item.vendor.toString() === vendorUserId.toString()) {
          item.vendorStatus = "confirmed";
        }
      });

      // -------- SELLER NOTICE --------
      await Notice.create({
        title: "Order Accepted ✅",
        content: `You accepted vendor acknowledgment for Order #${order._id
          .toString()
          .slice(-8)
          .toUpperCase()}.`,
        type: "success",
        targetAudience: ["seller"],
        specificUser: sellerId,
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        createdBy: sellerId,
        targetId: sellerId
      });

      // -------- VENDOR NOTICE --------
      if (vendor?.user) {
        await Notice.create({
          title: "Order Accepted 🎉",
          content: `Seller accepted your order #${order._id
            .toString()
            .slice(-8)
            .toUpperCase()}.`,
          type: "success",
          targetAudience: ["vendor"],
          specificUser: vendor.user,
          priority: "high",
          isActive: true,
          startDate: new Date(),
          createdBy: sellerId,
          targetId: vendor.user
        });
      }

      // -------- ADMIN NOTICE --------
      if (adminUser) {
        await Notice.create({
          title: "Order Accepted",
          content: `Seller accepted order #${order._id
            .toString()
            .slice(-8)
            .toUpperCase()}.`,
          type: "info",
          targetAudience: ["admin"],
          specificUser: adminUser._id,
          priority: "low",
          isActive: true,
          startDate: new Date(),
          createdBy: sellerId,
          targetId: adminUser._id
        });
      }

      // -------- EMAILS --------
      if (vendor?.email) {
        await EmailService.sendOrderAcceptedToVendor(vendor.email, {
          orderId: order._id.toString().slice(-8).toUpperCase(),
          vendorName: vendor.companyName || vendor.username,
          sellerName: seller.name,
          decisionTime: new Date().toLocaleString(),
          orderLink: `${process.env.APP_URL}/vendor/orders/${order._id}`
        });
      }

      if (adminUser?.email) {
        await EmailService.sendOrderAcceptedToAdmin(adminUser.email, {
          orderId: order._id.toString().slice(-8).toUpperCase(),
          vendorName: vendor?.companyName || "Vendor",
          sellerName: seller.name,
          decisionTime: new Date().toLocaleString()
        });
      }

      req.flash("success", "Order accepted successfully");
    }

    // ================= DECLINE =================
    else {
      order.sellerStatus = "cancelled";
      order.vendorStatus = "cancelled";

      order.acknowledgment.sellerDecision = "declined";
      order.acknowledgment.sellerDecisionAt = new Date();
  order.acknowledgment.sellerDecisionReason = reason || "No reason provided";
      order.items.forEach(item => {
        if (item.vendor.toString() === vendorUserId.toString()) {
          item.vendorStatus = "cancelled";
        }
      });

      // -------- SELLER NOTICE --------
      await Notice.create({
        title: "Order Declined ❌",
        content: `You declined vendor acknowledgment for Order #${order._id
          .toString()
          .slice(-8)
          .toUpperCase()}.`,
        type: "error",
        targetAudience: ["seller"],
        specificUser: sellerId,
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        createdBy: sellerId,
        targetId: sellerId
      });

      // -------- VENDOR NOTICE --------
      if (vendor?.user) {
        await Notice.create({
          title: "Order Declined ❌",
          content: `Seller declined order #${order._id
            .toString()
            .slice(-8)
            .toUpperCase()}.`,
          type: "error",
          targetAudience: ["vendor"],
          specificUser: vendor.user,
          priority: "high",
          isActive: true,
          startDate: new Date(),
          createdBy: sellerId,
          targetId: vendor.user
        });
      }

      // -------- ADMIN NOTICE --------
      if (adminUser) {
        await Notice.create({
          title: "Order Declined",
          content: `Seller declined order #${order._id
            .toString()
            .slice(-8)
            .toUpperCase()}.`,
          type: "warning",
          targetAudience: ["admin"],
          specificUser: adminUser._id,
          priority: "low",
          isActive: true,
          startDate: new Date(),
          createdBy: sellerId,
          targetId: adminUser._id
        });
      }

      // -------- EMAILS --------
      if (vendor?.email) {
        await EmailService.sendOrderDeclinedToVendor(vendor.email, {
          orderId: order._id.toString().slice(-8).toUpperCase(),
          vendorName: vendor.companyName || vendor.username,
          sellerName: seller.name,
          decisionTime: new Date().toLocaleString(),
          orderLink: `${process.env.APP_URL}/vendor/orders`
        });
      }

      if (adminUser?.email) {
        await EmailService.sendOrderDeclinedToAdmin(adminUser.email, {
          orderId: order._id.toString().slice(-8).toUpperCase(),
          vendorName: vendor?.companyName || "Vendor",
          sellerName: seller.name,
          decisionTime: new Date().toLocaleString()
        });
      }

      req.flash("success", "Order declined successfully");
    }

    await order.save();
    return res.redirect(`/seller/orders/${orderId}`);

  } catch (error) {
    console.error("Make Decision Error:", error);
    req.flash("error", "Unable to process decision");
    return res.redirect("/seller/orders");
  }
};


exports.downloadInvoice = async (req, res) => {
  try {
    const sellerId = req.session.userId;
    const orderId = req.params.id;

    const order = await Order.findOne({
      _id: orderId,
      seller: sellerId
    })
    .populate({
      path: 'items.product',
      select: 'title price sku',
      model: 'Product'
    })
    .populate({
      path: 'items.vendor',
      select: 'name shopName gstin address',
      model: 'User'
    })
    .populate({
      path: 'seller',
      select: 'name email phone address',
      model: 'User'
    })
    .lean();

    if (!order) {
      req.flash('error', 'Order not found');
      return res.redirect('/seller/orders');
    }

    // Create PDF invoice (using pdfkit or similar)
    // This is a simplified version - you'll need to implement PDF generation
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="invoice-${orderId}.pdf"`);
    
    // TODO: Generate actual PDF
    // For now, redirect to order page
    req.flash('info', 'Invoice generation will be available soon');
    res.redirect(`/seller/orders/${orderId}`);

  } catch (error) {
    console.error('Download Invoice Error:', error);
    req.flash('error', 'Failed to generate invoice');
    res.redirect('/seller/orders');
  }
};

/**
 * Cancel order (before vendor acknowledgment)
 */
exports.cancelOrder = async (req, res) => {
  try {
    const sellerId = req.session.userId;
    const orderId = req.params.id;
    const { reason } = req.body;

    const order = await Order.findOne({
      _id: orderId,
      seller: sellerId
    });

    if (!order) {
      req.flash('error', 'Order not found');
      return res.redirect('/seller/orders');
    }

    // Validate cancellation conditions
    if (order.payment.status !== 'paid') {
      req.flash('error', 'Cannot cancel unpaid order');
      return res.redirect(`/seller/orders/${orderId}`);
    }

    if (order.acknowledgment.taken) {
      req.flash('error', 'Cannot cancel after vendor acknowledgment');
      return res.redirect(`/seller/orders/${orderId}`);
    }

    if (order.sellerStatus !== 'paid') {
      req.flash('error', 'Order already processed');
      return res.redirect(`/seller/orders/${orderId}`);
    }

    // Update order status
    order.sellerStatus = 'cancelled';
    order.vendorStatus = 'cancelled';
    order.cancellation = {
      requestedBy: 'seller',
      reason,
      cancelledAt: new Date()
    };

    // Update all items to cancelled
    order.items.forEach(item => {
      item.vendorStatus = 'cancelled';
    });

    await order.save();

    // TODO: Initiate refund process
    // TODO: Send notification to vendor/admin

    req.flash('success', 'Order cancelled successfully. Refund will be processed.');
    res.redirect(`/seller/orders/${orderId}`);

  } catch (error) {
    console.error('Cancel Order Error:', error);
    req.flash('error', 'Failed to cancel order');
    res.redirect('/seller/orders');
  }
};