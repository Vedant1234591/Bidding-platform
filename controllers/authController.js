const User = require("../models/User");
const Seller = require("../models/Seller");
const bcrypt = require("bcrypt");
const Notice = require('../models/Notice');
const qs = require("qs");
const EmailService = require("../services/emailServices");
// import { sendEmail } from "../services/emailService.js";
const {sendEmail} = require("../services/emailService.js")
const Vendor = require("../models/Vendor");
exports.getLogin = (req, res) => {
  // const seller = req.session.userRole;
  // console.log(Seller);
  // console.log(seller);

  // req.session.userRole && console.log("debug::", req.session.userRole);
  // console.log("debug::", Seller.adminVerified);
  // If already logged in, redirect to dashboard
  if (req.session.userId) {
    if (req.session.userRole === "customer") {
      return res.redirect("/customer/dashboard");
    } else if (req.session.userRole === "seller") {
      return res.redirect("/seller/dashboard");
    } else {
      res.render("auth/login");
    }
  }
  res.render("auth/login");
};

exports.getAbout = (req,res)=>{
  res.render("auth/about")
}
exports.getContact = (req,res)=>{
  res.render("auth/contact-us")
}


//uttkarsh 23 oct 


// // Temporary OTP store (in-memory)
// const otpStore = new Map();
// exports.getLogin_otp = (req,res) => {
//   res.render("auth/login-otp")
// }

// // controllers/authController.js

// exports.getVerify_otp = (req, res) => {
//   const email = req.query.email; // Get email from query param
//   if (!email) {
//     req.flash("error", "Please enter your email first.");
//     return res.redirect("/auth/login-otp");
//   }
//   res.render("auth/verify-otp", { email });
// };

// exports.postSend_otp = async (req, res) => {
//   try {
//     const { email } = req.body;

//     if (!email) {
//       req.flash("error", "Please enter your email.");
//       return res.redirect("/auth/login-otp");
//     }

//     // ✅ Check if user exists in DB
//     const user = await User.findOne({ email }); // replace with your ORM / DB query
//     if (!user) {
//       req.flash("error", "Invalid Email");
//       return res.redirect("/auth/login-otp");
//     }

//     // Generate 6-digit OTP
//     const otp = Math.floor(100000 + Math.random() * 900000).toString();

//     // Store OTP with 5-minute expiry
//     otpStore.set(email, { otp, expires: Date.now() + 5 * 60 * 1000 });

//     // Email HTML content
//     const html = `
//       <div style="font-family:Arial,sans-serif;padding:20px;">
//         <h2>🔐 Propload Login OTP</h2>
//         <p>Your one-time password (OTP) is:</p>
//         <h1 style="letter-spacing:2px;">${otp}</h1>
//         <p>This code will expire in <b>5 minutes</b>.</p>
//         <p>If you didn't request this, please ignore this email.</p>
//         <hr>
//         <small>© ${new Date().getFullYear()} Propload</small>
//       </div>
//     `;

//     // Send OTP email
//     await sendEmail(email, "Your Propload Login OTP", html);

//     req.flash("success", "OTP sent successfully! Check your email.");
//     return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email)}`);
//   } catch (error) {
//     console.error("❌ Error in send-otp:", error);
//     req.flash("error", "Something went wrong while sending OTP.");
//     res.redirect("/auth/login-otp");
//   }
// };



// exports.postVerify_otp = async (req, res) => {
//   try {
//     const { email, otp } = req.body;

//     if (!email || !otp) {
//       req.flash("error", "Please enter the OTP.");
//       return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email || "")}`);
//     }

//     // Check if user exists
//     const user = await User.findOne({ email });
//     if (!user) {
//       req.flash("error", "This email is not registered with us.");
//       return res.redirect("/auth/login-otp");
//     }

//     // Get OTP record
//     const record = otpStore.get(email);
//     if (!record) {
//       req.flash("error", "No OTP found for this email. Please request a new one.");
//       return res.redirect("/auth/login-otp");
//     }

//     // Check expiry
//     if (Date.now() > record.expires) {
//       otpStore.delete(email);
//       req.flash("error", "OTP has expired. Please request a new one.");
//       return res.redirect("/auth/login-otp");
//     }

//     // Check OTP match
//     if (record.otp !== otp) {
//       req.flash("error", "Invalid OTP. Please try again.");
//       return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email)}`);
//     }

//     // ✅ OTP verified, delete from store
//     otpStore.delete(email);

//     // ✅ Set session like in normal login
//     req.session.userId = user._id;
//     req.session.userRole = user.role;
//     req.session.user = {
//       _id: user._id,
//       name: user.name,
//       email: user.email,
//       role: user.role,
//     };

//     // 🔄 Redirect based on role
//     if (user.role === "customer") {
//       return res.redirect("/customer/dashboard");
//     } else if (user.role === "seller") {
//       return res.redirect("/seller/dashboard");
//     } else if (user.role === "admin") {
//       return res.redirect("/admin/dashboard");
//     } else {
//       return res.redirect("/dashboard");
//     }
//   } catch (error) {
//     console.error("❌ Error in verify-otp:", error);
//     req.flash("error", "Something went wrong while verifying OTP.");
//     return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(req.body.email || "")}`);
//   }
// };









// In your auth controller - update postLogin function
exports.postLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log("=== ADMIN LOGIN DEBUG ===");
    console.log("Email provided:", email);
    console.log(
      "Password provided length:",
      password ? password.length : "none"
    );
    console.log("Password value:", password); // Be careful with this in production

    // Find user by email
    const user = await User.findOne({ email });
    console.log(
      "User found:",
      user
        ? {
            id: user._id,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            hasPassword: !!user.password,
          }
        : "No user found"
    );

    if (!user) {
      console.log("❌ No user found with email:", email);
      req.flash("error", "Invalid email or password");
      return res.redirect("/auth/login");
    }

    // Check if user is active
    if (user.isActive === false) {
      console.log("❌ User account inactive");
      req.flash(
        "error",
        "Your account has been deactivated. Please contact support."
      );
      return res.redirect("/auth/login");
    }

    console.log("✅ User is active");
    console.log("🔑 User role:", user.role);

    // Debug password comparison
    console.log("=== PASSWORD COMPARISON DEBUG ===");
    console.log("Input password:", password);
    console.log("Stored password hash:", user.password);

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    console.log("🔐 Password valid:", isPasswordValid);

    if (!isPasswordValid) {
      console.log("❌ Invalid password for user:", email);

      // Additional debug: Check if it's a bcrypt hash
      const isBcryptHash = user.password && user.password.startsWith("$2b$");
      console.log("Is bcrypt hash:", isBcryptHash);
      console.log(
        "Hash length:",
        user.password ? user.password.length : "none"
      );

      req.flash("error", "Invalid email or password");
      return res.redirect("/auth/login");
    }

    console.log("✅ Password validated successfully");

    // Set up session
    req.session.userId = user._id;
    req.session.userRole = user.role;
    req.session.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    console.log("=== SESSION SETUP ===");
    console.log("Session userId:", req.session.userId);
    console.log("Session userRole:", req.session.userRole);
    console.log("Session user:", req.session.user);

    console.log("🔄 Redirecting based on role:", user.role);

    // Redirect based on role
    if (user.role === "customer") {
      res.redirect("/customer/dashboard");
    } else if (user.role === "seller") {
      res.redirect("/seller/dashboard");
    } else if (user.role === "admin") {
      res.redirect("/admin/dashboard");
    }else if (user.role === "vendor") {
     
      res.redirect("/vendor/dashboard");
    }
     else {
      res.redirect("/dashboard");
    }
  } catch (error) {
    console.error("💥 Login error:", error);
    console.error("Error stack:", error.stack);
    req.flash("error", "An error occurred during login");
    res.redirect("/auth/login");
  }
};




// controllers/authController.js
// Ensure you have these imports at top of file:
// const User = require('../models/User');
// const sendEmail = require('../utils/sendEmail'); // your mail util

// In-memory store for OTPs (use Redis in production)
const otpStore = new Map(); // <email, { otp, expires, lastSent }>

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
function expiryTimestamp(minutes = 5) {
  return Date.now() + minutes * 60 * 1000;
}
const LOGIN_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

// Cleanup expired OTPs (optional, recommended)
setInterval(() => {
  try {
    const now = Date.now();
    for (const [email, rec] of otpStore.entries()) {
      if (!rec || !rec.expires || now > rec.expires) otpStore.delete(email);
    }
  } catch (err) {
    console.error("OTP cleanup error:", err);
  }
}, 60 * 1000);

// GET /auth/login-otp  (shows page to request OTP)
exports.getLogin_otp = (req, res) => {
  res.render("auth/login-otp");
};

// POST /auth/send-otp  (send initial OTP)
exports.postSend_otp = async (req, res) => {
  try {
    const emailRaw = req.body.email;
    if (!emailRaw) {
      req.flash("error", "Please enter your email.");
      return res.redirect("/auth/login-otp");
    }
    const email = String(emailRaw).trim().toLowerCase();

    const user = await User.findOne({ email });
    if (!user) {
      req.flash("error", "Invalid Email");
      return res.redirect("/auth/login-otp");
    }

    // server-side cooldown: if last sent within cooldown, block
    const existing = otpStore.get(email);
    const now = Date.now();
    if (existing && existing.lastSent && (now - existing.lastSent) < LOGIN_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((LOGIN_RESEND_COOLDOWN_MS - (now - existing.lastSent)) / 1000);
      req.flash("error", `Please wait ${waitSec} seconds before requesting a new OTP.`);
      return res.redirect("/auth/login-otp");
    }

    // generate & store
    const otp = generateOtp();
    otpStore.set(email, { otp, expires: expiryTimestamp(5), lastSent: now });

    const html = `
      <div style="font-family:Arial,sans-serif;padding:20px;">
        <h2>🔐 Propload Login OTP</h2>
        <p>Your one-time password (OTP) is:</p>
        <h1 style="letter-spacing:2px;">${otp}</h1>
        <p>This code will expire in <b>5 minutes</b>.</p>
        <p>If you didn't request this, please ignore this email.</p>
        <hr>
        <small>© ${new Date().getFullYear()} Propload</small>
      </div>
    `;
    await sendEmail(email, "Your Propload Login OTP", html);

    req.flash("success", "OTP sent successfully! Check your email.");
    return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email)}`);
  } catch (error) {
    console.error("❌ Error in postSend_otp:", error);
    req.flash("error", "Something went wrong while sending OTP.");
    return res.redirect("/auth/login-otp");
  }
};

// GET /auth/verify-otp?email=...
exports.getVerify_otp = (req, res) => {
  const emailRaw = req.query.email;
  if (!emailRaw) {
    req.flash("error", "Please enter your email first.");
    return res.redirect("/auth/login-otp");
  }
  const email = String(emailRaw).trim().toLowerCase();
  const rec = otpStore.get(email) || null;
  const lastSent = rec && rec.lastSent ? rec.lastSent : '';
  res.render("auth/verify-otp", { email, lastSent });
};

// POST /auth/verify-otp  (verify OTP and sign in)
exports.postVerify_otp = async (req, res) => {
  try {
    const { email: emailRaw, otp } = req.body;
    if (!emailRaw || !otp) {
      req.flash("error", "Please enter the OTP.");
      return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(emailRaw || "")}`);
    }
    const email = String(emailRaw).trim().toLowerCase();

    const user = await User.findOne({ email });
    if (!user) {
      req.flash("error", "This email is not registered with us.");
      return res.redirect("/auth/login-otp");
    }

    const record = otpStore.get(email);
    if (!record) {
      req.flash("error", "No OTP found for this email. Please request a new one.");
      return res.redirect("/auth/login-otp");
    }

    if (Date.now() > record.expires) {
      otpStore.delete(email);
      req.flash("error", "OTP has expired. Please request a new one.");
      return res.redirect("/auth/login-otp");
    }

    if (record.otp !== otp) {
      req.flash("error", "Invalid OTP. Please try again.");
      return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email)}`);
    }

    // verified
    otpStore.delete(email);

    // set session
    req.session.userId = user._id;
    req.session.userRole = user.role;
    req.session.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    if (user.role === "customer") return res.redirect("/customer/dashboard");
    if (user.role === "seller") return res.redirect("/seller/dashboard");
    if (user.role === "admin") return res.redirect("/admin/dashboard");
    
    if (user.role === "vendor") return res.redirect("/vendor/dashboard");
    return res.redirect("/dashboard");
  } catch (err) {
    console.error("❌ Error in postVerify_otp:", err);
    req.flash("error", "Something went wrong while verifying OTP.");
    return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(req.body.email || "")}`);
  }
};

// POST /auth/resend-login-otp  (resend OTP with server cooldown)
exports.postResend_loginOtp = async (req, res) => {
  try {
    const emailRaw = req.body.email;
    if (!emailRaw) {
      req.flash("error", "Email required to resend OTP.");
      return res.redirect("/auth/login-otp");
    }
    const email = String(emailRaw).trim().toLowerCase();

    const rec = otpStore.get(email);
    if (!rec) {
      req.flash("error", "No OTP request found for this email. Please request a new OTP.");
      return res.redirect("/auth/login-otp");
    }

    const now = Date.now();
    if (rec.lastSent && (now - rec.lastSent) < LOGIN_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((LOGIN_RESEND_COOLDOWN_MS - (now - rec.lastSent)) / 1000);
      req.flash("error", `Please wait ${waitSec} seconds before requesting a new OTP.`);
      return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email)}`);
    }

    const otp = generateOtp();
    rec.otp = otp;
    rec.expires = expiryTimestamp(5);
    rec.lastSent = now;
    otpStore.set(email, rec);

    const html = `
      <div style="font-family:Arial,sans-serif;padding:20px;">
        <h2>🔐 Propload Login OTP (Resent)</h2>
        <p>Your new OTP is:</p>
        <h1 style="letter-spacing:2px;">${otp}</h1>
        <p>This code will expire in <b>5 minutes</b>.</p>
        <hr>
        <small>© ${new Date().getFullYear()} Propload</small>
      </div>
    `;
    await sendEmail(email, "Your new Propload Login OTP", html);

    req.flash("success", "OTP resent. Check your email.");
    return res.redirect(`/auth/verify-otp?email=${encodeURIComponent(email)}`);
  } catch (err) {
    console.error("❌ Error in postResend_loginOtp:", err);
    req.flash("error", "Could not resend OTP.");
    return res.redirect("/auth/login-otp");
  }
};





// Update getLandingPage to handle admin redirect
// exports.getLandingPage = (req, res) => {
//   if (req.session.userId) {
//     const role = req.session.userRole;
//     if (role === "customer") {
//       return res.redirect("/customer/dashboard");
//     } else if (role === "seller") {
//       return res.redirect("/seller/dashboard");
//     } else if (role === "admin") {
//       return res.redirect("/admin/dashboard");
//     }
//   }
//   res.render("index");
// };

exports.getLandingPage = (req, res) => {
  if (req.session.userId) {
    const role = req.session.userRole;
    console.log("new debug", role.adminVerified);
    if (role === "customer") {
      return res.redirect("/customer/dashboard");
    } else if (role === "seller") {
      return res.redirect("/seller/dashboard");
    } else if (role === "admin") {
      return res.redirect("/admin/dashboard");
    }
  }

  // Define variables for EJS template
  const carouselItems = [
    {
      img: "/images/landing/carousel-1.webp",
      title: "Let's Build Your Dream Home",
      desc: "Work with expert builders to bring your vision to life.",
      contactLink: "/contact",
      registerLink: "/create_project/Construction",
    },
    {
      img: "/images/landing/carousel-2.webp",
      title: "Let's Power Up Your Project",
      desc: "Get reliable electrification solutions from top professionals.",
      contactLink: "/contact",
      registerLink: "/create_project/Electrification",
    },
    {
      img: "/images/landing/carousel-3.webp",
      title: "Let's Design Your Perfect Space",
      desc: "Collaborate with leading architects to create stunning designs.",
      contactLink: "/contact",
      registerLink: "/create_project/Architecture",
    },
    {
      img: "/images/landing/carousel-4.webp",
      title: "Let's Transform Your Interiors",
      desc: "Personalize your home with creative interior design solutions.",
      contactLink: "/contact",
      registerLink: "/create_project/Interior",
    },
  ];

  const services = [
    {
      img: "/images/landing/service-1.webp",
      title: "General Construction",
      desc: "Build the perfect structure with expert contractors.",
      link: "/create_project/Construction",
    },
    {
      img: "/images/landing/service-2.webp",
      title: "Electrification",
      desc: "Power your project with certified electrical professionals.",
      link: "/create_project/Electrification",
    },
    {
      img: "/images/landing/service-3.webp",
      title: "Architecture Design",
      desc: "Custom architectural solutions to bring your vision to life.",
      link: "/create_project/Architecture",
    },
    {
      img: "/images/landing/service-4.webp",
      title: "Interior Design",
      desc: "Creative interior solutions for your home.",
      link: "/create_project/Interior",
    },
  ];

  const blogs = [
    {
      img: "/images/landing/project-1.jpg",
      title: "Blog 1",
      summary: "Summary of blog 1",
      link: "/content/blog-1",
    },
    {
      img: "/images/landing/project-4.jpg",
      title: "Blog 2",
      summary: "Summary of blog 2",
      link: "/content/blog-2",
    },
    {
      img: "/images/landing/project-3.jpg",
      title: "Blog 3",
      summary: "Summary of blog 3",
      link: "/content/blog-3",
    },
  ];

  const testimonials = [
    {
      review: "Amazing platform!",
      name: "John Doe",
      profession: "Builder",
      img: "/images/landing/1.png",
      rating: 5,
    },
    {
      review: "Saved my time and money.",
      name: "Jane Smith",
      profession: "Architect",
      img: "/images/landing/5.png",
      rating: 4,
    },
     {
      review: "proud to be a part of this.",
      name: "Samarpan",
      profession: "CEO Propload",
      img: "/images/landing/service-3.webp",
      rating: 5,
    },
  ];

  res.render("index", { carouselItems, services, blogs, testimonials });
};

exports.getRegister = (req, res) => {
  // If already logged in, redirect to dashboard
  if (req.session.userId) {
    if (req.session.userRole === "customer") {
      return res.redirect("/customer/dashboard");
    } else {
      return res.redirect("/seller/dashboard");
    }
  }

  const role = req.query.role || "customer";
  res.render("auth/register", { role });
};

// exports.postRegister = async (req, res) => {
//   try {
//     const { name, email, password, confirmPassword, role, phone, companyName } =
//       req.body;

//     console.log("=== REGISTRATION ATTEMPT ===");
//     console.log("Role:", role);
//     console.log("Email:", email);

//     // Validation
//     if (password !== confirmPassword) {
//       req.flash("error", "Passwords do not match");
//       return res.redirect(`/auth/register?role=${role}`);
//     }

//     if (password.length < 6) {
//       req.flash("error", "Password must be at least 6 characters long");
//       return res.redirect(`/auth/register?role=${role}`);
//     }

//     // Check if user already exists
//     const existingUser = await User.findOne({ email });
//     if (existingUser) {
//       req.flash("error", "User already exists with this email");
//       return res.redirect(`/auth/register?role=${role}`);
//     }

//     // Create user
//     const userData = {
//       name,
//       email,
//       password,
//       role,
//       phone,
//     };

//     // Add companyName only for sellers
//     if (role === "seller" && companyName) {
//       userData.companyName = companyName;
//     }
//     if (role !== "seller") {
//       const user = await User.create(userData);
//       console.log("User created successfully:", user.email);

//       req.session.userId = user._id;
//       req.session.userRole = user.role;
//       req.session.user = {
//         _id: user._id,
//         name: user.name,
//         email: user.email,
//         role: user.role,
//       };
//     }

//     if (role === "seller") {
//       req.session.seller = userData;
//       console.log("Seller session ID set:", req.session.sellerId);
//     }

//     console.log(
//       "Registration successful, redirecting to:",
//       `/${role}/dashboard`
//     );

//     // Redirect based on role
//     if (role === "customer") {
//       res.redirect("/customer/dashboard");
//     } else {
//       res.render("auth/seller-register");
//     }
//   } catch (error) {
//     console.error("Registration error:", error);

//     // Handle duplicate email error
//     if (error.code === 11000) {
//       req.flash("error", "User already exists with this email");
//     } else if (error.name === "ValidationError") {
//       const messages = Object.values(error.errors).map((err) => err.message);
//       req.flash("error", messages.join(", "));
//     } else {
//       req.flash("error", "Error creating user account");
//     }

//     res.redirect(`/auth/register?role=${req.body.role}`);
//   }
// };





exports.sellerRegisterForm = async (req, res) => {
  res.render("auth/seller-register");
};

const pendingRegistrationStore = new Map(); // <email, { data, otp, expires, lastSent }>

function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
function expiryTimestamp(minutes = 10) {
  return Date.now() + minutes * 60 * 1000;
}



// === POST /auth/register ===
exports.postRegister = async (req, res) => {
  try {
    const { name, email, password, confirmPassword, role, phone, companyName } = req.body;

    console.log("=== REGISTRATION ATTEMPT ===");
    console.log("Role:", role);
    console.log("Email:", email);

    // --- BASIC VALIDATIONS ---
    if (password !== confirmPassword) {
      req.flash("error", "Passwords do not match");
      return res.redirect(`/auth/register?role=${role}`);
    }

    if (password.length < 6) {
      req.flash("error", "Password must be at least 6 characters long");
      return res.redirect(`/auth/register?role=${role}`);
    }

    const emailNormalized = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ email: emailNormalized });
    if (existingUser) {
      req.flash("error", "User already exists with this email");
      return res.redirect(`/auth/register?role=${role}`);
    }

    // Build base user data
    const userData = {
      name,
      email: emailNormalized,
      password,
      role,
      phone,
    };

    if (role === "seller" && companyName) {
      userData.companyName = companyName;
    }

    // =============================
    //  SELLER FLOW (STORE IN SESSION, NOT CREATE YET)
    // =============================
    if (role === "seller") {
      // Store seller data in session to use in postSellerData
      req.session.seller = userData;
      req.session.sellerId = emailNormalized; // For reference
      
      console.log("✅ Seller data stored in session, redirecting to seller-register");
      console.log("Session seller data:", req.session.seller);
      
      return res.render("auth/seller-register");
    }

    // =============================
    // CUSTOMER FLOW → OTP REQUIRED
    // =============================

    const otp = generateOtp();
    const now = Date.now();

    // store pending registration with lastSent for cooldown syncing
    const pending = {
      data: userData,   // store all registration info (password hashed on create)
      otp,
      expires: expiryTimestamp(10), // 10 min expiry
      lastSent: now
    };

    pendingRegistrationStore.set(emailNormalized, pending);

    const html = `
      <div style="font-family:Arial,sans-serif;padding:20px;">
        <h2>🔐 Propload Registration OTP</h2>
        <p>Your OTP for completing registration is:</p>
        <h1 style="letter-spacing:2px;">${otp}</h1>
        <p>This OTP will expire in <b>10 minutes</b>.</p>
      </div>
    `;

    await sendEmail(emailNormalized, "Propload Registration OTP", html);

    console.log("OTP sent for customer registration:", emailNormalized);

    req.flash("success", "OTP sent to your email. Please verify to complete registration.");
    return res.redirect(`/auth/register-verify?email=${encodeURIComponent(emailNormalized)}`);

  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === 11000) {
      req.flash("error", "User already exists with this email");
    } else if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((err) => err.message);
      req.flash("error", messages.join(", "));
    } else {
      req.flash("error", "Error creating user account");
    }

    res.redirect(`/auth/register?role=${req.body.role}`);
  }
};

exports.postSellerData = async (req, res) => {
  try {
    console.log("=== 🧾 SELLER REGISTRATION STEP 2 ===");

    // ✅ Parse nested form fields
    const body = qs.parse(req.body);
    console.log("📦 Parsed form data:", JSON.stringify(body, null, 2));

    // ✅ 1️⃣ Check session
    if (!req.session.seller) {
      console.log("❌ No seller session found.");
      req.flash("error", "Session expired. Please register again.");
      return res.redirect("/auth/register?role=seller");
    }

    const sessionSeller = req.session.seller;
    console.log("✅ Session seller data found:", sessionSeller);

    // ✅ 2️⃣ Extract fields
    const {
      BusinessType,
      BusinessName,
      BusinessDetails,
      PersonalDetails,
      officeLocations,
      taxAssessments,
    } = body;

    console.log("🏢 OfficeLocations received:", officeLocations);
    console.log("💰 TaxAssessments received:", taxAssessments);

    // ✅ 3️⃣ CREATE USER
    let user;
    try {
      user = await User.create({
        name: sessionSeller.name,
        email: sessionSeller.email,
        password: sessionSeller.password,
        role: "seller",
        phone: sessionSeller.phone,
        companyName: sessionSeller.companyName || BusinessName,
      });
      console.log("✅ New seller user created:", user.email);
    } catch (userError) {
      if (userError.code === 11000) {
        user = await User.findOne({ email: sessionSeller.email });
        console.log("ℹ️ User already exists, using existing:", user.email);
      } else {
        throw userError;
      }
    }

    // Set session
    req.session.userId = user._id;
    req.session.userRole = "seller";
    req.session.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    // ✅ 4️⃣ Handle Aadhaar and PAN uploads (Cloudinary)
    const AadhaarFile = req.files?.Aadhaar?.[0];
    const PancardFile = req.files?.Pancard?.[0];

    console.log("📁 Uploaded files received:", {
      Aadhaar: AadhaarFile ? "Present" : "Missing",
      Pancard: PancardFile ? "Present" : "Missing",
      allFiles: Object.keys(req.files || {})
    });

    if (!AadhaarFile || !PancardFile) {
      req.flash("error", "Aadhaar and PAN card are required.");
      return res.redirect("/auth/seller-register");
    }

    // ✅ IMPORTANT: Cloudinary returns different structure than disk storage
    const Aadhaar = {
      public_id: AadhaarFile.filename || AadhaarFile.public_id,
      secure_url: AadhaarFile.path || AadhaarFile.secure_url,
      format: AadhaarFile.format,
      resource_type: AadhaarFile.resource_type,
      bytes: AadhaarFile.size,
      created_at: new Date(),
      verified: false
    };

    const Pancard = {
      public_id: PancardFile.filename || PancardFile.public_id,
      secure_url: PancardFile.path || PancardFile.secure_url,
      format: PancardFile.format,
      resource_type: PancardFile.resource_type,
      bytes: PancardFile.size,
      created_at: new Date(),
      verified: false
    };

    console.log("✅ Aadhaar document:", { public_id: Aadhaar.public_id, secure_url: Aadhaar.secure_url });
    console.log("✅ PAN document:", { public_id: Pancard.public_id, secure_url: Pancard.secure_url });

    // ✅ 5️⃣ Prepare office location object
    const officeData = [];
    if (officeLocations && officeLocations.length > 0) {
      const locations = Array.isArray(officeLocations) ? officeLocations : [officeLocations];
      
      locations.forEach((o, index) => {
        if (o && (o.officeName || o.address)) {
          officeData.push({
            officeName: o.officeName || `Office ${index + 1}`,
            address: {
              state: o.address?.state || o.state || "",
              district: o.address?.district || o.district || "",
              city: o.address?.city || o.city || "",
              pinCode: o.address?.pinCode || o.pinCode || "",
              fullAddress: o.address?.fullAddress || o.fullAddress || "",
            },
            gstin: o.gstin || "",
            primary: o.primary === "on" || o.primary === true || index === 0,
            createdAt: new Date()
          });
        }
      });
    }

    console.log("🏢 Office locations processed:", officeData.length);

    // ✅ 6️⃣ Prepare tax assessment object - FIXED for Cloudinary
    const taxData = [];
    
    // Check if we have tax assessment data
    if (taxAssessments) {
      const assessments = Array.isArray(taxAssessments) ? taxAssessments : [taxAssessments];
      
      assessments.forEach((t, index) => {
        if (t && (t.pan || t.ackNumber)) {
          // Process assessment year
          let formattedYear = (t.assessmentYear || "").trim();
          if (/^\d{2}-\d{2}$/.test(formattedYear)) {
            const parts = formattedYear.split('-');
            formattedYear = `20${parts[0]}-20${parts[1]}`;
          }
          
          // Process tax documents for this specific assessment
          const taxDocuments = [];
          
          // Get tax documents from Cloudinary upload
          // The field name in the form is: taxAssessments[0][documents]
          // In multer with Cloudinary, files are stored in req.files
          const taxFieldName = `taxAssessments[${index}][documents]`;
          
          if (req.files && req.files[taxFieldName]) {
            console.log(`📁 Found tax documents for field: ${taxFieldName}`);
            
            const taxFiles = Array.isArray(req.files[taxFieldName]) 
              ? req.files[taxFieldName] 
              : [req.files[taxFieldName]];
            
            taxFiles.forEach((doc, docIndex) => {
              if (doc && (doc.filename || doc.public_id)) {
                taxDocuments.push({
                  public_id: doc.filename || doc.public_id,
                  secure_url: doc.path || doc.secure_url,
                  format: doc.format,
                  resource_type: doc.resource_type,
                  bytes: doc.size,
                  created_at: new Date(),
                  verified: false
                });
                console.log(`   Document ${docIndex + 1}: ${doc.originalname} → ${doc.filename || doc.public_id}`);
              }
            });
          }
          
          // Also check if there are any other tax document fields
          if (taxDocuments.length === 0 && req.files) {
            // Look for any files that might be tax documents
            Object.keys(req.files).forEach(fieldName => {
              if (fieldName.includes('tax') || fieldName.includes('document')) {
                const files = Array.isArray(req.files[fieldName]) 
                  ? req.files[fieldName] 
                  : [req.files[fieldName]];
                
                files.forEach(doc => {
                  if (doc && (doc.filename || doc.public_id)) {
                    taxDocuments.push({
                      public_id: doc.filename || doc.public_id,
                      secure_url: doc.path || doc.secure_url,
                      format: doc.format,
                      resource_type: doc.resource_type,
                      bytes: doc.size,
                      created_at: new Date(),
                      verified: false
                    });
                  }
                });
              }
            });
          }
          
          console.log(`📋 Tax assessment ${index}: ${t.pan} - Documents: ${taxDocuments.length}`);
          
          // Create tax assessment object
          taxData.push({
            pan: (t.pan || "").toUpperCase().trim(),
            itrType: t.itrType || "",
            assessmentYear: formattedYear,
            ackNumber: t.ackNumber || "",
            profitGainFromBusiness: Number(t.profitGainFromBusiness) || 0,
            grossReceipts: Number(t.grossReceipts) || 0,
            documents: taxDocuments  // Array of CloudinaryFileSchema objects
          });
        }
      });
    }

    console.log("💰 Tax assessments processed:", taxData.length);

    // ✅ 7️⃣ Create Seller record
    const sellerData = {
      userId: user._id,
      BusinessType: BusinessType || "Not specified",
      BusinessName: BusinessName || sessionSeller.companyName || user.companyName || "Not provided",
      BusinessDetails: Array.isArray(BusinessDetails) 
        ? BusinessDetails.filter(item => item && item.trim() !== "")
        : (BusinessDetails ? [BusinessDetails] : []),
      PersonalDetails: Array.isArray(PersonalDetails)
        ? PersonalDetails.filter(item => item && item.trim() !== "")
        : (PersonalDetails ? [PersonalDetails] : []),
      Aadhaar,
      Pancard,
      officeLocations: officeData,
      taxAssessments: taxData,
      adminVerified: false
    };

    console.log("📝 Creating seller with data...");
    console.log("Aadhaar URL:", sellerData.Aadhaar.secure_url);
    console.log("PAN URL:", sellerData.Pancard.secure_url);
    console.log("Tax assessments count:", sellerData.taxAssessments.length);
    if (sellerData.taxAssessments.length > 0) {
      console.log("Tax documents in first assessment:", sellerData.taxAssessments[0].documents.length);
    }

    const seller = await Seller.create(sellerData);

    console.log("✅ Seller registered successfully:", seller._id);
    console.log("📊 Tax assessments saved:", seller.taxAssessments.length);

    // ✅ 8️⃣ Create admin notice
await Notice.create({
  title: `New Seller Registration - ${BusinessName || user.companyName || user.name}`,
  content: `
A new seller has completed registration and is pending verification.

Name: ${user.name}
Email: ${user.email}
Business Name: ${BusinessName || user.companyName || "N/A"}

Please review the seller documents and verify the account.
  `,
  type: "info",
  targetAudience: ["admin"], // ✅ visible to ALL admins
  priority: "high",
  isActive: true,
  startDate: new Date(),
  endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  createdBy: user._id,
});



try {
  await EmailService.sendNewSellerRegistrationToAdmin(
    user.name,         // sellerName
    user.email,        // sellerEmail  
    seller.BusinessName || BusinessName || user.companyName || "N/A"  // businessName
  );
} catch (err) {
  console.error("❌ Seller admin email failed:", err.message);
}

    // ✅ 9️⃣ Clear seller session
    delete req.session.seller;
    delete req.session.sellerId;
    await req.session.save();

    console.log("✅ Session updated, redirecting to dashboard");
    
    req.flash("success", "Seller registration completed successfully!");
    return res.redirect("/seller/dashboard");
    
  } catch (error) {
    console.error("❌ Seller registration error:", error);
    console.error("Error details:", {
      name: error.name,
      code: error.code,
      message: error.message,
      errors: error.errors
    });
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      req.flash("error", `Validation error: ${messages.join(', ')}`);
    } else if (error.code === 11000) {
      req.flash("error", "A seller profile already exists for this user.");
    } else {
      req.flash("error", `Error during seller registration: ${error.message}`);
    }
    
    return res.redirect("/auth/seller-register");
  }
};

// controllers/authController.js (add these)

// === OTP / Pending Registration helpers (place near top of file) ===

// === GET /auth/register-verify ===
exports.getRegisterVerify = (req, res) => {
  const email = req.query.email;
  if (!email) {
    req.flash("error", "No email provided.");
    return res.redirect("/auth/register");
  }
  const emailNormalized = String(email).trim().toLowerCase();
  const pending = pendingRegistrationStore.get(emailNormalized) || null;
  // pass 'pending' to view so the template can read pending.lastSent if desired
  res.render("auth/register-verify", { email: emailNormalized, pending });
};

// === POST /auth/register-verify ===
exports.postRegisterVerify = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      req.flash("error", "Please enter the OTP.");
      return res.redirect(`/auth/register-verify?email=${encodeURIComponent(email || "")}`);
    }

    const emailNormalized = String(email).trim().toLowerCase();
    const pending = pendingRegistrationStore.get(emailNormalized);
    if (!pending) {
      req.flash("error", "No pending registration found. Please register first.");
      return res.redirect("/auth/register");
    }

    if (Date.now() > pending.expires) {
      pendingRegistrationStore.delete(emailNormalized);
      req.flash("error", "OTP has expired. Please register again.");
      return res.redirect("/auth/register");
    }

    if (pending.otp !== otp) {
      req.flash("error", "Invalid OTP. Please try again.");
      return res.redirect(`/auth/register-verify?email=${encodeURIComponent(emailNormalized)}`);
    }

    // OTP verified -> create user
    const user = await User.create(pending.data); // password will be hashed by pre-save
    pendingRegistrationStore.delete(emailNormalized);

    // Auto-login
    req.session.userId = user._id;
    req.session.userRole = user.role;
    req.session.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    req.flash("success", "Registration complete — welcome!");
    return res.redirect(user.role === "customer" ? "/customer/dashboard" : "/dashboard");
  } catch (err) {
    console.error("Verify OTP Error:", err);
    req.flash("error", "Something went wrong during verification.");
    return res.redirect(`/auth/register-verify?email=${encodeURIComponent(req.body.email || "")}`);
  }
};

// === POST /auth/register-resend-otp ===
exports.postResendRegisterOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      req.flash("error", "Email required to resend OTP.");
      return res.redirect("/auth/register");
    }

    const emailNormalized = String(email).trim().toLowerCase();
    const pending = pendingRegistrationStore.get(emailNormalized);
    if (!pending) {
      req.flash("error", "No pending registration found. Please register first.");
      return res.redirect("/auth/register");
    }

    // Server-side rate-limit: 60 seconds between resends
    const now = Date.now();
    const LAST_SENT_COOLDOWN_MS = 60 * 1000; // 60 seconds

    if (pending.lastSent && (now - pending.lastSent) < LAST_SENT_COOLDOWN_MS) {
      const waitSec = Math.ceil((LAST_SENT_COOLDOWN_MS - (now - pending.lastSent)) / 1000);
      req.flash("error", `Please wait ${waitSec} seconds before requesting a new OTP.`);
      return res.redirect(`/auth/register-verify?email=${encodeURIComponent(emailNormalized)}`);
    }

    // Generate new OTP and update pending record
    const otp = generateOtp();
    pending.otp = otp;
    pending.expires = expiryTimestamp(10);
    pending.lastSent = now;
    pendingRegistrationStore.set(emailNormalized, pending);

    const html = `
      <div style="font-family:Arial,sans-serif;padding:20px;">
        <h2>🔐 Propload Registration OTP (Resent)</h2>
        <p>Your new OTP is:</p>
        <h1 style="letter-spacing:2px;">${otp}</h1>
        <p>This code will expire in <b>10 minutes</b>.</p>
        <hr>
        <small>© ${new Date().getFullYear()} Propload</small>
      </div>
    `;

    await sendEmail(emailNormalized, "Your new Propload Registration OTP", html);

    req.flash("success", "OTP resent. Check your email.");
    return res.redirect(`/auth/register-verify?email=${encodeURIComponent(emailNormalized)}`);
  } catch (error) {
    console.error("❌ Error in resendRegisterOtp:", error);
    req.flash("error", "Could not resend OTP.");
    return res.redirect("/auth/register");
  }
};


// exports.postSellerData = async (req, res) => {
//   try {
//     console.log("=== 🧾 SELLER REGISTRATION START ===");

//     // ✅ 1️⃣ Ensure session is valid
//     if (!req.session.seller) {
//       console.log("❌ No seller session found");
//       req.flash("error", "Session expired. Please register again.");
//       return res.redirect("/auth/register?role=seller");
//     }

//     const sessionSeller = req.session.seller;

//     // ✅ 2️⃣ Destructure data safely
//     const {
//       BusinessType,
//       BusinessName,
//       BusinessDetails,
//       PersonalDetails,
//       officeName,
//       state,
//       district,
//       city,
//       pinCode,
//       fullAddress,
//       gstin,
//       primary,
//       pan,
//       itrType,
//       assessmentYear,
//       ackNumber,
//       profitGainFromBusiness,
//       grossReceipts,
//     } = req.body;

//     console.log("📦 Received seller form data:", req.body);

//     // ✅ 3️⃣ Create or find the user
//     let user;
//     if (!req.session.userId) {
//       user = await User.create({
//         name: sessionSeller.name,
//         email: sessionSeller.email,
//         password: sessionSeller.password, // plain password from session
//         role: "seller",
//         phone: sessionSeller.phone,
//         companyName: sessionSeller.companyName,
//       });

//       req.session.userId = user._id;
//       req.session.userRole = "seller";
//       console.log("✅ New user created:", user.email);
//     } else {
//       user = await User.findById(req.session.userId);
//       console.log("ℹ️ Existing user found:", user?.email);
//     }

//     // ✅ 4️⃣ Validate and attach uploaded files
//     const AadhaarFile = req.files?.Aadhaar?.[0];
//     const PancardFile = req.files?.Pancard?.[0];

//     if (!AadhaarFile || !PancardFile) {
//       req.flash("error", "Aadhaar and PAN card uploads are required.");
//       return res.redirect("/auth/seller-register");
//     }

//     const fileToObj = (file) => ({
//       public_id: file.filename,
//       secure_url: file.path,
//       format: file.mimetype?.split("/")[1] || "",
//       resource_type: file.mimetype?.startsWith("image") ? "image" : "raw",
//       bytes: file.size,
//       created_at: new Date(),
//     });

//     const Aadhaar = fileToObj(AadhaarFile);
//     const Pancard = fileToObj(PancardFile);

//     // ✅ 5️⃣ Optional: tax document uploads
//     let taxDocs = [];
//     if (req.files?.["taxAssessments[0][documents]"]) {
//       taxDocs = req.files["taxAssessments[0][documents]"].map(fileToObj);
//     }

//     // ✅ 6️⃣ Normalize assessment year (e.g., "23-24" → "2023-24")
//     let formattedYear = (assessmentYear || "").trim();
//     if (/^\d{2}-\d{2}$/.test(formattedYear)) {
//       formattedYear = `20${formattedYear}`;
//     }

//     // ✅ 7️⃣ Prepare nested objects
//     const officeLocations = [
//       {
//         officeName,
//         address: { state, district, city, pinCode, fullAddress },
//         gstin,
//         primary: primary === "on" || primary === true,
//       },
//     ];

//     const taxAssessments = [
//       {
//         pan,
//         itrType,
//         assessmentYear: formattedYear,
//         ackNumber,
//         profitGainFromBusiness: Number(profitGainFromBusiness) || 0,
//         grossReceipts: Number(grossReceipts) || 0,
//         documents: taxDocs,
//       },
//     ];

//     // ✅ 8️⃣ Create Seller record
//     const seller = await Seller.create({
//       userId: user._id,
//       BusinessType,
//       BusinessName,
//       BusinessDetails: Array.isArray(BusinessDetails)
//         ? BusinessDetails
//         : [BusinessDetails],
//       PersonalDetails: Array.isArray(PersonalDetails)
//         ? PersonalDetails
//         : [PersonalDetails],
//       Aadhaar,
//       Pancard,
//       officeLocations,
//       taxAssessments,
//     });

//     console.log("✅ Seller registered successfully:", seller._id);

//     // ✅ 9️⃣ Update session and redirect
//     req.session.userId = user._id;
//     req.session.user = user;
//     req.session.save(() => {
//       req.flash("success", "Seller registration completed successfully!");
//       return res.redirect("/seller/dashboard");
//     });
//   } catch (error) {
//     console.error("❌ Seller registration error:", error);
//     req.flash("error", `Error during seller registration: ${error.message || error}`);
//     return res.redirect("/auth/seller-register");
//   }
// };
exports.logout = (req, res) => {
  console.log("Logging out user:", req.session.userId);
  req.session.destroy((err) => {
    if (err) {
      console.error("Error destroying session:", err);
    }
    res.redirect("/");
  });
};



exports.getTerms = (req,res)=>{
  res.render("auth/terms")

}


exports.getPrivacy = (req,res)=>{
  res.render("auth/privacy")

}

exports.getShipping = (req,res)=>{
  res.render("auth/shipping")

}

exports.getRefund = (req,res)=>{
  res.render("auth/refund")

}



exports.getRegisterVendor = (req,res)=>{
  res.render("vendor/signup", {
    messages: req.flash(),
  })

}
exports.saveRegisterVendor = async (req, res) => {
  console.log("=== Vendor Signup Attempt ===");
  console.log("Uploaded file:", req.file); // Debug log
  
  try {
    const {
      username,
      email,
      password,
      confirmPassword,
      phoneNumber,
      companyName,
      companyEmail,
      companyAddress,
      companyCity,
      companyState,
      gstin,
      panNumber,
      tanNumber,
      bankName,
      bankAccountName,
      bankAccountNumber,
      bankIFSC,
    } = req.body;

    // Validation
    if (password !== confirmPassword) {
      req.flash("error", "Passwords do not match");
      return res.redirect("/registerVender");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      req.flash("error", "User already exists with this email");
      return res.redirect("/registerVender");
    }

    // Create User
    const user = await User.create({
      name: username,
      email,
      password,
      role: "vendor",
      phone: phoneNumber,
      isVerified: false,
      emailVerified: false,
    });

    req.session.userId = user._id;
    req.session.userRole = user.role;
    req.session.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    // Create Vendor with PROPER document storage
    const vendorData = {
      user: user._id,
      username,
      email,
      phoneNumber,
      companyName,
      companyEmail,
      companyAddress,
      companyCity,
      companyState,
      gstin,
      panNumber,
      tanNumber,
      bankName,
      bankAccountName,
      bankAccountNumber,
      bankIFSC,
      status: "pending",
      adminVerified: false,
    };

    // Store document as OBJECT, not string
    if (req.file) {
      vendorData.moaDocument = {
        url: req.file.path,
        public_id: req.file.filename,
        originalName: req.file.originalname
      };
      console.log("Document stored as object:", vendorData.moaDocument);
    }

    const vendor = await Vendor.create(vendorData);

    // ============ CREATE NOTICE FOR ADMIN ============
    const Notice = require("../models/Notice"); // Make sure to require the Notice model
    const adminUser = await User.findOne({ role: "admin" }).sort({ createdAt: 1 });

    if (adminUser) {
      // Create notice for admin
      const notice = await Notice.create({
        title: `New Vendor Registration - ${companyName}`,
        content: `A new vendor has registered and requires verification.\n\nVendor Details:\n- Company: ${companyName}\n- Contact: ${username} (${email})\n- Phone: ${phoneNumber}\n- Location: ${companyCity}, ${companyState}\n\nPlease verify their documents and approve their account.`,
        type: "update",
        targetAudience: ["admin"],
        priority: "medium",
        isActive: true,
        createdBy: user._id,
        targetId: adminUser._id
      });

      console.log(`✅ Notice created for admin: ${notice._id}`);
    }

    // ============ SEND EMAIL TO ADMIN ============
    // Adjust path as needed
    
    const adminEmail = process.env.ADMIN_EMAIL;
    if (adminEmail) {
      try {
        await EmailService.sendNewVendorRegistrationToAdmin(
          adminEmail,
          {
            vendorName: username,
            vendorEmail: email,
            companyName,
            companyPhone: phoneNumber,
            companyCity,
            companyState,
            registrationDate: new Date().toLocaleDateString()
          }
        );
        console.log(`✅ New vendor registration email sent to admin: ${adminEmail}`);
      } catch (emailError) {
        console.error("❌ Failed to send admin email:", emailError.message);
        // Don't fail the registration if email fails
      }
    }

    req.flash(
      "success",
      "Signup successful. Your account is pending admin verification."
    );
    return res.redirect("/vendor/dashboard");
  } catch (error) {
    console.error("Vendor Signup Error:", error);
    console.error("Error stack:", error.stack);

    if (error.code === 11000) {
      req.flash("error", "Duplicate value found. Please use unique details.");
      return res.redirect("/registerVender");
    }

    req.flash("error", "Something went wrong. Please try again.");
    return res.redirect("/registerVender");
  }
};

module.exports = exports;
