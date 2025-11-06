// models/Product.js
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: String,
  price: Number,
  category: { type: String, enum: ["sale", "lost"], default: "sale" },
  imagePath: String, // Changed from imageUrl to imagePath
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  isSold: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Product", productSchema);
