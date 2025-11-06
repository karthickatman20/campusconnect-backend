const express = require("express");
const router = express.Router();
const Product = require("../models/Product");
const jwt = require("jsonwebtoken");
const multer = require('multer');
const path = require('path');

// ✅ Middleware to verify token
const authMiddleware = (req, res, next) => {
  const authHeader = req.header("Authorization");
  if (!authHeader) return res.status(401).json({ error: "No token provided" });

  const token = authHeader.replace("Bearer ", "");
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (err) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
};

// Configure multer storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    let folder = 'sell_images'; // default folder
    if (req.body.category === 'lost') {
      folder = 'lost_images';
    }
    cb(null, `uploads/${folder}`);
  },
  filename: function (req, file, cb) {
    // Generate unique filename
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// ✅ Create a product (Sell / Lost)
router.post("/", authMiddleware, upload.single('image'), async (req, res) => {
  try {
    const { title, description, price, category } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ error: "Image is required" });
    }

    if (!title || !category) {
      return res.status(400).json({ error: "Title and category are required" });
    }

    const product = new Product({
      title,
      description,
      price: price || 0,
      category,
      imagePath: req.file.path, // Store the file path
      user: req.userId,
    });

    await product.save();
    
    // Populate user info for response
    await product.populate("user", "name phone");
    
    res.status(201).json({ 
      message: "Product created successfully", 
      product 
    });
  } catch (err) {
    console.error("Error creating product:", err);
    res.status(500).json({ error: "Server error while creating product" });
  }
});

// ✅ Get all 'sale' products
router.get("/sale", async (req, res) => {
  try {
    const products = await Product.find({ category: "sale", isSold: false  }).sort({ createdAt: -1 }).populate("user", "name regno phone");;
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: "Error fetching products" });
  }
});

// ✅ Get all 'lost' products with user info
router.get("/lost", async (req, res) => {
  try {
    // Populate the 'user' field with name, regno, and phone
    const products = await Product.find({ category: "lost", isSold: false  })
      .sort({ createdAt: -1 })
      .populate("user", "name regno phone"); // <-- important!

    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error fetching lost items" });
  }
});


module.exports = router;