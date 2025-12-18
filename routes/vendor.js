const express = require("express");
const router = express.Router();
const { upload } = require("../middleware/upload");
const { ensureVendor } = require("../middleware/auth");
const vendorController = require("../controllers/vendorController");

/* DASHBOARD */
router.get("/dashboard", ensureVendor, vendorController.dashboard);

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

/* ORDERS */
router.get("/orders", ensureVendor, vendorController.orders);
router.get("/orders/:id", ensureVendor, vendorController.orderView);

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


/* ACCOUNTS */
router.get("/accounts", ensureVendor, vendorController.accounts);

module.exports = router;
