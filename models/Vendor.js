const mongoose = require("mongoose");
const bcrypt = require("bcrypt"); // optional if you later add vendor-only passwords

const vendorSchema = new mongoose.Schema(
  {
    /* ======================
       RELATION TO USER
    ====================== */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true, // one vendor per user
      index: true,
    },

    /* ======================
       BASIC INFO (OPTIONAL DUPLICATE)
       (Keep only if needed)
    ====================== */
    username: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
    },

    phoneNumber: String,

    /* ======================
       COMPANY DETAILS
    ====================== */
    companyName: {
      type: String,
      required: true,
    },

    companyEmail: {
      type: String,
      required: true,
      
    },

    companyAddress: {
      type: String,
      required: true,
    },

    companyCity: {
      type: String,
      required: true,
    },

    companyState: {
      type: String,
      required: true,
    },

    /* ======================
       TAX DETAILS
    ====================== */
    gstin: {
      type: String,
      
    },

    panNumber: {
      type: String,
      required: true,
     
    },

    tanNumber: {
      type: String,
      
    },

    /* ======================
       BANK DETAILS
    ====================== */
    bankName: {
      type: String,
      required: true,
    },

    bankAccountName: String,

    bankAccountNumber: {
      type: String,
      required: true,
    },

    bankIFSC: {
      type: String,
      required: true,
    },

    /* ======================
       DOCUMENTS
    ====================== */
    moaDocument: {
      url: String,
      public_id: String,
      originalName: String
    },
    /* ======================
       VERIFICATION & STATUS
    ====================== */
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    adminVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Vendor", vendorSchema);
