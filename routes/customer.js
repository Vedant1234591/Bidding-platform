const express = require('express');
const router = express.Router();
const customerController = require('../controllers/customerController');
const { protect, requireRole } = require('../middleware/auth');
const { upload, uploadImages, uploadDocuments, uploadSingle, uploadContracts } = require('../middleware/upload');

// Apply auth middleware to all customer routes
router.use(protect);
router.use(requireRole('customer'));

// ==================== DASHBOARD & NAVIGATION ====================
router.get('/dashboard', customerController.getDashboard);
router.get('/my-projects', customerController.getMyProjects);
router.get('/Active-projects', customerController.getActiveProjects);
router.get('/bids', customerController.getBids);
router.get('/won-projects', customerController.getWonProjects);
router.get('/profile', customerController.getProfile);
router.get('/profile/select-type', customerController.getProfileTypeSelection);
router.post('/profile/select-type', customerController.postProfileTypeSelection);

// Profile steps
router.get('/profile/edit/basic',customerController.getBasicInfoForm);
router.post('/profile/edit/basic',customerController.postBasicInfoForm);

router.get('/profile/edit/contact', customerController.getContactInfoForm);
router.post('/profile/edit/contact', customerController.postContactInfoForm);

router.get('/profile/edit/personal', customerController.getPersonalDetailsForm);
router.post('/profile/edit/personal', customerController.postPersonalDetailsForm);

router.get('/profile/edit/company', customerController.getCompanyDetailsForm);
router.post('/profile/edit/company', customerController.postCompanyDetailsForm);



router.get('/profile/edit/business-details', customerController.getBusinessDetailsForm);
router.post('/profile/edit/business-details', customerController.postBusinessDetailsForm);
router.get('/profile/edit/preferences', customerController.getPreferencesForm);
router.post('/profile/edit/preferences', customerController.postPreferencesForm);
router.get('/profile/edit/professional', customerController.getProfessionalDetailsForm);
router.post('/profile/edit/professional', customerController.postProfessionalDetailsForm);
router.get('/profile/edit/team', customerController.getTeamManagementForm);
router.post('/profile/edit/team', customerController.postTeamManagementForm);
router.get('/profile/upload-photo', customerController.getPhotoUploadForm);
router.post('/profile/upload-photo', upload.single('profileImage'), customerController.postPhotoUploadForm);

// Main profile page

router.get('/profile/edit', customerController.getupdateProfile);
router.post('/profile', customerController.updateProfile);
router.post('/profile/image', upload.single('profileImage'), customerController.updateProfileImage);
router.get('/change-password', customerController.changePasswordPage);
router.post('/change-password', customerController.changePassword);
router.get('/messages', customerController.getMessages);
router.get('/notices', customerController.getNotices);
router.get('/support', customerController.getSupport);

// ==================== PROJECT MANAGEMENT ====================
router.get('/add-project', customerController.getAddProject);
router.get('/project-form/:category', customerController.getProjectForm);
router.post('/project-step1/:category', customerController.postProjectStep1);
router.post('/project-step2/:category', upload.fields([
  { name: 'images', maxCount: 10 },
  { name: 'documents', maxCount: 5 }
]), customerController.postProjectStep2);
router.post('/project-step3/:category', customerController.postProjectStep3);

// Project CRUD Operations
router.get('/edit-project/:id', customerController.editProject);

// POST route to update project
router.post('/update-project/:id', 
  upload.fields([
    { name: 'images', maxCount: 10 },
    { name: 'documents', maxCount: 10 },
    { name: 'projectImage', maxCount: 1 }
  ]), 
  customerController.updateProject
);
router.post('/delete-project/:id', customerController.deleteProject);

// Project File Management
router.post('/project/:projectId/remove-image/:imageId', customerController.removeImage);
router.post('/project/:projectId/add-image', upload.single('image'), customerController.addProjectImage);
router.post('/project/:projectId/remove-image/:publicId', customerController.removeProjectImage);
router.post('/project/:projectId/remove-document/:publicId', customerController.removeProjectDocument);

// Project Verification and Resubmission
router.post('/project/:projectId/submit-verification', customerController.submitForVerification);
router.post('/project/:projectId/edit-resubmit', customerController.editAndResubmitProject);

// ==================== PROJECT DETAILS & BIDS ====================
router.get('/project/:id', customerController.getProjectDetails);
router.get('/project-bids/:projectId', customerController.getProjectBids);
router.post('/select-bid/:bidId', customerController.selectBid);

// ==================== MULTI-ROUND BIDDING SYSTEM ====================

// ROUND 1 SELECTION & DEFECT MANAGEMENT
router.get('/project/:projectId/round1-selection', customerController.getRound1Selection);
router.post('/project/:projectId/select-top3', customerController.selectTop3);
router.post('/project/:projectId/bid/:bidId/defect', customerController.defectBid);

// BID DETAILS & PROFILES
router.get('/project/:projectId/bid/:bidId/details', customerController.viewBidDetails);
router.get('/project/:projectId/bid/:bidId/profile', customerController.viewSellerProfile);
// New routes for customer to download seller documents
router.get('/projects/:projectId/bids/:bidId/seller/:sellerId/documents/:docType',
    customerController.downloadSellerDocument);


// ROUND 2 MANAGEMENT
router.get('/project/:projectId/round2-selection', customerController.getRound2Selection);
router.post('/project/:projectId/select-winner', customerController.selectWinner);
router.post('/project/:projectId/auto-complete-round2', customerController.autoCompleteRound2);

// ==================== CONTRACT MANAGEMENT ====================
router.get('/contract-status/:projectId', customerController.getContractStatus);
router.get('/view-contract/:projectId', customerController.viewContract);
router.get('/contract/:contractId/details', customerController.viewContractDetails);
router.post('/upload-customer-contract', uploadContracts.single('contract'), customerController.uploadCustomerContract);

// ==================== DOCUMENT DOWNLOADS ====================

// Contract Downloads
router.get('/download-contract-template/:bidId', customerController.downloadContractTemplate);
router.get('/download-customer-contract/:bidId', customerController.downloadCustomerContract);
router.get('/download-seller-contract/:bidId', customerController.downloadSellerContract);

// Certificate Downloads
router.get('/download-certificate/:bidId', customerController.downloadCertificate);
router.get('/download-customer-certificate/:bidId', customerController.downloadCustomerCertificate);
router.get('/download-seller-certificate/:bidId', customerController.downloadSellerCertificate);
router.get('/download-final-certificate/:bidId', customerController.downloadFinalCertificate);

// ==================== SYSTEM MANAGEMENT ====================
router.get('/update-statuses', customerController.updateStatuses);
router.get('/notifications', customerController.getNotifications);
const uploadCustomerPdf = require('../middleware/uploadCustomerPdf');

router.post(
  '/profile/upload-pdf',
  
  uploadCustomerPdf.single('customerPdf'),
  customerController.uploadCustomerPdf
);
module.exports = router;