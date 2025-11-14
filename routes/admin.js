const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Product = require("../models/Product");
const Feedback = require("../models/Feedback");
const Message = require("../models/Message");
const jwt = require("jsonwebtoken");

// Middleware to verify admin role
const adminMiddleware = (req, res, next) => {
  const authHeader = req.header("Authorization");
  if (!authHeader) return res.status(401).json({ error: "No token provided" });

  const token = authHeader.replace("Bearer ", "");
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if user is admin
    if (decoded.role !== 'admin') {
      return res.status(403).json({ error: "Admin access required" });
    }
    
    req.userId = decoded.id;
    req.userRole = decoded.role;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

// ========================
// USER MANAGEMENT ROUTES
// ========================

// Get all users (ONLY STUDENTS - exclude admins)
router.get("/users", adminMiddleware, async (req, res) => {
  try {
    const users = await User.find({ role: 'student' }).select("-password").sort({ createdAt: -1 });
    res.json({ users });
  } catch (err) {
    console.error("Error fetching users:", err);
    res.status(500).json({ error: "Server error while fetching users" });
  }
});

// Get single user
router.get("/users/:id", adminMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({ user });
  } catch (err) {
    console.error("Error fetching user:", err);
    res.status(500).json({ error: "Server error while fetching user" });
  }
});

// Update user
router.put("/users/:id", adminMiddleware, async (req, res) => {
  try {
    const { name, regno, email, address, phone, role } = req.body;
    
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Validate address structure
    if (!address || !address.doorNo || !address.street || !address.area) {
      return res.status(400).json({ error: "Complete address information is required" });
    }

    // Update user fields
    user.name = name;
    user.regno = regno;
    user.email = email;
    user.address = {
      doorNo: address.doorNo,
      street: address.street,
      area: address.area
    };
    user.phone = phone;
    user.role = role;

    await user.save();

    // Create message for user about the update
    const message = new Message({
      user: user._id,
      message: "Your user data has been updated by the Admin",
      type: "user_update"
    });
    await message.save();

    res.json({ 
      message: "User updated successfully",
      user: await User.findById(user._id).select("-password")
    });
  } catch (err) {
    console.error("Error updating user:", err);
    res.status(500).json({ error: "Server error while updating user" });
  }
});

// Delete user
router.delete("/users/:id", adminMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Delete user's products and feedback
    await Product.deleteMany({ user: user._id });
    await Feedback.deleteMany({ user: user._id });
    await Message.deleteMany({ user: user._id });

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: "User deleted successfully" });
  } catch (err) {
    console.error("Error deleting user:", err);
    res.status(500).json({ error: "Server error while deleting user" });
  }
});

// ========================
// PRODUCT MANAGEMENT ROUTES
// ========================

// Get all products
router.get("/products", adminMiddleware, async (req, res) => {
  try {
    const products = await Product.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 });
    res.json({ products });
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ error: "Server error while fetching products" });
  }
});

// Get single product
router.get("/products/:id", adminMiddleware, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate("user", "name email");
    
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.json({ product });
  } catch (err) {
    console.error("Error fetching product:", err);
    res.status(500).json({ error: "Server error while fetching product" });
  }
});

// Update product
router.put("/products/:id", adminMiddleware, async (req, res) => {
  try {
    const { title, description, price } = req.body;
    
    const product = await Product.findById(req.params.id).populate("user");
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    // Update product fields
    product.title = title;
    product.description = description;
    product.price = price;

    await product.save();

    // Create message for product owner about the update
    const message = new Message({
      user: product.user._id,
      message: "Product details have been updated by the Admin",
      type: "product_update"
    });
    await message.save();

    res.json({ 
      message: "Product updated successfully",
      product: await Product.findById(product._id).populate("user", "name email")
    });
  } catch (err) {
    console.error("Error updating product:", err);
    res.status(500).json({ error: "Server error while updating product" });
  }
});

// Delete product
router.delete("/products/:id", adminMiddleware, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate("user");
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    // Create message for product owner about removal
    const message = new Message({
      user: product.user._id,
      message: "Your product has been removed by the Admin",
      type: "product_remove"
    });
    await message.save();

    await Product.findByIdAndDelete(req.params.id);

    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    console.error("Error deleting product:", err);
    res.status(500).json({ error: "Server error while deleting product" });
  }
});

// ========================
// FEEDBACK MANAGEMENT ROUTES
// ========================

// Get all feedback
router.get("/feedback", adminMiddleware, async (req, res) => {
  try {
    const feedback = await Feedback.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 });
    res.json({ feedback });
  } catch (err) {
    console.error("Error fetching feedback:", err);
    res.status(500).json({ error: "Server error while fetching feedback" });
  }
});

// Delete feedback
router.delete("/feedback/:id", adminMiddleware, async (req, res) => {
  try {
    const feedback = await Feedback.findById(req.params.id).populate("user");
    if (!feedback) {
      return res.status(404).json({ error: "Feedback not found" });
    }

    // Create message for feedback owner about removal
    const message = new Message({
      user: feedback.user._id,
      message: "Your feedback has been removed by the Admin",
      type: "feedback_remove"
    });
    await message.save();

    await Feedback.findByIdAndDelete(req.params.id);

    res.json({ message: "Feedback deleted successfully" });
  } catch (err) {
    console.error("Error deleting feedback:", err);
    res.status(500).json({ error: "Server error while deleting feedback" });
  }
});

// ========================
// ADMIN MANAGEMENT ROUTES
// ========================

// Get all admins
router.get("/admins", adminMiddleware, async (req, res) => {
  try {
    const admins = await User.find({ role: 'admin' }).select("-password").sort({ createdAt: -1 });
    res.json({ admins });
  } catch (err) {
    console.error("Error fetching admins:", err);
    res.status(500).json({ error: "Server error while fetching admins" });
  }
});

// Get single admin
router.get("/admins/:id", adminMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.params.id).select("-password");
    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ error: "Admin not found" });
    }
    res.json({ admin });
  } catch (err) {
    console.error("Error fetching admin:", err);
    res.status(500).json({ error: "Server error while fetching admin" });
  }
});

// Update admin
router.put("/admins/:id", adminMiddleware, async (req, res) => {
  try {
    const { name, regno, email, address, phone } = req.body;
    
    const admin = await User.findById(req.params.id);
    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ error: "Admin not found" });
    }

    // Validate address structure
    if (!address || !address.doorNo || !address.street || !address.area) {
      return res.status(400).json({ error: "Complete address information is required" });
    }

    // Update admin fields
    admin.name = name;
    admin.regno = regno;
    admin.email = email;
    admin.address = {
      doorNo: address.doorNo,
      street: address.street,
      area: address.area
    };
    admin.phone = phone;

    await admin.save();

    // Create message for admin about the update
    const message = new Message({
      user: admin._id,
      message: "Your admin data has been updated by Admin",
      type: "admin_update"
    });
    await message.save();

    res.json({ 
      message: "Admin updated successfully",
      admin: await User.findById(admin._id).select("-password")
    });
  } catch (err) {
    console.error("Error updating admin:", err);
    res.status(500).json({ error: "Server error while updating admin" });
  }
});

// Delete admin
router.delete("/admins/:id", adminMiddleware, async (req, res) => {
  try {
    const admin = await User.findById(req.params.id);
    if (!admin || admin.role !== 'admin') {
      return res.status(404).json({ error: "Admin not found" });
    }

    // Prevent self-deletion
    if (admin._id.toString() === req.userId) {
      return res.status(400).json({ error: "Cannot delete your own account" });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({ message: "Admin deleted successfully" });
  } catch (err) {
    console.error("Error deleting admin:", err);
    res.status(500).json({ error: "Server error while deleting admin" });
  }
});

module.exports = router;