const express = require("express");
const router = express.Router();
const User = require("../models/User");
const jwt = require("jsonwebtoken");

// ========================
// REGISTER ROUTE
// ========================
router.post("/register", async (req, res) => {
  try {
    console.log("📥 Registration request received:", JSON.stringify(req.body, null, 2));
    
    const { name, regno, email, address, phone, role, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      console.log("❌ Email already exists:", email);
      return res.status(400).json({ error: "Email already registered" });
    }

    // Check if regno already exists
    const existingRegno = await User.findOne({ regno: regno.toUpperCase() });
    if (existingRegno) {
      console.log("❌ Regno already exists:", regno);
      return res.status(400).json({ error: "Registration number already exists" });
    }

    // Validate required fields
    if (!name || !regno || !email || !phone || !password) {
      console.log("❌ Missing required fields");
      return res.status(400).json({ error: "All fields are required" });
    }

    // Validate and format address
    let formattedAddress;
    if (address && typeof address === 'object') {
      // New nested address format
      if (!address.doorNo || !address.street || !address.area) {
        return res.status(400).json({ error: "Complete address information is required (Door No, Street, Area)" });
      }
      formattedAddress = {
        doorNo: address.doorNo,
        street: address.street,
        area: address.area
      };
    } else {
      // Fallback for old address format (if any)
      console.log("⚠️ Using fallback address format");
      formattedAddress = {
        doorNo: "Not provided",
        street: "Not provided", 
        area: address || "Not provided"
      };
    }

    console.log("💾 Creating user with address:", formattedAddress);

    // Create and save new user
    const user = new User({ 
      name, 
      regno: regno.toUpperCase(), 
      email: email.toLowerCase(), 
      address: formattedAddress,
      phone, 
      role: role || "student", 
      password 
    });
    
    console.log("💾 Saving user to database...");
    await user.save();
    console.log("✅ User saved successfully:", user._id);

    // Generate JWT token
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    console.log("🎉 Registration successful for:", email);
    
    res.status(201).json({
      message: "User registered successfully",
      token,
      user: {
        _id: user._id,
        name: user.name,
        regno: user.regno,
        email: user.email,
        address: user.address,
        phone: user.phone,
        role: user.role
      },
    });
  } catch (err) {
    console.error("❌ Registration error:", err);
    console.error("❌ Error name:", err.name);
    console.error("❌ Error message:", err.message);
    
    // MongoDB duplicate key error
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern)[0];
      return res.status(400).json({ 
        error: `${field === 'email' ? 'Email' : 'Registration number'} already exists` 
      });
    }
    
    // MongoDB validation error
    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map(error => error.message);
      return res.status(400).json({ error: errors.join(', ') });
    }
    
    res.status(500).json({ error: "Server error during registration" });
  }
});

// ========================
// LOGIN ROUTE
// ========================
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(400).json({ error: "User not found" });

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(400).json({ error: "Invalid password" });

    // Generate JWT token
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({
      message: "Login successful",
      token,
      user: {
        _id: user._id,
        name: user.name,
        regno: user.regno,
        email: user.email,
        address: user.address,
        phone: user.phone,
        role: user.role
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Server error during login" });
  }
});

module.exports = router;