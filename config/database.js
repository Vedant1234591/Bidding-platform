// const mongoose = require("mongoose");

// const connectDB = async () => {
//   try {
//     const conn = await mongoose.connect(process.env.MONGODB_URI, {
//       useNewUrlParser: true,
//       useUnifiedTopology: true,
//     });

//     console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
//     console.log(`📊 Database: ${conn.connection.name}`);

//     // Connection event handlers
//     mongoose.connection.on("error", (err) => {
//       console.error("❌ MongoDB connection error:", err);
//     });

//     mongoose.connection.on("disconnected", () => {
//       console.log("⚠️ MongoDB disconnected");
//     });

//     mongoose.connection.on("reconnected", () => {
//       console.log("✅ MongoDB reconnected");
//     });

//     // Graceful shutdown
//     process.on("SIGINT", async () => {
//       await mongoose.connection.close();
//       console.log("📦 MongoDB connection closed through app termination");
//       process.exit(0);
//     });
//   } catch (error) {
//     console.error("❌ Database connection error:", error);
//     process.exit(1);
//   }
// };

// module.exports = connectDB;
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    console.log(`📊 Database: ${conn.connection.name}`);

    // Connection event handlers
    mongoose.connection.on("error", (err) => {
      console.error("❌ MongoDB connection error:", err);
    });

    mongoose.connection.on("disconnected", () => {
      console.log("⚠️ MongoDB disconnected");
    });

    mongoose.connection.on("reconnected", () => {
      console.log("✅ MongoDB reconnected");
    });

    // Graceful shutdown (VM / PM2 safe)
    const gracefulShutdown = async (signal) => {
      console.log(`🛑 Received ${signal}. Closing MongoDB connection...`);
      await mongoose.connection.close();
      console.log("📦 MongoDB connection closed");
    };

    process.on("SIGINT", gracefulShutdown);
    process.on("SIGTERM", gracefulShutdown);

  } catch (error) {
    console.error("❌ Database connection error:", error);
    // ❌ DO NOT force exit on VM
  }
};

module.exports = connectDB;
