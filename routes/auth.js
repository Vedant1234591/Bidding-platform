const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const blogController = require("../controllers/blogController");
const { upload } = require("../middleware/upload");

router.get('/blog/:slug', blogController.getBlogBySlug);

router.get("/login", authController.getLogin);
router.get("/about", authController.getAbout);
router.get("/contact-us", authController.getContact);

//otp for login
router.get('/login-otp', authController.getLogin_otp);          // shows email form
router.post('/send-otp', authController.postSend_otp);         // sends OTP
router.get('/verify-otp', authController.getVerify_otp);       // verify page
router.post('/verify-otp', authController.postVerify_otp);     // verify OTP
router.post('/resend-login-otp', authController.postResend_loginOtp); // resend OTP



// register OTP verify pages
router.get('/register-verify', authController.getRegisterVerify);
router.post('/register-verify', authController.postRegisterVerify);

// resend OTP for registration
router.post('/register-resend-otp', authController.postResendRegisterOtp);

router.post("/login", authController.postLogin);
router.get("/register", authController.getRegister);
router.post("/register", authController.postRegister);
router.get("/seller-register", authController.sellerRegisterForm);
router.post(
  "/seller-register",
  upload.fields([
    { name: "Aadhaar", maxCount: 1 },
    { name: "Pancard", maxCount: 1 },
    { name: "taxAssessments[0][documents]", maxCount: 5 },
  ]),
  authController.postSellerData
);
router.post("/logout", authController.logout);




router.get("/terms",authController.getTerms)
router.get("/privacy",authController.getPrivacy)
router.get("/shipping",authController.getShipping)
router.get("/refund",authController.getRefund)



router.get("/registerVendor", authController.getRegisterVendor);
const { uploadVendorRegistration } = require('../middleware/upload'); // IMPORT SPECIFIC UPLOAD

// Vendor registration route WITH upload middleware
router.post('/registerVendor', uploadVendorRegistration.single('moaDocument'), authController.saveRegisterVendor);


module.exports = router;
