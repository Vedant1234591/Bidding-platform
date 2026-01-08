require("dotenv").config();
const express = require("express");
const session = require("express-session");

const path = require("path");
const PDFDocument = require('pdfkit');
const Contact = require("./models/Contact");
const Feedback = require("./models/Feedback");
const Project = require("./models/Project");

const connectDB = require("./config/database");

const Notice = require('./models/Notice');




const bodyParser = require("body-parser");
const cors = require("cors");
const { GoogleGenerativeAI } = require("@google/generative-ai");


const multer = require("multer");

const mongoose = require("mongoose");


const AdminKnowledge = require("./models/AdminKnowledge");

const fs = require("fs");
const axios = require("axios");
const FormData = require("form-data");


const cloudinary = require("./config/cloudinary");








const blogController = require('./controllers/blogController');const flash = require("express-flash");
const app = express();

// In app.js - make sure you have this line
const { upload } = require("./middleware/upload");
// Connect to database



const statusAutomation = require("./services/statusAutomation");




(async () => {
  try {
    
await connectDB();
 

    // 🔥 NOW SAFE
    await statusAutomation.start();

  } catch (err) {
    console.error('❌ Startup failed:', err);
  }
})();

// View engine setup
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Static files
app.use(express.static(path.join(__dirname, "public")));

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
// app.use(express.urlencoded({ extended: true, limit: '10mb' }));


// app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cors());
app.use(bodyParser.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  })
);

// Flash messages
app.use(flash());

// Make user available to all templates
app.use((req, res, next) => {
  res.locals.user = req.user || null;
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.moment = require("moment");
  next();
});

// NEW: Global auto-processing middleware
// app.use(async (req, res, next) => {
//   try {
//     // Run auto-processing on every request to ensure real-time status updates
//     if (
//       req.method === "GET" &&
//       !req.path.includes("/api/") &&
//       !req.path.includes("/auth/")
//     ) {
//       await Project.autoProcessProjects();
//     }
//   } catch (error) {
//     console.error("Auto-processing error:", error.message);
//     // Don't block the request if auto-processing fails
//   }
//   next();
// });

// ===== FEEDBACK ROUTES =====

// Show feedback form page
app.get("/feedback", (req, res) => {
  res.render("feedback", {
    currentRoute: "/feedback"
  });
});
app.get("/all-feedbacks", async (req, res) => {
  try {
    // Get all approved feedbacks
    const feedbacks = await Feedback.find({ status: "approved" })
      .sort({ createdAt: -1 })
      .lean();

    // Format dates for display
    const formattedFeedbacks = feedbacks.map(feedback => ({
      ...feedback,
      formattedDate: new Date(feedback.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
      })
    }));
    
    res.render("admin/all-feedbacks", {
      feedbacks: formattedFeedbacks,
      currentRoute: "/all-feedbacks"
    });
  } catch (error) {
    console.error("Error rendering all feedbacks page:", error);
    res.status(500).render("error", { 
      message: "Error loading feedbacks page" 
    });
  }
});

// Handle feedback form submission
app.post("/feedback", async (req, res) => {
  try {
    const { name, email, phone, subject, message, rating, category, userType } = req.body;

    // Validate required fields
    if (!name || !email || !subject || !message || !rating) {
      req.flash("error", "Please fill all required fields");
      return res.redirect("/feedback");
    }

    // Validate rating
    const ratingNum = parseInt(rating);
    if (ratingNum < 1 || ratingNum > 5) {
      req.flash("error", "Please provide a valid rating between 1 and 5");
      return res.redirect("/feedback");
    }

    // Create new feedback submission (auto-approved)
    const feedback = new Feedback({
      name: name.trim(),
      email: email.trim(),
      phone: phone ? phone.trim() : "",
      subject: subject.trim(),
      message: message.trim(),
      rating: ratingNum,
      category: category || "general",
      userType: userType || "visitor",
      status: "approved" // Auto-approve for public display
    });

    await feedback.save();

    req.flash("success", "Thank you for your feedback! We appreciate your input.");
    res.redirect("/");

  } catch (error) {
    console.error("Error submitting feedback:", error);
    req.flash("error", "There was an error submitting your feedback. Please try again.");
    res.redirect("/feedback");
  }
});

// Show all feedbacks page
// Show all feedbacks page

// app.post("/contact-us", async  (req, res) => {
//   try {
//     const { name, email, phone, subject, message } = req.body;

//     // Validate required fields
//     if (!name || !email || !subject || !message) {
//       req.flash('error', 'Please fill all required fields');
//       return res.redirect('/auth/contact-us');
//     }

//     // Create new contact submission
//     const contact = new Contact({
//       name: name.trim(),
//       email: email.trim(),
//       phone: phone ? phone.trim() : '',
//       subject: subject.trim(),
//       message: message.trim()
//     });

//     await contact.save();

//     req.flash('success', 'Thank you for your message! We will get back to you soon.');
//     res.redirect('/');

//   } catch (error) {
//     console.error('Error submitting contact form:', error);
//     req.flash('error', 'There was an error submitting your message. Please try again.');
//     res.redirect('/auth/contact-us');
//   }
// });
// top of file

const emailService = require('./services/emailServices');
// top of file
// top of file

// simple auth middleware (reuse your existing one if present)
function ensureAuthenticated(req, res, next) {
  if (req.session && req.session.userId) return next();
  req.flash('error', 'Please log in to access support.');
  return res.redirect('/auth/login');
}

// GET /support
app.get('/support', ensureAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const user = await User.findById(userId).lean();

    if (!user) {
      req.flash('error', 'User not found. Please login again.');
      return res.redirect('/auth/login');
    }

    // pass 'profile' because your sidebars expect it
    // pass 'active' so active menu highlights work
    return res.render('support', {
      user,                // used in the page header and form
      profile: user,       // used by sideNav partials for avatar/name
      active: 'support',   // so the sidebar highlights Support
      flash: req.flash()
    });
  } catch (err) {
    console.error('GET /support error:', err);
    req.flash('error', 'Something went wrong.');
    return res.redirect('/');
  }
});

// POST /support
app.post('/support', ensureAuthenticated, async (req, res) => {
  try {
    const userId = req.session.userId;
    const { subject, message } = req.body;
    if (!subject || !message) {
      req.flash('error', 'Please fill subject and message.');
      return res.redirect('/support');
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      req.flash('error', 'User not found.');
      return res.redirect('/auth/login');
    }

    // save contact
    const contact = await Contact.create({
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      subject: subject.trim(),
      message: message.trim(),
      // optionally store userRef: user._id if Contact schema supports it
      userRef: user._id
    });

    // create plain-text notice
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SUPPORT_EMAIL;
    const plainText = `Role: ${user.role || 'N/A'}
Name: ${user.name}
Email: ${user.email}
Phone: ${user.phone || 'N/A'}
Subject: ${subject.trim()}
Message:
${message.trim()}
UserId: ${user._id}`;

    await Notice.create({
      title: `Support Request from ${user.role || 'user'}: ${subject.trim()}`,
      content: plainText,
      type: 'info',
      priority: 'high',
      targetAudience: ['admin'],
      specificEmail: adminEmail || null,
      isActive: true
    });

    // send email to admin (fire-and-forget)
    if (adminEmail) {
      emailService.sendAdminSupportSubmission(adminEmail, {
        name: user.name, email: user.email, phone: user.phone,
        subject: subject.trim(), message: message.trim(), role: user.role, userId: user._id
      }).catch(err => console.error('Error sending admin support email:', err));
    }

    req.flash('success', 'Your support request has been submitted. Our team will get back to you shortly.');
    return res.redirect('/support');
  } catch (err) {
    console.error('POST /support error:', err);
    req.flash('error', 'Could not submit support request. Please try again.');
    return res.redirect('/support');
  }
});














app.post("/contact-us", async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;

    if (!name || !email || !subject || !message) {
      req.flash("error", "Please fill all required fields");
      return res.redirect("/auth/contact-us");
    }

    // Save contact form entry
    const contact = await Contact.create({
      name: name.trim(),
      email: email.trim(),
      phone: phone?.trim() || "",
      subject: subject.trim(),
      message: message.trim()
    });

    // Create admin notice
    const adminEmail = process.env.ADMIN_EMAIL || process.env.SUPPORT_EMAIL;

    await Notice.create({
title: `New Contact Submission: ${subject}`,
content: 
  `Name: ${name}
Email: ${email}
${phone ? `Phone: ${phone}\n` : ""}
Message: ${message}`,
type: "info",
priority: "high",
targetAudience: ["admin"],
specificEmail: adminEmail || null,
isActive: true
    });

    // Send email to admin
    if (adminEmail) {
      emailService.sendAdminContactSubmission(adminEmail, contact)
        .catch(err => console.error("Error sending contact email to admin:", err));
    }

    // Flash message for the user
    req.flash("success", "Thank you! Your message has been sent successfully.you will get a reply in 24 hrs via emnail");
    return res.redirect("/auth/contact-us");

  } catch (err) {
    console.error("Error in contact form:", err);
    req.flash("error", "Something went wrong. Please try again.");
    return res.redirect("/auth/contact-us");
  }
});




const User = require('./models/User'); // adjust path

app.use(async (req, res, next) => {
  if (req.session.userId) {
    try {
      const user = await User.findById(req.session.userId);

      // Make profile available in ALL EJS files
      res.locals.profile = user || null;

    } catch (error) {
      console.error("Profile middleware error:", error);
      res.locals.profile = null;
    }
  } else {
    res.locals.profile = null;
  }

  next();
});



// Routes
app.use("/auth", require("./routes/auth"));
app.use("/customer", require("./routes/customer"));
app.use("/seller", require("./routes/seller"));
app.use("/admin", require("./routes/admin"));
app.use("/vendor", require("./routes/vendor"));

// API Routes for real-time updates
app.get("/api/latest-bids", async (req, res) => {
  try {
    const Bid = require("./models/Bid");
    let latestBids;

    if (req.user?.role === "customer") {
      latestBids = await Bid.find()
        .populate("project", "title")
        .populate("seller", "name companyName")
        .sort({ createdAt: -1 })
        .limit(10);
    } else if (req.user?.role === "seller") {
      latestBids = await Bid.find({ seller: req.user._id })
        .populate("project", "title category")
        .sort({ createdAt: -1 })
        .limit(10);
    } else {
      latestBids = [];
    }

    res.json(latestBids);
  } catch (error) {
    res.status(500).json({ error: "Error fetching bids" });
  }
});

app.get("/api/latest-notices", async (req, res) => {
  try {
    const Notice = require("./models/Notice");
    const target = req.user?.role || "all";

    const latestNotices = await Notice.find({
      $or: [{ targetAudience: "all" }, { targetAudience: target }],
      isActive: true,
    })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json(latestNotices);
  } catch (error) {
    res.status(500).json({ error: "Error fetching notices" });
  }
});

// NEW: API routes for automatic bidding system
app.get("/api/project-status/:projectId", async (req, res) => {
  try {
    const Project = require("./models/Project");
    const project = await Project.findById(req.params.projectId)
      .populate("bids")
      .populate("selectedBid");

    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    res.json({
      projectId: project._id,
      status: project.status,
      bidSettings: project.bidSettings,
      isAcceptingBids: project.isAcceptingBids,
      totalBids: project.bids.length,
      selectedBid: project.selectedBid,
      timeUntilBidEnd: project.bidSettings.bidEndDate - new Date(),
    });
  } catch (error) {
    res.status(500).json({ error: "Error fetching project status" });
  }
});

app.get("/api/bid-status/:bidId", async (req, res) => {
  try {
    const Bid = require("./models/Bid");
    const bid = await Bid.findById(req.params.bidId).populate(
      "project",
      "title bidSettings"
    );

    if (!bid) {
      return res.status(404).json({ error: "Bid not found" });
    }

    res.json({
      bidId: bid._id,
      status: bid.status,
      amount: bid.amount,
      project: bid.project,
      canEdit:
        bid.canEdit &&
        bid.project?.bidSettings?.isActive &&
        new Date() < bid.project.bidSettings.bidEndDate,
      isWinning: bid.isSelected,
    });
  } catch (error) {
    res.status(500).json({ error: "Error fetching bid status" });
  }
});

// NEW: System status endpoint
app.get("/api/system-status", async (req, res) => {
  try {
    const Project = require("./models/Project");
    const Bid = require("./models/Bid");
    const Contract = require("./models/Contract");

    const activeProjects = await Project.countDocuments({
      "bidSettings.isActive": true,
    });
    const pendingBids = await Bid.countDocuments({
      status: "submitted",
    });
    const pendingContracts = await Contract.countDocuments({
      status: { $in: ["pending-customer", "pending-seller", "pending-admin"] },
    });

    res.json({
      activeProjects,
      pendingBids,
      pendingContracts,
      serverTime: new Date(),
      system: "running",
    });
  } catch (error) {
    res.status(500).json({ error: "Error fetching system status" });
  }
});

// Home route
app.get("/", async  (req, res) => {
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
      const blogs = await blogController.getHomepageBlogs(req, res);
  // NEW: Get latest 3 feedbacks
  let feedbacks = [];
  try {
    feedbacks = await Feedback.find({ status: "approved" })
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();

    // Format dates for display
    feedbacks = feedbacks.map(feedback => ({
      ...feedback,
      formattedDate: new Date(feedback.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
      })
    }));
  } catch (error) {
    console.error("Error fetching homepage feedbacks:", error);
    feedbacks = [];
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
  ];

  res.render("index", { carouselItems, services, blogs,feedbacks, testimonials });
});
app.get('/blogs', async (req, res) => {
  try {
    const blogs = await blogController.getAllBlogs(req, res);
    res.render('blogs', {
      blogs,
      currentRoute: '/blogs'
    });
  } catch (error) {
    console.error('Error rendering blogs page:', error);
    res.status(500).render('error', { message: 'Server Error' });
  }
});
// NEW: Auto-process trigger route (for manual testing)
app.get("/auto-process", async (req, res) => {
  try {
    await Project.autoProcessProjects();
    res.json({
      success: true,
      message: "Projects auto-processed successfully",
      timestamp: new Date(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});




// Import Model
const Inspector = require('./models/Inspector');



// Create form route
app.get('/create', (req, res) => {
    res.render('admin/create');
});

// Handle form submission
// Handle form submission
app.post('/create', async (req, res) => {
    try {
        console.log('Form data received:', req.body);
        
        // Create inspector object
        const inspectorData = {
            // Basic Information
            profileImage: req.body.profileImage || '/images/default-avatar.png',
            title: req.body.title,
            name: req.body.name,
            type: req.body.type,
            email: req.body.email,
            phone: req.body.phone,
            alternatePhone: req.body.alternatePhone || '',
            whatsappNumber: req.body.whatsappNumber || '',
            status: req.body.status || 'Active',
            
            // Company Information
            companyName: req.body.companyName || '',
            companyRegNo: req.body.companyRegNo || '',
            companyLogo: req.body.companyLogo || '',
            yearEstablished: req.body.yearEstablished ? parseInt(req.body.yearEstablished) : undefined,
            companyStrength: req.body.companyStrength ? parseInt(req.body.companyStrength) : undefined,
            
            // Professional Information
            experience: req.body.experience ? parseInt(req.body.experience) : 0,
            specialization: req.body.specialization ? req.body.specialization.split(',').map(s => s.trim()) : [],
            qualification: req.body.qualification || '',
            university: req.body.university || '',
            yearOfPassing: req.body.yearOfPassing ? parseInt(req.body.yearOfPassing) : undefined,
            additionalQualifications: req.body.additionalQualifications ? req.body.additionalQualifications.split(',').map(q => q.trim()) : [],
            areasOfExpertise: req.body.areasOfExpertise ? req.body.areasOfExpertise.split(',').map(a => a.trim()) : [],
            projectsCompleted: req.body.projectsCompleted ? parseInt(req.body.projectsCompleted) : 0,
            
            // Certifications
            certifications: req.body.certifications ? req.body.certifications.split(',').map(c => c.trim()) : [],
            certificationsValidUpto: req.body.certificationsValidUpto ? new Date(req.body.certificationsValidUpto) : undefined,
            
            // Licensing
            licenseNo: req.body.licenseNo || '',
            licenseAuthority: req.body.licenseAuthority || '',
            licenseValidUpto: req.body.licenseValidUpto ? new Date(req.body.licenseValidUpto) : undefined,
            registrationNo: req.body.registrationNo || '',
            registrationCouncil: req.body.registrationCouncil || '',
            
            // Equipment
            equipmentAvailable: req.body.equipmentAvailable ? req.body.equipmentAvailable.split(',').map(e => e.trim()) : [],
            hasTestingLab: req.body.hasTestingLab === 'true',
            labAccreditation: req.body.labAccreditation || '',
            vehiclesAvailable: req.body.vehiclesAvailable ? parseInt(req.body.vehiclesAvailable) : 0,
            
            // Address Information
            officeAddress: req.body.officeAddress,
            correspondenceAddress: req.body.correspondenceAddress || '',
            pincode: req.body.pincode,
            city: req.body.city,
            district: req.body.district,
            state: req.body.state,
            country: req.body.country || 'India',
            serviceArea: req.body.serviceArea ? req.body.serviceArea.split(',').map(area => area.trim()) : [],
            
            // Preferred Project Types
            preferredProjectType: req.body.preferredProjectType ? 
                (Array.isArray(req.body.preferredProjectType) ? req.body.preferredProjectType : [req.body.preferredProjectType]) : [],
            
            // Insurance
            hasInsurance: req.body.hasInsurance === 'true',
            insuranceCompany: req.body.insuranceCompany || '',
            insurancePolicyNo: req.body.insurancePolicyNo || '',
            insuranceValidUpto: req.body.insuranceValidUpto ? new Date(req.body.insuranceValidUpto) : undefined,
            insuranceAmount: req.body.insuranceAmount ? parseFloat(req.body.insuranceAmount) : undefined,
            
            // Documents (build documents object)
            documents: {
                resume: req.body.resumeUrl || '',
                degreeCertificate: req.body.degreeCertificateUrl || '',
                licenseCopy: req.body.licenseCopyUrl || '',
                panCard: req.body.panCardUrl || '',
                gstCertificate: req.body.gstCertificateUrl || '',
                companyRegistration: req.body.companyRegistrationUrl || '',
                insuranceCopy: req.body.insuranceCopyUrl || ''
            },
            
            // Online Presence
            website: req.body.website || '',
            linkedinProfile: req.body.linkedinProfile || '',
            
            // Financial Information
            bankName: req.body.bankName || '',
            accountNumber: req.body.accountNumber || '',
            ifscCode: req.body.ifscCode || '',
            gstNo: req.body.gstNo || '',
            panNo: req.body.panNo || '',
            hourlyRate: req.body.hourlyRate ? parseFloat(req.body.hourlyRate) : undefined,
            dailyRate: req.body.dailyRate ? parseFloat(req.body.dailyRate) : undefined,
            projectRate: req.body.projectRate ? parseFloat(req.body.projectRate) : undefined,
            
            // Additional Information
            description: req.body.description || '',
            notes: req.body.notes || '',
            
            // Terms & Status
            termsAccepted: req.body.termsAccepted === 'true',
            rating: 0,
            totalReviews: 0
        };
        
        console.log('Processed inspector data:', inspectorData);
        
        const inspector = new Inspector(inspectorData);
        await inspector.save();
        console.log('Inspector saved successfully with ID:', inspector._id);
        
        // Redirect to list page
        res.redirect('/admin/dashboard');
        
    } catch (error) {
        console.error('Error creating inspector:', error);
        
        // Send error response
        res.status(500).send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Error</title>
                <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet">
            </head>
            <body class="bg-light">
                <div class="container mt-5">
                    <div class="row justify-content-center">
                        <div class="col-md-8">
                            <div class="card border-danger">
                                <div class="card-header bg-danger text-white">
                                    <h4 class="mb-0"><i class="fas fa-exclamation-triangle"></i> Error Creating Inspector</h4>
                                </div>
                                <div class="card-body">
                                    <h5 class="text-danger">${error.message}</h5>
                                    <p><strong>Error Details:</strong> ${error.name}</p>
                                    <div class="alert alert-info">
                                        <strong>Note:</strong> Please go back and check all required fields are filled correctly.
                                    </div>
                                    <div class="mt-4">
                                        <a href="/create" class="btn btn-primary me-2">
                                            <i class="fas fa-arrow-left me-2"></i>Go Back to Form
                                        </a>
                                        <a href="/list" class="btn btn-secondary">
                                            <i class="fas fa-list me-2"></i>View All Inspectors
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `);
    }
});
// List all inspectors with filtering
app.get('/list', async (req, res) => {
    try {
        const filter = {};
        
        // Apply filters if provided
        if (req.query.pincode) filter.pincode = req.query.pincode;
        if (req.query.city) filter.city = req.query.city;
        if (req.query.district) filter.district = req.query.district;
        if (req.query.state) filter.state = req.query.state;
        if (req.query.type) filter.type = req.query.type;
        if (req.query.specialization) {
            filter.specialization = { $in: [req.query.specialization] };
        }
        
        const inspectors = await Inspector.find(filter);
        res.render('seller/list', { 
            inspectors,
            filters: req.query
        });
    } catch (error) {
        res.status(500).send('Error fetching inspectors');
    }
});

// View inspector details
app.get('/detail/:id', async (req, res) => {
    try {
        const inspector = await Inspector.findById(req.params.id);
        if (!inspector) {
            return res.status(404).send('Inspector not found');
        }
        res.render('seller/detail', { inspector });
    } catch (error) {
        res.status(500).send('Error fetching inspector details');
    }
});






// PDF Export Route - UPDATED VERSION
app.get('/export/pdf', async (req, res) => {
    try {
        const filter = {};
        
        // Apply filters if provided
        if (req.query.pincode) filter.pincode = req.query.pincode;
        if (req.query.city) filter.city = req.query.city;
        if (req.query.district) filter.district = req.query.district;
        if (req.query.state) filter.state = req.query.state;
        if (req.query.type) filter.type = req.query.type;
        if (req.query.specialization) {
            filter.specialization = { $in: [req.query.specialization] };
        }
        
        // Handle experience filter
        if (req.query.experienceMin) {
            filter.experience = { $gte: parseInt(req.query.experienceMin) };
        }
        
        // Handle status filters (Active/Verified)
        if (req.query.status) {
            const statuses = req.query.status.split(',');
            filter.status = { $in: statuses };
        }
        
        console.log('PDF Export Filters:', filter); // For debugging
        
        const inspectors = await Inspector.find(filter);
        
        // Create PDF document
        const doc = new PDFDocument({
            margin: 50,
            size: 'A4',
            layout: 'portrait'
        });
        
        // Set response headers
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=inspectors-list.pdf');
        
        // Pipe PDF to response
        doc.pipe(res);
        
        // Add header
        doc.fontSize(20)
           .font('Helvetica-Bold')
           .fillColor('#2c3e50')
           .text('Third Party Inspectors Directory', { align: 'center' });
        
        doc.moveDown(0.5);
        
        // Add filters info
        doc.fontSize(10)
           .font('Helvetica')
           .fillColor('#666666')
           .text('Filters Applied:', { underline: true });
        
        const filters = [];
        if (req.query.state) filters.push(`State: ${req.query.state}`);
        if (req.query.city) filters.push(`City: ${req.query.city}`);
        if (req.query.district) filters.push(`District: ${req.query.district}`);
        if (req.query.pincode) filters.push(`Pincode: ${req.query.pincode}`);
        if (req.query.type) filters.push(`Type: ${req.query.type}`);
        if (req.query.specialization) filters.push(`Specialization: ${req.query.specialization}`);
        if (req.query.experienceMin) filters.push(`Experience: ${req.query.experienceMin}+ years`);
        
        if (filters.length > 0) {
            doc.text(filters.join(', '));
        } else {
            doc.text('All Inspectors');
        }
        
        doc.moveDown();
        
        // Add report info
        const reportDate = new Date().toLocaleDateString();
        doc.fontSize(10)
           .text(`Report Generated: ${reportDate}`, { align: 'right' });
        doc.text(`Total Inspectors: ${inspectors.length}`, { align: 'right' });
        
        doc.moveDown(2);
        
        // Create table
        const tableTop = doc.y;
        const itemWidth = 60;
        
        // Table Headers
        doc.font('Helvetica-Bold')
           .fontSize(10)
           .fillColor('#ffffff')
           .rect(50, tableTop, 500, 20)
           .fill('#2c3e50');
        
        doc.text('S.No', 55, tableTop + 6);
        doc.text('Name', 105, tableTop + 6);
        doc.text('Type', 205, tableTop + 6);
        doc.text('Phone', 275, tableTop + 6);
        doc.text('City', 355, tableTop + 6);
        doc.text('State', 415, tableTop + 6);
        
        // Table Rows
        let y = tableTop + 20;
        
        doc.font('Helvetica')
           .fontSize(9)
           .fillColor('#000000');
        
        inspectors.forEach((inspector, index) => {
            // Alternate row colors
            if (index % 2 === 0) {
                doc.fillColor('#f8f9fa')
                   .rect(50, y, 500, 20)
                   .fill();
                doc.fillColor('#000000');
            }
            
            doc.text((index + 1).toString(), 55, y + 6);
            doc.text(inspector.name || 'N/A', 105, y + 6, { width: 90 });
            doc.text(inspector.type || 'N/A', 205, y + 6, { width: 65 });
            doc.text(inspector.phone || 'N/A', 275, y + 6, { width: 75 });
            doc.text(inspector.city || 'N/A', 355, y + 6, { width: 55 });
            doc.text(inspector.state || 'N/A', 415, y + 6, { width: 65 });
            
            y += 20;
            
            // Add page break if needed
            if (y > 750) {
                doc.addPage();
                y = 50;
                
                // Add header on new page
                doc.fontSize(10)
                   .font('Helvetica-Bold')
                   .fillColor('#ffffff')
                   .rect(50, y, 500, 20)
                   .fill('#2c3e50');
                
                doc.text('S.No', 55, y + 6);
                doc.text('Name', 105, y + 6);
                doc.text('Type', 205, y + 6);
                doc.text('Phone', 275, y + 6);
                doc.text('City', 355, y + 6);
                doc.text('State', 415, y + 6);
                
                y += 20;
            }
        });
        
        // Add footer
        doc.moveDown(2);
        doc.fontSize(8)
           .fillColor('#666666')
           .text(`Generated by Third Party Inspection System • Page ${doc.bufferedPageRange().count}`, { align: 'center' });
        
        // Finalize PDF
        doc.end();
        
    } catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).send('Error generating PDF: ' + error.message);
    }
});
// Detailed PDF Export with more information
app.get('/export/detailed-pdf', async (req, res) => {
    try {
        const filter = {};
        
        // Apply filters if provided
        if (req.query.pincode) filter.pincode = req.query.pincode;
        if (req.query.city) filter.city = req.query.city;
        if (req.query.district) filter.district = req.query.district;
        if (req.query.state) filter.state = req.query.state;
        if (req.query.type) filter.type = req.query.type;
        if (req.query.specialization) {
            filter.specialization = { $in: [req.query.specialization] };
        }
        
        const inspectors = await Inspector.find(filter);
        
        // Create PDF document
        const doc = new PDFDocument({
            margin: 40,
            size: 'A4',
            layout: 'portrait'
        });
        
        // Set response headers
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=inspectors-detailed-list.pdf');
        
        // Pipe PDF to response
        doc.pipe(res);
        
        // Add header with logo
        doc.fontSize(24)
           .font('Helvetica-Bold')
           .fillColor('#2c3e50')
           .text('Third Party Inspectors', 50, 50, { align: 'center' });
        
        doc.fontSize(16)
           .font('Helvetica')
           .fillColor('#3498db')
           .text('Detailed Report', { align: 'center' });
        
        // Add report info
        const reportDate = new Date().toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        });
        
        doc.moveDown(1);
        doc.fontSize(10)
           .font('Helvetica')
           .fillColor('#666666')
           .text(`Report Date: ${reportDate}`, 50, doc.y, { align: 'left' })
           .text(`Total Inspectors: ${inspectors.length}`, { align: 'right' });
        
        // Add filters info
        doc.moveDown(1);
        doc.fontSize(10)
           .font('Helvetica-Bold')
           .fillColor('#e74c3c')
           .text('Filters Applied:');
        
        doc.font('Helvetica')
           .fillColor('#666666');
        
        const filters = [];
        if (req.query.state) filters.push(`State: ${req.query.state}`);
        if (req.query.city) filters.push(`City: ${req.query.city}`);
        if (req.query.district) filters.push(`District: ${req.query.district}`);
        if (req.query.pincode) filters.push(`Pincode: ${req.query.pincode}`);
        if (req.query.type) filters.push(`Type: ${req.query.type}`);
        if (req.query.specialization) filters.push(`Specialization: ${req.query.specialization}`);
        
        if (filters.length > 0) {
            doc.text(filters.join(' • '));
        } else {
            doc.text('All Inspectors (No filters applied)');
        }
        
        doc.moveDown(2);
        
        // Process each inspector
        inspectors.forEach((inspector, index) => {
            // Check if we need a new page
            if (doc.y > 700) {
                doc.addPage();
                doc.y = 50;
            }
            
            // Inspector header
            doc.fontSize(12)
               .font('Helvetica-Bold')
               .fillColor('#2c3e50')
               .text(`${index + 1}. ${inspector.title || ''} ${inspector.name}`, { underline: true });
            
            doc.moveDown(0.5);
            
            // Basic Info Table
            const infoTop = doc.y;
            
            // Background for info box
            doc.fillColor('#f8f9fa')
               .rect(50, infoTop, 500, 70)
               .fill();
            
            doc.fillColor('#000000');
            
            // Company info if available
            if (inspector.type === 'Company' && inspector.companyName) {
                doc.fontSize(10)
                   .font('Helvetica-Bold')
                   .text('Company:', 60, infoTop + 10);
                doc.font('Helvetica')
                   .text(inspector.companyName, 120, infoTop + 10);
            }
            
            // Contact info
            doc.fontSize(10)
               .font('Helvetica-Bold')
               .text('Phone:', 60, infoTop + 25);
            doc.font('Helvetica')
               .text(inspector.phone, 120, infoTop + 25);
            
            if (inspector.email) {
                doc.font('Helvetica-Bold')
                   .text('Email:', 250, infoTop + 25);
                doc.font('Helvetica')
                   .text(inspector.email, 290, infoTop + 25);
            }
            
            // Address
            doc.fontSize(10)
               .font('Helvetica-Bold')
               .text('Address:', 60, infoTop + 40);
            doc.font('Helvetica')
               .text(`${inspector.officeAddress || ''}, ${inspector.city}, ${inspector.state} - ${inspector.pincode}`, 
                     120, infoTop + 40, { width: 380 });
            
            // Experience and Specialization
            doc.fontSize(10)
               .font('Helvetica-Bold')
               .text('Experience:', 60, infoTop + 55);
            doc.font('Helvetica')
               .text(`${inspector.experience || 0} years`, 120, infoTop + 55);
            
            if (inspector.specialization && inspector.specialization.length > 0) {
                doc.font('Helvetica-Bold')
                   .text('Specialization:', 250, infoTop + 55);
                doc.font('Helvetica')
                   .text(inspector.specialization.slice(0, 3).join(', '), 320, infoTop + 55, { width: 160 });
            }
            
            doc.y = infoTop + 80;
            doc.moveDown(1);
            
            // Separator line
            doc.strokeColor('#e0e0e0')
               .lineWidth(0.5)
               .moveTo(50, doc.y)
               .lineTo(550, doc.y)
               .stroke();
            
            doc.moveDown(1);
        });
        
        // Add footer
        const pageCount = doc.bufferedPageRange().count;
        for (let i = 0; i < pageCount; i++) {
            doc.switchToPage(i);
            
            // Footer text
            doc.fontSize(8)
               .fillColor('#666666')
               .text(
                   `Page ${i + 1} of ${pageCount} • Generated by Third Party Inspection System • ${new Date().toLocaleDateString()}`,
                   50, 800, { align: 'center' }
               );
        }
        
        // Finalize PDF
        doc.end();
        
    } catch (error) {
        console.error('Error generating detailed PDF:', error);
        res.status(500).send('Error generating PDF: ' + error.message);
    }
});










const LocalBuilder = require('./models/LocalBuilder');

// Create builder form
app.get('/create1', (req, res) => {
    res.render('admin/create-builder');
});

// Handle builder creation
app.post('/create1', async (req, res) => {
    try {
        console.log('Builder form data:', req.body);
        
        // Process form data
        const builderData = {
            // Basic Information
            profileImage: req.body.profileImage || '/images/builder-default.png',
            businessName: req.body.businessName,
            ownerName: req.body.ownerName,
            role: req.body.role,
            
            // Contact Information
            contactPerson: req.body.contactPerson,
            designation: req.body.designation,
            email: req.body.email,
            phone: req.body.phone,
            alternatePhone: req.body.alternatePhone || '',
            whatsappNumber: req.body.whatsappNumber || '',
            
            // Business Information
            yearsOfOperation: req.body.yearsOfOperation ? parseInt(req.body.yearsOfOperation) : 0,
            gstNo: req.body.gstNo || '',
            panNo: req.body.panNo || '',
            
            // Services
            laborForce: req.body.laborForce || { available: false },
            transportation: req.body.transportation || { available: false },
            equipmentRental: req.body.equipmentRental || { available: false },
            governmentLiaison: req.body.governmentLiaison || { available: false },
            contractServices: req.body.contractServices || { available: false },
            materialProcurement: req.body.materialProcurement || { available: false },
            wasteManagement: req.body.wasteManagement || { available: false },
            siteServices: req.body.siteServices || { available: false },
            
            // Operational Area
            operationalArea: req.body.operationalArea || {},
            
            // Address
            officeAddress: req.body.officeAddress,
            storageYardAddress: req.body.storageYardAddress || '',
            pincode: req.body.pincode,
            city: req.body.city,
            district: req.body.district,
            state: req.body.state,
            
            // Government Contacts
            governmentContacts: req.body.governmentContacts || {},
            
            // Financial
            paymentTerms: req.body.paymentTerms || {},
            
            // Certifications & Insurance
            certifications: req.body.certifications || [],
            insurance: req.body.insurance || { hasInsurance: false },
            
            // Past Projects
            pastProjects: req.body.pastProjects || [],
            
            // Additional Info
            description: req.body.description || '',
            availability: req.body.availability || 'Immediately Available',
            languagesSpoken: req.body.languagesSpoken || [],
            responseTime: req.body.responseTime || '',
            
            // Status
            status: req.body.status || 'Active',
            rating: 0,
            totalReviews: 0
        };
        
        // Process labor force types if available
        if (req.body.laborForce && req.body.laborForce.types) {
            builderData.laborForce.types = Object.values(req.body.laborForce.types);
        }
        
        // Process transportation vehicles if available
        if (req.body.transportation && req.body.transportation.vehicles) {
            builderData.transportation.vehicles = Object.values(req.body.transportation.vehicles);
        }
        
        const builder = new LocalBuilder(builderData);
        await builder.save();
        
        console.log('Builder saved successfully:', builder._id);
        res.redirect('/admin/dashboard');
        
    } catch (error) {
        console.error('Error creating builder:', error);
        res.status(500).send('Error creating builder: ' + error.message);
    }
});

// List all builders with filtering
app.get('/list1', async (req, res) => {
    try {
        const filter = {};
        
        // Apply filters
        if (req.query.city) filter.city = req.query.city;
        if (req.query.district) filter.district = req.query.district;
        if (req.query.state) filter.state = req.query.state;
        if (req.query.role) filter.role = req.query.role;
         if (req.query.pincode) filter.pincode = req.query.pincode;
        
        // Service-based filters
        if (req.query.service) {
            const service = req.query.service;
            switch(service) {
                case 'labor':
                    filter['laborForce.available'] = true;
                    break;
                case 'transport':
                    filter['transportation.available'] = true;
                    break;
                case 'equipment':
                    filter['equipmentRental.available'] = true;
                    break;
                case 'government':
                    filter['governmentLiaison.available'] = true;
                    break;
                case 'contract':
                    filter['contractServices.available'] = true;
                    break;
            }
        }
        
        const builders = await LocalBuilder.find(filter);
        res.render('seller/list1', { 
            builders,
            filters: req.query
        });
    } catch (error) {
        res.status(500).send('Error fetching builders: ' + error.message);
    }
});

// View builder details
app.get('/detail1/:id', async (req, res) => {
    try {
        const builder = await LocalBuilder.findById(req.params.id);
        if (!builder) {
            return res.status(404).send('Builder not found');
        }
        res.render('seller/detail1', { builder });
    } catch (error) {
        res.status(500).send('Error fetching builder details: ' + error.message);
    }
});



// API for Inspector filters
app.get('/api/filters/inspector', async (req, res) => {
    try {
        const filters = {
            states: await Inspector.distinct('state'),
            cities: await Inspector.distinct('city'),
            districts: await Inspector.distinct('district'),
            specializations: await Inspector.distinct('specialization')
        };
        res.json(filters);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});


// API for LocalBuilder filters
app.get('/api/filters/local-builder', async (req, res) => {
    try {
        const filters = {
            cities: await LocalBuilder.distinct('city'),
            districts: await LocalBuilder.distinct('district'),
            states: await LocalBuilder.distinct('state'),
            roles: await LocalBuilder.distinct('role')
        };
        res.json(filters);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Export to PDF
app.get('/export1/pdf', async (req, res) => {
    try {
        const filter = {};
        
        if (req.query.city) filter.city = req.query.city;
        if (req.query.state) filter.state = req.query.state;
        if (req.query.role) filter.role = req.query.role;
        
        const builders = await LocalBuilder.find(filter);
        
        // You would need to install pdfkit: npm install pdfkit
        const PDFDocument = require('pdfkit');
        const doc = new PDFDocument({
            margin: 50,
            size: 'A4',
            layout: 'portrait'
        });
        
        // Set response headers
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=builders-list.pdf');
        
        // Pipe PDF to response
        doc.pipe(res);
        
        // Add header
        doc.fontSize(20)
           .font('Helvetica-Bold')
           .fillColor('#2c3e50')
           .text('Local Builders & Facilitators Directory', { align: 'center' });
        
        doc.moveDown(0.5);
        
        // Add filters info
        doc.fontSize(10)
           .font('Helvetica')
           .fillColor('#666666')
           .text('Filters Applied:', { underline: true });
        
        const filters = [];
        if (req.query.state) filters.push(`State: ${req.query.state}`);
        if (req.query.city) filters.push(`City: ${req.query.city}`);
        if (req.query.role) filters.push(`Role: ${req.query.role}`);
        if (req.query.service) filters.push(`Service: ${req.query.service}`);
        
        if (filters.length > 0) {
            doc.text(filters.join(', '));
        } else {
            doc.text('All Builders');
        }
        
        doc.moveDown();
        
        // Add report info
        const reportDate = new Date().toLocaleDateString();
        doc.fontSize(10)
           .text(`Report Generated: ${reportDate}`, { align: 'right' });
        doc.text(`Total Providers: ${builders.length}`, { align: 'right' });
        
        doc.moveDown(2);
        
        // Create table
        const tableTop = doc.y;
        
        // Table Headers
        doc.font('Helvetica-Bold')
           .fontSize(10)
           .fillColor('#ffffff')
           .rect(50, tableTop, 500, 20)
           .fill('#2c3e50');
        
        doc.text('S.No', 55, tableTop + 6);
        doc.text('Business Name', 105, tableTop + 6);
        doc.text('Role', 255, tableTop + 6);
        doc.text('Phone', 325, tableTop + 6);
        doc.text('City', 405, tableTop + 6);
        
        // Table Rows
        let y = tableTop + 20;
        
        doc.font('Helvetica')
           .fontSize(9)
           .fillColor('#000000');
        
        builders.forEach((builder, index) => {
            // Alternate row colors
            if (index % 2 === 0) {
                doc.fillColor('#f8f9fa')
                   .rect(50, y, 500, 20)
                   .fill();
                doc.fillColor('#000000');
            }
            
            doc.text((index + 1).toString(), 55, y + 6);
            doc.text(builder.businessName, 105, y + 6, { width: 140 });
            doc.text(builder.role, 255, y + 6, { width: 65 });
            doc.text(builder.phone, 325, y + 6, { width: 75 });
            doc.text(builder.city, 405, y + 6, { width: 65 });
            
            y += 20;
            
            // Add page break if needed
            if (y > 750) {
                doc.addPage();
                y = 50;
                
                // Add header on new page
                doc.fontSize(10)
                   .font('Helvetica-Bold')
                   .fillColor('#ffffff')
                   .rect(50, y, 500, 20)
                   .fill('#2c3e50');
                
                doc.text('S.No', 55, y + 6);
                doc.text('Business Name', 105, y + 6);
                doc.text('Role', 255, y + 6);
                doc.text('Phone', 325, y + 6);
                doc.text('City', 405, y + 6);
                
                y += 20;
            }
        });
        
        // Add footer
        doc.moveDown(2);
        doc.fontSize(8)
           .fillColor('#666666')
           .text(`Generated by Local Builder System • Page ${doc.bufferedPageRange().count}`, { align: 'center' });
        
        // Finalize PDF
        doc.end();
        
    } catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).send('Error generating PDF: ' + error.message);
    }
});

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash"
});

// ==============================
// PAGE ROUTES
// ==============================
app.get("/admin", (req, res) => {
  res.render("admin", { 
    active: "train-chatbot", // or whatever page this is
    title: "Admin Panel"
  });
});

app.get("/chatbot", (req, res) => {
  res.render("chatbot");
});

// ==============================
// ADMIN API – SAVE TO MONGODB
// ==============================
app.post("/admin/add-info", async (req, res) => {
  try {
    const { text } = req.body;

    if (!text || text.trim() === "") {
      return res.status(400).json({ message: "Text is required" });
    }

    await AdminKnowledge.create({ content: text });

    res.json({ message: "Information saved permanently" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error saving information" });
  }
});

// ==============================
// USER CHAT API – READ FROM DB
// ==============================
app.post("/chat", async (req, res) => {
  try {
    const userMessage = req.body.message;

    // Fetch all admin knowledge
    const records = await AdminKnowledge.find({}, "content");
    if (!records.length) {
      return res.json({
        reply: "Admin has not provided any information yet."
      });
    }

    const ADMIN_KNOWLEDGE = records.map(r => r.content).join("\n");

    const prompt = `
You are a professional company support chatbot.

RULES:
- Answer ONLY using the ADMIN INFORMATION.
- Give clear, descriptive, and helpful answers.
- Use bullet points or short paragraphs if helpful.
- Do NOT use outside knowledge.
- If the answer is not present, say exactly:
  "Sorry, this information is not available."

ADMIN INFORMATION:
${ADMIN_KNOWLEDGE}

USER QUESTION:
${userMessage}
`;

    const result = await model.generateContent(prompt);
    const reply = result.response.text();

    res.json({ reply });

  } catch (err) {
    console.error("Gemini error:", err);
    res.status(500).json({
      reply: "⚠️ Please wait a moment and try again."
    });
  }
});


// 404 handler
app.use("*", (req, res) => {
  res.status(404).render("error", {
    message: "Page not found",
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error("Error:", err);
  res.status(500).render("error", {
    message: "Something went wrong! Please try again.",
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
