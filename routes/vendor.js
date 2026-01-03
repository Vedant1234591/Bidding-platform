const express = require("express");
const router = express.Router();
const { upload } = require("../middleware/upload");
const { ensureVendor } = require("../middleware/auth");
const vendorController = require("../controllers/vendorController");

/* DASHBOARD */
router.get("/dashboard", ensureVendor, vendorController.dashboard);
router.get('/pending-approval', vendorController.pendingPage);
/* PRODUCTS */
router.get("/products", ensureVendor, vendorController.products);
router.get("/products/add", ensureVendor, vendorController.addProduct);
router.post(
  "/products/add",
  upload.single("image"),
  vendorController.saveProduct
);
router.get("/products/edit/:id", ensureVendor, vendorController.editProduct);
router.post(
  "/products/edit/:id",
  ensureVendor,
  upload.single("image"),
  vendorController.updateProduct
);
router.get('/notices', vendorController.getVendorNotices);
/* ORDERS */
router.get('/orders',ensureVendor, vendorController.orders);
router.get('/orders/:id',ensureVendor, vendorController.orderView);
router.post('/orders/:id/acknowledge',ensureVendor, vendorController.takeAcknowledgment);


// Add these routes to your vendor routes file
router.post("/orders/:id/ship", vendorController.shipOrder);
router.post("/orders/:id/update-location", vendorController.updateLocation);
router.post("/orders/:id/out-for-delivery", vendorController.outForDelivery);
router.post("/orders/:id/acknowledge", vendorController.takeAcknowledgment);
/* WAREHOUSE */
router.get("/warehouse", ensureVendor, vendorController.warehouse);
router.get("/warehouse/add", ensureVendor, vendorController.addWarehouse);
router.post("/warehouse/add", ensureVendor, vendorController.saveWarehouse);
// Edit warehouse page
router.get(
  "/warehouse/edit/:id",
  ensureVendor,
  vendorController.editWarehouse
);  

// ✅ Update warehouse
router.post(
  "/warehouse/edit/:id",
  ensureVendor,
  vendorController.updateWarehouse
);



//Categorys
router.get("/categories", ensureVendor, vendorController.categories);
router.get("/categories/add", ensureVendor, vendorController.addCategory);
router.post("/categories/add", ensureVendor, vendorController.saveCategory);



/* LOGISTICS */
router.get("/logistics", ensureVendor, vendorController.logistics);
router.get('/analytics',ensureVendor, vendorController.analytics);

/* ACCOUNTS */
router.get("/accounts", ensureVendor, vendorController.accounts);
router.get('/warehouse/:id',ensureVendor, vendorController.warehouseDetail); 
module.exports = router;




// vendorRoutes.js

 // Your file upload middleware

// Vendor profile routes
router.get('/profile', vendorController.getVendorProfile);
router.post('/upload-profile-image', upload.single('profileImage'), vendorController.uploadProfileImage);
router.get('/download-moa', vendorController.downloadMOADocument);
router.get('/profile/data', vendorController.getVendorProfileData);

module.exports = router;