const User = require("../models/User");
const Seller = require("../models/Seller");
const bcrypt = require("bcrypt");
const Notice = require('../models/Notice');
const qs = require("qs");
const EmailService = require("../services/emailServices");
// import { sendEmail } from "../services/emailService.js";
const {sendEmail} = require("../services/emailService.js")
const Vendor = require("../models/Vendor");
const Order = require("../models/Order");

const Category = require("../models/Category");
const Warehouse = require("../models/Warehouse");

const Product = require("../models/Product");

// const User = require("../models/User");







/* PRODUCTS */



// exports.addProduct = async (req, res) => {
//   try {
//     const categories = await Category.find().lean();
//     const warehouses = await Warehouse.find().lean();

//     res.render("vendor/add_product", {
//       active: "products",
//       categories,
//       warehouses,
//     });
//   } catch (err) {
//     console.error(err);
//     req.flash("error", "Unable to load product form");
//     res.redirect("/vendor/products");
//   }
// };

/* =========================
   SAVE PRODUCT
========================= */
// exports.saveProduct = async (req, res) => {
//   try {
//     if (!req.session.userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const user = await User.findById(req.session.userId);
//     if (!user) {
//       req.flash("error", "User not found");
//       return res.redirect("/auth/login");
//     }

//     const {
//       title,
//       description,
//       category,
//       warehouse,
//       price,
//       stock,
//       status,
//     } = req.body;

//     if (!title || !description || !price) {
//       req.flash("error", "All required fields must be filled");
//       return res.redirect("/vendor/products/add");
//     }

//     const product = new Product({
//       title,
//       description,
//        category: category || null,
//   warehouse: warehouse || null,
//       price,
//       stock,
//       status: status || "Enabled",
//       vendor: user._id,
//       image: req.file ? req.file.path : null,
//     });

//     await product.save();

//     req.flash("success", "Product added successfully");
//     res.redirect("/vendor/products");
//   } catch (error) {
//     console.error("Add Product Error:", error);
//     req.flash("error", "Product creation failed");
//     res.redirect("/vendor/products/add");
//   }
// };



// exports.editProduct = async (req, res) => {
//   const product = await Product.findById(req.params.id).lean();
//   const categories = await Category.find().lean();
//   const warehouses = await Warehouse.find().lean();

//   if (!product) {
//     req.flash("error", "Product not found");
//     return res.redirect("/vendor/products");
//   }

//   res.render("vendor/edit_product", {
//     active: "products",
//     product,
//     categories,
//     warehouses,
//     user: req.session.user
//   });
// };


// exports.updateProduct = async (req, res) => {
//   try {
//     const productId = req.params.id;

//     if (!req.session.userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const {
//       title,
//       description,
//       category,
//       warehouse,
//       price,
//       stock,
//       status,
//     } = req.body;

//     if (!title || !description || !price) {
//       req.flash("error", "Title, description and price are required");
//       return res.redirect(`/vendor/products/edit/${productId}`);
//     }

//     const product = await Product.findOne({
//       _id: productId,
//       vendor: req.session.userId, // 🔐 security check
//     });

//     if (!product) {
//       req.flash("error", "Product not found or unauthorized");
//       return res.redirect("/vendor/products");
//     }

//     /* =========================
//        UPDATE FIELDS
//     ========================= */
//     product.title = title;
//     product.description = description;
//     product.price = price;
//     product.stock = stock || 0;
//     product.status = status || "Enabled";

//     // Optional fields
//     product.category = category || null;
//     product.warehouse = warehouse || null;

//     // Image update (optional)
//     if (req.file) {
//       product.image = req.file.path;
//     }

//     await product.save();

//     req.flash("success", "Product updated successfully");
//     res.redirect("/vendor/products");

//   } catch (error) {
//     console.error("Update Product Error:", error);
//     req.flash("error", "Failed to update product");
//     res.redirect(`/vendor/products/edit/${req.params.id}`);
//   }
// };


/* ORDERS */



// exports.orderView = async (req, res) => {
//   try {
//     const vendorId = req.session.userId;
//     const orderId = req.params.id;

//     if (!vendorId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     // 🔍 Fetch order
//     const order = await Order.findById(orderId)
//       .populate("seller") // FULL seller details
//       .populate("items.product")
//       .lean();

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/vendor/orders");
//     }

//     // 🔐 Filter only this vendor's items
//     const vendorItems = order.items.filter(
//       item => item.vendor.toString() === vendorId.toString()
//     );

//     if (vendorItems.length === 0) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/vendor/orders");
//     }

//     // 💰 Vendor total
//     const vendorTotal = vendorItems.reduce(
//       (sum, i) => sum + i.price * i.quantity,
//       0
//     );

//    return res.render("vendor/order_view", {
//       active: "orders",
//       order,
//       seller: order.seller,
//       items: vendorItems,
//       vendorTotal,
//       user: req.session.user
//     }); 

//   } catch (error) {
//     console.error("Order View Error:", error);
//     req.flash("error", "Unable to load order");
//     res.redirect("/vendor/orders");
//   }
// };   


/* WAREHOUSE */
// exports.warehouse = async (req, res) => {
//   try {
//     if (!req.session.userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const warehouses = await Warehouse.find({
//       vendor: req.session.userId,
//     }).lean();

//     // Add product count to each warehouse
//     const warehousesWithCounts = await Promise.all(
//       warehouses.map(async (warehouse) => {
//         const productCount = await Product.countDocuments({
//           vendor: req.session.userId,
//           warehouse: warehouse._id
//         });
        
//         return {
//           ...warehouse,
//           productCount
//         };
//       })
//     );

//     res.render("vendor/warehouse", {
//       active: "warehouse",
//       warehouses: warehousesWithCounts,
//       user: req.session.user,
//     });
//   } catch (error) {
//     console.error("Warehouse List Error:", error);
//     req.flash("error", "Unable to load warehouses");
//     res.redirect("/vendor/dashboard");
//   }
// };


// exports.addWarehouse = (req, res) => {
//   res.render("vendor/add_warehouse", {
//     active: "warehouse",
//     user: req.session.user
//   });
// };


// exports.saveWarehouse = async (req, res) => {
//   try {
//     if (!req.session.userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const { name, phone, address, city, state, pincode, status } = req.body;

//     if (!name || !address || !city || !state) {
//       req.flash("error", "Please fill all required fields");
//       return res.redirect("/vendor/warehouse/add");
//     }

//     const warehouse = new Warehouse({
//       vendor: req.session.userId, // 🔑 link to vendor
//       name,
//       phone,
//       address,
//       city,
//       state,
//       pincode,
//       status,
//     });

//     await warehouse.save();

//     req.flash("success", "Warehouse added successfully");
//     res.redirect("/vendor/warehouse");
//   } catch (error) {
//     console.error("Add Warehouse Error:", error);
//     req.flash("error", "Failed to add warehouse");
//     res.redirect("/vendor/warehouse/add");
//   }
// };




// exports.editWarehouse = async (req, res) => {
//   try {
//     const warehouse = await Warehouse.findOne({
//       _id: req.params.id,
//       vendor: req.session.userId, // 🔐 vendor ownership check
//     }).lean();

//     if (!warehouse) {
//       req.flash("error", "Warehouse not found or unauthorized");
//       return res.redirect("/vendor/warehouse");
//     }

//     res.render("vendor/edit_warehouse", {
//       active: "warehouse",
//       warehouse,
//       user: req.session.user,
//     });
//   } catch (error) {
//     console.error("Edit Warehouse Error:", error);
//     req.flash("error", "Unable to load warehouse");
//     res.redirect("/vendor/warehouse");
//   }
// };

// exports.updateWarehouse = async (req, res) => {
//   try {
//     const warehouseId = req.params.id;

//     const {
//       name,
//       phone,
//       address,
//       city,
//       state,
//       pincode,
//       status,
//     } = req.body;

//     if (!name || !address || !city || !state) {
//       req.flash("error", "Please fill all required fields");
//       return res.redirect(`/vendor/warehouse/edit/${warehouseId}`);
//     }

//     const warehouse = await Warehouse.findOne({
//       _id: warehouseId,
//       vendor: req.session.userId, // 🔐 security check
//     });

//     if (!warehouse) {
//       req.flash("error", "Warehouse not found or unauthorized");
//       return res.redirect("/vendor/warehouse");
//     }

//     /* =========================
//        UPDATE FIELDS
//     ========================= */
//     warehouse.name = name;
//     warehouse.phone = phone;
//     warehouse.address = address;
//     warehouse.city = city;
//     warehouse.state = state;
//     warehouse.pincode = pincode;
//     warehouse.status = status || "Enabled";

//     await warehouse.save();

//     req.flash("success", "Warehouse updated successfully");
//     res.redirect("/vendor/warehouse");

//   } catch (error) {
//     console.error("Update Warehouse Error:", error);
//     req.flash("error", "Failed to update warehouse");
//     res.redirect(`/vendor/warehouse/edit/${req.params.id}`);
//   }
// };




/* =========================
   LIST CATEGORIES
========================= */
// exports.categories = async (req, res) => {
//   try {
//     const categories = await Category.find().sort({ createdAt: -1 }).lean();

//     res.render("vendor/categories", {
//       active: "categories",
//       categories,
//       user: req.session.user,
//     });
//   } catch (error) {
//     console.error("Category List Error:", error);
//     req.flash("error", "Unable to load categories");
//     res.redirect("/vendor/dashboard");
//   }
// };

// /* =========================
//    ADD CATEGORY PAGE
// ========================= */
// exports.addCategory = (req, res) => {
//   res.render("vendor/add_category", {
//     active: "categories",
//     user: req.session.user,
//   });
// };

// /* =========================
//    SAVE CATEGORY
// ========================= */
// exports.saveCategory = async (req, res) => {
//   try {
//     const { title, description } = req.body;

//     if (!title) {
//       req.flash("error", "Category title is required");
//       return res.redirect("/vendor/categories/add");
//     }

//     const exists = await Category.findOne({ title });
//     if (exists) {
//       req.flash("error", "Category already exists");
//       return res.redirect("/vendor/categories/add");
//     }

//     const category = new Category({
//       title,
//       description,
//     });

//     await category.save();

//     req.flash("success", "Category added successfully");
//     res.redirect("/vendor/categories");
//   } catch (error) {
//     console.error("Add Category Error:", error);
//     req.flash("error", "Failed to add category");
//     res.redirect("/vendor/categories/add");
//   }
// };


// /* LOGISTICS */
// exports.logistics = (req, res) => {
//   res.render("vendor/logistics", { active: "logistics" });
// };

// /* ACCOUNTS */
// exports.accounts = (req, res) => {
//   res.render("vendor/accounts", { active: "accounts" });
// };


// exports.dashboard = async (req, res) => {
//   try {
//     const userId = req.session.userId;

//     if (!userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     /* ======================
//        FETCH USER
//     ====================== */
//     const user = await User.findById(userId).lean();

//     if (!user) {
//       req.flash("error", "User not found");
//       return res.redirect("/auth/login");
//     }

//     /* ======================
//        FETCH VENDOR
//     ====================== */
//     const vendor = await Vendor.findOne({ user: user._id }).lean();

//     if (!vendor) {
//       req.flash("error", "Vendor profile not found");
//       return res.redirect("/");
//     }

//     /* ======================
//        REAL STATS CALCULATION
//     ====================== */
//     // Count products
//     const productsCount = await Product.countDocuments({ vendor: userId });
    
//     // Count orders for this vendor
//     const ordersCount = await Order.countDocuments({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     });
    
//     // Count warehouses
//     const warehousesCount = await Warehouse.countDocuments({ vendor: userId });
//     const activeWarehousesCount = await Warehouse.countDocuments({ 
//       vendor: userId, 
//       status: "Active" 
//     });
    
//     // Calculate total revenue
//     const orders = await Order.find({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     }).lean();
    
//     let totalRevenue = 0;
//     orders.forEach(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === userId.toString()
//       );
//       vendorItems.forEach(item => {
//         totalRevenue += item.price * item.quantity;
//       });
//     });
    
//     /* ======================
//        TOP SELLING PRODUCTS
//     ====================== */
//     const topProducts = await Order.aggregate([
//       { $unwind: "$items" },
//       { $match: { "items.vendor": userId, "payment.status": "paid" } },
//       {
//         $group: {
//           _id: "$items.product",
//           totalSold: { $sum: "$items.quantity" },
//           totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } }
//         }
//       },
//       { $sort: { totalSold: -1 } },
//       { $limit: 5 },
//       {
//         $lookup: {
//           from: "products",
//           localField: "_id",
//           foreignField: "_id",
//           as: "productDetails"
//         }
//       },
//       { $unwind: "$productDetails" }
//     ]);
    
//     /* ======================
//        RECENT ORDERS
//     ====================== */
//     const recentOrders = await Order.find({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     })
//       .populate("seller", "name email")
//       .sort({ createdAt: -1 })
//       .limit(5)
//       .lean();

//     // Ensure all orders have status and format them
//     const formattedRecentOrders = recentOrders.map(order => ({
//       ...order,
//       // Use vendorStatus if available, otherwise use sellerStatus or default to 'placed'
//       status: order.vendorStatus || order.sellerStatus || 'placed',
//       // Ensure status text is properly formatted
//       formattedStatus: function() {
//         const status = this.status || 'placed';
//         return status.charAt(0).toUpperCase() + status.slice(1);
//       },
//       // Ensure totalAmount exists
//       totalAmount: order.totalAmount || 0
//     }));

//     /* ======================
//        MONTHLY REVENUE
//     ====================== */
//     const currentMonth = new Date().getMonth();
//     const monthlyRevenue = await Order.aggregate([
//       { $unwind: "$items" },
//       { $match: { 
//         "items.vendor": userId,
//         "payment.status": "paid",
//         createdAt: { $gte: new Date(new Date().getFullYear(), currentMonth, 1) }
//       }},
//       {
//         $group: {
//           _id: null,
//           total: { $sum: { $multiply: ["$items.price", "$items.quantity"] } }
//         }
//       }
//     ]);

//     const stats = {
//       products: productsCount,
//       orders: ordersCount,
//       warehouses: warehousesCount,
//       activeWarehouses: activeWarehousesCount,
//       revenue: totalRevenue,
//       monthlyRevenue: monthlyRevenue[0]?.total || 0
//     };

//     res.render("vendor/dashboard", {
//       active: "dashboard",
//       user,
//       vendor,
//       stats,
//       topProducts: topProducts.map(item => ({
//         ...item.productDetails,
//         totalSales: item.totalSold,
//         totalRevenue: item.totalRevenue
//       })),
//       recentOrders: formattedRecentOrders
//     });
//   } catch (error) {
//     console.error("Vendor dashboard error:", error);
//     req.flash("error", "Something went wrong");
//     res.redirect("/");
//   }
// };

// /* =========================
//    PRODUCTS WITH FILTERS
// ========================= */
// exports.products = async (req, res) => {
//   try {
//     const userId = req.session.userId;
//     const { 
//       search, 
//       category, 
//       warehouse, 
//       status, 
//       minPrice, 
//       maxPrice, 
//       sortBy = "createdAt",
//       sortOrder = "desc" 
//     } = req.query;

//     // Build filter
//     const filter = { vendor: userId };

//     if (search) {
//       filter.$or = [
//         { title: { $regex: search, $options: 'i' } },
//         { description: { $regex: search, $options: 'i' } }
//       ];
//     }

//     if (category && category !== 'all') {
//       filter.category = category;
//     }

//     if (warehouse && warehouse !== 'all') {
//       filter.warehouse = warehouse;
//     }

//     if (status && status !== 'all') {
//       filter.status = status;
//     }

//     if (minPrice || maxPrice) {
//       filter.price = {};
//       if (minPrice) filter.price.$gte = parseFloat(minPrice);
//       if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
//     }

//     // Build sort
//     const sort = {};
//     sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

//     // Fetch products with pagination
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const skip = (page - 1) * limit;

//     const [products, totalProducts] = await Promise.all([
//       Product.find(filter)
//         .populate("category", "name")
//         .populate("warehouse", "name")
//         .sort(sort)
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       Product.countDocuments(filter)
//     ]);

//     // Get filters data
//     const categories = await Category.find().lean();
//     const warehouses = await Warehouse.find({ vendor: userId }).lean();

//     res.render("vendor/products", {
//       active: "products",
//       products,
//       categories,
//       warehouses,
//       user: req.session.user,
//       filter: req.query,
//       pagination: {
//         page,
//         limit,
//         total: totalProducts,
//         pages: Math.ceil(totalProducts / limit)
//       },
//       stats: {
//         total: totalProducts,
//         active: await Product.countDocuments({ vendor: userId, status: "Enabled" }),
//         lowStock: await Product.countDocuments({ vendor: userId, stock: { $lt: 10 } })
//       }
//     });
//   } catch (error) {
//     console.error("Vendor Products Error:", error);
//     req.flash("error", "Unable to load products");
//     res.redirect("/vendor/dashboard");
//   }
// };

// /* =========================
//    WAREHOUSE DETAILS VIEW
// ========================= */
// exports.warehouseDetail = async (req, res) => {
//   try {
//     const userId = req.session.userId;
//     const warehouseId = req.params.id;

//     // Get warehouse
//     const warehouse = await Warehouse.findOne({
//       _id: warehouseId,
//       vendor: userId
//     }).lean();

//     if (!warehouse) {
//       req.flash("error", "Warehouse not found");
//       return res.redirect("/vendor/warehouse");
//     }

//     // Get warehouse products with filters
//     const { search, category, status, minStock, maxStock } = req.query;
//     const filter = { 
//       vendor: userId,
//       warehouse: warehouseId 
//     };

//     if (search) {
//       filter.$or = [
//         { title: { $regex: search, $options: 'i' } },
//         { description: { $regex: search, $options: 'i' } }
//       ];
//     }

//     if (category && category !== 'all') {
//       filter.category = category;
//     }

//     if (status && status !== 'all') {
//       filter.status = status;
//     }

//     if (minStock || maxStock) {
//       filter.stock = {};
//       if (minStock) filter.stock.$gte = parseInt(minStock);
//       if (maxStock) filter.stock.$lte = parseInt(maxStock);
//     }

//     // Get products
//     const products = await Product.find(filter)
//       .populate("category", "name")
//       .sort({ createdAt: -1 })
//       .lean();

//     // Get warehouse orders
//     const orders = await Order.find({
//       "items.vendor": userId
//     })
//       .populate("seller", "name email")
//       .populate("items.product", "title price")
//       .lean();

//     const warehouseOrders = orders
//       .filter(order => {
//         return order.items.some(item => 
//           item.product && item.product.warehouse && 
//           item.product.warehouse.toString() === warehouseId
//         );
//       })
//       .map(order => {
//         const warehouseItems = order.items.filter(item => 
//           item.product && item.product.warehouse && 
//           item.product.warehouse.toString() === warehouseId
//         );
        
//         return {
//           ...order,
//           warehouseTotal: warehouseItems.reduce((sum, item) => 
//             sum + (item.price * item.quantity), 0
//           ),
//           warehouseItems
//         };
//       });

//     // Warehouse statistics
//     const warehouseStats = {
//       totalProducts: products.length,
//       totalOrders: warehouseOrders.length,
//       totalRevenue: warehouseOrders.reduce((sum, order) => sum + order.warehouseTotal, 0),
//       lowStockProducts: products.filter(p => p.stock < 10).length,
//       outOfStockProducts: products.filter(p => p.stock === 0).length
//     };

//     res.render("vendor/warehouse_detail", {
//       active: "warehouse",
//       warehouse,
//       products,
//       orders: warehouseOrders,
//       stats: warehouseStats,
//       user: req.session.user,
//       filter: req.query
//     });
//   } catch (error) {
//     console.error("Warehouse Detail Error:", error);
//     req.flash("error", "Unable to load warehouse details");
//     res.redirect("/vendor/warehouse");
//   }
// };

/* =========================
   ENHANCED ORDERS WITH FILTERS
========================= */
// exports.orders = async (req, res) => {
//   try {
//     if (!req.session.userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const vendorId = req.session.userId;
//     const { 
//       status, 
//       dateFrom, 
//       dateTo, 
//       minAmount, 
//       maxAmount,
//       search,
//       sortBy = "createdAt",
//       sortOrder = "desc"
//     } = req.query;

//     // Build date filter
//     const dateFilter = {};
//     if (dateFrom) dateFilter.$gte = new Date(dateFrom);
//     if (dateTo) {
//       const dateToObj = new Date(dateTo);
//       dateToObj.setHours(23, 59, 59, 999);
//       dateFilter.$lte = dateToObj;
//     }

//     // Build filter
//     const filter = {
//       "items.vendor": vendorId
//     };

//     if (status && status !== 'all') {
//       filter.status = status;
//     }

//     if (dateFrom || dateTo) {
//       filter.createdAt = dateFilter;
//     }

//     if (search) {
//       filter.$or = [
//         { _id: { $regex: search, $options: 'i' } },
//         { "seller.name": { $regex: search, $options: 'i' } },
//         { "seller.email": { $regex: search, $options:  'i' } }
//       ];
//     }

//     // Build sort
//     const sort = {};
//     sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

//     // Pagination
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const skip = (page - 1) * limit;

//     // Fetch orders
//     const [orders, totalOrders] = await Promise.all([
//       Order.find(filter)
//         .populate("seller", "name email phone")
//         .populate("items.product", "title price image")
//         .sort(sort)
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       Order.countDocuments(filter)
//     ]);

//     // Process orders to show vendor-specific items
//     const vendorOrders = orders.map(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === vendorId.toString()
//       );

//       return {
//         ...order,
//         vendorItems,
//         vendorTotal: vendorItems.reduce(
//           (sum, i) => sum + i.price * i.quantity,
//           0
//         ),
//         itemCount: vendorItems.length
//       };
//     });

//     // Calculate statistics
//     const allOrders = await Order.find({
//       "items.vendor": vendorId,
//       "payment.status": "paid"
//     }).lean();

//     const orderStats = {
//       total: allOrders.length,
//       totalRevenue: allOrders.reduce((sum, order) => {
//         const vendorItems = order.items.filter(
//           item => item.vendor.toString() === vendorId.toString()
//         );
//         return sum + vendorItems.reduce(
//           (itemSum, item) => itemSum + (item.price * item.quantity),
//           0
//         );
//       }, 0),
//       pending: allOrders.filter(o => o.status === 'placed').length,
//       delivered: allOrders.filter(o => o.status === 'delivered').length,
//       cancelled: allOrders.filter(o => o.status === 'cancelled').length
//     };

//     res.render("vendor/orders", {
//       active: "orders",
//       orders: vendorOrders,
//       stats: orderStats,
//       user: req.session.user,
//       filter: req.query,
//       pagination: {
//         page,
//         limit,
//         total: totalOrders,
//         pages: Math.ceil(totalOrders / limit)
//       }
//     });

//   } catch (error) {
//     console.error("Vendor Orders Error:", error);
//     req.flash("error", "Unable to load orders");
//     res.redirect("/vendor/dashboard");
//   }
// };

/* =========================
   ANALYTICS DASHBOARD
========================= */
// exports.analytics = async (req, res) => {
//   try {
//     const userId = req.session.userId;
//     const { period = 'month' } = req.query;

//     // Get date range based on period
//     const dateRange = getDateRange(period);

//     // Sales data for chart
//     const salesData = await Order.aggregate([
//       { $unwind: "$items" },
//       { $match: { 
//         "items.vendor": userId,
//         "payment.status": "paid",
//         createdAt: { $gte: dateRange.start, $lte: dateRange.end }
//       }},
//       {
//         $group: {
//           _id: {
//             $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
//           },
//           totalSales: { $sum: 1 },
//           totalRevenue: { 
//             $sum: { $multiply: ["$items.price", "$items.quantity"] }
//           }
//         }
//       },
//       { $sort: { _id: 1 } }
//     ]);

//     // Top products
//     const topProducts = await Order.aggregate([
//       { $unwind: "$items" },
//       { $match: { 
//         "items.vendor": userId,
//         "payment.status": "paid",
//         createdAt: { $gte: dateRange.start, $lte: dateRange.end }
//       }},
//       {
//         $group: {
//           _id: "$items.product",
//           totalSold: { $sum: "$items.quantity" },
//           totalRevenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } }
//         }
//       },
//       { $sort: { totalSold: -1 } },
//       { $limit: 10 },
//       {
//         $lookup: {
//           from: "products",
//           localField: "_id",
//           foreignField: "_id",
//           as: "product"
//         }
//       },
//       { $unwind: "$product" }
//     ]);

//     // Warehouse performance
//     const warehousePerformance = await Order.aggregate([
//       { $unwind: "$items" },
//       { $match: { 
//         "items.vendor": userId,
//         "payment.status": "paid",
//         createdAt: { $gte: dateRange.start, $lte: dateRange.end }
//       }},
//       {
//         $lookup: {
//           from: "products",
//           localField: "items.product",
//           foreignField: "_id",
//           as: "productDetails"
//         }
//       },
//       { $unwind: "$productDetails" },
//       {
//         $group: {
//           _id: "$productDetails.warehouse",
//           totalOrders: { $sum: 1 },
//           totalRevenue: { 
//             $sum: { $multiply: ["$items.price", "$items.quantity"] }
//           },
//           avgOrderValue: { 
//             $avg: { $multiply: ["$items.price", "$items.quantity"] }
//           }
//         }
//       },
//       {
//         $lookup: {
//           from: "warehouses",
//           localField: "_id",
//           foreignField: "_id",
//           as: "warehouse"
//         }
//       },
//       { $unwind: "$warehouse" }
//     ]);

//     // Customer demographics
//     const customerDemographics = await Order.aggregate([
//       { $unwind: "$items" },
//       { $match: { 
//         "items.vendor": userId,
//         "payment.status": "paid",
//         createdAt: { $gte: dateRange.start, $lte: dateRange.end }
//       }},
//       {
//         $group: {
//           _id: "$seller",
//           totalOrders: { $sum: 1 },
//           totalSpent: { 
//             $sum: { $multiply: ["$items.price", "$items.quantity"] }
//           }
//         }
//       },
//       { $sort: { totalSpent: -1 } },
//       { $limit: 10 },
//       {
//         $lookup: {
//           from: "users",
//           localField: "_id",
//           foreignField: "_id",
//           as: "customer"
//         }
//       },
//       { $unwind: "$customer" }
//     ]);

//     // Calculate KPI metrics
//     const kpis = {
//       totalRevenue: salesData.reduce((sum, item) => sum + item.totalRevenue, 0),
//       totalOrders: salesData.reduce((sum, item) => sum + item.totalSales, 0),
//       avgOrderValue: salesData.length > 0 
//         ? salesData.reduce((sum, item) => sum + item.totalRevenue, 0) / 
//           salesData.reduce((sum, item) => sum + item.totalSales, 0) 
//         : 0,
//       conversionRate: 0.65, // This would come from analytics data
//       customerRetention: 0.78 // This would come from analytics data
//     };

//     res.render("vendor/analytics", {
//       active: "analytics",
//       user: req.session.user,
//       salesData: JSON.stringify(salesData),
//       topProducts,
//       warehousePerformance,
//       customerDemographics,
//       kpis,
//       period,
//       dateRange
//     });

//   } catch (error) {
//     console.error("Analytics Error:", error);
//     req.flash("error", "Unable to load analytics");
//     res.redirect("/vendor/dashboard");
//   }
// };

// Helper function for date ranges
function getDateRange(period) {
  const end = new Date();
  const start = new Date();
  
  switch(period) {
    case 'week':
      start.setDate(end.getDate() - 7);
      break;
    case 'month':
      start.setMonth(end.getMonth() - 1);
      break;
    case 'quarter':
      start.setMonth(end.getMonth() - 3);
      break;
    case 'year':
      start.setFullYear(end.getFullYear() - 1);
      break;
    default:
      start.setMonth(end.getMonth() - 1);
  }
  
  return { start, end };
}



// controllers/vendor/orderController.js
// exports.orders = async (req, res) => {
//   try {
//     if (!req.session.userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const vendorId = req.session.userId;
//     const { 
//       status, 
//       dateFrom, 
//       dateTo, 
//       minAmount, 
//       maxAmount,
//       search,
//       sortBy = "createdAt",
//       sortOrder = "desc"
//     } = req.query;

//     // Build date filter
//     const dateFilter = {};
//     if (dateFrom) dateFilter.$gte = new Date(dateFrom);
//     if (dateTo) {
//       const dateToObj = new Date(dateTo);
//       dateToObj.setHours(23, 59, 59, 999);
//       dateFilter.$lte = dateToObj;
//     }

//     // Build filter - only vendor's items
//     const filter = {
//       "items.vendor": vendorId,
//       "payment.status": "paid" // Only show paid orders
//     };

//     if (status && status !== 'all') {
//       if (status === 'acknowledgment_pending') {
//         filter["acknowledgment.taken"] = false;
//         filter["vendorStatus"] = "placed";
//       } else {
//         filter["vendorStatus"] = status;
//       }
//     }

//     if (dateFrom || dateTo) {
//       filter.createdAt = dateFilter;
//     }

//     if (search) {
//       filter.$or = [
//         { _id: { $regex: search, $options: 'i' } },
//         { "seller.name": { $regex: search, $options: 'i' } },
//         { "seller.email": { $regex: search, $options:  'i' } }
//       ];
//     }

//     // Build sort
//     const sort = {};
//     sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

//     // Pagination
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const skip = (page - 1) * limit;

//     // Fetch orders
//     const [orders, totalOrders] = await Promise.all([
//       Order.find(filter)
//         .populate("seller", "name email phone")
//         .populate("items.product", "title price image")
//         .sort(sort)
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       Order.countDocuments(filter)
//     ]);

//     // Process orders to show vendor-specific items
//     const vendorOrders = orders.map(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === vendorId.toString()
//       );

//       return {
//         ...order,
//         vendorItems,
//         vendorTotal: vendorItems.reduce(
//           (sum, i) => sum + i.price * i.quantity,
//           0
//         ),
//         itemCount: vendorItems.length
//       };
//     }).filter(order => order.vendorItems.length > 0);

//     // Calculate statistics
//     const allOrders = await Order.find({
//       "items.vendor": vendorId,
//       "payment.status": "paid"
//     }).lean();

//     const orderStats = {
//       total: allOrders.length,
//       totalRevenue: allOrders.reduce((sum, order) => {
//         const vendorItems = order.items.filter(
//           item => item.vendor.toString() === vendorId.toString()
//         );
//         return sum + vendorItems.reduce(
//           (itemSum, item) => itemSum + (item.price * item.quantity),
//           0
//         );
//       }, 0),
//       placed: allOrders.filter(o => o.vendorStatus === 'placed').length,
//       confirmed: allOrders.filter(o => o.vendorStatus === 'confirmed').length,
//       shipped: allOrders.filter(o => o.vendorStatus === 'shipped').length,
//       delivered: allOrders.filter(o => o.vendorStatus === 'delivered').length,
//       cancelled: allOrders.filter(o => o.vendorStatus === 'cancelled').length
//     };

//     res.render("vendor/orders", {
//       active: "orders",
//       orders: vendorOrders,
//       stats: orderStats,
//       user: req.session.user,
//       filter: req.query,
//       pagination: {
//         page,
//         limit,
//         total: totalOrders,
//         pages: Math.ceil(totalOrders / limit)
//       }
//     });

//   } catch (error) {
//     console.error("Vendor Orders Error:", error);
//     req.flash("error", "Unable to load orders");
//     res.redirect("/vendor/dashboard");
//   }
// };

// exports.orderView = async (req, res) => {
//   try {
//     const vendorId = req.session.userId;
//     const orderId = req.params.id;

//     if (!vendorId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     // Fetch vendor details
//     const vendor = await Vendor.findOne({ user: vendorId }).lean();
//     if (!vendor) {
//       req.flash("error", "Vendor profile not found");
//       return res.redirect("/vendor/dashboard");
//     }

//     // Fetch order with product and warehouse details
//     const order = await Order.findById(orderId)
//       .populate({
//         path: "seller",
//         select: "name email phone BusinessName officeLocations"
//       })
//       .populate({
//         path: "items.product",
//         select: "title price image category warehouse",
//         populate: [
//           {
//             path: "category",
//             select: "title"
//           },
//           {
//             path: "warehouse",
//             select: "name address city state pincode"
//           }
//         ]
//       })
//       .lean();

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/vendor/orders");
//     }

//     // Filter only this vendor's items
//     const vendorItems = order.items.filter(
//       item => item.vendor.toString() === vendorId.toString()
//     );

//     if (vendorItems.length === 0) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/vendor/orders");
//     }

//     // Ensure acknowledgment field exists
//     const acknowledgment = order.acknowledgment || {
//       taken: false,
//       sellerDecision: 'pending',
//       adminAction: 'pending'
//     };

//     // Ensure payment field exists
//     const payment = order.payment || {
//       status: 'pending'
//     };

//     // Ensure vendorPayment field exists
//     const vendorPayment = order.vendorPayment || {
//       status: 'pending'
//     };

//     // Vendor total
//     const vendorTotal = vendorItems.reduce(
//       (sum, i) => sum + i.price * i.quantity,
//       0
//     );

//     // Check if vendor can take acknowledgment
//     const canTakeAcknowledgment = 
//       payment.status === 'paid' && 
//       order.vendorStatus === 'placed' && 
//       !acknowledgment.taken;

//     // Check payment status for vendor
//     let vendorPaymentMessage = '';
//     if (acknowledgment.sellerDecision === 'accepted' && acknowledgment.adminAction === 'payment_done') {
//       vendorPaymentMessage = 'Payment received successfully';
//     } else if (acknowledgment.sellerDecision === 'accepted' && vendorPayment.status === 'completed') {
//       vendorPaymentMessage = 'Payment completed';
//     } else if (acknowledgment.sellerDecision === 'accepted') {
//       vendorPaymentMessage = 'Payment will be processed in 24-48 hours';
//     } else if (acknowledgment.sellerDecision === 'declined' && order.sellerRefund?.status === 'completed') {
//       vendorPaymentMessage = 'Refund processed to customer';
//     }

//     // 100% GUARANTEED SOLUTION: Extract seller address from officeLocations
//     let sellerAddress = "Address Not Provided";
//     let sellerCityState = "";
    
//     if (order.seller && order.seller.officeLocations && order.seller.officeLocations.length > 0) {
//       // Get primary office or first office
//       const primaryOffice = order.seller.officeLocations.find(office => office.primary) || order.seller.officeLocations[0];
      
//       if (primaryOffice.address) {
//         // Build full address if available
//         if (primaryOffice.address.fullAddress) {
//           sellerAddress = primaryOffice.address.fullAddress;
//         }
        
//         // Build city/state info
//         const cityStateParts = [];
//         if (primaryOffice.address.city) cityStateParts.push(primaryOffice.address.city);
//         if (primaryOffice.address.state) cityStateParts.push(primaryOffice.address.state);
//         if (cityStateParts.length > 0) {
//           sellerCityState = cityStateParts.join(', ');
//         }
        
//         // If no full address but we have city/state, use that
//         if (sellerAddress === "Address Not Provided" && sellerCityState) {
//           sellerAddress = sellerCityState;
//           if (primaryOffice.address.pinCode) {
//             sellerAddress += ` - ${primaryOffice.address.pinCode}`;
//           }
//         }
        
//         // Add pincode to full address if available
//         if (sellerAddress !== "Address Not Provided" && primaryOffice.address.pinCode) {
//           sellerAddress += ` (PIN: ${primaryOffice.address.pinCode})`;
//         }
//       }
//     }

//     // Fetch stats for sidebar
//     const allOrders = await Order.find({ "items.vendor": vendorId }).lean();
//     const vendorAllOrders = allOrders.map(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === vendorId.toString()
//       );
//       return {
//         ...order,
//         vendorItems,
//         vendorTotal: vendorItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
//       };
//     }).filter(order => order.vendorItems.length > 0);

//     const navStats = {
//       products: await Product.countDocuments({ vendor: vendorId }),
//       orders: vendorAllOrders.length,
//       warehouses: await Warehouse.countDocuments({ vendor: vendorId })
//     };

//     return res.render("vendor/order_view", {
//       active: "orders",
//       order: {
//         ...order,
//         acknowledgment: acknowledgment,
//         payment: payment,
//         vendorPayment: vendorPayment
//       },
//       seller: {
//         ...order.seller,
//         address: sellerAddress, // Adding the guaranteed address
//         cityState: sellerCityState
//       },
//       items: vendorItems,
//       vendorTotal,
//       canTakeAcknowledgment,
//       vendorPaymentMessage,
//       user: req.session.user,
//       vendor: vendor,
//       stats: navStats
//     }); 

//   } catch (error) {
//     console.error("Order View Error:", error);
//     req.flash("error", "Unable to load order");
//     res.redirect("/vendor/orders");
//   }
// };
// Take acknowledgment
// exports.takeAcknowledgment = async (req, res) => {
//   try {
//     const vendorId = req.session.userId;
//     const orderId = req.params.id;

//     // Find order with populated seller details
//     const order = await Order.findById(orderId)
//       .populate("seller", "name email phone")
//       .populate({
//         path: "items.vendor",
//         select: "username companyName email"
//       });

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/vendor/orders");
//     }

//     // Get current vendor info
//     const currentVendor = await Vendor.findOne({ user: vendorId });
//     if (!currentVendor) {
//       req.flash("error", "Vendor not found");
//       return res.redirect("/vendor/orders");
//     }

//     // Check if vendor is part of this order
//     const vendorItems = order.items.filter(
//       item => item.vendor._id.toString() === vendorId.toString()
//     );

//     if (vendorItems.length === 0) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/vendor/orders");
//     }

//     // Check conditions for taking acknowledgment
//     if (order.payment.status !== 'paid') {
//       req.flash("error", "Payment not completed yet");
//       return res.redirect(`/vendor/orders/${orderId}`);
//     }

//     if (order.acknowledgment && order.acknowledgment.taken) {
//       req.flash("error", "Acknowledgment already taken");
//       return res.redirect(`/vendor/orders/${orderId}`);
//     }

//     // Calculate vendor's total items
//     const vendorOrderItems = order.items.filter(item => 
//       item.vendor._id.toString() === vendorId.toString()
//     );
    
//     const totalQuantity = vendorOrderItems.reduce((sum, item) => sum + item.quantity, 0);
//     const totalAmount = vendorOrderItems.reduce((sum, item) => sum + (item.quantity * item.price), 0);

//     // Initialize acknowledgment if not exists
//     if (!order.acknowledgment) {
//       order.acknowledgment = {};
//     }

//     // Update acknowledgment
//     order.acknowledgment.taken = true;
//     order.acknowledgment.takenAt = new Date();
//     order.acknowledgment.vendorId = vendorId;
//     order.acknowledgment.vendorName = currentVendor.companyName || currentVendor.username;
//     order.acknowledgment.sellerDecision = 'pending';
//     order.acknowledgment.decisionDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    
//     // Update vendor status for all vendor's items
//     order.items.forEach(item => {
//       if (item.vendor._id.toString() === vendorId.toString()) {
//         item.vendorStatus = 'acknowledged';
//         item.acknowledgedAt = new Date();
//       }
//     });

//     await order.save();

//     // ============ CREATE NOTICE FOR SELLER ============
//     if (order.seller) {
//       await Notice.create({
//         title: `Order Acknowledged by Vendor 🛒`,
//         content: `Vendor "${currentVendor.companyName || currentVendor.username}" has acknowledged order #${order._id.toString().slice(-8).toUpperCase()}.\n\n• Order ID: ${order._id.toString().slice(-8).toUpperCase()}\n• Vendor: ${currentVendor.companyName || currentVendor.username}\n• Items: ${vendorOrderItems.length} item(s)\n• Quantity: ${totalQuantity}\n• Amount: ₹${totalAmount}\n• Acknowledged At: ${new Date().toLocaleString()}\n\nPlease Accept or Reject this vendor's items within 24 hours.`,
//         type: "info",
//         targetAudience: ["seller"],
//         specificUser: order.seller._id,
//         specificEmail: order.seller.email,
//         priority: "high",
//         isActive: true,
//         startDate: new Date(),
//         endDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours expiry
//         createdBy: vendorId,
//         targetId: order.seller._id
//       });
//       console.log(`✅ Notice created for seller: ${order.seller.email}`);
//     }

//     // ============ SEND EMAIL TO SELLER ============
//     if (order.seller?.email) {
//       try {
//         await EmailService.sendOrderAcknowledgmentToSeller(
//           order.seller.email,
//           {
//             orderId: order._id.toString().slice(-8).toUpperCase(),
//             sellerName: order.seller.name,
//             vendorName: currentVendor.companyName || currentVendor.username,
//             vendorEmail: currentVendor.email,
//             acknowledgmentTime: new Date().toLocaleString(),
//             items: vendorOrderItems.map(item => ({
//               productName: item.productName || 'Product',
//               quantity: item.quantity,
//               price: item.price,
//               total: item.quantity * item.price
//             })),
//             totalQuantity: totalQuantity,
//             totalAmount: totalAmount,
//             decisionDeadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleString(),
//             orderLink: `${process.env.APP_URL}/seller/orders/${order._id}`
//           }
//         );
//         console.log(`✅ Acknowledgment email sent to seller: ${order.seller.email}`);
//       } catch (emailError) {
//         console.error("❌ Error sending email to seller:", emailError.message);
//         // Continue even if email fails
//       }
//     }

//     req.flash("success", "Acknowledgment taken successfully. Seller notified for decision.");
//     res.redirect(`/vendor/orders/${orderId}`);

//   } catch (error) {
//     console.error("Take Acknowledgment Error:", error);
//     req.flash("error", "Unable to take acknowledgment");
//     res.redirect("/vendor/orders");
//   }
// };
// exports.takeAcknowledgment = async (req, res) => {
//   try {
//     const vendorId = req.session.userId; // User ID
//     const orderId = req.params.id;

//     // Find order
//     const order = await Order.findById(orderId)
//       .populate("seller", "name email phone");

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/vendor/orders");
//     }

//     // Get current vendor info
//     const currentVendor = await Vendor.findOne({ user: vendorId });
//     if (!currentVendor) {
//       req.flash("error", "Vendor not found");
//       return res.redirect("/vendor/orders");
//     }

//     // Check if vendor is part of this order
//     const vendorItems = order.items.filter(
//       item => item.vendor.toString() === vendorId.toString()
//     );

//     if (vendorItems.length === 0) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/vendor/orders");
//     }

//     // Check conditions for taking acknowledgment
//     if (order.payment.status !== 'paid') {
//       req.flash("error", "Payment not completed yet");
//       return res.redirect(`/vendor/orders/${orderId}`);
//     }

//     if (order.acknowledgment && order.acknowledgment.taken) {
//       req.flash("error", "Acknowledgment already taken");
//       return res.redirect(`/vendor/orders/${orderId}`);
//     }

//     // Calculate vendor's total items
//     const vendorOrderItems = order.items.filter(item => 
//       item.vendor.toString() === vendorId.toString()
//     );
    
//     const totalQuantity = vendorOrderItems.reduce((sum, item) => sum + item.quantity, 0);
//     const totalAmount = vendorOrderItems.reduce((sum, item) => sum + (item.quantity * item.price), 0);

//     // ✅ PROPERLY store vendor in acknowledgment
//     order.acknowledgment = {
//       taken: true,
//       takenAt: new Date(),
//       vendor: vendorId, // ✅ Store vendor User ID
//       sellerDecision: 'pending'
//     };
    
//     // Update vendor status for all vendor's items
//     order.items.forEach(item => {
//       if (item.vendor.toString() === vendorId.toString()) {
//         item.vendorStatus = 'acknowledged';
//       }
//     });

//     await order.save();

//     // Get seller details
//     const seller = await User.findById(order.seller);

//     // ============ CREATE NOTICE FOR SELLER ============
//     if (seller) {
//       await Notice.create({
//         title: `Order Acknowledged by Vendor 🛒`,
//         content: `Vendor "${currentVendor.companyName || currentVendor.username}" has acknowledged order #${order._id.toString().slice(-8).toUpperCase()}.\n\n• Order ID: ${order._id.toString().slice(-8).toUpperCase()}\n• Vendor: ${currentVendor.companyName || currentVendor.username}\n• Items: ${vendorOrderItems.length} item(s)\n• Quantity: ${totalQuantity}\n• Amount: ₹${totalAmount}\n• Acknowledged At: ${new Date().toLocaleString()}\n\nPlease Accept or Reject this vendor's items.`,
//         type: "info",
//         targetAudience: ["seller"],
//         specificUser: seller._id,
//         specificEmail: seller.email,
//         priority: "high",
//         isActive: true,
//         startDate: new Date(),
//         createdBy: vendorId,
//         targetId: seller._id
//       });
//       console.log(`✅ Notice created for seller: ${seller.email}`);
//     }

//     // ============ CREATE NOTICE FOR VENDOR ITSELF ============ ✅ ADDED THIS SECTION
//     await Notice.create({
//       title: "Acknowledgment Sent ✅",
//       content: `You have successfully acknowledged Order #${order._id.toString().slice(-8).toUpperCase()}.\n\n• Seller: ${seller?.name || 'Unknown'}\n• Your Items: ${vendorOrderItems.length} item(s)\n• Total Quantity: ${totalQuantity}\n• Your Amount: ₹${totalAmount}\n• Acknowledged At: ${new Date().toLocaleString()}\n\nSeller has been notified to Accept or Reject.`,
//       type: "info",
//       targetAudience: ["vendor"],
//       specificUser: vendorId,
//       priority: "medium",
//       isActive: true,
//       startDate: new Date(),
//       createdBy: vendorId,
//       targetId: vendorId
//     });
//     console.log(`✅ Self-notice created for vendor`);

//     // ============ CREATE NOTICE FOR ADMIN (SHORT) ============
//     const adminUser = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });
//     if (adminUser) {
//       await Notice.create({
//         title: `Vendor Reached - Order #${order._id.toString().slice(-8).toUpperCase()}`,
//         content: `Vendor ${currentVendor.companyName || currentVendor.username} reached at delivery address.`,
//         type: "info",
//         targetAudience: ["admin"],
//         priority: "low",
//         isActive: true,
//         startDate: new Date(),
//         createdBy: vendorId,
//         targetId: adminUser._id
//       });
//       console.log(`✅ Short notice created for admin`);
//     }

//     // ============ SEND EMAIL TO SELLER ============
//     if (seller?.email) {
//       try {
//         await EmailService.sendOrderAcknowledgmentToSeller(
//           seller.email,
//           {
//             orderId: order._id.toString().slice(-8).toUpperCase(),
//             sellerName: seller.name,
//             vendorName: currentVendor.companyName || currentVendor.username,
//             vendorEmail: currentVendor.email,
//             acknowledgmentTime: new Date().toLocaleString(),
//             items: vendorOrderItems.map(item => ({
//               productName: 'Product',
//               quantity: item.quantity,
//               price: item.price,
//               total: item.quantity * item.price
//             })),
//             totalQuantity: totalQuantity,
//             totalAmount: totalAmount,
//             orderLink: `${process.env.APP_URL}/seller/orders/${order._id}`
//           }
//         );
//         console.log(`✅ Acknowledgment email sent to seller: ${seller.email}`);
//       } catch (emailError) {
//         console.error("❌ Error sending email to seller:", emailError.message);
//       }
//     }

//     // ============ SEND EMAIL TO ADMIN (SHORT) ============
//     if (adminUser?.email) {
//       try {
//         await EmailService.sendVendorReachedToAdmin(
//           adminUser.email,
//           {
//             orderId: order._id.toString().slice(-8).toUpperCase(),
//             vendorName: currentVendor.companyName || currentVendor.username,
//             sellerName: seller?.name || 'Unknown',
//             time: new Date().toLocaleString()
//           }
//         );
//         console.log(`✅ Short email sent to admin: ${adminUser.email}`);
//       } catch (emailError) {
//         console.error("❌ Error sending email to admin:", emailError.message);
//       }
//     }

//     req.flash("success", "Acknowledgment taken successfully. Seller notified for decision.");
//     res.redirect(`/vendor/orders/${orderId}`);

//   } catch (error) {
//     console.error("Take Acknowledgment Error:", error);
//     req.flash("error", "Unable to take acknowledgment");
//     res.redirect("/vendor/orders");
//   }
// };

// exports.orderView = async (req, res) => {
//   try {
//     const vendorId = req.session.userId;
//     const orderId = req.params.id;

//     if (!vendorId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     // Fetch vendor details
//     const vendor = await Vendor.findOne({ user: vendorId }).lean();
//     if (!vendor) {
//       req.flash("error", "Vendor profile not found");
//       return res.redirect("/vendor/dashboard");
//     }

//     // FIRST: Get the order with seller ID
//     const order = await Order.findById(orderId)
//       .populate({
//         path: "seller",
//         select: "name email phone" // Get basic info from User model
//       })
//       .populate({
//         path: "items.product",
//         select: "title price image category warehouse",
//         populate: [
//           {
//             path: "category",
//             select: "title"
//           },
//           {
//             path: "warehouse",
//             select: "name address city state pincode"
//           }
//         ]
//       })
//       .lean();

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/vendor/orders");
//     }

//     // SECOND: Get seller details from Seller schema using userId
//     const sellerDetails = await Seller.findOne({ userId: order.seller._id })
//       .select("BusinessName BusinessType officeLocations PersonalDetails BusinessDetails")
//       .lean();

//     // Filter only this vendor's items
//     const vendorItems = order.items.filter(
//       item => item.vendor.toString() === vendorId.toString()
//     );

//     if (vendorItems.length === 0) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/vendor/orders");
//     }

//     // Ensure acknowledgment field exists
//     const acknowledgment = order.acknowledgment || {
//       taken: false,
//       sellerDecision: 'pending',
//       adminAction: 'pending'
//     };

//     // Ensure payment field exists
//     const payment = order.payment || {
//       status: 'pending'
//     };

//     // Ensure vendorPayment field exists
//     const vendorPayment = order.vendorPayment || {
//       status: 'pending'
//     };

//     // Vendor total
//     const vendorTotal = vendorItems.reduce(
//       (sum, i) => sum + i.price * i.quantity,
//       0
//     );

//     // Check if vendor can take acknowledgment
//     const canTakeAcknowledgment = 
//       payment.status === 'paid' && 
//       order.vendorStatus === 'placed' && 
//       !acknowledgment.taken;

//     // Check payment status for vendor
//     let vendorPaymentMessage = '';
//     if (acknowledgment.sellerDecision === 'accepted' && acknowledgment.adminAction === 'payment_done') {
//       vendorPaymentMessage = 'Payment received successfully';
//     } else if (acknowledgment.sellerDecision === 'accepted' && vendorPayment.status === 'completed') {
//       vendorPaymentMessage = 'Payment completed';
//     } else if (acknowledgment.sellerDecision === 'accepted') {
//       vendorPaymentMessage = 'Payment will be processed in 24-48 hours';
//     } else if (acknowledgment.sellerDecision === 'declined' && order.sellerRefund?.status === 'completed') {
//       vendorPaymentMessage = 'Refund processed to customer';
//     }

//     // 100% GUARANTEED: Get address from Seller schema officeLocations
//     let sellerAddress = "Address Not Provided";
//     let sellerCityState = "";
//     let officeName = "";
//     let gstin = "";
    
//     if (sellerDetails?.officeLocations && sellerDetails.officeLocations.length > 0) {
//       // Get primary office or first office
//       const primaryOffice = sellerDetails.officeLocations.find(office => office.primary) || sellerDetails.officeLocations[0];
      
//       if (primaryOffice.address) {
//         // Build full address if available
//         if (primaryOffice.address.fullAddress) {
//           sellerAddress = primaryOffice.address.fullAddress;
//         }
        
//         // Build city/state info
//         const cityStateParts = [];
//         if (primaryOffice.address.city) cityStateParts.push(primaryOffice.address.city);
//         if (primaryOffice.address.state) cityStateParts.push(primaryOffice.address.state);
//         if (cityStateParts.length > 0) {
//           sellerCityState = cityStateParts.join(', ');
//         }
        
//         // If no full address but we have city/state, use that
//         if (sellerAddress === "Address Not Provided" && sellerCityState) {
//           sellerAddress = sellerCityState;
//           if (primaryOffice.address.pinCode) {
//             sellerAddress += ` - ${primaryOffice.address.pinCode}`;
//           }
//         }
        
//         // Add pincode to full address if available
//         if (sellerAddress !== "Address Not Provided" && primaryOffice.address.pinCode) {
//           sellerAddress += ` (PIN: ${primaryOffice.address.pinCode})`;
//         }
        
//         // Get office name and GSTIN
//         if (primaryOffice.officeName) officeName = primaryOffice.officeName;
//         if (primaryOffice.gstin) gstin = primaryOffice.gstin;
//       }
//     }

//     // Combine user data from User schema with seller data from Seller schema
//     const combinedSeller = {
//       // From User schema (basic info)
//       ...order.seller,
//       // From Seller schema (business info)
//       BusinessName: sellerDetails?.BusinessName || "Not Provided",
//       BusinessType: sellerDetails?.BusinessType || "Not Provided",
//       officeLocations: sellerDetails?.officeLocations || [],
//       PersonalDetails: sellerDetails?.PersonalDetails || [],
//       BusinessDetails: sellerDetails?.BusinessDetails || [],
//       // Address info we extracted
//       address: sellerAddress,
//       cityState: sellerCityState,
//       officeName: officeName,
//       gstin: gstin
//     };

//     // Fetch stats for sidebar
//     const allOrders = await Order.find({ "items.vendor": vendorId }).lean();
//     const vendorAllOrders = allOrders.map(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === vendorId.toString()
//       );
//       return {
//         ...order,
//         vendorItems,
//         vendorTotal: vendorItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
//       };
//     }).filter(order => order.vendorItems.length > 0);

//     const navStats = {
//       products: await Product.countDocuments({ vendor: vendorId }),
//       orders: vendorAllOrders.length,
//       warehouses: await Warehouse.countDocuments({ vendor: vendorId })
//     };

//     return res.render("vendor/order_view", {
//       active: "orders",
//       order: {
//         ...order,
//         acknowledgment: acknowledgment,
//         payment: payment,
//         vendorPayment: vendorPayment
//       },
//       seller: combinedSeller, // Use the COMBINED seller data
//       items: vendorItems,
//       vendorTotal,
//       canTakeAcknowledgment,
//       vendorPaymentMessage,
//       user: req.session.user,
//       vendor: vendor,
//       stats: navStats
//     }); 

//   } catch (error) {
//     console.error("Order View Error:", error);
//     req.flash("error", "Unable to load order");
//     res.redirect("/vendor/orders");
//   }
// };
exports.orderView = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const orderId = req.params.id;

    if (!vendorId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    // Fetch vendor details
    const vendor = await Vendor.findOne({ user: vendorId }).lean();
    if (!vendor) {
      req.flash("error", "Vendor profile not found");
      return res.redirect("/vendor/dashboard");
    }

    // FIRST: Get the order with seller ID
    const order = await Order.findById(orderId)
      .populate({
        path: "seller",
        select: "name email phone"
      })
      .populate({
        path: "items.product",
        select: "title price image category warehouse",
        populate: [
          {
            path: "category",
            select: "title"
          },
          {
            path: "warehouse",
            select: "name address city state pincode"
          }
        ]
      })
      .lean();

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/vendor/orders");
    }

    // SECOND: Get seller details from Seller schema using userId
    const sellerDetails = await Seller.findOne({ userId: order.seller._id })
      .select("BusinessName BusinessType officeLocations PersonalDetails BusinessDetails")
      .lean();

    // Filter only this vendor's items
    const vendorItems = order.items.filter(
      item => item.vendor.toString() === vendorId.toString()
    );

    if (vendorItems.length === 0) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/vendor/orders");
    }

    // Ensure acknowledgment field exists
    const acknowledgment = order.acknowledgment || {
      taken: false,
      sellerDecision: 'pending',
      adminAction: 'pending'
    };

    // Ensure payment field exists
    const payment = order.payment || {
      status: 'pending'
    };

    // Ensure vendorPayment field exists
    const vendorPayment = order.vendorPayment || {
      status: 'pending'
    };

    // Ensure new fields exist
    const shippingUpdates = order.shippingUpdates || [];
    const outForDelivery = order.outForDelivery || { status: false };
    const vendorReached = order.vendorReached || { reached: false };

    // Vendor total
    const vendorTotal = vendorItems.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0
    );

    // Check if vendor can take acknowledgment
    const canTakeAcknowledgment = 
      payment.status === 'paid' && 
      order.vendorStatus === 'out_for_delivery' && 
      outForDelivery.status && 
      !acknowledgment.taken;

    // Check payment status for vendor
    let vendorPaymentMessage = '';
    if (acknowledgment.sellerDecision === 'accepted' && acknowledgment.adminAction === 'payment_done') {
      vendorPaymentMessage = 'Payment received successfully';
    } else if (acknowledgment.sellerDecision === 'accepted' && vendorPayment.status === 'completed') {
      vendorPaymentMessage = 'Payment completed';
    } else if (acknowledgment.sellerDecision === 'accepted') {
      vendorPaymentMessage = 'Payment will be processed in 24-48 hours';
    } else if (acknowledgment.sellerDecision === 'declined' && order.sellerRefund?.status === 'completed') {
      vendorPaymentMessage = 'Refund processed to customer';
    }

    // Get address from Seller schema officeLocations
    let sellerAddress = "Address Not Provided";
    let sellerCityState = "";
    let officeName = "";
    let gstin = "";
    
    if (sellerDetails?.officeLocations && sellerDetails.officeLocations.length > 0) {
      const primaryOffice = sellerDetails.officeLocations.find(office => office.primary) || sellerDetails.officeLocations[0];
      
      if (primaryOffice.address) {
        if (primaryOffice.address.fullAddress) {
          sellerAddress = primaryOffice.address.fullAddress;
        }
        
        const cityStateParts = [];
        if (primaryOffice.address.city) cityStateParts.push(primaryOffice.address.city);
        if (primaryOffice.address.state) cityStateParts.push(primaryOffice.address.state);
        if (cityStateParts.length > 0) {
          sellerCityState = cityStateParts.join(', ');
        }
        
        if (sellerAddress === "Address Not Provided" && sellerCityState) {
          sellerAddress = sellerCityState;
          if (primaryOffice.address.pinCode) {
            sellerAddress += ` - ${primaryOffice.address.pinCode}`;
          }
        }
        
        if (sellerAddress !== "Address Not Provided" && primaryOffice.address.pinCode) {
          sellerAddress += ` (PIN: ${primaryOffice.address.pinCode})`;
        }
        
        if (primaryOffice.officeName) officeName = primaryOffice.officeName;
        if (primaryOffice.gstin) gstin = primaryOffice.gstin;
      }
    }

    // Combine user data from User schema with seller data from Seller schema
    const combinedSeller = {
      ...order.seller,
      BusinessName: sellerDetails?.BusinessName || "Not Provided",
      BusinessType: sellerDetails?.BusinessType || "Not Provided",
      officeLocations: sellerDetails?.officeLocations || [],
      PersonalDetails: sellerDetails?.PersonalDetails || [],
      BusinessDetails: sellerDetails?.BusinessDetails || [],
      address: sellerAddress,
      cityState: sellerCityState,
      officeName: officeName,
      gstin: gstin
    };

    // Fetch stats for sidebar
    const allOrders = await Order.find({ "items.vendor": vendorId }).lean();
    const vendorAllOrders = allOrders.map(order => {
      const vendorItems = order.items.filter(
        item => item.vendor.toString() === vendorId.toString()
      );
      return {
        ...order,
        vendorItems,
        vendorTotal: vendorItems.reduce((sum, i) => sum + i.price * i.quantity, 0)
      };
    }).filter(order => order.vendorItems.length > 0);

    const navStats = {
      products: await Product.countDocuments({ vendor: vendorId }),
      orders: vendorAllOrders.length,
      warehouses: await Warehouse.countDocuments({ vendor: vendorId })
    };

    return res.render("vendor/order_view", {
      active: "orders",
      order: {
        ...order,
        acknowledgment: acknowledgment,
        payment: payment,
        vendorPayment: vendorPayment,
        shippingUpdates: shippingUpdates,
        outForDelivery: outForDelivery,
        vendorReached: vendorReached
      },
      seller: combinedSeller,
      items: vendorItems,
      vendorTotal,
      canTakeAcknowledgment,
      vendorPaymentMessage,
      user: req.session.user,
      vendor: vendor,
      stats: navStats
    }); 

  } catch (error) {
    console.error("Order View Error:", error);
    req.flash("error", "Unable to load order");
    res.redirect("/vendor/orders");
  }
};






exports.pendingPage = async (req, res) => {
  res.render("seller/pending");
};


/* =========================
   DASHBOARD
========================= */
// exports.dashboard = async (req, res) => {
//   try {
//     const userId = req.session.userId;

//     if (!userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     // Get user and vendor
//     const user = await User.findById(userId).lean();
//     const vendor = await Vendor.findOne({ user: user._id }).lean();

//     if (!user || !vendor) {
//       req.flash("error", "Vendor profile not found");
//       return res.redirect("/");
//     }

//     // Calculate stats
//     const productsCount = await Product.countDocuments({ vendor: userId });
//     const ordersCount = await Order.countDocuments({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     });
//     const warehousesCount = await Warehouse.countDocuments({ vendor: userId });
    
//     // Calculate revenue
//     const orders = await Order.find({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     }).lean();
    
//     let totalRevenue = 0;
//     orders.forEach(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === userId.toString()
//       );
//       vendorItems.forEach(item => {
//         totalRevenue += item.price * item.quantity;
//       });
//     });

//     // Get top products (simple version)
//     const topProducts = await Product.find({ vendor: userId })
//       .sort({ createdAt: -1 })
//       .limit(5)
//       .lean();

//     // Get recent orders
//     const recentOrders = await Order.find({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     })
//       .populate("seller", "name email")
//       .sort({ createdAt: -1 })
//       .limit(5)
//       .lean();

//     // Format orders with proper status
//     const formattedRecentOrders = recentOrders.map(order => ({
//       ...order,
//       status: order.vendorStatus || order.sellerStatus || 'placed',
//       formattedStatus: function() {
//         const status = this.status || 'placed';
//         return status.charAt(0).toUpperCase() + status.slice(1);
//       },
//       totalAmount: order.totalAmount || 0
//     }));

//     // Prepare stats object
//     const stats = {
//       products: productsCount,
//       orders: ordersCount,
//       warehouses: warehousesCount,
//       activeWarehouses: await Warehouse.countDocuments({ 
//         vendor: userId, 
//         status: "Active" 
//       }),
//       revenue: totalRevenue,
//       monthlyRevenue: totalRevenue * 0.8 // Simplified - adjust based on your logic
//     };

//     // For side navigation stats
//     const navStats = {
//       products: productsCount,
//       orders: ordersCount,
//       warehouses: warehousesCount
//     };

//     res.render("vendor/dashboard", {
//       active: "dashboard",
//       user,
//       vendor,
//       stats,
//       navStats,
//       topProducts: topProducts.map(product => ({
//         ...product,
//         totalSales: Math.floor(Math.random() * 50) + 10 // Placeholder
//       })),
//       recentOrders: formattedRecentOrders
//     });

//   } catch (error) {
//     console.error("Vendor dashboard error:", error);
//     req.flash("error", "Something went wrong");
//     res.redirect("/");
//   }
// };
exports.dashboard = async (req, res) => {
  try {
    const userId = req.session.userId;

    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    // Get user and vendor
    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    if (!user || !vendor) {
      req.flash("error", "Vendor profile not found");
      return res.redirect("/");
    }
   if (!vendor.adminVerified) {
      return res.redirect("/vendor/pending-approval");
    }
    // Calculate stats in parallel for better performance
    const [
      productsCount,
      warehousesCount,
      activeWarehousesCount,
      allOrders,
      topProducts,
      recentOrdersRaw
    ] = await Promise.all([
      Product.countDocuments({ vendor: userId }),
      Warehouse.countDocuments({ vendor: userId }),
      Warehouse.countDocuments({ vendor: userId, status: "Active" }),
      Order.find({ "items.vendor": userId }).lean(),
      Product.find({ vendor: userId }).sort({ createdAt: -1 }).limit(5).lean(),
      Order.find({ "items.vendor": userId })
        .populate("seller", "name email")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
    ]);
    
    // Filter to get vendor-specific orders
    const vendorOrders = allOrders.map(order => {
      const vendorItems = order.items.filter(
        item => item.vendor.toString() === userId.toString()
      );
      
      if (vendorItems.length === 0) return null;
      
      const vendorTotal = vendorItems.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0
      );
      
      // Determine vendor-specific status
      const vendorStatus = order.vendorStatus || order.status || 'placed';
      
      return {
        ...order,
        vendorItems,
        vendorTotal,
        vendorStatus
      };
    }).filter(order => order !== null);

    // Calculate statistics
    const ordersCount = vendorOrders.length;
    
    // Calculate revenue from PAID orders only
    const paidVendorOrders = vendorOrders.filter(order => 
      order.payment && order.payment.status === 'paid'
    );
    
    const totalRevenue = paidVendorOrders.reduce(
      (sum, order) => sum + order.vendorTotal,
      0
    );

    // Calculate order status breakdown
    const orderStatusCounts = {
      placed: 0,
      confirmed: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      pending: 0,
      paid: 0
    };

    vendorOrders.forEach(order => {
      const status = order.vendorStatus || 'placed';
      if (orderStatusCounts.hasOwnProperty(status)) {
        orderStatusCounts[status]++;
      } else {
        orderStatusCounts[status] = 1;
      }
    });

    // Format recent orders
    const formattedRecentOrders = recentOrdersRaw.map(order => {
      const vendorItems = order.items.filter(
        item => item.vendor.toString() === userId.toString()
      );
      
      if (vendorItems.length === 0) return null;
      
      const vendorStatus = order.vendorStatus || order.status || 'placed';
      const vendorTotal = vendorItems.reduce(
        (sum, i) => sum + i.price * i.quantity,
        0
      );
      
      return {
        ...order,
        vendorItems,
        vendorTotal,
        status: vendorStatus,
        totalAmount: order.totalAmount || vendorTotal
      };
    }).filter(order => order !== null);

    // Prepare stats object
    const stats = {
      products: productsCount,
      orders: ordersCount,
      warehouses: warehousesCount,
      activeWarehouses: activeWarehousesCount,
      revenue: totalRevenue,
      orderStatuses: orderStatusCounts
    };

    // For side navigation stats - same as main stats
    const navStats = {
      products: productsCount,
      orders: ordersCount,
      warehouses: warehousesCount
    };

    // Calculate real sales data for top products (if you have sales tracking)
    const topProductsWithSales = await Promise.all(
      topProducts.map(async (product) => {
        // Count how many times this product has been ordered
        const salesCount = await Order.countDocuments({
          "items.vendor": userId,
          "items.product": product._id,
          "payment.status": "paid"
        });
        
        return {
          ...product,
          totalSales: salesCount
        };
      })
    );

    res.render("vendor/dashboard", {
      active: "dashboard",
      user,
      vendor,
      stats,
      navStats,
      topProducts: topProductsWithSales,
      recentOrders: formattedRecentOrders
    });

  } catch (error) {
    console.error("Vendor dashboard error:", error);
    req.flash("error", "Something went wrong");
    res.redirect("/");
  }
};
/* =========================
   PRODUCTS WITH FILTERS
========================= */
exports.products = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    // Get user and vendor
    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    const { 
      search, 
      category, 
      warehouse, 
      status, 
      minPrice, 
      maxPrice, 
      sortBy = "createdAt",
      sortOrder = "desc" 
    } = req.query;

    // Build filter
    const filter = { vendor: userId };

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    if (category && category !== 'all') {
      filter.category = category;
    }

    if (warehouse && warehouse !== 'all') {
      filter.warehouse = warehouse;
    }

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;

    // Fetch products with pagination
    const [products, totalProducts] = await Promise.all([
      Product.find(filter)
        .populate("category", "title")
        .populate("warehouse", "name")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter)
    ]);

    // Get filters data
    const categories = await Category.find().lean();
    const warehouses = await Warehouse.find({ vendor: userId }).lean();

    // Calculate stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    // Page-specific stats
    const pageStats = {
      total: totalProducts,
      active: await Product.countDocuments({ vendor: userId, status: "Enabled" }),
      lowStock: await Product.countDocuments({ vendor: userId, stock: { $lt: 10 } })
    };

    res.render("vendor/products", {
      active: "products",
      products,
      categories,
      warehouses,
      user,
      vendor,
      navStats,
      stats: pageStats,
      filter: req.query,
      pagination: {
        page,
        limit,
        total: totalProducts,
        pages: Math.ceil(totalProducts / limit)
      }
    });

  } catch (error) {
    console.error("Vendor Products Error:", error);
    req.flash("error", "Unable to load products");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   ADD PRODUCT PAGE
========================= */
exports.addProduct = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();
    const categories = await Category.find().lean();
    const warehouses = await Warehouse.find({ vendor: userId }).lean();

    res.render("vendor/add_product", {
      active: "products",
      user,
      vendor,
      categories,
      warehouses,
      navStats: {
        products: await Product.countDocuments({ vendor: userId }),
        orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
        warehouses: await Warehouse.countDocuments({ vendor: userId })
      }
    });
  } catch (err) {
    console.error(err);
    req.flash("error", "Unable to load product form");
    res.redirect("/vendor/products");
  }
};

/* =========================
   SAVE PRODUCT
========================= */
exports.saveProduct = async (req, res) => {
  try {
    if (!req.session.userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/auth/login");
    }

    const {
      title,
      description,
      category,
      warehouse,
      price,
      stock,
      status,
    } = req.body;

    if (!title || !description || !price) {
      req.flash("error", "All required fields must be filled");
      return res.redirect("/vendor/products/add");
    }

    const product = new Product({
      title,
      description,
      category: category || null,
      warehouse: warehouse || null,
      price,
      stock: stock || 0,
      status: status || "Enabled",
      vendor: user._id,
      image: req.file ? req.file.path : null,
    });

    await product.save();

    req.flash("success", "Product added successfully");
    res.redirect("/vendor/products");
  } catch (error) {
    console.error("Add Product Error:", error);
    req.flash("error", "Product creation failed");
    res.redirect("/vendor/products/add");
  }
};

/* =========================
   EDIT PRODUCT PAGE
========================= */
exports.editProduct = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();
    
    const product = await Product.findById(req.params.id).lean();
    const categories = await Category.find().lean();
    const warehouses = await Warehouse.find({ vendor: userId }).lean();

    if (!product) {
      req.flash("error", "Product not found");
      return res.redirect("/vendor/products");
    }

    // Check ownership
    if (product.vendor.toString() !== userId.toString()) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/vendor/products");
    }

    res.render("vendor/edit_product", {
      active: "products",
      product,
      user,
      vendor,
      categories,
      warehouses,
      navStats: {
        products: await Product.countDocuments({ vendor: userId }),
        orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
        warehouses: await Warehouse.countDocuments({ vendor: userId })
      }
    });
  } catch (error) {
    console.error("Edit Product Error:", error);
    req.flash("error", "Unable to load product");
    res.redirect("/vendor/products");
  }
};

/* =========================
   UPDATE PRODUCT
========================= */
exports.updateProduct = async (req, res) => {
  try {
    const productId = req.params.id;

    if (!req.session.userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const {
      title,
      description,
      category,
      warehouse,
      price,
      stock,
      status,
    } = req.body;

    if (!title || !description || !price) {
      req.flash("error", "Title, description and price are required");
      return res.redirect(`/vendor/products/edit/${productId}`);
    }

    const product = await Product.findOne({
      _id: productId,
      vendor: req.session.userId,
    });

    if (!product) {
      req.flash("error", "Product not found or unauthorized");
      return res.redirect("/vendor/products");
    }

    // Update fields
    product.title = title;
    product.description = description;
    product.price = price;
    product.stock = stock || 0;
    product.status = status || "Enabled";
    product.category = category || null;
    product.warehouse = warehouse || null;

    if (req.file) {
      product.image = req.file.path;
    }

    await product.save();

    req.flash("success", "Product updated successfully");
    res.redirect("/vendor/products");

  } catch (error) {
    console.error("Update Product Error:", error);
    req.flash("error", "Failed to update product");
    res.redirect(`/vendor/products/edit/${req.params.id}`);
  }
};

/* =========================
   DELETE PRODUCT
========================= */
exports.deleteProduct = async (req, res) => {
  try {
    const productId = req.params.id;
    const userId = req.session.userId;

    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const product = await Product.findOne({
      _id: productId,
      vendor: userId
    });

    if (!product) {
      req.flash("error", "Product not found or unauthorized");
      return res.redirect("/vendor/products");
    }

    await product.deleteOne();

    req.flash("success", "Product deleted successfully");
    res.redirect("/vendor/products");
  } catch (error) {
    console.error("Delete Product Error:", error);
    req.flash("error", "Failed to delete product");
    res.redirect("/vendor/products");
  }
};

/* =========================
   TOGGLE PRODUCT STATUS
========================= */
exports.toggleProductStatus = async (req, res) => {
  try {
    const productId = req.params.id;
    const userId = req.session.userId;

    if (!userId) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const product = await Product.findOne({
      _id: productId,
      vendor: userId
    });

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    product.status = product.status === "Enabled" ? "Disabled" : "Enabled";
    await product.save();

    res.json({ 
      success: true, 
      newStatus: product.status 
    });
  } catch (error) {
    console.error("Toggle Status Error:", error);
    res.status(500).json({ error: "Failed to toggle status" });
  }
};

/* =========================
   WAREHOUSE LIST
========================= */
exports.warehouse = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    const warehouses = await Warehouse.find({
      vendor: userId,
    }).lean();

    // Add product count to each warehouse
    const warehousesWithCounts = await Promise.all(
      warehouses.map(async (warehouse) => {
        const productCount = await Product.countDocuments({
          vendor: userId,
          warehouse: warehouse._id
        });
        
        return {
          ...warehouse,
          productCount
        };
      })
    );

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: warehousesWithCounts.length
    };

    res.render("vendor/warehouse", {
      active: "warehouse",
      warehouses: warehousesWithCounts,
      user,
      vendor,
      navStats,
      stats: {
        total: warehousesWithCounts.length,
        active: warehousesWithCounts.filter(w => w.status === "Active").length,
        products: warehousesWithCounts.reduce((sum, w) => sum + (w.productCount || 0), 0)
      }
    });
  } catch (error) {
    console.error("Warehouse List Error:", error);
    req.flash("error", "Unable to load warehouses");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   ADD WAREHOUSE PAGE
========================= */
exports.addWarehouse = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    res.render("vendor/add_warehouse", {
      active: "warehouse",
      user,
      vendor,
      navStats: {
        products: await Product.countDocuments({ vendor: userId }),
        orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
        warehouses: await Warehouse.countDocuments({ vendor: userId })
      }
    });
  } catch (error) {
    console.error("Add Warehouse Page Error:", error);
    req.flash("error", "Unable to load form");
    res.redirect("/vendor/warehouse");
  }
};

/* =========================
   SAVE WAREHOUSE
========================= */
exports.saveWarehouse = async (req, res) => {
  try {
    if (!req.session.userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const { name, phone, address, city, state, pincode, status } = req.body;

    if (!name || !address || !city || !state) {
      req.flash("error", "Please fill all required fields");
      return res.redirect("/vendor/warehouse/add");
    }

    const warehouse = new Warehouse({
      vendor: req.session.userId,
      name,
      phone,
      address,
      city,
      state,
      pincode,
      status: status || "Active",
    });

    await warehouse.save();

    req.flash("success", "Warehouse added successfully");
    res.redirect("/vendor/warehouse");
  } catch (error) {
    console.error("Add Warehouse Error:", error);
    req.flash("error", "Failed to add warehouse");
    res.redirect("/vendor/warehouse/add");
  }
};

/* =========================
   EDIT WAREHOUSE PAGE
========================= */
exports.editWarehouse = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();
    
    const warehouse = await Warehouse.findOne({
      _id: req.params.id,
      vendor: userId,
    }).lean();

    if (!warehouse) {
      req.flash("error", "Warehouse not found or unauthorized");
      return res.redirect("/vendor/warehouse");
    }

    res.render("vendor/edit_warehouse", {
      active: "warehouse",
      warehouse,
      user,
      vendor,
      navStats: {
        products: await Product.countDocuments({ vendor: userId }),
        orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
        warehouses: await Warehouse.countDocuments({ vendor: userId })
      }
    });
  } catch (error) {
    console.error("Edit Warehouse Error:", error);
    req.flash("error", "Unable to load warehouse");
    res.redirect("/vendor/warehouse");
  }
};

/* =========================
   UPDATE WAREHOUSE
========================= */
exports.updateWarehouse = async (req, res) => {
  try {
    const warehouseId = req.params.id;

    const {
      name,
      phone,
      address,
      city,
      state,
      pincode,
      status,
    } = req.body;

    if (!name || !address || !city || !state) {
      req.flash("error", "Please fill all required fields");
      return res.redirect(`/vendor/warehouse/edit/${warehouseId}`);
    }

    const warehouse = await Warehouse.findOne({
      _id: warehouseId,
      vendor: req.session.userId,
    });

    if (!warehouse) {
      req.flash("error", "Warehouse not found or unauthorized");
      return res.redirect("/vendor/warehouse");
    }

    // Update fields
    warehouse.name = name;
    warehouse.phone = phone;
    warehouse.address = address;
    warehouse.city = city;
    warehouse.state = state;
    warehouse.pincode = pincode;
    warehouse.status = status || "Active";

    await warehouse.save();

    req.flash("success", "Warehouse updated successfully");
    res.redirect("/vendor/warehouse");

  } catch (error) {
    console.error("Update Warehouse Error:", error);
    req.flash("error", "Failed to update warehouse");
    res.redirect(`/vendor/warehouse/edit/${req.params.id}`);
  }
};

/* =========================
   DELETE WAREHOUSE
========================= */
exports.deleteWarehouse = async (req, res) => {
  try {
    const warehouseId = req.params.id;
    const userId = req.session.userId;

    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const warehouse = await Warehouse.findOne({
      _id: warehouseId,
      vendor: userId
    });

    if (!warehouse) {
      req.flash("error", "Warehouse not found or unauthorized");
      return res.redirect("/vendor/warehouse");
    }

    // Check if warehouse has products
    const productCount = await Product.countDocuments({
      vendor: userId,
      warehouse: warehouseId
    });

    if (productCount > 0) {
      req.flash("error", "Cannot delete warehouse with products. Move products first.");
      return res.redirect("/vendor/warehouse");
    }

    await warehouse.deleteOne();

    req.flash("success", "Warehouse deleted successfully");
    res.redirect("/vendor/warehouse");
  } catch (error) {
    console.error("Delete Warehouse Error:", error);
    req.flash("error", "Failed to delete warehouse");
    res.redirect("/vendor/warehouse");
  }
};

/* =========================
   WAREHOUSE DETAIL VIEW
========================= */
exports.warehouseDetail = async (req, res) => {
  try {
    const userId = req.session.userId;
    const warehouseId = req.params.id;

    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    // Get user and vendor info
    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    // Get warehouse
    const warehouse = await Warehouse.findOne({
      _id: warehouseId,
      vendor: userId
    }).lean();

    if (!warehouse) {
      req.flash("error", "Warehouse not found");
      return res.redirect("/vendor/warehouse");
    }

    // Get products in this warehouse WITH PROPER CATEGORY POPULATION
    const products = await Product.find({ 
      vendor: userId,
      warehouse: warehouseId 
    })
      .populate({
        path: 'category',
        select: 'title'
      })
      .sort({ createdAt: -1 })
      .lean();

    console.log(`Found ${products.length} products in warehouse`);
    
    // Debug: Check first product's category
    if (products.length > 0) {
      console.log("First product category data:", products[0].category);
    }

    // FIXED: Get orders for this warehouse
    let warehouseOrders = [];
    
    if (products.length > 0) {
      // Get product IDs from this warehouse
      const productIds = products.map(p => p._id.toString());
      console.log("Product IDs in warehouse:", productIds);
      
      // Get orders that contain these products
      const orders = await Order.find({
        "items.product": { $in: productIds }
      })
        .populate("seller", "name email phone")
        .populate("items.product", "title price image")
        .sort({ createdAt: -1 })
        .lean();

      console.log(`Found ${orders.length} orders containing warehouse products`);

      // Filter each order to show only items from this warehouse
      warehouseOrders = orders.map(order => {
        const warehouseItems = [];
        let warehouseTotal = 0;
        let warehouseItemCount = 0;

        // Check each item in the order
        if (order.items && Array.isArray(order.items)) {
          order.items.forEach(item => {
            // Make sure item.product exists and is in our warehouse
            if (item.product && productIds.includes(item.product._id.toString())) {
              warehouseItems.push({
                ...item,
                product: item.product || { title: "Unknown Product", price: 0 }
              });
              warehouseTotal += (item.price || 0) * (item.quantity || 1);
              warehouseItemCount++;
            }
          });
        }

        return {
          ...order,
          warehouseItems,
          warehouseTotal: parseFloat(warehouseTotal.toFixed(2)),
          itemCount: warehouseItemCount,
          // Keep original order info for display
          orderId: order._id,
          orderDate: order.createdAt,
          orderStatus: order.status || 'pending',
          paymentStatus: order.payment?.status || 'pending'
        };
      }).filter(order => order.warehouseItems.length > 0);

      console.log(`Filtered to ${warehouseOrders.length} warehouse-specific orders`);
    }

    // Calculate statistics - FIXED
    const warehouseStats = {
      totalProducts: products.length,
      totalOrders: warehouseOrders.length,
      totalRevenue: warehouseOrders.reduce((sum, order) => 
        sum + (order.warehouseTotal || 0), 0
      ),
      lowStockProducts: products.filter(p => p.stock < 10).length,
      outOfStockProducts: products.filter(p => p.stock === 0).length
    };

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ 
        "items.vendor": userId,
        "payment.status": "paid" 
      }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    // Render the page
    res.render("vendor/warehouse_detail", {
      active: "warehouse",
      warehouse,
      products,
      orders: warehouseOrders,
      stats: warehouseStats,
      user,
      vendor,
      navStats,
      filter: req.query
    });

  } catch (error) {
    console.error("Warehouse Detail Error:", error);
    req.flash("error", "Unable to load warehouse details");
    res.redirect("/vendor/warehouse");
  }
};
/* =========================
   ORDERS LIST
========================= */
// exports.orders = async (req, res) => {
//   try {
//     const userId = req.session.userId;
    
//     if (!userId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const user = await User.findById(userId).lean();
//     const vendor = await Vendor.findOne({ user: user._id }).lean();

//     const { 
//       status, 
//       dateFrom, 
//       dateTo, 
//       search,
//       sortBy = "createdAt",
//       sortOrder = "desc" 
//     } = req.query;

//     // Build date filter
//     const dateFilter = {};
//     if (dateFrom) dateFilter.$gte = new Date(dateFrom);
//     if (dateTo) {
//       const dateToObj = new Date(dateTo);
//       dateToObj.setHours(23, 59, 59, 999);
//       dateFilter.$lte = dateToObj;
//     }

//     // Build filter
//     const filter = {
//       "items.vendor": userId,
//       "payment.status": "paid"
//     };

//     if (status && status !== 'all') {
//       filter["vendorStatus"] = status;
//     }

//     if (dateFrom || dateTo) {
//       filter.createdAt = dateFilter;
//     }

//     if (search) {
//       filter.$or = [
//         { _id: { $regex: search, $options: 'i' } },
//         { "seller.name": { $regex: search, $options: 'i' } },
//         { "seller.email": { $regex: search, $options: 'i' } }
//       ];
//     }

//     // Build sort
//     const sort = {};
//     sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

//     // Fetch orders
//     const orders = await Order.find(filter)
//       .populate("seller", "name email")
//       .sort(sort)
//       .lean();

//     // Process orders to show vendor-specific items
//     const vendorOrders = orders.map(order => {
//       const vendorItems = order.items.filter(
//         item => item.vendor.toString() === userId.toString()
//       );

//       return {
//         ...order,
//         vendorItems,
//         vendorTotal: vendorItems.reduce(
//           (sum, i) => sum + i.price * i.quantity,
//           0
//         ),
//         itemCount: vendorItems.length
//       };
//     }).filter(order => order.vendorItems.length > 0);

//     // Calculate statistics
//     const allOrders = await Order.find({
//       "items.vendor": userId,
//       "payment.status": "paid"
//     }).lean();

//     const orderStats = {
//       total: allOrders.length,
//       totalRevenue: allOrders.reduce((sum, order) => {
//         const vendorItems = order.items.filter(
//           item => item.vendor.toString() === userId.toString()
//         );
//         return sum + vendorItems.reduce(
//           (itemSum, item) => itemSum + (item.price * item.quantity),
//           0
//         );
//       }, 0),
//       placed: allOrders.filter(o => o.vendorStatus === 'placed').length,
//       confirmed: allOrders.filter(o => o.vendorStatus === 'confirmed').length,
//       shipped: allOrders.filter(o => o.vendorStatus === 'shipped').length,
//       delivered: allOrders.filter(o => o.vendorStatus === 'delivered').length,
//       cancelled: allOrders.filter(o => o.vendorStatus === 'cancelled').length
//     };

//     // Stats for sidebar
//     const navStats = {
//       products: await Product.countDocuments({ vendor: userId }),
//       orders: orderStats.total,
//       warehouses: await Warehouse.countDocuments({ vendor: userId })
//     };

//     res.render("vendor/orders", {
//       active: "orders",
//       orders: vendorOrders,
//       stats: orderStats,
//       user,
//       vendor,
//       navStats,
//       filter: req.query
//     });

//   } catch (error) {
//     console.error("Vendor Orders Error:", error);
//     req.flash("error", "Unable to load orders");
//     res.redirect("/vendor/dashboard");
//   }
// };
exports.orders = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    const { 
      status, 
      dateFrom, 
      dateTo, 
      search,
      sortBy = "createdAt",
      sortOrder = "desc" 
    } = req.query;

    // Build date filter
    const dateFilter = {};
    if (dateFrom) dateFilter.$gte = new Date(dateFrom);
    if (dateTo) {
      const dateToObj = new Date(dateTo);
      dateToObj.setHours(23, 59, 59, 999);
      dateFilter.$lte = dateToObj;
    }

    // Build filter
    const filter = {
      "items.vendor": userId
    };

    if (status && status !== 'all') {
      // Use vendor-specific status
      filter["$or"] = [
        { vendorStatus: status },
        { status: status }
      ];
    }

    if (dateFrom || dateTo) {
      filter.createdAt = dateFilter;
    }

    if (search) {
      if (!filter.$or) filter.$or = [];
      filter.$or.push(
        { _id: { $regex: search, $options: 'i' } },
        { "seller.name": { $regex: search, $options: 'i' } },
        { "seller.email": { $regex: search, $options: 'i' } }
      );
    }

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Fetch orders - ALL orders
    const orders = await Order.find(filter)
      .populate("seller", "name email")
      .sort(sort)
      .lean();

    // Process orders to show vendor-specific items and status
    const vendorOrders = orders.map(order => {
      const vendorItems = order.items.filter(
        item => item.vendor.toString() === userId.toString()
      );

      // Determine the status to display
      const displayStatus = order.vendorStatus || order.status || 'placed';

      return {
        ...order,
        vendorItems,
        status: displayStatus,
        vendorTotal: vendorItems.reduce(
          (sum, i) => sum + i.price * i.quantity,
          0
        ),
        itemCount: vendorItems.length
      };
    }).filter(order => order.vendorItems.length > 0);

    // Calculate statistics from ALL orders
    const allOrders = await Order.find({
      "items.vendor": userId
    }).lean();

    const vendorAllOrders = allOrders.map(order => {
      const vendorItems = order.items.filter(
        item => item.vendor.toString() === userId.toString()
      );
      
      return {
        ...order,
        vendorItems,
        vendorTotal: vendorItems.reduce(
          (sum, i) => sum + i.price * i.quantity,
          0
        ),
        displayStatus: order.vendorStatus || order.status || 'placed'
      };
    }).filter(order => order.vendorItems.length > 0);

    const orderStats = {
      total: vendorAllOrders.length,
      totalRevenue: vendorAllOrders
        .filter(order => order.payment && order.payment.status === 'paid')
        .reduce((sum, order) => sum + order.vendorTotal, 0),
      placed: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'placed').length,
      confirmed: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'confirmed').length,
      shipped: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'shipped').length,
      delivered: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'delivered').length,
      cancelled: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'cancelled').length,
      pending: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'pending').length,
      paid: vendorAllOrders.filter(o => (o.vendorStatus || o.status) === 'paid').length
    };

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: vendorAllOrders.length,
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    res.render("vendor/orders", {
      active: "orders",
      orders: vendorOrders,
      stats: orderStats,
      user,
      vendor,
      navStats,
      filter: req.query
    });

  } catch (error) {
    console.error("Vendor Orders Error:", error);
    req.flash("error", "Unable to load orders");
    res.redirect("/vendor/dashboard");
  }
};
exports.getVendorNotices = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const vendorEmail = (req.session.user?.email || "").toLowerCase();
    const now = new Date();

    // Get notices where vendor is specifically targeted
    const personalNotices = await Notice.find({
      isActive: true,
      startDate: { $lte: now },
      $or: [
        { endDate: null },
        { endDate: { $gte: now } }
      ],
      $and: [
        {
          $or: [
            // Direct targeting
            { specificUser: vendorId },
            { specificEmail: vendorEmail },
            { targetId: vendorId }
          ]
        }
      ]
    });

    // Get general vendor notices (not targeted to anyone specifically)
    const generalVendorNotices = await Notice.find({
      isActive: true,
      startDate: { $lte: now },
      $or: [
        { endDate: null },
        { endDate: { $gte: now } }
      ],
      targetAudience: { $in: ["all", "vendor"] },
      specificUser: { $exists: false },
      specificEmail: { $exists: false },
      targetId: { $exists: false }
    });

    // Combine and sort
    const allNotices = [...personalNotices, ...generalVendorNotices]
      .sort((a, b) => b.createdAt - a.createdAt);

    res.render("vendor/notices", { notices: allNotices });

  } catch (err) {
    console.error("Error loading vendor notices:", err);
    req.flash("error", "Error loading notices");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   ORDER VIEW DETAIL
========================= */
// exports.orderView = async (req, res) => {
//   try {
//     const vendorId = req.session.userId;
//     const orderId = req.params.id;

//     if (!vendorId) {
//       req.flash("error", "Please login first");
//       return res.redirect("/auth/login");
//     }

//     const user = await User.findById(vendorId).lean();
//     const vendor = await Vendor.findOne({ user: user._id }).lean();

//     // Fetch order
//     const order = await Order.findById(orderId)
//       .populate("seller", "name email phone address")
//       .lean();

//     if (!order) {
//       req.flash("error", "Order not found");
//       return res.redirect("/vendor/orders");
//     }

//     // Filter only this vendor's items
//     const vendorItems = order.items.filter(
//       item => item.vendor.toString() === vendorId.toString()
//     );

//     if (vendorItems.length === 0) {
//       req.flash("error", "Unauthorized access");
//       return res.redirect("/vendor/orders");
//     }

//     // Vendor total
//     const vendorTotal = vendorItems.reduce(
//       (sum, i) => sum + i.price * i.quantity,
//       0
//     );

//     // Stats for sidebar
//     const navStats = {
//       products: await Product.countDocuments({ vendor: vendorId }),
//       orders: await Order.countDocuments({ "items.vendor": vendorId, "payment.status": "paid" }),
//       warehouses: await Warehouse.countDocuments({ vendor: vendorId })
//     };

//     return res.render("vendor/order_view", {
//       active: "orders",
//       order: {
//         ...order,
//         acknowledgment: order.acknowledgment || { taken: false, sellerDecision: 'pending' },
//         payment: order.payment || { status: 'pending' },
//         vendorPayment: order.vendorPayment || { status: 'pending' }
//       },
//       seller: order.seller,
//       items: vendorItems,
//       vendorTotal,
//       user,
//       vendor,
//       navStats
//     }); 

//   } catch (error) {
//     console.error("Order View Error:", error);
//     req.flash("error", "Unable to load order");
//     res.redirect("/vendor/orders");
//   }
// };

/* =========================
   CATEGORIES LIST
========================= */
exports.categories = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();
    const categories = await Category.find().sort({ createdAt: -1 }).lean();

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    res.render("vendor/categories", {
      active: "categories",
      categories,
      user,
      vendor,
      navStats
    });
  } catch (error) {
    console.error("Category List Error:", error);
    req.flash("error", "Unable to load categories");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   ADD CATEGORY PAGE
========================= */
exports.addCategory = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    res.render("vendor/add_category", {
      active: "categories",
      user,
      vendor,
      navStats: {
        products: await Product.countDocuments({ vendor: userId }),
        orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
        warehouses: await Warehouse.countDocuments({ vendor: userId })
      }
    });
  } catch (error) {
    console.error("Add Category Page Error:", error);
    req.flash("error", "Unable to load form");
    res.redirect("/vendor/categories");
  }
};

/* =========================
   SAVE CATEGORY
========================= */
exports.saveCategory = async (req, res) => {
  try {
    const { title, description } = req.body;

    if (!title) {
      req.flash("error", "Category title is required");
      return res.redirect("/vendor/categories/add");
    }

    const exists = await Category.findOne({ title });
    if (exists) {
      req.flash("error", "Category already exists");
      return res.redirect("/vendor/categories/add");
    }

    const category = new Category({
      title,
      description,
    });

    await category.save();

    req.flash("success", "Category added successfully");
    res.redirect("/vendor/categories");
  } catch (error) {
    console.error("Add Category Error:", error);
    req.flash("error", "Failed to add category");
    res.redirect("/vendor/categories/add");
  }
};

/* =========================
   LOGISTICS PAGE
========================= */
exports.logistics = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    res.render("vendor/logistics", { 
      active: "logistics",
      user,
      vendor,
      navStats
    });
  } catch (error) {
    console.error("Logistics Page Error:", error);
    req.flash("error", "Unable to load logistics");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   ACCOUNTS PAGE
========================= */
exports.accounts = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    res.render("vendor/accounts", { 
      active: "accounts",
      user,
      vendor,
      navStats
    });
  } catch (error) {
    console.error("Accounts Page Error:", error);
    req.flash("error", "Unable to load accounts");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   ANALYTICS PAGE
========================= */
exports.analytics = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    // Simple analytics data (you can expand this)
    const salesData = [
      { _id: '2024-01', totalSales: 10, totalRevenue: 5000 },
      { _id: '2024-02', totalSales: 15, totalRevenue: 7500 },
      { _id: '2024-03', totalSales: 12, totalRevenue: 6000 },
      { _id: '2024-04', totalSales: 20, totalRevenue: 10000 },
    ];

    res.render("vendor/analytics", {
      active: "analytics",
      user,
      vendor,
      navStats,
      salesData: JSON.stringify(salesData),
      kpis: {
        totalRevenue: salesData.reduce((sum, item) => sum + item.totalRevenue, 0),
        totalOrders: salesData.reduce((sum, item) => sum + item.totalSales, 0),
        avgOrderValue: 500,
        conversionRate: 0.65,
        customerRetention: 0.78
      }
    });

  } catch (error) {
    console.error("Analytics Error:", error);
    req.flash("error", "Unable to load analytics");
    res.redirect("/vendor/dashboard");
  }
};

/* =========================
   SETTINGS PAGE
========================= */
exports.settings = async (req, res) => {
  try {
    const userId = req.session.userId;
    
    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const user = await User.findById(userId).lean();
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    // Stats for sidebar
    const navStats = {
      products: await Product.countDocuments({ vendor: userId }),
      orders: await Order.countDocuments({ "items.vendor": userId, "payment.status": "paid" }),
      warehouses: await Warehouse.countDocuments({ vendor: userId })
    };

    res.render("vendor/settings", { 
      active: "settings",
      user,
      vendor,
      navStats
    });
  } catch (error) {
    console.error("Settings Page Error:", error);
    req.flash("error", "Unable to load settings");
    res.redirect("/vendor/dashboard");
  }
};


// vendorProfileController.js


exports.getVendorProfile = async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ user: req.session.userId })
      .populate('user', 'name email profileImage isVerified phone');

    if (!vendor) {
      req.flash('error', 'Vendor profile not found');
      return res.redirect('/vendor/dashboard');
    }

    const user = vendor.user;

    let moaDocument = null;

    if (vendor.moaDocument && vendor.moaDocument.public_id) {
      moaDocument = {
        url: vendor.moaDocument.url,
        name: vendor.moaDocument.originalName || 'MOA Document.pdf',
        isPdf: true,
        downloadUrl: `/vendor/download-moa`
      };
    }

    res.render('vendor/profile', {
      vendor,
      user,
      moaDocument,
      messages: req.flash()
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Failed to load profile');
    res.redirect('/vendor/dashboard');
  }
};

// Helper function to process moaDocument


// Upload profile image to Cloudinary
exports.uploadProfileImage = async (req, res) => {
    try {
        if (!req.file) {
            req.flash('error', 'Please select an image to upload');
            return res.redirect('/vendor/profile');
        }

        // Upload to Cloudinary
        const result = await cloudinary.uploader.upload(req.file.path, {
            folder: 'vendor-profiles',
            width: 500,
            height: 500,
            crop: 'fill',
            quality: 'auto:good'
        });

        // Update user's profile image in database
        const updatedUser = await User.findByIdAndUpdate(
            req.session.userId,
            {
                profileImage: {
                    public_id: result.public_id,
                    url: result.secure_url,
                    filename: req.file.originalname,
                    bytes: result.bytes,
                    width: result.width,
                    height: result.height,
                    uploadedAt: new Date()
                }
            },
            { new: true }
        );

        // Update session user info
        req.session.user = {
            ...req.session.user,
            profileImage: updatedUser.profileImage
        };

        req.flash('success', 'Profile image updated successfully!');
        req.flash('imageUploaded', true);
        res.redirect('/vendor/profile');
    } catch (error) {
        console.error('Image Upload Error:', error);
        req.flash('error', 'Failed to upload image. Please try again.');
        res.redirect('/vendor/profile');
    }
};
const cloudinary = require('cloudinary').v2;

const axios = require('axios');

exports.downloadMOADocument = async (req, res) => {
  try {
    const vendor = await Vendor.findOne({ user: req.session.userId });

    if (!vendor || !vendor.moaDocument || !vendor.moaDocument.url) {
      req.flash('error', 'No MOA document uploaded');
      return res.redirect('/vendor/profile');
    }

    const fileUrl = vendor.moaDocument.url;
    const filename =
      vendor.moaDocument.originalName || 'document.pdf';

    // 🔥 Fetch file from Cloudinary
    const response = await axios.get(fileUrl, {
      responseType: 'stream',
      timeout: 15000
    });

    // 🔥 FORCE correct headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`
    );

    // Pipe file to client
    response.data.pipe(res);
  } catch (error) {
    console.error('PDF download error:', error.message);
    req.flash('error', 'Failed to download PDF');
    res.redirect('/vendor/profile');
  }
};



// Get vendor profile data for API
exports.getVendorProfileData = async (req, res) => {
    try {
        const vendor = await Vendor.findOne({ user: req.session.userId })
            .populate('user', 'name email profileImage');
        
        if (!vendor) {
            return res.status(404).json({ error: 'Vendor not found' });
        }

        res.json({
            success: true,
            vendor: vendor
        });
    } catch (error) {
        console.error('API Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};














// Ship Order (Step 1)
exports.shipOrder = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const orderId = req.params.id;
    const { notes } = req.body;

    const order = await Order.findById(orderId)
      .populate("seller", "name email phone");

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/vendor/orders");
    }

    // Check if vendor is part of this order
    const vendorItems = order.items.filter(
      item => item.vendor.toString() === vendorId.toString()
    );

    if (vendorItems.length === 0) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/vendor/orders");
    }

    // Check conditions for shipping
    if (order.payment.status !== 'paid') {
      req.flash("error", "Payment not completed yet");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    if (order.vendorStatus !== 'placed') {
      req.flash("error", "Order already shipped or processed");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    // Get warehouse location
    const vendorItem = vendorItems[0];
    const product = await Product.findById(vendorItem.product).populate('warehouse');
    const warehouseLocation = product?.warehouse ? 
      `${product.warehouse.name}, ${product.warehouse.address}, ${product.warehouse.city}` : 
      'Warehouse not specified';

    // Update order status
    order.vendorStatus = 'shipped';
    order.items.forEach(item => {
      if (item.vendor.toString() === vendorId.toString()) {
        item.vendorStatus = 'shipped';
      }
    });

    // Add shipping update
    order.shippingUpdates.push({
      vendor: vendorId,
      action: 'shipped',
      warehouseLocation: warehouseLocation,
      notes: notes,
      timestamp: new Date()
    });

    await order.save();

    // Get seller details
    const seller = order.seller;

    // ============ CREATE NOTICE FOR SELLER ============
    if (seller) {
      await Notice.create({
        title: `Order Shipped by Vendor 🚚`,
        content: `Your order #${order._id.toString().slice(-8).toUpperCase()} has been shipped!\n\n• Order ID: ${order._id.toString().slice(-8).toUpperCase()}\n• Items: ${vendorItems.length} item(s)\n• Shipped From: ${warehouseLocation}\n• Shipping Time: ${new Date().toLocaleString()}\n• Notes: ${notes || 'No notes provided'}`,
        type: "info",
        targetAudience: ["seller"],
        specificUser: seller._id,
        specificEmail: seller.email,
        priority: "high",
        isActive: true,
        startDate: new Date(),
        createdBy: vendorId,
        targetId: seller._id
      });
    }

    // ============ SEND EMAIL TO SELLER ============
    if (seller?.email) {
      try {
        await EmailService.sendOrderShippedToSeller(
          seller.email,
          {
            orderId: order._id.toString().slice(-8).toUpperCase(),
            sellerName: seller.name,
            shippingTime: new Date().toLocaleString(),
            warehouseLocation: warehouseLocation,
            items: vendorItems.map(item => ({
              productName: item.product?.title || 'Product',
              quantity: item.quantity,
              price: item.price
            })),
            notes: notes,
            orderLink: `${process.env.APP_URL || 'http://localhost:3000'}/seller/orders/${order._id}`
          }
        );
      } catch (emailError) {
        console.error("❌ Error sending email to seller:", emailError.message);
      }
    }

    // ============ CREATE NOTICE FOR VENDOR ============
    await Notice.create({
      title: "Order Shipped Successfully ✅",
      content: `You have successfully shipped Order #${order._id.toString().slice(-8).toUpperCase()}.\n\n• Seller: ${seller?.name || 'Unknown'}\n• Items: ${vendorItems.length} item(s)\n• Shipped From: ${warehouseLocation}\n• Shipping Time: ${new Date().toLocaleString()}`,
      type: "success",
      targetAudience: ["vendor"],
      specificUser: vendorId,
      priority: "medium",
      isActive: true,
      startDate: new Date(),
      createdBy: vendorId,
      targetId: vendorId
    });

    req.flash("success", "Order shipped successfully! Seller has been notified.");
    res.redirect(`/vendor/orders/${orderId}`);

  } catch (error) {
    console.error("Ship Order Error:", error);
    req.flash("error", "Unable to ship order");
    res.redirect("/vendor/orders");
  }
};

// Update Location (Step 2)
exports.updateLocation = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const orderId = req.params.id;
    const { location, latitude, longitude, notes } = req.body;

    if (!location) {
      req.flash("error", "Location is required");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    const order = await Order.findById(orderId)
      .populate("seller", "name email phone");

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/vendor/orders");
    }

    // Check if vendor can update location
    if (order.vendorStatus !== 'shipped' || order.outForDelivery.status) {
      req.flash("error", "Cannot update location at this stage");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    // Update vendor reached location
    order.vendorReached = {
      reached: true,
      reachedAt: new Date(),
      locationCoordinates: {
        latitude: latitude || '',
        longitude: longitude || ''
      },
      address: location
    };

    // Add location update
    order.shippingUpdates.push({
      vendor: vendorId,
      action: 'location_updated',
      location: location,
      notes: notes || '',
      timestamp: new Date()
    });

    await order.save();

    // Get seller details
    const seller = order.seller;

    // ============ CREATE NOTICE FOR SELLER ============
    if (seller) {
      await Notice.create({
        title: `Vendor Location Updated 📍`,
        content: `Vendor has updated location for order #${order._id.toString().slice(-8).toUpperCase()}\n\n• Order ID: ${order._id.toString().slice(-8).toUpperCase()}\n• Current Location: ${location}\n• Updated At: ${new Date().toLocaleString()}\n• Notes: ${notes || 'No notes provided'}\n${latitude && longitude ? `• Coordinates: ${latitude}, ${longitude}` : ''}`,
        type: "info",
        targetAudience: ["seller"],
        specificUser: seller._id,
        specificEmail: seller.email,
        priority: "medium",
        isActive: true,
        startDate: new Date(),
        createdBy: vendorId,
        targetId: seller._id
      });
    }

    // ============ SEND EMAIL TO SELLER ============
    if (seller?.email) {
      try {
        await EmailService.sendVendorLocationUpdateToSeller(
          seller.email,
          {
            orderId: order._id.toString().slice(-8).toUpperCase(),
            sellerName: seller.name,
            location: location,
            updateTime: new Date().toLocaleString(),
            notes: notes,
            orderLink: `${process.env.APP_URL || 'http://localhost:3000'}/seller/orders/${order._id}`
          }
        );
      } catch (emailError) {
        console.error("❌ Error sending email to seller:", emailError.message);
      }
    }

    // ============ CREATE NOTICE FOR VENDOR ============
    await Notice.create({
      title: "Location Updated Successfully ✅",
      content: `You have updated your location for Order #${order._id.toString().slice(-8).toUpperCase()}.\n\n• Location: ${location}\n• Updated At: ${new Date().toLocaleString()}`,
      type: "info",
      targetAudience: ["vendor"],
      specificUser: vendorId,
      priority: "low",
      isActive: true,
      startDate: new Date(),
      createdBy: vendorId,
      targetId: vendorId
    });

    req.flash("success", "Location updated successfully! Seller has been notified.");
    res.redirect(`/vendor/orders/${orderId}`);

  } catch (error) {
    console.error("Update Location Error:", error);
    req.flash("error", "Unable to update location");
    res.redirect("/vendor/orders");
  }
};

// Out for Delivery (Step 3)
exports.outForDelivery = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const orderId = req.params.id;
    const { eta, notes } = req.body;

    if (!eta) {
      req.flash("error", "ETA is required");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    const order = await Order.findById(orderId)
      .populate("seller", "name email phone");

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/vendor/orders");
    }

    if (order.vendorStatus !== "shipped") {
      req.flash("error", "Order must be shipped first");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    // 🔁 RESET FUTURE STATES
    order.acknowledgment = {
      taken: false,
      sellerDecision: "pending"
    };

    // 🚚 OUT FOR DELIVERY
    order.vendorStatus = "out_for_delivery";
    order.outForDelivery = {
      status: true,
      eta,
      updatedAt: new Date()
    };

    // 📦 SHIPPING UPDATE (vendor REQUIRED)
    order.shippingUpdates.push({
      vendor: vendorId,
      action: "out_for_delivery",
      notes: `ETA: ${eta}. ${notes || ""}`,
      timestamp: new Date()
    });

    await order.save();

    /* ================= SELLER NOTICE ================= */
    if (order.seller) {
      await Notice.create({
        title: "Order Out for Delivery 🚚",
        content: `Order #${order._id.toString().slice(-8).toUpperCase()} is out for delivery.\nETA: ${eta}`,
        type: "info",
        targetAudience: ["seller"],
        specificUser: order.seller._id,
        priority: "high",
        isActive: true,
        startDate: new Date(),
        createdBy: vendorId,
        targetId: order.seller._id
      });
    }

    /* ================= SELLER EMAIL ================= */
    if (order.seller?.email) {
      await EmailService.sendOutForDeliveryToSeller(order.seller.email, {
        orderId: order._id.toString().slice(-8).toUpperCase(),
        sellerName: order.seller.name,
        eta,
        orderLink: `${process.env.APP_URL}/seller/orders/${order._id}`
      });
    }

    /* ================= ✅ VENDOR NOTICE (MISSED BEFORE) ================= */
    await Notice.create({
      title: "Marked Out for Delivery ✅",
      content: `You marked Order #${order._id.toString().slice(-8).toUpperCase()} as Out for Delivery.`,
      type: "success",
      targetAudience: ["vendor"],
      specificUser: vendorId,
      priority: "medium",
      isActive: true,
      startDate: new Date(),
      createdBy: vendorId,
      targetId: vendorId
    });

    req.flash("success", "Order marked as out for delivery");
    res.redirect(`/vendor/orders/${orderId}`);

  } catch (error) {
    console.error("Out For Delivery Error:", error);
    req.flash("error", "Unable to mark out for delivery");
    res.redirect("/vendor/orders");
  }
};



exports.takeAcknowledgment = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const orderId = req.params.id;

    const order = await Order.findById(orderId)
      .populate("seller", "name email phone");

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/vendor/orders");
    }

    const vendorItems = order.items.filter(
      item => item.vendor.toString() === vendorId.toString()
    );

    if (!vendorItems.length) {
      req.flash("error", "Unauthorized");
      return res.redirect("/vendor/orders");
    }

    if (!order.outForDelivery?.status) {
      req.flash("error", "Order must be out for delivery");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    if (order.acknowledgment?.taken) {
      req.flash("error", "Acknowledgment already taken");
      return res.redirect(`/vendor/orders/${orderId}`);
    }

    // ✍️ ACKNOWLEDGMENT
    order.acknowledgment = {
      taken: true,
      takenAt: new Date(),
      vendor: vendorId,
      sellerDecision: "pending"
    };

    // ITEM STATUS
    order.items.forEach(item => {
      if (item.vendor.toString() === vendorId.toString()) {
        item.vendorStatus = "acknowledged";
      }
    });

    // STOP DELIVERY
    order.outForDelivery.status = false;
    order.outForDelivery.updatedAt = new Date();

    // GLOBAL STATUS
    order.vendorStatus = "decision_required";
    order.sellerStatus = "decision_required";

    // 📍 SHIPPING UPDATE (vendor REQUIRED)
    order.shippingUpdates.push({
      vendor: vendorId,
      action: "reached_location",
      notes: "Vendor reached delivery location",
      timestamp: new Date()
    });

    await order.save();

    /* ================= SELLER NOTICE ================= */
    if (order.seller) {
      await Notice.create({
        title: "Decision Required ⚠️",
        content: `Vendor has reached delivery location for Order #${order._id.toString().slice(-8).toUpperCase()}. Please accept or reject.`,
        type: "warning",
        targetAudience: ["seller"],
        specificUser: order.seller._id,
        priority: "high",
        isActive: true,
        startDate: new Date(),
        createdBy: vendorId,
        targetId: order.seller._id
      });
    }

    /* ================= SELLER EMAIL ================= */
    if (order.seller?.email) {
      await EmailService.sendVendorReachedLocationToSeller(order.seller.email, {
        orderId: order._id.toString().slice(-8).toUpperCase(),
        sellerName: order.seller.name,
        orderLink: `${process.env.APP_URL}/seller/orders/${order._id}`
      });
    }

    /* ================= ✅ VENDOR NOTICE (IMPORTANT) ================= */
    await Notice.create({
      title: "Acknowledgment Submitted 📄",
      content: `You have submitted acknowledgment for Order #${order._id.toString().slice(-8).toUpperCase()}. Waiting for seller decision.`,
      type: "info",
      targetAudience: ["vendor"],
      specificUser: vendorId,
      priority: "medium",
      isActive: true,
      startDate: new Date(),
      createdBy: vendorId,
      targetId: vendorId
    });

    req.flash("success", "Acknowledgment submitted. Waiting for seller decision.");
    res.redirect(`/vendor/orders/${orderId}`);

  } catch (error) {
    console.error("Take Acknowledgment Error:", error);
    req.flash("error", "Unable to take acknowledgment");
    res.redirect("/vendor/orders");
  }
};
