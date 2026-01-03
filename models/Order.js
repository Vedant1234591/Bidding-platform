// // // models/Order.js
// // const mongoose = require("mongoose");

// // const orderSchema = new mongoose.Schema(
// //   {
// //     seller: {
// //       type: mongoose.Schema.Types.ObjectId,
// //       ref: "User",
// //       required: true
// //     },

// //     items: [
// //       {
// //         product: {
// //           type: mongoose.Schema.Types.ObjectId,
// //           ref: "Product",
// //           required: true
// //         },
// //         vendor: {
// //           type: mongoose.Schema.Types.ObjectId,
// //           ref: "User",
// //           required: true
// //         },
// //         quantity: Number,
// //         price: Number,
// //         vendorStatus: {
// //           type: String,
// //           enum: ["pending", "acknowledged", "confirmed", "shipped", "delivered", "cancelled"],
// //           default: "pending"
// //         }
// //       }
// //     ],

// //     totalAmount: {
// //       type: Number,
// //       required: true
// //     },

// //     payment: {
// //       razorpayOrderId: String,
// //       razorpayPaymentId: String,
// //       razorpaySignature: String,
// //       status: {
// //         type: String,
// //         enum: ["pending", "paid", "failed", "refunded"],
// //         default: "pending"
// //       },
// //       paidAt: Date,
// //       refundedAt: Date
// //     },

// //     // Status visible to seller
// //     sellerStatus: {
// //       type: String,
// //       enum: ["pending", "paid", "confirmed", "shipped", "delivered", "cancelled", "refunded"],
// //       default: "pending"
// //     },

// //     // Status visible to vendor
// //     vendorStatus: {
// //       type: String,
// //       enum: ["placed", "confirmed", "shipped", "delivered", "cancelled"],
// //       default: "placed"
// //     },

// //     // Acknowledgment system
// //     acknowledgment: {
// //       taken: {
// //         type: Boolean,
// //         default: false
// //       },
// //       takenAt: Date,
// //       sellerDecision: {
// //         type: String,
// //         enum: ["pending", "accepted", "declined"],
// //         default: "pending"
// //       },
// //       sellerDecisionAt: Date,
// //       adminAction: {
// //         type: String,
// //         enum: ["pending", "payment_done", "refund_done"],
// //         default: "pending"
// //       },
// //       adminActionAt: Date
// //     },

// //     // Payment to vendor
// //     vendorPayment: {
// //       status: {
// //         type: String,
// //         enum: ["pending", "processing", "completed"],
// //         default: "pending"
// //       },
// //       processedAt: Date,
// //       transactionId: String
// //     },

// //     // Refund to seller
// //     sellerRefund: {
// //       status: {
// //         type: String,
// //         enum: ["pending", "processing", "completed"],
// //         default: "pending"
// //       },
// //       processedAt: Date,
// //       transactionId: String
// //     }
// //   },
// //   { timestamps: true }
// // );

// // module.exports = mongoose.model("Order", orderSchema);





// // models/Order.js - UPDATED VERSION
// const mongoose = require("mongoose");

// const orderSchema = new mongoose.Schema(
//   {
//     seller: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: "User",
//       required: true
//     },

//     items: [
//       {
//         product: {
//           type: mongoose.Schema.Types.ObjectId,
//           ref: "Product",
//           required: true
//         },
//         vendor: {
//           type: mongoose.Schema.Types.ObjectId,
//           ref: "User",
//           required: true
//         },
//         quantity: Number,
//         price: Number,
//         vendorStatus: {
//           type: String,
//           enum: ["pending", "acknowledged", "confirmed", "shipped", "delivered", "cancelled"],
//           default: "pending"
//         }
//       }
//     ],

//     totalAmount: {
//       type: Number,
//       required: true
//     },

//     payment: {
//       razorpayOrderId: String,
//       razorpayPaymentId: String,
//       razorpaySignature: String,
//       status: {
//         type: String,
//         enum: ["pending", "paid", "failed", "refunded"],
//         default: "pending"
//       },
//       paidAt: Date,
//       refundedAt: Date
//     },

//     // Status visible to seller
//     sellerStatus: {
//       type: String,
//       enum: ["pending", "paid", "confirmed", "shipped", "delivered", "cancelled", "refunded"],
//       default: "pending"
//     },

//     // Status visible to vendor
//     vendorStatus: {
//       type: String,
//       enum: ["placed", "confirmed", "shipped", "delivered", "cancelled"],
//       default: "placed"
//     },

//     // Acknowledgment system - ✅ ADDED VENDOR FIELD HERE
//     acknowledgment: {
//       taken: {
//         type: Boolean,
//         default: false
//       },
//       takenAt: Date,
//       vendor: { // ✅ NEW FIELD ADDED
//         type: mongoose.Schema.Types.ObjectId,
//         ref: "User"
//       },
//       sellerDecision: {
//         type: String,
//         enum: ["pending", "accepted", "declined"],
//         default: "pending"
//       },
//       sellerDecisionAt: Date,
//       adminAction: {
//         type: String,
//         enum: ["pending", "payment_done", "refund_done"],
//         default: "pending"
//       },
//       adminActionAt: Date
//     },

//     // Payment to vendor
//     vendorPayment: {
//       status: {
//         type: String,
//         enum: ["pending", "processing", "completed"],
//         default: "pending"
//       },
//       processedAt: Date,
//       transactionId: String
//     },

//     // Refund to seller
//     sellerRefund: {
//       status: {
//         type: String,
//         enum: ["pending", "processing", "completed"],
//         default: "pending"
//       },
//       processedAt: Date,
//       transactionId: String
//     }
//   },
//   { timestamps: true }
// );

// module.exports = mongoose.model("Order", orderSchema);

const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true
        },
        vendor: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true
        },
        quantity: Number,
        price: Number,
        vendorStatus: {
          type: String,
          enum: ["pending", "acknowledged", "confirmed", "shipped", "delivered", "cancelled"],
          default: "pending"
        }
      }
    ],

    totalAmount: {
      type: Number,
      required: true
    },

    payment: {
      razorpayOrderId: String,
      razorpayPaymentId: String,
      razorpaySignature: String,
      status: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "pending"
      },
      paidAt: Date,
      refundedAt: Date
    },

    // Status visible to seller
    sellerStatus: {
      type: String,
      enum: ["pending", "paid", "confirmed", "decision_required","shipped", "delivered", "cancelled", "refunded"],
      default: "pending"
    },

    // Status visible to vendor
    vendorStatus: {
      type: String,
      enum: ["placed", "shipped", "out_for_delivery","decision_required", "confirmed","delivered", "cancelled"],
      default: "placed"
    },

    // Acknowledgment system
    acknowledgment: {
      taken: {
        type: Boolean,
        default: false
      },
      takenAt: Date,
      vendor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      },
      sellerDecision: {
        type: String,
        enum: ["pending", "accepted", "declined"],
        default: "pending"
      },
      sellerDecisionAt: Date,
        // ✅ ADD THIS
  sellerDecisionReason: {
    type: String,
    trim: true
  },
      adminAction: {
        type: String,
        enum: ["pending", "payment_done", "refund_done"],
        default: "pending"
      },
      adminActionAt: Date
    },

    // Payment to vendor
    vendorPayment: {
      status: {
        type: String,
        enum: ["pending", "processing", "completed"],
        default: "pending"
      },
      processedAt: Date,
      transactionId: String
    },

    // Refund to seller
    sellerRefund: {
      status: {
        type: String,
        enum: ["pending", "processing", "completed"],
        default: "pending"
      },
      processedAt: Date,
      transactionId: String
    },

    // New shipping tracking fields
    shippingUpdates: [{
      vendor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
      },
      action: {
        type: String,
        enum: ["shipped", "location_updated", "out_for_delivery", "reached_location"],
        required: true
      },
      location: String,
      warehouseLocation: String,
      notes: String,
      timestamp: {
        type: Date,
        default: Date.now
      }
    }],
    
    // Track if vendor has reached the location
    vendorReached: {
      reached: {
        type: Boolean,
        default: false
      },
      reachedAt: Date,
      locationCoordinates: {
        latitude: String,
        longitude: String
      },
      address: String
    },
    
    // Track if out for delivery
    outForDelivery: {
      status: {
        type: Boolean,
        default: false
      },
      updatedAt: Date
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);