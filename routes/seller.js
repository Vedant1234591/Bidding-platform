const express = require('express');
const router = express.Router();
const User = require("../models/User");
const sellerController = require('../controllers/sellerController');
const authController = require('../controllers/authController');
const { ensureAuthenticated, ensureSeller } = require('../middleware/auth');
const axios = require('axios');
const { upload, uploadProfileImage, uploadContracts, uploadDocuments } = require('../middleware/upload');

// Apply seller authentication to all routes
router.use(ensureAuthenticated);
router.use(ensureSeller);

// ============================================
// DOCUMENT DOWNLOAD ROUTES
// ============================================




























// ==================== DASHBOARD & SYSTEM ====================
router.get('/dashboard', sellerController.getDashboard);
router.get('/pending-approval', sellerController.pendingPage);
router.get('/update-statuses', sellerController.updateStatuses);

// ==================== PROJECT BROWSING ====================
router.get('/find-bids', sellerController.getFindBids);
router.get('/support', sellerController.getSupport);
// Correct route - uses bid ID
// Make sure this route exists and matches your link
router.get('/bid/:id', sellerController.getBidDetails);

// NOT this (if you have it):
// router.get('/bid-details/:id', sellerController.getBidDetails);

// NOT project ID
// router.get('/seller/bid-details/:projectId', ...); // Wrong

// ==================== BID MANAGEMENT ====================
router.get('/my-bids', sellerController.getMyBids);
router.post('/withdraw-bid/:id', sellerController.withdrawBid);

// ==================== MULTI-ROUND BIDDING SYSTEM ====================

// ROUND 1 BIDDING
router.get('/project/:projectId/bid', sellerController.getRound1BiddingForm);
router.post('/project/:projectId/submit-round1-bid', sellerController.submitRound1Bid);
router.post('/update-bid/:id', sellerController.updateBid);

// ROUND 2 BIDDING
router.get('/project/:projectId/round2-bidding', sellerController.getRound2BiddingForm);
router.post('/project/:projectId/submit-round2-bid', sellerController.submitRound2Bid);
router.post('/update-bid-round2/:bidId', sellerController.updateBidForRound2);

// DEFECTED BID RESUBMISSION
router.get('/bid/:bidId/defected-resubmission', sellerController.getDefectedBidResubmission);
router.post('/bid/:bidId/resubmit-defected', sellerController.resubmitDefectedBid);

// WAITING QUEUE MANAGEMENT
router.get('/bid/:bidId/waiting-queue', sellerController.getWaitingQueue);

// ==================== CONTRACT MANAGEMENT ====================
router.get('/contract-details/:bidId', sellerController.getContractDetails);
router.post('/upload-contract', upload.single('contract'), sellerController.uploadContract);
router.get('/active-bids',sellerController.getActiveBids);
// Contract Downloads
router.get('/download-contract-template/:bidId', sellerController.downloadContractTemplate);
router.get('/download-customer-contract/:bidId', sellerController.downloadCustomerContract);
router.get('/download-seller-contract/:bidId', sellerController.downloadContract);
router.get('/download-final-certificate/:bidId', sellerController.downloadFinalCertificate);

// ==================== PROFILE MANAGEMENT ====================
 //router.get('/profile', sellerController.getProfile);
router.post('/update-profile', sellerController.updateProfile);
router.post('/update-profile-image', upload.single('profileImage'), sellerController.updateProfileImage);
router.post('/upload-company-document', upload.single('document'), sellerController.uploadCompanyDocument);
router.get("/profile",  sellerController.getSellerProfile);
router.post(
  "/profile/upload-photo",
  
  upload.single("profileImage"),
  sellerController.updateSellerProfileImage
);
// ==================== NOTIFICATIONS & ANALYTICS ====================
router.get('/notices', sellerController.getNotices);
router.get('/notifications', sellerController.getNotifications);
router.get('/analytics', sellerController.getBidAnalytics);
// NEW: Status Updates
router.get('/update-statuses', sellerController.updateStatuses);
// Seller Round 2 Bidding Routes// Round 2 Bidding Routes
router.get('/project/:projectId/round2-bidding', sellerController.getSellerRound2Bidding);
router.post('/project/:projectId/update-round2-bid', sellerController.updateRound2Bid);

//seller profile documents access
router.get('/profile/documents/:sellerId/:docType', sellerController.serveSellerDocument);
// ============================================
// FORCE DOWNLOAD ROUTES
// ============================================

// Download Tax Document - SIMPLE REDIRECT

// Route for seller to view project details
router.get('/project/:projectId/bid/:bidId/details', 
    sellerController.viewProjectDetails);

// Add this route to your seller routes
router.get('/cart/count', sellerController.getCartCount);
    // routes/seller.js for vendor marketplace
router.get("/allProducts", sellerController.allProducts);
router.post("/cart/add/:productId", ensureSeller, sellerController.addToCart);
router.get("/cart", ensureSeller, sellerController.viewCart);
router.post("/cart/update", ensureSeller, sellerController.updateCart);
router.post("/cart/remove/:itemId", ensureSeller, sellerController.removeFromCart);
router.get(
  "/products/view/:id",
  ensureSeller,
  sellerController.viewProduct
);

// routes/seller.js

router.get("/crm", ensureSeller, async (req, res) => {
  try {
    
    const user = await User.findById(req.user._id)
      .populate('profileImage') 
      .lean();
    
    res.render("seller/crm", {
      active: "crm",
      profile: {
        name: user.name || user.username || 'Seller',
        profileImage: user.profileImage || {
          url: user.avatar || user.image || null
        }
      }
    });
  } catch (error) {
    console.error("Error loading CRM:", error);
    res.render("seller/crm", {
      active: "crm",
      profile: null
    });
  }
});
router.get(
  "/checkout",
  ensureSeller,
  sellerController.checkout
);
router.get("/payment_success", sellerController.paymentSuccess);
router.get('/orders', sellerController.orders);
router.get('/orders/:id', sellerController.orderDetails);
router.post('/orders/:id/decision', sellerController.makeDecision);
router.get('/:id/invoice', sellerController.downloadInvoice);
router.post('/:id/cancel', sellerController.cancelOrder);






module.exports = router;