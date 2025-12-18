const mongoose = require("mongoose");

const adminKnowledgeSchema = new mongoose.Schema({
  content: {
    type: String,
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model("AdminKnowledge", adminKnowledgeSchema);
