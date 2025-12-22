const User = require('../models/User');
const Seller = require('../models/Seller');
const Project = require('../models/Project');
const Bid = require('../models/Bid');
const Contract = require('../models/Contract');
const Notice = require('../models/Notice');
const CertificateService = require('../services/certificateService');
const statusAutomation = require('../services/statusAutomation');
const EmailService = require("../services/emailServices");


const mongoose = require('mongoose');
// const mongoose = require("mongoose");
const cloudinary = require("cloudinary").v2;

const path = require("path");
const { 
  sendProjectApprovedMail,
  sendProjectDefectedMail 
} = require("../services/emailService");


// ✅ SELLER VERIFICATION BY ADMIN
exports.VerifySeller = async (req, res) => {
  try {
    console.log("🔍 Verifying seller:", req.params.id);

    // 1️⃣ Find seller
    const seller = await Seller.findById(req.params.id).populate("userId");

    if (!seller) {
      req.flash("error", "Seller not found");
      return res.redirect("back");
    }

    // 2️⃣ Mark as verified
    seller.adminVerified = true;
    seller.verifiedAt = new Date();
    await seller.save();

    console.log("✅ Seller verified:", seller._id);

    const sellerUser = seller.userId;

    // 3️⃣ ✅ CREATE NOTICE FOR SELLER
    await Notice.create({
      title: "Seller Account Verified ✅",
      content: `Congratulations! Your seller account has been verified by admin. You can now fully participate in bidding and projects.`,
      type: "success",
      targetAudience: ["seller"],
      specificUser: sellerUser?._id || null,
      specificEmail: sellerUser?.email || null,
      priority: "high",
      isActive: true,
      startDate: new Date(),
      createdBy: req.session?.userId || null
    });

    console.log("🔔 Seller verification notice created");

    // 4️⃣ ✅ SEND EMAIL TO SELLER
    if (sellerUser?.email) {
      try {
        await EmailService.sendSellerVerified(sellerUser.email, seller.BusinessName || sellerUser.name);
        console.log("📧 Seller verification email sent");
      } catch (emailErr) {
        console.error("❌ Email failed:", emailErr.message);
      }
    }

    // 5️⃣ Success message
    req.flash("success", "Seller verified successfully");
    return res.redirect("back");

  } catch (err) {
    console.error("❌ Verify seller error:", err);
    req.flash("error", "Could not verify seller");
    return res.redirect("back");
  }
};


// User Management
// exports.getAllUsers = async (req, res) => {
//   try {
//     const users = await User.find()
    
     

//     const sellers = await Seller.find().populate('userId');
     
//     console.log("debug",req.user)
//     console.log("debug",sellers)
//     return res.render('admin/all-users', {
//       user: req.user,
//       currentPage: 'all-users',
//       users: users || [],
//       sellers: sellers || []
//     });
//   } catch (error) {
//     console.error('Get all users error:', error);
//     req.flash('error', 'Error loading users');
//     return res.redirect('/admin/dashboard');
//   }
// };

//uttkarsh
exports.getAllUsers = async (req, res) => {
  try {
    const { search, role, status, verification } = req.query;

    // Base filters
    const userQuery = {};
    const sellerQuery = {};

    // 🔹 ROLE FILTER
    if (role) {
      if (role === 'seller') {
        // Only seller profiles
        sellerQuery['userId.role'] = 'seller';
        // Exclude sellers from users list
        userQuery.role = { $ne: 'seller' };
      } else {
        // Customers/Admins in User model
        userQuery.role = role;
        // Just in case some sellers also have that role (usually not)
        sellerQuery['userId.role'] = role;
      }
    }

    // 🔹 SEARCH FILTER (name / email / company)
    if (search) {
      const regex = new RegExp(search, 'i');

      userQuery.$or = [
        { name: regex },
        { email: regex },
        { companyName: regex },
      ];

      sellerQuery.$or = [
        { 'userId.name': regex },
        { 'userId.email': regex },
        { 'userId.companyName': regex },
      ];
    }

    // 🔹 STATUS FILTER (active / inactive)
    if (status === 'active') {
      userQuery.isActive = true;
      sellerQuery['userId.isActive'] = true;
    } else if (status === 'inactive') {
      userQuery.isActive = false;
      sellerQuery['userId.isActive'] = false;
    }

    // 🔹 VERIFICATION FILTER
    // - normal users: isVerified
    // - sellers: adminVerified
    if (verification === 'verified') {
      userQuery.isVerified = true;
      sellerQuery.adminVerified = true;
    } else if (verification === 'unverified') {
      userQuery.isVerified = false;
      sellerQuery.adminVerified = false;
    }

    // 🌐 Fetch data
    const users = await User.find(userQuery).sort({ createdAt: -1 });
    const sellers = await Seller.find(sellerQuery)
      .populate('userId')
      .sort({ createdAt: -1 });

    return res.render('admin/all-users', {
      user: req.user,
      currentPage: 'all-users',
      active: 'all-users', 
      users: users || [],
      sellers: sellers || [],
      // pass filters back so EJS can keep values in form
      search: search || '',
      role: role || '',
      status: status || '',
      verification: verification || '',
    });
  } catch (error) {
    console.error('Get all users error:', error);
    req.flash('error', 'Error loading users');
    return res.redirect('/admin/dashboard');
  }
};
// Admin document download function
exports.downloadUserDocument = async (req, res) => {
  try {
    const { userId } = req.params;
    const { docType } = req.params;
    const { taxIndex, docIndex } = req.query;

    console.log(`📥 Admin downloading document: ${docType} for user: ${userId}`);

    // Check if admin is logged in
    if (!req.user || req.user.role !== 'admin') {
      req.flash('error', 'Unauthorized access');
      return res.redirect('/admin/login');
    }

    // Find the user
    const user = await User.findById(userId);
    if (!user) {
      req.flash('error', 'User not found');
      return res.redirect('/admin/all-users');
    }

    // Only sellers have documents
    if (user.role !== 'seller') {
      req.flash('error', 'This user does not have documents');
      return res.redirect('/admin/all-users');
    }

    // Find seller profile
    const seller = await Seller.findOne({ userId: userId });
    if (!seller) {
      req.flash('error', 'Seller profile not found');
      return res.redirect('/admin/all-users');
    }

    // Handle different document types
    let fileData;
    let fileName = '';

    if (docType === 'aadhaar') {
      fileData = seller.Aadhaar;
      fileName = `aadhaar_${user.name}_${user._id}`;
    } else if (docType === 'pan') {
      fileData = seller.Pancard;
      fileName = `pan_${user.name}_${user._id}`;
    } else if (docType === 'tax') {
      if (taxIndex === undefined || docIndex === undefined) {
        req.flash('error', 'Tax document requires taxIndex and docIndex parameters');
        return res.redirect(`/admin/users/${userId}`);
      }
      
      const taxIdx = parseInt(taxIndex);
      const docIdx = parseInt(docIndex);
      
      if (!seller.taxAssessments || 
          !seller.taxAssessments[taxIdx] || 
          !seller.taxAssessments[taxIdx].documents ||
          !seller.taxAssessments[taxIdx].documents[docIdx]) {
        req.flash('error', 'Tax document not found');
        return res.redirect(`/admin/users/${userId}`);
      }
      
      fileData = seller.taxAssessments[taxIdx].documents[docIdx];
      const taxAss = seller.taxAssessments[taxIdx];
      fileName = `tax_${taxAss.pan || 'document'}_${taxAss.assessmentYear || ''}_${docIdx + 1}`;
    } else {
      req.flash('error', 'Invalid document type');
      return res.redirect(`/admin/users/${userId}`);
    }

    if (!fileData || !fileData.secure_url) {
      req.flash('error', 'Document not found');
      return res.redirect(`/admin/users/${userId}`);
    }

    const fileUrl = fileData.secure_url;
    console.log(`Downloading ${docType} from: ${fileUrl}`);

    // Download using axios (same logic as seller download)
    const axios = require('axios');
    const response = await axios({
      method: 'GET',
      url: fileUrl,
      responseType: 'arraybuffer',
      timeout: 10000
    });
    
    const buffer = Buffer.from(response.data);
    console.log(`File size: ${buffer.length} bytes`);
    
    // Determine file type
    let fileType = 'bin';
    let contentType = 'application/octet-stream';
    
    if (buffer.length >= 4) {
      const firstBytes = buffer.slice(0, 4).toString('hex');
      
      if (firstBytes === '25504446') { // PDF
        fileType = 'pdf';
        contentType = 'application/pdf';
      } 
      else if (firstBytes.startsWith('ffd8')) { // JPEG
        fileType = 'jpg';
        contentType = 'image/jpeg';
      }
      else if (firstBytes === '89504e47') { // PNG
        fileType = 'png';
        contentType = 'image/png';
      }
      else {
        // Check if it's text with PDF marker
        const asText = buffer.toString('utf8', 0, 100);
        if (asText.includes('%PDF')) {
          fileType = 'pdf';
          contentType = 'application/pdf';
        }
      }
    }
    
    // Final filename
    const finalFileName = `${fileName}.${fileType}`;
    
    console.log(`Sending as: ${finalFileName} (${contentType})`);
    
    // Set headers
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${finalFileName}"`);
    res.setHeader('Content-Length', buffer.length);
    
    // Send the buffer
    res.send(buffer);
    
  } catch (error) {
    console.error('❌ Admin document download error:', error);
    
    // Fallback PDF
    try {
      const PDFDocument = require('pdfkit');
      const doc = new PDFDocument();
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="document_error.pdf"');
      
      doc.pipe(res);
      doc.fontSize(20).text('Document Download Error', 100, 100);
      doc.fontSize(12).text('The requested document could not be downloaded.', 100, 150);
      doc.text(`Error: ${error.message}`, 100, 180);
      doc.end();
    } catch (pdfError) {
      req.flash('error', 'Error downloading document: ' + error.message);
      res.redirect('/admin/all-users');
    }
  }
};


exports.getUserDetails = async (req, res) => {
  try {
    const { userId } = req.params;

    // Load user with useful fields
    const user = await User.findById(userId)
      .select('name email role companyName phone isActive createdAt lastLogin bio website address profileImage')
      .lean();

    if (!user) {
      req.flash('error', 'User not found');
      return res.redirect('/admin/all-users');
    }

    // Containers
    let userProjects = [];
    let userBids = [];
    let userContracts = [];
    let sellerProfile = null;
    let sellerExtras = {
      businessName: '',
      adminVerified: false,
      personalDetails: [],
      businessDetails: [],
      officeLocations: [],
      taxAssessments: [],
      aadhaar: null,
      pancard: null,
      _id: null
    };

    if (user.role === 'customer') {
      userProjects = await Project.find({ customer: userId })
        .populate('selectedBid')
        .sort({ createdAt: -1 })
        .lean();
    } else if (user.role === 'seller') {
      userBids = await Bid.find({ seller: userId })
        .populate('project', 'title category')
        .sort({ createdAt: -1 })
        .lean();

      userContracts = await Contract.find({ seller: userId })
        .populate('project', 'title')
        .populate('customer', 'name email')
        .sort({ createdAt: -1 })
        .lean();

      sellerProfile = await Seller.findOne({ userId: userId }).lean();

      if (sellerProfile) {
        sellerExtras._id = sellerProfile._id;
        sellerExtras.businessName = sellerProfile.BusinessName || sellerProfile.businessName || '';
        sellerExtras.adminVerified = !!sellerProfile.adminVerified;
        sellerExtras.personalDetails = sellerProfile.PersonalDetails || [];
        sellerExtras.businessDetails = sellerProfile.BusinessDetails || [];
        
        // ✅ FIXED: Office locations with ALL details
        sellerExtras.officeLocations = (sellerProfile.officeLocations || []).map(loc => {
          const address = loc.address || {};
          return {
            officeName: loc.officeName || '',
            address: {
              state: address.state || '',
              district: address.district || '',
              city: address.city || '',
              pinCode: address.pinCode || '',
              fullAddress: address.fullAddress || ''
            },
            gstin: loc.gstin || '',
            primary: !!loc.primary,
            createdAt: loc.createdAt
          };
        });
        
        // ✅ FIXED: Tax assessments with ALL details including acknowledgment
        sellerExtras.taxAssessments = (sellerProfile.taxAssessments || []).map((t, index) => ({
          pan: t.pan || '',
          itrType: t.itrType || '',
          assessmentYear: t.assessmentYear || '',
          ackNumber: t.ackNumber || '', // ✅ Acknowledgment number included
          profitGainFromBusiness: t.profitGainFromBusiness || 0,
          grossReceipts: t.grossReceipts || 0,
          documents: (t.documents || []).map((doc, docIndex) => ({
            ...doc,
            downloadUrl: `/admin/users/${userId}/documents/tax?taxIndex=${index}&docIndex=${docIndex}`
          }))
        }));

        // Aadhaar / Pancard with download URLs
        if (sellerProfile.Aadhaar || sellerProfile.aadhaar) {
          sellerExtras.aadhaar = {
            ...(sellerProfile.Aadhaar || sellerProfile.aadhaar),
            downloadUrl: `/admin/users/${userId}/documents/aadhaar`
          };
        }
        
        if (sellerProfile.Pancard || sellerProfile.pancard) {
          sellerExtras.pancard = {
            ...(sellerProfile.Pancard || sellerProfile.pancard),
            downloadUrl: `/admin/users/${userId}/documents/pan`
          };
        }
      }
    }

    // Render view
    return res.render('admin/user-details', {
      user: req.user,
      currentPage: 'all-users',
      userProfile: user,
      sellerProfile,
      sellerExtras,
      userProjects,
      userBids,
      userContracts,
      moment: require('moment')
    });
  } catch (error) {
    console.error('Get user details error:', error);
    req.flash('error', 'Error loading user details');
    return res.redirect('/admin/all-users');
  }
};

exports.toggleUserStatus = async (req, res) => {
    try {
        const { userId } = req.params;

        const user = await User.findById(userId);
        if (!user) {
            req.flash('error', 'User not found');
            return res.redirect('/admin/all-users');
        }

        user.isActive = !user.isActive;
        await user.save();

        req.flash('success', `User ${user.isActive ? 'activated' : 'deactivated'} successfully!`);
        res.redirect(`/admin/users/${userId}`);
    } catch (error) {
        console.error('Toggle user status error:', error);
        req.flash('error', 'Error updating user status');
        res.redirect('/admin/all-users');
    }
};

exports.updateUserRole = async (req, res) => {
    try {
        const { userId } = req.params;
        const { role } = req.body;

        const validRoles = ['customer', 'seller', 'admin'];
        if (!validRoles.includes(role)) {
            req.flash('error', 'Invalid role specified');
            return res.redirect('/admin/all-users');
        }

        await User.findByIdAndUpdate(userId, { role });

        req.flash('success', `User role updated to ${role} successfully!`);
        res.redirect(`/admin/users/${userId}`);
    } catch (error) {
        console.error('Update user role error:', error);
        req.flash('error', 'Error updating user role');
        res.redirect('/admin/all-users');
    }
};

exports.getProjectDetails = async (req, res) => {
    try {
        const project = await Project.findById(req.params.id)
            .populate('customer', 'name email phone')
            .populate('bids')
            .populate('selectedBid')
            .populate({
                path: 'selectedBid',
                populate: {
                    path: 'seller',
                    select: 'name companyName email'
                }
            });

        if (!project) {
            req.flash('error', 'Project not found');
            return res.redirect('/admin/all-projects');
        }

        const contract = await Contract.findOne({ project: req.params.id });

        res.render('admin/project-details', {
            user: req.user,
            currentPage: 'all-projects',
            project: project,
            contract: contract,
            moment: require('moment')
        });
    } catch (error) {
        console.error('Get project details error:', error);
        req.flash('error', 'Error loading project details');
        res.redirect('/admin/all-projects');
    }
};

exports.forceCloseBidding = async (req, res) => {
    try {
        const { projectId } = req.params;

        const project = await Project.findById(projectId);
        if (!project) {
            req.flash('error', 'Project not found');
            return res.redirect('/admin/all-projects');
        }

        project.bidSettings.isActive = false;
        project.bidSettings.manualClose = true;
        project.bidSettings.closedAt = new Date();
        await project.save();

        await statusAutomation.processProjectBidClosure(projectId);

        req.flash('success', 'Bidding closed successfully and auto-win processing initiated!');
        res.redirect('/admin/all-projects');
    } catch (error) {
        console.error('Force close bidding error:', error);
        req.flash('error', 'Error closing bidding: ' + error.message);
        res.redirect('/admin/all-projects');
    }
};

// Bid Management
// exports.getAllBids = async (req, res) => {
//     try {
//         const bids = await Bid.find()
//             .populate('project', 'title category')
//             .populate('seller', 'name companyName')
//             .populate('customer', 'name email')
//             .sort({ createdAt: -1 });
//         console.log('Bids fetched:', bids[0].adminVerified);
//         res.render('admin/all-bids', {
//             user: req.user,
//             currentPage: 'all-bids',
//             bids: bids || [],
//             moment: require('moment')
//         });
//     } catch (error) {
//         console.error('Get all bids error:', error);
//         req.flash('error', 'Error loading bids');
//         res.redirect('/admin/dashboard');
//     }
// };

//uttkarsh

exports.getAllBids = async (req, res) => {
  try {
    let {
      search,
      status,
      startDate,
      endDate,
      minAmount,
      maxAmount,
    } = req.query;

    const query = {};

    // STATUS
    if (status && status !== "") {
      query.status = status;
    }

    // DATE RANGE
    if (startDate || endDate) {
      const dateFilter = {};
      if (startDate) dateFilter.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59);
        dateFilter.$lte = end;
      }
      query.createdAt = dateFilter; // add only if not empty
    }

    // AMOUNT RANGE
    const amountFilter = {};
    if (minAmount && !isNaN(minAmount)) {
      amountFilter.$gte = Number(minAmount);
    }
    if (maxAmount && !isNaN(maxAmount)) {
      amountFilter.$lte = Number(maxAmount);
    }
    if (Object.keys(amountFilter).length > 0) {
      query.amount = amountFilter;
    }

    // FETCH BIDS
    let bids = await Bid.find(query)
      .populate("project", "title category")
      .populate("seller", "name companyName")
      .populate("customer", "name email")
      .sort({ createdAt: -1 });

    // SEARCH FILTER (only applied if search exists)
    if (search && search.trim() !== "") {
      const term = search.trim().toLowerCase();

      bids = bids.filter((bid) => {
        return (
          bid.project?.title?.toLowerCase().includes(term) ||
          bid.seller?.name?.toLowerCase().includes(term) ||
          bid.seller?.companyName?.toLowerCase().includes(term)
        );
      });
    }

    // RENDER PAGE
    res.render("admin/all-bids", {
      user: req.user,
      currentPage: "bids",
      bids,
      moment: require("moment"),
      search,
      status,
      startDate,
      endDate,
      minAmount,
      maxAmount,
    });

  } catch (error) {
    console.error("Get all bids error:", error);
    req.flash("error", "Error loading bids");
    res.redirect("/admin/dashboard");
  }
};










// NEW: Download Customer Certificate
exports.downloadCustomerCertificate = async (req, res) => {
    try {
        const { contractId } = req.params;

        const contract = await Contract.findById(contractId);
        if (!contract) {
            req.flash('error', 'Contract not found');
            return res.redirect('/admin/pending-contracts');
        }

        if (contract.customerCertificate && contract.customerCertificate.url) {
            console.log('📥 Downloading customer certificate:', contract.customerCertificate.url);
            res.redirect(contract.customerCertificate.url);
        } else {
            req.flash('error', 'Customer certificate not available');
            res.redirect('/admin/pending-contracts');
        }
    } catch (error) {
        console.error('❌ Download customer certificate error:', error);
        req.flash('error', 'Error downloading customer certificate');
        res.redirect('/admin/pending-contracts');
    }
};

// NEW: Download Seller Certificate
exports.downloadSellerCertificate = async (req, res) => {
    try {
        const { contractId } = req.params;

        const contract = await Contract.findById(contractId);
        if (!contract) {
            req.flash('error', 'Contract not found');
            return res.redirect('/admin/pending-contracts');
        }

        if (contract.sellerCertificate && contract.sellerCertificate.url) {
            console.log('📥 Downloading seller certificate:', contract.sellerCertificate.url);
            res.redirect(contract.sellerCertificate.url);
        } else {
            req.flash('error', 'Seller certificate not available');
            res.redirect('/admin/pending-contracts');
        }
    } catch (error) {
        console.error('❌ Download seller certificate error:', error);
        req.flash('error', 'Error downloading seller certificate');
        res.redirect('/admin/pending-contracts');
    }
};

// NEW: Download Final Certificate
exports.downloadFinalCertificate = async (req, res) => {
    try {
        const { contractId } = req.params;

        const contract = await Contract.findById(contractId);
        if (!contract) {
            req.flash('error', 'Contract not found');
            return res.redirect('/admin/pending-contracts');
        }

        if (contract.finalCertificate && contract.finalCertificate.url) {
            console.log('📥 Downloading final certificate:', contract.finalCertificate.url);
            res.redirect(contract.finalCertificate.url);
        } else {
            req.flash('error', 'Final certificate not available');
            res.redirect('/admin/pending-contracts');
        }
    } catch (error) {
        console.error('❌ Download final certificate error:', error);
        req.flash('error', 'Error downloading final certificate');
        res.redirect('/admin/pending-contracts');
    }
};












// // NEW: Reject Customer Contract Only
// exports.rejectCustomerContract = async (req, res) => {
//     try {
//         const { contractId } = req.params;
//         const { rejectionReason, deadlineHours } = req.body;

//         console.log('🔄 Rejecting customer contract:', contractId);

//         const contract = await Contract.findById(contractId)
//             .populate('project')
//             .populate('customer')
//             .populate('seller');

//         if (!contract) {
//             req.flash('error', 'Contract not found');
//             return res.redirect('/admin/pending-contracts');
//         }

//         // Reject only customer contract
//         await contract.rejectContract(
//             req.user._id, 
//             rejectionReason, 
//             'customer', 
//             parseInt(deadlineHours) || 48
//         );

//         // Create rejection notice for customer
//         const Notice = require('../models/Notice');
//         await Notice.create({
//             title: `Contract Requires Correction - ${contract.project.title}`,
//             content: `Your contract requires corrections. Reason: ${rejectionReason}. Please upload corrected contract within ${deadlineHours || 48} hours.`,
//             targetAudience: 'customer',
//             specificUser: contract.customer._id,
//             noticeType: 'error',
//             isActive: true,
//             startDate: new Date(),
//             endDate: contract.currentRejection.deadline,
//         });

//         req.flash('success', `Customer contract rejected successfully. Customer has ${deadlineHours || 48} hours to correct.`);
//         res.redirect('/admin/pending-contracts');
//     } catch (error) {
//         console.error('❌ Reject customer contract error:', error);
//         req.flash('error', 'Error rejecting customer contract: ' + error.message);
//         res.redirect('/admin/pending-contracts');
//     }
// };

// // NEW: Reject Seller Contract Only
// exports.rejectSellerContract = async (req, res) => {
//     try {
//         const { contractId } = req.params;
//         const { rejectionReason, deadlineHours } = req.body;

//         console.log('🔄 Rejecting seller contract:', contractId);

//         const contract = await Contract.findById(contractId)
//             .populate('project')
//             .populate('customer')
//             .populate('seller');

//         if (!contract) {
//             req.flash('error', 'Contract not found');
//             return res.redirect('/admin/pending-contracts');
//         }

//         // Reject only seller contract
//         await contract.rejectContract(
//             req.user._id, 
//             rejectionReason, 
//             'seller', 
//             parseInt(deadlineHours) || 48
//         );

//         // Create rejection notice for seller
//         const Notice = require('../models/Notice');
//         await Notice.create({
//             title: `Contract Requires Correction - ${contract.project.title}`,
//             content: `Your contract requires corrections. Reason: ${rejectionReason}. Please upload corrected contract within ${deadlineHours || 48} hours.`,
//             targetAudience: 'seller',
//             specificUser: contract.seller._id,
//             noticeType: 'error',
//             isActive: true,
//             startDate: new Date(),
//             endDate: contract.currentRejection.deadline,
//         });

//         req.flash('success', `Seller contract rejected successfully. Seller has ${deadlineHours || 48} hours to correct.`);
//         res.redirect('/admin/pending-contracts');
//     } catch (error) {
//         console.error('❌ Reject seller contract error:', error);
//         req.flash('error', 'Error rejecting seller contract: ' + error.message);
//         res.redirect('/admin/pending-contracts');
//     }
// };


// Reject Customer Contract
exports.rejectCustomerContract = async (req, res) => {
  try {
    const { contractId } = req.params;
    const { rejectionReason, deadlineHours } = req.body;

    const hours = parseInt(deadlineHours, 10) || 48;
    console.log("🔄 Rejecting customer contract:", contractId, "hours:", hours);

    const contract = await Contract.findById(contractId)
      .populate("project")
      .populate("customer")
      .populate("seller");

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/admin/pending-contracts");
    }

    // Reject only customer
    await contract.rejectContract(
      req.user._id,
      rejectionReason,
      "customer",
      hours
    );

    // Use deadline from model if set
    const deadline =
      contract.currentRejection?.deadline ||
      new Date(Date.now() + hours * 60 * 60 * 1000);

    const customer = contract.customer;
    const customerEmail = customer?.email || null;

    // ✅ Create notice for customer (schema-correct)
    await Notice.create({
      title: `Contract Requires Correction - ${contract.project.title}`,
      content: `Your contract requires corrections. Reason: ${
        rejectionReason || "No detailed reason provided."
      }. Please upload corrected contract within ${hours} hours.`,
      targetAudience: ["customer"],
      specificUser: customer?._id || null,
      specificEmail: customerEmail ? customerEmail.toLowerCase() : null,
      type: "warning",
      priority: "high",
      isActive: true,
      startDate: new Date(),
      endDate: deadline,
      createdBy: req.user._id,
    });

    // ✉️ Email to customer
    if (customerEmail) {
      await EmailService.sendCustomerContractRejected(
        customerEmail,
        contract.project.title,
        rejectionReason,
        hours
      );
    }

    req.flash(
      "success",
      `Customer contract rejected successfully. Customer has ${hours} hours to correct.`
    );
    res.redirect("/admin/pending-contracts");
  } catch (error) {
    console.error("❌ Reject customer contract error:", error);
    req.flash("error", "Error rejecting customer contract: " + error.message);
    res.redirect("/admin/pending-contracts");
  }
};

// Reject Seller Contract
exports.rejectSellerContract = async (req, res) => {
  try {
    const { contractId } = req.params;
    const { rejectionReason, deadlineHours } = req.body;

    const hours = parseInt(deadlineHours, 10) || 48;
    console.log("🔄 Rejecting seller contract:", contractId, "hours:", hours);

    const contract = await Contract.findById(contractId)
      .populate("project")
      .populate("customer")
      .populate("seller");

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/admin/pending-contracts");
    }

    // Reject only seller
    await contract.rejectContract(
      req.user._id,
      rejectionReason,
      "seller",
      hours
    );

    const deadline =
      contract.currentRejection?.deadline ||
      new Date(Date.now() + hours * 60 * 60 * 1000);

    const seller = contract.seller;
    const sellerEmail = seller?.email || null;

    // ✅ Create notice for seller (schema-correct)
    await Notice.create({
      title: `Contract Requires Correction - ${contract.project.title}`,
      content: `Your contract requires corrections. Reason: ${
        rejectionReason || "No detailed reason provided."
      }. Please upload corrected contract within ${hours} hours.`,
      targetAudience: ["seller"],
      specificUser: seller?._id || null,
      specificEmail: sellerEmail ? sellerEmail.toLowerCase() : null,
      type: "warning",
      priority: "high",
      isActive: true,
      startDate: new Date(),
      endDate: deadline,
      createdBy: req.user._id,
    });

    // ✉️ Email to seller
    if (sellerEmail) {
      await EmailService.sendSellerContractRejected(
        sellerEmail,
        contract.project.title,
        rejectionReason,
        hours
      );
    }

    req.flash(
      "success",
      `Seller contract rejected successfully. Seller has ${hours} hours to correct.`
    );
    res.redirect("/admin/pending-contracts");
  } catch (error) {
    console.error("❌ Reject seller contract error:", error);
    req.flash("error", "Error rejecting seller contract: " + error.message);
    res.redirect("/admin/pending-contracts");
  }
};





// NEW: Enhanced contract rejection with remarks and deadlines
exports.rejectContractWithRemarks = async (req, res) => {
  try {
    const { contractId } = req.params;
    const { rejectionReason, partyRequired, deadlineHours } = req.body;

    const contract = await Contract.findById(contractId)
      .populate('project')
      .populate('customer')
      .populate('seller');

    if (!contract) {
      req.flash('error', 'Contract not found');
      return res.redirect('/admin/pending-contracts');
    }

    // Reject contract with specific party requirements and deadline
    await contract.rejectContract(
      req.user._id, 
      rejectionReason, 
      partyRequired, 
      parseInt(deadlineHours) || 48
    );

    // Create rejection notices
    const Notice = require('../models/Notice');
    
    if (partyRequired === 'customer' || partyRequired === 'both') {
      await Notice.create({
        title: `Contract Requires Correction - ${contract.project.title}`,
        content: `Your contract requires corrections. Reason: ${rejectionReason}. Please upload corrected contract within ${deadlineHours || 48} hours.`,
        targetAudience: 'customer',
        specificUser: contract.customer._id,
        noticeType: 'error',
        isActive: true,
        startDate: new Date(),
        endDate: contract.currentRejection.deadline,
      });
    }

    if (partyRequired === 'seller' || partyRequired === 'both') {
      await Notice.create({
        title: `Contract Requires Correction - ${contract.project.title}`,
        content: `Your contract requires corrections. Reason: ${rejectionReason}. Please upload corrected contract within ${deadlineHours || 48} hours.`,
        targetAudience: 'seller',
        specificUser: contract.seller._id,
        noticeType: 'error',
        isActive: true,
        startDate: new Date(),
        endDate: contract.currentRejection.deadline,
      });
    }

    req.flash('success', `Contract rejected successfully. ${partyRequired} has ${deadlineHours || 48} hours to correct.`);
    res.redirect('/admin/pending-contracts');
  } catch (error) {
    console.error('Reject contract with remarks error:', error);
    req.flash('error', 'Error rejecting contract: ' + error.message);
    res.redirect('/admin/pending-contracts');
  }
};





// Enhanced Approve Contract with PDF Generation + Notices + Email
exports.approveContract = async (req, res) => {
  try {
    const { contractId } = req.params;
    const { adminNotes } = req.body;

    console.log("🔄 Approving contract:", contractId);

    // Find contract with all related data
    const contract = await Contract.findById(contractId)
      .populate("project")
      .populate("bid")
      .populate("customer")
      .populate("seller");

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/admin/pending-contracts");
    }

    // Verify both parties have uploaded signed contracts
    if (!contract.customerSignedContract || !contract.customerSignedContract.url) {
      req.flash("error", "Customer has not uploaded signed contract");
      return res.redirect("/admin/pending-contracts");
    }

    if (!contract.sellerSignedContract || !contract.sellerSignedContract.url) {
      req.flash("error", "Seller has not uploaded signed contract");
      return res.redirect("/admin/pending-contracts");
    }

    console.log("📜 Generating completion certificate...");

    const PDFGenerator = require("../services/pdfGenerator");
    const certificate = await PDFGenerator.generateCertificate(
      contract.bid,
      contract.project,
      contract.customer,
      contract.seller
    );

    console.log("✅ Certificate generated:", !!certificate);

    // Update contract with approval and certificate
    contract.status = "completed";
    contract.adminApproved = true;
    contract.adminApprovedAt = new Date();
    contract.adminApprovedBy = req.user._id;
    contract.adminNotes = adminNotes || contract.adminNotes;

    if (certificate) {
      contract.finalCertificate = {
        public_id: certificate.public_id,
        url: certificate.secure_url,
        filename: `completion_certificate_${contract._id}.pdf`,
        bytes: certificate.bytes,
        generatedAt: new Date(),
      };
    }

    contract.updatedAt = new Date();
    await contract.save();
    console.log("✅ Contract approved:", contract._id);

    // Update bid status with certificate
    if (contract.bid) {
      const bid = await Bid.findById(contract.bid._id);
      if (bid) {
        bid.status = "completed";
        bid.adminVerified = true;
        bid.certificateGenerated = !!certificate;
        bid.certificateUrl = certificate?.secure_url || bid.certificateUrl;
        bid.certificatePublicId = certificate?.public_id || bid.certificatePublicId;
        bid.certificateGeneratedAt = new Date();
        bid.updatedAt = new Date();
        await bid.save();
        console.log("✅ Bid updated:", bid._id);
      }
    }

    // Update project status
    if (contract.project) {
      const project = await Project.findById(contract.project._id);
      if (project) {
        project.status = "completed";
        project.completedAt = new Date();
        project.updatedAt = new Date();
        await project.save();
        console.log("✅ Project completed:", project._id);
      }
    }

    // ─── Notices for both parties (schema-correct) ─────────────────
    const customer = contract.customer;
    const seller = contract.seller;
    const customerEmail = customer?.email || null;
    const sellerEmail = seller?.email || null;

    const baseContentCustomer = `Your contract has been approved by admin and the project is now completed.${
      adminNotes ? ` Admin Notes: ${adminNotes}` : ""
    }`;

    const baseContentSeller = `Your contract has been approved by admin and the project is now completed.${
      adminNotes ? ` Admin Notes: ${adminNotes}` : ""
    }`;

    await Notice.create({
      title: `Contract Approved - ${contract.project.title}`,
      content: baseContentCustomer,
      targetAudience: "customer",
      specificUser: customer?._id || null,
      specificEmail: customerEmail ? customerEmail.toLowerCase() : null,
      type: "success",
      priority: "high",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: req.user._id,
    });

    await Notice.create({
      title: `Contract Approved - ${contract.project.title}`,
      content: baseContentSeller,
      targetAudience: "seller",
      specificUser: seller?._id || null,
      specificEmail: sellerEmail ? sellerEmail.toLowerCase() : null,
      type: "success",
      priority: "high",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: req.user._id,
    });

    // ✉️ Email both parties about approval + certificate
    await EmailService.sendContractApprovedNotification (
      customerEmail,
      sellerEmail,
      contract.project.title,
      certificate?.secure_url || null
    );

    req.flash(
      "success",
      "Contract approved successfully! Completion certificate generated."
    );
    res.redirect("/admin/pending-contracts");
  } catch (error) {
    console.error("❌ Approve contract error:", error);
    req.flash("error", "Error approving contract: " + error.message);
    res.redirect("/admin/pending-contracts");
  }
};

// Enhanced Reject Contract with detailed feedback
exports.rejectContract = async (req, res) => {
    try {
        const { contractId } = req.params;
        const { rejectionReason, correctiveAction } = req.body;

        console.log('Rejecting contract:', contractId);

        const contract = await Contract.findById(contractId)
            .populate('project')
            .populate('customer')
            .populate('seller');

        if (!contract) {
            req.flash('error', 'Contract not found');
            return res.redirect('/admin/pending-contracts');
        }

        // Update contract status
        contract.status = 'rejected';
        contract.rejectionReason = rejectionReason;
        contract.adminApproved = false;
        contract.updatedAt = new Date();
        await contract.save();

        console.log('✅ Contract rejected:', contract._id);

        // Create rejection notices for both parties with corrective actions
        const Notice = require('../models/Notice');

        await Notice.create({
            title: `Contract Requires Correction - ${contract.project.title}`,
            content: `Your contract requires corrections before approval. Reason: ${rejectionReason}${correctiveAction ? ` Corrective Action: ${correctiveAction}` : ''}`,
            targetAudience: 'customer',
            specificUser: contract.customer._id,
            noticeType: 'error',
            isActive: true,
            startDate: new Date(),
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });

        await Notice.create({
            title: `Contract Requires Correction - ${contract.project.title}`,
            content: `Your contract requires corrections before approval. Reason: ${rejectionReason}${correctiveAction ? ` Corrective Action: ${correctiveAction}` : ''}`,
            targetAudience: 'seller',
            specificUser: contract.seller._id,
            noticeType: 'error',
            isActive: true,
            startDate: new Date(),
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });

        req.flash('success', 'Contract rejected successfully. Both parties notified with correction instructions.');
        res.redirect('/admin/pending-contracts');
    } catch (error) {
        console.error('❌ Reject contract error:', error);
        req.flash('error', 'Error rejecting contract: ' + error.message);
        res.redirect('/admin/pending-contracts');
    }
};
function extractPublicIdFromUrl(url) {
  if (!url || typeof url !== "string") return null;
  try {
    // Find the /upload/ segment
    const idx = url.indexOf("/upload/");
    if (idx === -1) return null;

    // Get everything after /upload/
    let afterUpload = url.substring(idx + "/upload/".length);

    // Remove query string
    const qIdx = afterUpload.indexOf("?");
    if (qIdx !== -1) afterUpload = afterUpload.substring(0, qIdx);

    // Remove leading vNNNN/ if present
    afterUpload = afterUpload.replace(/^v\d+\//, "");

    // Strip extension from last segment
    const parts = afterUpload.split("/");
    const last = parts.pop();
    const lastWithoutExt = last.replace(/\.[^.]+$/, "");
    parts.push(lastWithoutExt);

    const publicId = parts.join("/");
    return publicId.trim() || null;
  } catch (err) {
    console.error("extractPublicIdFromUrl error:", err);
    return null;
  }
}
// ADMIN: download seller's signed contract (sellerSignedContract)
exports.downloadSellerContract = async (req, res) => {
  try {
    const { contractId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(contractId)) {
      req.flash("error", "Invalid contract ID");
      return res.redirect("/admin/pending-contracts");
    }

    const contract = await Contract.findById(contractId);
    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/admin/pending-contracts");
    }

    const file = contract.sellerSignedContract;
    if (!file) {
      req.flash("error", "Seller contract file not available");
      return res.redirect("/admin/pending-contracts");
    }

    // 1️⃣ Determine public_id
    let publicId = file.public_id || file.publicId || null;
    if (!publicId && file.url) {
      publicId = extractPublicIdFromUrl(file.url);
      console.log("[ADMIN] Extracted seller public_id from URL:", publicId);
    }

    // Fallback: redirect straight to stored URL if we still can’t get publicId
    if (!publicId) {
      console.warn("[ADMIN] No seller public_id; redirecting to stored URL.");
      if (file.url) return res.redirect(file.url);
      req.flash("error", "No downloadable seller contract available");
      return res.redirect("/admin/pending-contracts");
    }

    // 2️⃣ Detect resource_type (raw vs image) via Cloudinary API (same as seller controller)
    let resourceType = "raw";
    let resourceInfo = null;

    try {
      resourceInfo = await cloudinary.api.resource(publicId, {
        resource_type: "raw",
      });
      resourceType = "raw";
    } catch (errRaw) {
      try {
        resourceInfo = await cloudinary.api.resource(publicId, {
          resource_type: "image",
        });
        resourceType = "image";
      } catch (errImage) {
        console.error(
          "[ADMIN] Cloudinary seller resource not found under raw or image for publicId:",
          publicId,
          errRaw && errRaw.message,
          errImage && errImage.message
        );
        if (file.url) return res.redirect(file.url);
        req.flash("error", "Seller contract asset not found in cloud storage");
        return res.redirect("/admin/pending-contracts");
      }
    }

    // 3️⃣ Decide format
    const format =
      file.format ||
      (resourceInfo && resourceInfo.format) ||
      (path.extname((file.url || "").split("?")[0]).slice(1) || "pdf");

    // 4️⃣ Build signed private download URL (same options as working seller download)
    let signedUrl;
    try {
      signedUrl = cloudinary.utils.private_download_url(publicId, format, {
        resource_type: resourceType,
        type: "upload", // IMPORTANT: same as your working seller controller
        attachment: true,
      });
    } catch (err) {
      console.error("[ADMIN] Error generating seller private_download_url:", err);
      if (file.url) return res.redirect(file.url);
      req.flash("error", "Unable to generate seller signed download URL");
      return res.redirect("/admin/pending-contracts");
    }

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="seller_contract_${contractId}.${format}"`
    );
    return res.redirect(signedUrl);
  } catch (error) {
    console.error("[ADMIN] Seller contract DOWNLOAD ERROR:", error);
    req.flash(
      "error",
      "Download failed: " + (error.message || error.toString())
    );
    return res.redirect("/admin/pending-contracts");
  }
};

// ADMIN: download customer's signed contract (customerSignedContract)
exports.downloadCustomerContract = async (req, res) => {
  try {
    const { contractId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(contractId)) {
      req.flash("error", "Invalid contract ID");
      return res.redirect("/admin/pending-contracts");
    }

    const contract = await Contract.findById(contractId);
    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/admin/pending-contracts");
    }

    const file = contract.customerSignedContract;
    if (!file) {
      req.flash("error", "Customer contract file not available");
      return res.redirect("/admin/pending-contracts");
    }

    // 1️⃣ Determine public_id
    let publicId = file.public_id || file.publicId || null;
    if (!publicId && file.url) {
      publicId = extractPublicIdFromUrl(file.url);
      console.log("[ADMIN] Extracted customer public_id from URL:", publicId);
    }

    if (!publicId) {
      console.warn("[ADMIN] No customer public_id; redirecting to stored URL.");
      if (file.url) return res.redirect(file.url);
      req.flash("error", "No downloadable customer contract available");
      return res.redirect("/admin/pending-contracts");
    }

    // 2️⃣ Detect resource_type just like seller/customer controller in seller side
    let resourceType = "raw";
    let resourceInfo = null;

    try {
      resourceInfo = await cloudinary.api.resource(publicId, {
        resource_type: "raw",
      });
      resourceType = "raw";
    } catch (errRaw) {
      try {
        resourceInfo = await cloudinary.api.resource(publicId, {
          resource_type: "image",
        });
        resourceType = "image";
      } catch (errImage) {
        console.error(
          "[ADMIN] Cloudinary customer resource not found under raw or image for publicId:",
          publicId,
          errRaw && errRaw.message,
          errImage && errImage.message
        );
        if (file.url) return res.redirect(file.url);
        req.flash("error", "Customer contract asset not found in cloud storage");
        return res.redirect("/admin/pending-contracts");
      }
    }

    // 3️⃣ Decide format
    const format =
      file.format ||
      (resourceInfo && resourceInfo.format) ||
      (path.extname((file.url || "").split("?")[0]).slice(1) || "pdf");

    // 4️⃣ Build signed private download URL (same options as your working seller-side downloadCustomerContract)
    let signedUrl;
    try {
      signedUrl = cloudinary.utils.private_download_url(publicId, format, {
        resource_type: resourceType,
        type: "upload",
        attachment: true,
      });
    } catch (err) {
      console.error("[ADMIN] Error generating customer private_download_url:", err);
      if (file.url) return res.redirect(file.url);
      req.flash("error", "Unable to generate customer signed download URL");
      return res.redirect("/admin/pending-contracts");
    }

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="customer_contract_${contractId}.${format}"`
    );
    return res.redirect(signedUrl);
  } catch (error) {
    console.error("[ADMIN] Customer contract DOWNLOAD ERROR:", error);
    req.flash(
      "error",
      "Download failed: " + (error.message || error.toString())
    );
    return res.redirect("/admin/pending-contracts");
  }
};


// exports.downloadCustomerContract = async (req, res) => {
//     try {
//         const { contractId } = req.params;

//         const contract = await Contract.findById(contractId);
//         if (!contract || !contract.customerSignedContract?.url) {
//             req.flash('error', 'Customer contract not available');
//             return res.redirect('/admin/pending-contracts');
//         }

//         console.log('📥 Downloading customer contract:', contract.customerSignedContract.url);
//         res.redirect(contract.customerSignedContract.url);
//     } catch (error) {
//         console.error('❌ Download customer contract error:', error);
//         req.flash('error', 'Error downloading customer contract');
//         res.redirect('/admin/pending-contracts');
//     }
// };
// Safely extract Cloudinary public_id from URL if not stored
function extractPublicIdFromCloudinaryUrl(url) {
  if (!url || typeof url !== "string") return null;

  const uploadIndex = url.indexOf("/upload/");
  if (uploadIndex === -1) return null;

  // everything after /upload/
  let afterUpload = url.substring(uploadIndex + "/upload/".length);

  // strip query params
  const qIndex = afterUpload.indexOf("?");
  if (qIndex !== -1) afterUpload = afterUpload.substring(0, qIndex);

  // strip version prefix v123/
  afterUpload = afterUpload.replace(/^v\d+\//, "");

  // strip extension from last dot
  const dotIndex = afterUpload.lastIndexOf(".");
  const publicId = dotIndex === -1 ? afterUpload : afterUpload.substring(0, dotIndex);

  return publicId.trim() || null;
}

// Detect resource_type from URL path
function detectResourceTypeFromUrl(url) {
  if (!url || typeof url !== "string") return "raw";
  if (url.includes("/image/upload/")) return "image";
  if (url.includes("/video/upload/")) return "video";
  if (url.includes("/raw/upload/")) return "raw";
  return "raw"; // safe default for docs
}

// Detect file extension from filename or URL
function detectExtension(fileData) {
  // 1) Try filename stored in DB
  if (fileData?.filename) {
    const ext = path.extname(fileData.filename).slice(1);
    if (ext) return ext.toLowerCase();
  }

  // 2) Try originalName / original_name
  if (fileData?.originalName || fileData?.original_name) {
    const orig = fileData.originalName || fileData.original_name;
    const ext = path.extname(orig).slice(1);
    if (ext) return ext.toLowerCase();
  }

  // 3) Try from URL
  if (fileData?.url) {
    let cleanUrl = fileData.url.split("?")[0];
    const ext = path.extname(cleanUrl).slice(1);
    if (ext) return ext.toLowerCase();
  }

  return "pdf"; // fallback
}

function extToContentType(ext) {
  switch (ext) {
    case "pdf":
      return "application/pdf";
    case "doc":
      return "application/msword";
    case "docx":
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    default:
      return "application/octet-stream";
  }
}

exports.getPendingContracts = async (req, res) => {
    try {
        console.log('🔄 Loading pending contracts...');
        
        // Get all contracts that need admin attention
        const pendingContracts = await Contract.find({
            status: { $in: ['pending-admin', 'correcting'] }
        })
            .populate('project', 'title category featuredImage biddingRounds adminStatus')
            .populate('customer', 'name email phone')
            .populate('seller', 'name companyName email')
            .populate('bid', 'amount proposal')
            .populate('adminApprovedBy', 'name') // FIXED: Changed from approvedBy to adminApprovedBy
            .sort({ updatedAt: -1 });

        console.log(`📋 Found ${pendingContracts.length} pending contracts`);

        // Calculate dynamic status for each contract and overall statistics
        let readyCount = 0;
        let waitingCount = 0;
        let correctingCount = 0;
        let autoCount = 0;

        const contractsWithStatus = pendingContracts.map(contract => {
            // Determine the dynamic status for filtering
            let filterStatus = '';
            
            if (contract.status === 'correcting') {
                filterStatus = 'correcting';
                correctingCount++;
            } else if (contract.customerSignedContract && contract.customerSignedContract.url &&
                contract.sellerSignedContract && contract.sellerSignedContract.url) {
                filterStatus = 'ready';
                readyCount++;
            } else {
                filterStatus = 'waiting';
                waitingCount++;
            }

            // Check if it's a round 3 winner for auto-generated count
            if (contract.project.biddingRounds?.currentRound === 3) {
                autoCount++;
            }

            // Return contract with additional computed properties
            return {
                ...contract.toObject(),
                filterStatus: filterStatus,
                isReadyForApproval: filterStatus === 'ready',
                isWaitingDocuments: filterStatus === 'waiting',
                isNeedsCorrection: filterStatus === 'correcting'
            };
        });

        const stats = {
            totalPending: pendingContracts.length,
            readyForApproval: readyCount,
            waitingDocuments: waitingCount,
            needsCorrection: correctingCount,
            autoGenerated: autoCount,
            totalApproved: await Contract.countDocuments({ status: 'completed' }),
            totalRejected: await Contract.countDocuments({ status: 'rejected' }),
            totalContracts: await Contract.countDocuments()
        };

        console.log('✅ Pending contracts loaded successfully');
        
        res.render('admin/pending-contracts', {
            user: req.user,
            currentPage: 'pending-contracts',
            contracts: contractsWithStatus,
            stats: stats,
            moment: require('moment')
        });
    } catch (error) {
        console.error('❌ Get pending contracts error:', error);
        req.flash('error', 'Error loading pending contracts: ' + error.message);
        res.redirect('/admin/dashboard');
    }
};

// FIXED: Enhanced contract details with correct field names
exports.getContractDetails = async (req, res) => {
    try {
        const { contractId } = req.params;
        
        console.log('🔍 Loading contract details for:', contractId);

        // Validate contract ID
        if (!contractId || contractId === 'undefined' || contractId === 'null') {
            console.error('❌ Invalid contract ID:', contractId);
            req.flash('error', 'Invalid contract ID');
            return res.redirect('/admin/pending-contracts');
        }

        // Check if it's a valid MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(contractId)) {
            console.error('❌ Invalid contract ID format:', contractId);
            req.flash('error', 'Invalid contract ID format');
            return res.redirect('/admin/pending-contracts');
        }

        const contract = await Contract.findById(contractId)
            .populate('project', 'title description category timeline location biddingRounds adminStatus')
            .populate('customer', 'name email phone address')
            .populate('seller', 'name companyName email phone taxId')
            .populate('bid', 'amount proposal timeline')
            .populate('adminApprovedBy', 'name email') // FIXED: Changed from approvedBy to adminApprovedBy
            .populate('rejectionHistory.rejectedBy', 'name email');

        if (!contract) {
            console.error('❌ Contract not found with ID:', contractId);
            req.flash('error', 'Contract not found');
            return res.redirect('/admin/pending-contracts');
        }

        console.log('✅ Contract details loaded successfully:', contract._id);

        // Add computed properties for the view
        const contractWithComputed = {
            ...contract.toObject(),
            filterStatus: contract.status === 'correcting' ? 'correcting' : 
                         (contract.customerSignedContract && contract.sellerSignedContract ? 'ready' : 'waiting'),
            isReadyForApproval: contract.customerSignedContract && contract.sellerSignedContract,
            isWaitingDocuments: !contract.customerSignedContract || !contract.sellerSignedContract,
            isNeedsCorrection: contract.status === 'correcting'
        };

        res.render('admin/contract-details', {
            user: req.user,
            currentPage: 'pending-contracts',
            contract: contractWithComputed,
            moment: require('moment')
        });
    } catch (error) {
        console.error('❌ Get contract details error:', error);
        req.flash('error', 'Error loading contract details: ' + error.message);
        res.redirect('/admin/pending-contracts');
    }
};
// Download Seller Contract
// exports.downloadSellerContract = async (req, res) => {
//     try {
//         const { contractId } = req.params;

//         const contract = await Contract.findById(contractId);
//         if (!contract || !contract.sellerSignedContract?.url) {
//             req.flash('error', 'Seller contract not available');
//             return res.redirect('/admin/pending-contracts');
//         }

//         console.log('📥 Downloading seller contract:', contract.sellerSignedContract.url);
//         res.redirect(contract.sellerSignedContract.url);
//     } catch (error) {
//         console.error('❌ Download seller contract error:', error);
//         req.flash('error', 'Error downloading seller contract');
//         res.redirect('/admin/pending-contracts');
//     }
// };




// Download Contract Template
// exports.downloadContractTemplate = async (req, res) => {
//     try {
//         const { contractId, party } = req.params;

//         const contract = await Contract.findById(contractId);
//         if (!contract) {
//             req.flash('error', 'Contract not found');
//             return res.redirect('/admin/pending-contracts');
//         }

//         let templateUrl = null;
//         if (party === 'customer' && contract.customerTemplate?.url) {
//             templateUrl = contract.customerTemplate.url;
//         } else if (party === 'seller' && contract.sellerTemplate?.url) {
//             templateUrl = contract.sellerTemplate.url;
//         }

//         if (!templateUrl) {
//             req.flash('error', 'Contract template not available');
//             return res.redirect('/admin/pending-contracts');
//         }

//         console.log('📥 Downloading contract template:', templateUrl);
//         res.redirect(templateUrl);
//     } catch (error) {
//         console.error('❌ Download contract template error:', error);
//         req.flash('error', 'Error downloading contract template');
//         res.redirect('/admin/pending-contracts');
//     }
// };

//uttkarsh
exports.downloadContractTemplate = async (req, res) => {
  try {
    const { contractId, party } = req.params;
    const normalizedParty = (party || "").toLowerCase();

    // 1️⃣ Validate party
    if (!["customer", "seller"].includes(normalizedParty)) {
      req.flash("error", "Invalid contract party");
      return res.redirect("/admin/pending-contracts");
    }

    // 2️⃣ Validate contractId
    if (!mongoose.Types.ObjectId.isValid(contractId)) {
      console.error("❌ Invalid contractId format:", contractId);
      req.flash("error", "Invalid contract ID format");
      return res.redirect("/admin/pending-contracts");
    }

    // 3️⃣ Fetch contract
    const contract = await Contract.findById(contractId)
      .populate("bid project");

    if (!contract) {
      req.flash("error", "Contract not found");
      return res.redirect("/admin/pending-contracts");
    }

    // 4️⃣ Pick correct template (customer / seller)
    const template =
      normalizedParty === "customer"
        ? contract.customerTemplate
        : contract.sellerTemplate;

    if (!template) {
      console.error("❌ Template object missing on contract");
      req.flash("error", "Contract template not available yet");
      return res.redirect("/admin/pending-contracts");
    }

    const fileUrl = template.url || template.secure_url;
    if (!fileUrl) {
      console.error("❌ Template URL missing:", template);
      req.flash("error", "Contract template not available yet");
      return res.redirect("/admin/pending-contracts");
    }

    console.log(`🔗 ${normalizedParty} template URL:`, fileUrl);

    // 5️⃣ Try to get public_id directly from DB
    let publicId = template.public_id || null;
    let format = template.format || "pdf";
    const resourceType = template.resource_type || "raw";

    // 6️⃣ If no public_id stored, try to extract from URL
    if (!publicId) {
      try {
        // Remove query params if any
        const urlWithoutQuery = fileUrl.split("?")[0];

        // Try both /upload/ and /authenticated/ (Cloudinary types)
        let pathPart = null;

        if (urlWithoutQuery.includes("/upload/")) {
          pathPart = urlWithoutQuery.split("/upload/")[1];
        } else if (urlWithoutQuery.includes("/authenticated/")) {
          pathPart = urlWithoutQuery.split("/authenticated/")[1];
        }

        if (pathPart) {
          const lastDot = pathPart.lastIndexOf(".");
          if (lastDot !== -1) {
            publicId = pathPart.substring(0, lastDot); // everything before extension
            const ext = pathPart.substring(lastDot + 1);
            if (!template.format) {
              format = ext || "pdf";
            }
          } else {
            publicId = pathPart; // no extension
          }
        }
      } catch (e) {
        console.warn("⚠️ Failed to parse public_id from URL:", e);
      }
    }

    // 7️⃣ If still no publicId, last resort: just redirect to URL
    if (!publicId) {
      console.warn(
        "⚠️ Could not derive public_id. Falling back to direct redirect.",
        fileUrl
      );
      return res.redirect(fileUrl);
    }

    console.log("📂 Using publicId for template:", publicId, "format:", format);

    // 8️⃣ Generate signed Cloudinary URL
    const signedUrl = cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType, // 'raw' for PDFs/docs
      type: "authenticated",       // matches your seller code
      attachment: true,           // force browser download
    });

    console.log("✅ Signed Cloudinary template URL:", signedUrl);

    // 9️⃣ Optional: suggest filename
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${normalizedParty}_contract_template_${contractId}.${format}"`
    );

    return res.redirect(signedUrl);
  } catch (error) {
    console.error("❌ Download contract template (admin) error:", error);
    req.flash(
      "error",
      "Error downloading contract template: " + (error.message || "Unknown error")
    );
    return res.redirect("/admin/pending-contracts");
  }
};





// Fix the bulkApproveContracts method
exports.bulkApproveContracts = async (req, res) => {
    try {
        const pendingContracts = await Contract.find({ status: 'pending-admin' })
            .populate('project')
            .populate('bid')
            .populate('customer')
            .populate('seller');

        if (pendingContracts.length === 0) {
            req.flash('info', 'No pending contracts to approve');
            return res.redirect('/admin/pending-contracts');
        }

        const PDFGenerator = require('../services/pdfGenerator');
        let approvedCount = 0;
        let skippedCount = 0;

        for (const contract of pendingContracts) {
            try {
                // Validate both parties have uploaded signed contracts
                if (!contract.customerSignedContract?.url || !contract.sellerSignedContract?.url) {
                    console.log(`⏭️ Skipping contract ${contract._id} - missing signed contracts`);
                    skippedCount++;
                    continue;
                }

                console.log(`🔄 Processing contract: ${contract._id}`);

                // Generate completion certificate
                const certificate = await PDFGenerator.generateCertificate(
                    contract.bid,
                    contract.project,
                    contract.customer,
                    contract.seller
                );

                // Update contract
                contract.status = 'completed';
                contract.adminApproved = true;
                contract.adminApprovedAt = new Date();
                contract.approvedBy = req.user._id;
                contract.finalCertificate = {
                    public_id: certificate.public_id,
                    url: certificate.secure_url,
                    filename: `completion_certificate_${contract._id}.pdf`,
                    bytes: certificate.bytes,
                    generatedAt: new Date()
                };
                contract.updatedAt = new Date();
                await contract.save();

                // Update bid
                if (contract.bid) {
                    await Bid.findByIdAndUpdate(contract.bid._id, {
                        status: 'completed',
                        adminVerified: true,
                        certificateGenerated: true,
                        certificateUrl: certificate.secure_url,
                        certificatePublicId: certificate.public_id,
                        certificateGeneratedAt: new Date(),
                        updatedAt: new Date()
                    });
                }

                // Update project
                if (contract.project) {
                    await Project.findByIdAndUpdate(contract.project._id, {
                        status: 'completed',
                        completedAt: new Date(),
                        updatedAt: new Date()
                    });
                }

                // Create notices
                const Notice = require('../models/Notice');
                await Notice.create([
                    {
                        title: `Contract Approved - ${contract.project.title}`,
                        content: 'Your contract has been approved by admin! Completion certificate is now available for download.',
                        targetAudience: 'customer',
                        specificUser: contract.customer._id,
                        noticeType: 'success',
                        isActive: true,
                        startDate: new Date(),
                        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                    },
                    {
                        title: `Contract Approved - ${contract.project.title}`,
                        content: 'Your contract has been approved by admin! Completion certificate is now available for download.',
                        targetAudience: 'seller',
                        specificUser: contract.seller._id,
                        noticeType: 'success',
                        isActive: true,
                        startDate: new Date(),
                        endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                    }
                ]);

                approvedCount++;
                console.log(`✅ Bulk approved contract: ${contract._id}`);

            } catch (error) {
                console.error(`❌ Error processing contract ${contract._id}:`, error.message);
                skippedCount++;
            }
        }

        if (approvedCount > 0) {
            req.flash('success', `Successfully approved ${approvedCount} contract(s)!${skippedCount > 0 ? ` ${skippedCount} contract(s) skipped due to missing documents.` : ''}`);
        } else {
            req.flash('info', `No contracts could be approved. ${skippedCount} contract(s) skipped due to missing documents.`);
        }

        res.redirect('/admin/pending-contracts');

    } catch (error) {
        console.error('❌ Bulk approve contracts error:', error);
        req.flash('error', 'Error bulk approving contracts: ' + error.message);
        res.redirect('/admin/pending-contracts');
    }
};

// System Management
exports.getSystemStatus = async (req, res) => {
    try {
        const systemStats = await statusAutomation.updateAllProjectStatuses();

        const autoProcessStats = {
            lastRun: new Date(),
            draftedToActive: systemStats.data?.draftedToActive || 0,
            biddingClosed: systemStats.data?.biddingClosed || 0,
            bidsProcessed: systemStats.data?.bidsProcessed || 0,
            contractsCreated: systemStats.data?.contractsCreated || 0
        };

        res.render('admin/system-status', {
            user: req.user,
            currentPage: 'system-status',
            systemStats: autoProcessStats,
            active: 'system-status'
        });
    } catch (error) {
        console.error('Get system status error:', error);
        req.flash('error', 'Error loading system status');
        res.redirect('/admin/dashboard');
    }
};

exports.autoProcessAll = async (req, res) => {
    try {
        const result = await statusAutomation.manualUpdate();

        if (result.success) {
            req.flash('success',
                `Auto-processing completed! Projects activated: ${result.data.draftedToActive}, ` +
                `Bidding closed: ${result.data.biddingClosed}, Bids processed: ${result.data.bidsProcessed}`
            );
        } else {
            req.flash('error', 'Auto-processing failed: ' + result.message);
        }

        res.redirect('/admin/system-status');
    } catch (error) {
        req.flash('error', 'Error during auto-processing: ' + error.message);
        res.redirect('/admin/system-status');
    }
};

// at top of file (if not already)
// const User = require('../models/User'); // likely already required
// const Notice = require('../models/Notice');
// const emailService = require('../services/emailService'); // adjust path

exports.createNotice = async (req, res) => {
  try {
    const { 
      title, 
      content, 
      type, 
      priority, 
      targetAudience, 
      specificEmail,
      startDate,
      endDate 
    } = req.body;

    // Convert targetAudience to array
    let audienceArray = [];
    if (targetAudience) {
      audienceArray = Array.isArray(targetAudience) 
        ? targetAudience 
        : [targetAudience];
    } else {
      audienceArray = ["all"];
    }

    let specificUser = null;
    let targetId = null;

    // If specific email is provided, find the user
    if (specificEmail && specificEmail.trim() !== '') {
      const user = await User.findOne({ 
        email: specificEmail.trim().toLowerCase() 
      });
      
      if (!user) {
        req.flash('error', `User with email "${specificEmail}" not found`);
        return res.redirect('/admin/notices');
      }
      
      specificUser = user._id;
      targetId = user._id;
      
      // If specific user is found, target audience becomes that user's role (for display only)
      if (user.role === 'customer') {
        audienceArray = ['customer'];
      } else if (user.role === 'seller') {
        audienceArray = ['seller'];
      } else if (user.role === 'admin') {
        audienceArray = ['admin'];
      }
    }

    // Parse dates
    const startDateObj = startDate ? new Date(startDate) : new Date();
    const endDateObj = endDate ? new Date(endDate) : null;

    // Validate end date if provided
    if (endDateObj && endDateObj <= startDateObj) {
      req.flash('error', 'End date must be after start date');
      return res.redirect('/admin/notices');
    }

    // Build notice data
    const noticeData = {
      title: title.trim(),
      content: content.trim(),
      type: type || 'info',
      priority: priority || 'medium',
      targetAudience: audienceArray,
      isActive: true,
      startDate: startDateObj,
      endDate: endDateObj,
      createdBy: req.user._id
    };

    // Add user-specific fields if email provided
    if (specificEmail && specificEmail.trim() !== '') {
      noticeData.specificEmail = specificEmail.trim().toLowerCase();
      noticeData.specificUser = specificUser;
      noticeData.targetId = targetId;
    }

    // Create notice in DB first
    const notice = await Notice.create(noticeData);

    // Determine recipients
    let recipientUsers = [];

    if (specificEmail && specificEmail.trim() !== '') {
      // Only the specific user
      const user = await User.findOne({ email: specificEmail.trim().toLowerCase() })
                             .select('email name role')
                             .lean();
      if (user) recipientUsers.push(user);
    } else {
      // No specific email: send to selected audience(s)
      // If audience contains 'all', send to everyone active
      if (audienceArray.includes('all')) {
        recipientUsers = await User.find({ isActive: true }).select('email name role').lean();
      } else {
        // Build query by roles in audienceArray
        const roles = audienceArray.filter(a => ['customer','seller','admin'].includes(a));
        if (roles.length > 0) {
          recipientUsers = await User.find({ role: { $in: roles }, isActive: true })
                                     .select('email name role').lean();
        } else {
          // fallback: none — no recipients
          recipientUsers = [];
        }
      }
    }

    // Prepare email sending (non-blocking batch but we will wait for results to show counts)
    const adminEmailFrom ="bt23ec019@nitmz.ac.in" 

    // Map recipients to email promises
    const emailPromises = recipientUsers.map(u => {
      const recipientEmail = u.email;
      // Use a dedicated email function for notices (see service below)
      return EmailService.sendNoticeEmail(recipientEmail, {
        title: notice.title,
        content: notice.content,
        type: notice.type,
        priority: notice.priority,
        targetAudience: notice.targetAudience,
        specificUser: notice.specificUser || null,
        createdBy: req.user._id,
        recipientName: u.name,
        recipientRole: u.role,
        noticeId: notice._id
      }).then(info => ({ status: 'fulfilled', email: recipientEmail, info }))
        .catch(err => ({ status: 'rejected', email: recipientEmail, reason: err && err.message ? err.message : err }));
    });

    // If no recipients, skip sending and inform admin
    let results = [];
    if (emailPromises.length > 0) {
      // Wait for all sends to settle so we can report counts (this avoids unhandled rejections)
      results = await Promise.all(emailPromises);
    }

    // Count successes/failures
    const successCount = results.filter(r => r.status === 'fulfilled').length;
    const failCount = results.filter(r => r.status === 'rejected').length;

    // Prepare flash message
    if (specificEmail && specificEmail.trim() !== '') {
      req.flash('success', `Notice created and sent to ${specificEmail}`);
    } else {
      req.flash('success', `Notice created successfully. Emails sent: ${successCount}. Failed: ${failCount}.`);
    }
    
    return res.redirect('/admin/notices');
  } catch (error) {
    console.error('Create notice error:', error);
    req.flash('error', 'Error creating notice: ' + (error.message || error));
    return res.redirect('/admin/notices');
  }
};


// Admin Get All Notices - but only those targeted for this admin
exports.getNotices = async (req, res) => {
  try {
    const userId = req.user?._id;
    const userEmail = req.user?.email;

    const notices = await Notice.find({
      $or: [
        // targetAudience is an array, so use $in
        { targetAudience: { $in: ["all", "admin"] } },

        // specifically targeted to this admin
        { specificUser: userId },
        { targetId: userId },
        { specificEmail: userEmail }
      ]
    })
      .populate("createdBy", "name email")
      .populate("specificUser", "name email role")
      .sort({ createdAt: -1 });

    // Users for dropdown suggestions (unchanged)
    const users = await User.find({}, "name email role")
      .limit(50)
      .sort({ name: 1 });

    res.render("admin/notices", {
      user: req.user,
      currentPage: "notices",
      notices,
      users
    });
  } catch (error) {
    console.error("Get notices error:", error);
    res.status(500).render("error", {
      message: "Error loading notices",
      error: error.message
    });
  }
};

exports.updateNotice = async (req, res) => {
    try {
        const { noticeId } = req.params;
        const { title, content, type, targetAudience, priority, isActive, endDate } = req.body;

        await Notice.findByIdAndUpdate(noticeId, {
            title,
            content,
            type,
            targetAudience: Array.isArray(targetAudience) ? targetAudience : [targetAudience],
            priority,
            isActive: isActive === 'on',
            endDate: endDate || null
        });

        req.flash('success', 'Notice updated successfully!');
        res.redirect('/admin/notices');
    } catch (error) {
        console.error('Notice update error:', error);
        req.flash('error', 'Error updating notice');
        res.redirect('back');
    }
};

exports.deleteNotice = async (req, res) => {
    try {
        const { noticeId } = req.params;

        await Notice.findByIdAndDelete(noticeId);

        req.flash('success', 'Notice deleted successfully!');
        res.redirect('/admin/notices');
    } catch (error) {
        console.error('Notice deletion error:', error);
        req.flash('error', 'Error deleting notice');
        res.redirect('back');
    }
};

// Helper Functions
// exports.generateCertificateUrl = async (contract) => {
//     return `/certificates/${contract.bid._id}.pdf`;
// };

// exports.generateCertificate = async (req, res) => {
//     try {
//         const { bidId } = req.params;

//         const bid = await Bid.findById(bidId)
//             .populate('project')
//             .populate('seller')
//             .populate('customer');

//         if (!bid) {
//             req.flash('error', 'Bid not found');
//             return res.redirect('/admin/pending-contracts');
//         }
//         const certificateUrl = await this.generateCertificateUrl({ bid });
//         bid.certificateGenerated = true;
//         bid.certificateUrl = certificateUrl;
//         await bid.save();

//         req.flash('success', 'Certificate generated successfully!');
//         res.redirect('/admin/pending-contracts');
//     } catch (error) {
//         console.error('Generate certificate error:', error);
//         req.flash('error', 'Error generating certificate: ' + error.message);
//         res.redirect('/admin/pending-contracts');
//     }
// };








exports.generateCertificate = async (req, res) => {
    try {
        const { bidId } = req.params;
        console.log("Generating certificate for bidId:", bidId);

        // Find contract linked to this bid
        const contract = await Contract.findOne({ project: bidId })
            .populate("project")
            .populate("customer")
            .populate("seller")
            .populate("bid");

        if (!contract) {
            req.flash("error", "No contract exists for this bid.");
            return res.redirect("/admin/pending-contracts");
        }

        console.log("Found contract:", contract._id);

        // Generate certificate
        const url = await CertificateService.generateCertificate(contract._id);

        console.log("Certificate generated:", url);

        req.flash("success", "Certificate generated successfully!");
        res.redirect("/admin/pending-contracts");

    } catch (error) {
        console.error("Generate certificate error:", error);
        req.flash("error", "Error generating certificate: " + error.message);
        res.redirect("/admin/pending-contracts");
    }
};

// controllers/adminController.js - ADD THESE METHODS

// NEW: Approve project
// NEW: Approve project and start Round 1




// NEW: Project verification workflow methods
// NEW: Project verification workflow methods
exports.verifyProject = async (req, res) => {
  try {
    const projectId = req.params.projectId;
    
    const project = await Project.findById(projectId)
      .populate('customer', 'name email')
      .populate('bids');

    if (!project) {
      req.flash('error', 'Project not found');
      return res.redirect('/admin/all-projects');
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

    res.render('admin/project-verification', {
      user: req.user,
      project: projectObj,
      moment: require('moment')
    });
  } catch (error) {
    console.error('Project verification error:', error);
    req.flash('error', 'Error loading project verification page');
    res.redirect('/admin/all-projects');
  }
};

exports.approveProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { remarks } = req.body;

    const project = await Project.findById(projectId).populate(
      "customer",
      "name email"
    );

    if (!project) {
      req.flash("error", "Project not found");
      return res.redirect("/admin/all-projects");
    }

    // ✅ Approve via model method
    await project.approveByAdmin(req.user._id);

    const Notice = require("../models/Notice");
    const Seller = require("../models/Seller");

    // ✅ ========== CUSTOMER NOTICE ==========
    await Notice.create({
      title: `Project Approved - ${project.title}`,
      content: `Your project "${project.title}" has been approved by admin and bidding is now active.${
        remarks ? ` Admin Remarks: ${remarks}` : ""
      }`,
      targetAudience: "customer",
      specificUser: project.customer._id,
      specificEmail: project.customer.email?.toLowerCase() || null,
      noticeType: "success",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: req.user._id
    });

    // ✅ ========== EMAIL TO CUSTOMER ==========
    await EmailService.sendProjectApproved(
      project.customer.email,
      project.title,
      remarks || ""
    );

    // ✅ ========== FIND SELLERS WITH MATCHING PINCODE ==========
    const projectPincode = project.location.zipCode;
    
    // Find sellers whose primary office location has the same pincode
    const matchingSellers = await Seller.find({
      'officeLocations.address.pinCode': projectPincode,
      adminVerified: true // Only verified sellers
    }).populate('userId', 'email name');

    console.log(`📍 Found ${matchingSellers.length} verified sellers with pincode ${projectPincode}`);

    // ✅ ========== NOTICE & EMAIL TO MATCHING SELLERS ==========
    const sellerNotices = [];
    let emailSuccessCount = 0;
    let emailErrorCount = 0;

    for (const seller of matchingSellers) {
      if (seller.userId && seller.userId.email) {
        const sellerName = seller.userId.name || seller.BusinessName || "Seller";
        const sellerEmail = seller.userId.email.toLowerCase();

        // Create notice for seller
        sellerNotices.push({
          title: `New Project in Your Area - ${project.title}`,
          content: `A new project "${project.title}" has been posted in your area (Pincode: ${projectPincode}). The project is now open for bidding.`,
          targetAudience: "seller",
          specificUser: seller.userId._id,
          specificEmail: sellerEmail,
          noticeType: "info",
          isActive: true,
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          createdBy: req.user._id,
          createdAt: new Date()
        });

        // Send email using the dedicated function
        try {
          await EmailService.sendNewProjectInArea(
            sellerEmail,
            project.title,
            projectPincode,
            sellerName
          );
          console.log(`✅ Sent new project in area email to: ${sellerEmail}`);
          emailSuccessCount++;
        } catch (emailError) {
          console.error(`❌ Failed to send email to ${sellerEmail}:`, emailError.message);
          emailErrorCount++;
        }
      }
    }

    // Batch insert seller notices
    if (sellerNotices.length > 0) {
      await Notice.insertMany(sellerNotices);
      console.log(`📝 Created ${sellerNotices.length} notices for sellers`);
    }

    // Flash message with results
    let flashMessage = `Project approved successfully! Bidding is now active.`;
    
    if (matchingSellers.length > 0) {
      flashMessage += ` Notified ${matchingSellers.length} sellers in the area (${emailSuccessCount} emails sent successfully`;
      if (emailErrorCount > 0) {
        flashMessage += `, ${emailErrorCount} failed`;
      }
      flashMessage += `).`;
    } else {
      flashMessage += ` No sellers found with matching pincode (${projectPincode}).`;
    }
    const StatusAutomationService = require('../services/statusAutomation');


  try {
    await StatusAutomationService.start();
  } catch (err) {
    console.error('Failed to start status automation service after approval:', err);
  }


    req.flash("success", flashMessage);
    res.redirect("/admin/all-projects");
  } catch (error) {
    console.error("Approve project error:", error);
    req.flash("error", "Error approving project");
    res.redirect("/admin/all-projects");
  }
};

exports.rejectProject = async (req, res) => {
  try {
    const { projectId } = req.params;
    const { remarks } = req.body;

    if (!remarks) {
      req.flash('error', 'Remarks are required for rejection');
      return res.redirect('/admin/all-projects');
    }

    const project = await Project.findById(projectId).populate("customer", "name email");
    if (!project) {
      req.flash('error', 'Project not found');
      return res.redirect('/admin/all-projects');
    }

    // ✅ Reject project
    await project.rejectByAdmin(req.user._id, remarks);

    const Notice = require('../models/Notice');

    // ✅ CUSTOMER NOTICE
    await Notice.create({
      targetId: project.customer._id,
      specificUser: project.customer._id,
      specificEmail: project.customer.email?.toLowerCase() || null,

      title: `Project Rejected - ${project.title}`,
      content: `Your project "${project.title}" has been rejected by admin. Remarks: ${remarks}. Please edit and resubmit.`,

      targetAudience: ["customer"],
      type: "warning",
      isActive: true,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: req.user._id
    });

    // ✅ CUSTOMER EMAIL
    await EmailService.sendProjectRejected(
      project.customer.email,
      project.title,
      remarks
    );

    req.flash('success', 'Project rejected successfully. Customer has been notified.');
    res.redirect('/admin/all-projects');

  } catch (error) {
    console.error('Reject project error:', error);
    req.flash('error', 'Error rejecting project');
    res.redirect('/admin/all-projects');
  }
};


// UPDATED: Dashboard to show pending projects + admin notices
exports.getDashboard = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalProjects = await Project.countDocuments();
    const totalBids = await Bid.countDocuments();
    const pendingContracts = await Contract.countDocuments({ status: 'pending-admin' });
    const activeProjects = await Project.countDocuments({ status: 'active' });
    const submittedBids = await Bid.countDocuments({ status: 'submitted' });

    const recentProjects = await Project.find()
      .populate('customer', 'name email')
      .sort({ createdAt: -1 })
      .limit(10);

    const pendingVerifications = await Contract.find({ status: 'pending-admin' })
      .populate('project', 'title')
      .populate('customer', 'name')
      .populate('seller', 'name companyName')
      .populate('bid', 'amount');

    // Pending projects for verification
    const pendingProjects = await Project.find({ 
      adminStatus: 'pending' 
    })
      .populate('customer', 'name email')
      .sort({ createdAt: -1 })
      .limit(10);

    // 🔹 NEW: Notices targeted to this admin
    const adminNotices = await Notice.find({
      isActive: true,
      $or: [
        { targetAudience: 'all' },
        { targetAudience: 'admin' },
        { specificUser: req.user?._id },
        { targetId: req.user?._id },
        { specificEmail: req.user?.email },
      ],
    })
      .sort({ createdAt: -1 })   // latest first
      .limit(10);                // you can change this

    res.render('admin/dashboard', {
      user: req.user,
      active: 'dashboard',
      stats: {
        totalUsers,
        totalProjects,
        totalBids,
        pendingContracts,
        activeProjects,
        submittedBids,
        pendingProjects: pendingProjects.length
      },
      recentProjects,          // still used at top for "Projects Pending Verification"
      pendingVerifications,
      pendingProjects: pendingProjects || [],
      notices: adminNotices    // 🔹 pass notices to EJS
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).render('error', { message: 'Error loading admin dashboard' });
  }
};

// UPDATED: Get all projects with new statuses
// exports.getAllProjects = async (req, res) => {
//   try {
//     const projects = await Project.find()
//       .populate('customer', 'name email')
//       .populate('selectedBid')
//       .sort({ createdAt: -1 });

//     res.render('admin/all-projects', {
//       user: req.user,
//       currentPage: 'all-projects',
//       projects: projects || [],
//       moment: require('moment')
//     });
//   } catch (error) {
//     console.error('Get all projects error:', error);
//     req.flash('error', 'Error loading projects');
//     res.redirect('/admin/dashboard');
//   }
// };

//uttkarsh
exports.getAllProjects = async (req, res) => {
  try {
    const {
      search,
      category,
      status,
      adminStatus,
      startDate,
      endDate,
    } = req.query;

    // 1️⃣ Build query object
    const query = {};

    // 🔍 Text search (adjust field names as per your schema)
    if (search && search.trim() !== "") {
      const regex = new RegExp(search.trim(), "i"); // case-insensitive
      query.$or = [
        { title: regex },          // project title
        { "customerName": regex }, // if you store customerName directly
        // you can remove/change this depending on schema
      ];
    }

    // 📂 Category filter
    if (category && category !== "") {
      query.category = category;
    }

    // 📌 Project status filter
    if (status && status !== "") {
      query.status = status; // pending / active / defected / completed
    }

    // ✅ Admin verification status
    if (adminStatus && adminStatus !== "") {
      query.adminStatus = adminStatus; // pending / approved / rejected
    }

    // 🗓 Date range filter
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999); // include whole endDate
        query.createdAt.$lte = end;
      }
    }

    // 2️⃣ Get distinct categories for dropdown
    const categories = await Project.distinct("category");

    // 3️⃣ Fetch filtered projects
    const projects = await Project.find(query)
      .populate("customer", "name email")
      .populate("selectedBid")
      .sort({ createdAt: -1 });

    // 4️⃣ Render view with filters + data
    res.render("admin/all-projects", {
      user: req.user,
      currentPage: "all-projects",
      projects: projects || [],
      categories,
      search: search || "",
      category: category || "",
      status: status || "",
      adminStatus: adminStatus || "",
      startDate: startDate || "",
      endDate: endDate || "",
      moment: require("moment"),
    });
  } catch (error) {
    console.error("Get all projects error:", error);
    req.flash("error", "Error loading projects");
    res.redirect("/admin/dashboard");
  }
};

exports.getverifySignature = async (req,res)=>{
  res.render('admin/verifyContract', {
    result: null,
    error: null
  });
}


const axios = require('axios');
const FormData = require('form-data');

exports.verifySignature = async (req, res) => {
  try {
    if (!req.files || !req.files.file1 || !req.files.file2) {
      return res.render('admin/verifyContract', {
        result: null,
        error: 'Both files are required'
      });
    }

    const file1 = req.files.file1[0];
    const file2 = req.files.file2[0];

    const form = new FormData();
    form.append('file1', file1.buffer, file1.originalname);
    form.append('file2', file2.buffer, file2.originalname);

    const response = await axios.post(
      `${process.env.ML_SERVICE_URL}/verify`,
      form,
      {
        headers: form.getHeaders(),
        timeout: 60000
      }
    );

    // 🔥 THIS IS THE KEY PART
    return res.render('admin/verifyContract', {
      result: response.data,
      error: null
    });

  } catch (err) {
    console.error('Signature verification error:', err.message);

    return res.render('admin/verifyContract', {
      result: null,
      error: 'Signature verification failed'
    });
  }
};


















module.exports = exports;