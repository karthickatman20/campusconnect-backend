const express = require("express");
const router = express.Router();
const Feedback = require("../models/Feedback");
const jwt = require("jsonwebtoken");
const multer = require('multer');
const path = require('path');

// Middleware to verify token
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

// Configure multer storage for feedback
const feedbackStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/feedback_images');
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const uploadFeedback = multer({ 
  storage: feedbackStorage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// ✅ Submit feedback
router.post("/", authMiddleware, uploadFeedback.single('image'), async (req, res) => {
  try {
    const { feedbackText, rating } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: "Image is required" });
    }

    if (!feedbackText || !rating) {
      return res.status(400).json({ error: "All fields are required" });
    }

    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Rating must be between 1-5" });
    }

    const feedback = new Feedback({
      user: req.userId,
      imagePath: req.file.path, // Store the file path
      feedbackText,
      rating: parseInt(rating)
    });

    await feedback.save();
    
    // Populate user details for response
    await feedback.populate("user", "name");

    res.status(201).json({
      message: "Feedback submitted successfully",
      feedback
    });
  } catch (err) {
    console.error("Feedback submission error:", err);
    res.status(500).json({ error: "Server error while submitting feedback" });
  }
});

// ✅ Get all feedback with pagination
router.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = 4; // 4 feedbacks per page
    const skip = (page - 1) * limit;

    const feedbacks = await Feedback.find()
      .populate("user", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const totalFeedbacks = await Feedback.countDocuments();
    const totalPages = Math.ceil(totalFeedbacks / limit);

    res.json({
      feedbacks,
      currentPage: page,
      totalPages,
      totalFeedbacks
    });
  } catch (err) {
    console.error("Error fetching feedbacks:", err);
    res.status(500).json({ error: "Error fetching feedbacks" });
  }
});

module.exports = router;