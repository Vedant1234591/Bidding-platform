const mongoose = require("mongoose");

const noticeSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  type: {
    type: String,
    enum: ["info", "warning", "maintenance", "success", "update", "urgent", "error"],
    default: "info",
  },
  targetAudience: [{
    type: String,
    enum: ["all", "customer", "seller","vendor" ,"admin"],
    default: ["all"]
  }],
  specificEmail: {
    type: String,
    default: null,
    trim: true
  },
  specificUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  targetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  priority: {
    type: String,
    enum: ["low", "medium", "high", "urgent"],
    default: "medium",
  },
  startDate: {
    type: Date,
    default: Date.now,
  },
  endDate: {
    type: Date,
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Index for better query performance
noticeSchema.index({ targetAudience: 1, isActive: 1 });
noticeSchema.index({ specificUser: 1, isActive: 1 });
noticeSchema.index({ targetId: 1, isActive: 1 });

module.exports = mongoose.model("Notice", noticeSchema);