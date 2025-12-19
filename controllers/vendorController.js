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




exports.dashboard = async (req, res) => {
  try {
    const userId = req.session.userId;

    if (!userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    /* ======================
       FETCH USER
    ====================== */
    const user = await User.findById(userId).lean();

    if (!user) {
      req.flash("error", "User not found");
      return res.redirect("/auth/login");
    }

    /* ======================
       FETCH VENDOR
    ====================== */
    const vendor = await Vendor.findOne({ user: user._id }).lean();

    if (!vendor) {
      req.flash("error", "Vendor profile not found");
      return res.redirect("/");
    }

    /* ======================
       TEMP STATS (REPLACE LATER)
    ====================== */
    const stats = {
      products: 0,
      orders: 0,
      warehouses: 0,
      revenue: 0,
    };

    res.render("vendor/dashboard", {
      active: "dashboard",
      user,        // auth info
      vendor,      // vendor details
      stats,
    });
  } catch (error) {
    console.error("Vendor dashboard error:", error);
    req.flash("error", "Something went wrong");
    res.redirect("/");
  }
};


/* PRODUCTS */

exports.products = async (req, res) => {
  try {
    const products = await Product.find({ vendor: req.session.userId })
      .populate("category", "name")
      .populate("warehouse", "name")
      .lean();

    res.render("vendor/products", {
      active: "products",
      products,
      user: req.session.user,
    });
  } catch (error) {
    console.error("Vendor Products Error:", error);
    req.flash("error", "Unable to load products");
    res.redirect("/vendor/dashboard");
  }
};


exports.addProduct = async (req, res) => {
  try {
    const categories = await Category.find().lean();
    const warehouses = await Warehouse.find().lean();

    res.render("vendor/add_product", {
      active: "products",
      categories,
      warehouses,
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
      stock,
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



exports.editProduct = async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  const categories = await Category.find().lean();
  const warehouses = await Warehouse.find().lean();

  if (!product) {
    req.flash("error", "Product not found");
    return res.redirect("/vendor/products");
  }

  res.render("vendor/edit_product", {
    active: "products",
    product,
    categories,
    warehouses,
    user: req.session.user
  });
};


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
      vendor: req.session.userId, // 🔐 security check
    });

    if (!product) {
      req.flash("error", "Product not found or unauthorized");
      return res.redirect("/vendor/products");
    }

    /* =========================
       UPDATE FIELDS
    ========================= */
    product.title = title;
    product.description = description;
    product.price = price;
    product.stock = stock || 0;
    product.status = status || "Enabled";

    // Optional fields
    product.category = category || null;
    product.warehouse = warehouse || null;

    // Image update (optional)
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


/* ORDERS */
exports.orders = async (req, res) => {
  try {
    if (!req.session.userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const vendorId = req.session.userId;

    // 🔥 Find orders where this vendor has items
    const orders = await Order.find({
      "items.vendor": vendorId
    })
      .populate("seller", "name email")
      .populate("items.product", "title price")
      .lean();

    // 🔁 Filter only vendor-specific items per order
    const vendorOrders = orders.map(order => {
      const vendorItems = order.items.filter(
        item => item.vendor.toString() === vendorId.toString()
      );

      return {
        _id: order._id,
        seller: order.seller,
        items: vendorItems,
        totalAmount: vendorItems.reduce(
          (sum, i) => sum + i.price * i.quantity,
          0
        ),
        payment: order.payment,
        status: order.status,
        createdAt: order.createdAt
      };
    });

    res.render("vendor/orders", {
      active: "orders",
      orders: vendorOrders,
      user: req.session.user
    });

  } catch (error) {
    console.error("Vendor Orders Error:", error);
    req.flash("error", "Unable to load orders");
    res.redirect("/vendor/dashboard");
  }
};


exports.orderView = async (req, res) => {
  try {
    const vendorId = req.session.userId;
    const orderId = req.params.id;

    if (!vendorId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    // 🔍 Fetch order
    const order = await Order.findById(orderId)
      .populate("seller") // FULL seller details
      .populate("items.product")
      .lean();

    if (!order) {
      req.flash("error", "Order not found");
      return res.redirect("/vendor/orders");
    }

    // 🔐 Filter only this vendor's items
    const vendorItems = order.items.filter(
      item => item.vendor.toString() === vendorId.toString()
    );

    if (vendorItems.length === 0) {
      req.flash("error", "Unauthorized access");
      return res.redirect("/vendor/orders");
    }

    // 💰 Vendor total
    const vendorTotal = vendorItems.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0
    );

   return res.render("vendor/order_view", {
      active: "orders",
      order,
      seller: order.seller,
      items: vendorItems,
      vendorTotal,
      user: req.session.user
    }); 

  } catch (error) {
    console.error("Order View Error:", error);
    req.flash("error", "Unable to load order");
    res.redirect("/vendor/orders");
  }
};   


/* WAREHOUSE */
exports.warehouse = async (req, res) => {
  try {
    if (!req.session.userId) {
      req.flash("error", "Please login first");
      return res.redirect("/auth/login");
    }

    const warehouses = await Warehouse.find({
      vendor: req.session.userId,
    }).lean();

    res.render("vendor/warehouse", {
      active: "warehouse",
      warehouses,
      user: req.session.user,
    });
  } catch (error) {
    console.error("Warehouse List Error:", error);
    req.flash("error", "Unable to load warehouses");
    res.redirect("/vendor/dashboard");
  }
};




exports.addWarehouse = (req, res) => {
  res.render("vendor/add_warehouse", {
    active: "warehouse",
    user: req.session.user
  });
};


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
      vendor: req.session.userId, // 🔑 link to vendor
      name,
      phone,
      address,
      city,
      state,
      pincode,
      status,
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




exports.editWarehouse = async (req, res) => {
  try {
    const warehouse = await Warehouse.findOne({
      _id: req.params.id,
      vendor: req.session.userId, // 🔐 vendor ownership check
    }).lean();

    if (!warehouse) {
      req.flash("error", "Warehouse not found or unauthorized");
      return res.redirect("/vendor/warehouse");
    }

    res.render("vendor/edit_warehouse", {
      active: "warehouse",
      warehouse,
      user: req.session.user,
    });
  } catch (error) {
    console.error("Edit Warehouse Error:", error);
    req.flash("error", "Unable to load warehouse");
    res.redirect("/vendor/warehouse");
  }
};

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
      vendor: req.session.userId, // 🔐 security check
    });

    if (!warehouse) {
      req.flash("error", "Warehouse not found or unauthorized");
      return res.redirect("/vendor/warehouse");
    }

    /* =========================
       UPDATE FIELDS
    ========================= */
    warehouse.name = name;
    warehouse.phone = phone;
    warehouse.address = address;
    warehouse.city = city;
    warehouse.state = state;
    warehouse.pincode = pincode;
    warehouse.status = status || "Enabled";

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
   LIST CATEGORIES
========================= */
exports.categories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ createdAt: -1 }).lean();

    res.render("vendor/categories", {
      active: "categories",
      categories,
      user: req.session.user,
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
exports.addCategory = (req, res) => {
  res.render("vendor/add_category", {
    active: "categories",
    user: req.session.user,
  });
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


/* LOGISTICS */
exports.logistics = (req, res) => {
  res.render("vendor/logistics", { active: "logistics" });
};

/* ACCOUNTS */
exports.accounts = (req, res) => {
  res.render("vendor/accounts", { active: "accounts" });
};


