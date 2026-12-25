const path = require("path");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "../../.env") });

const connectDB = async () => {
  const dbUrl = process.env.DBURL;

  if (!dbUrl) {
    throw new Error("DBURL is not defined in environment variables");
  }

  try {
    const conn = await mongoose.connect(dbUrl);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
