const express = require("express");
const router = express.Router();
const Message = require("../models/Message");
const jwt = require("jsonwebtoken");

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

// Get user messages
router.get("/", authMiddleware, async (req, res) => {
  try {
    const messages = await Message.find({ user: req.userId })
      .sort({ createdAt: -1 });
    
    res.json({ messages });
  } catch (err) {
    console.error("Error fetching messages:", err);
    res.status(500).json({ error: "Server error while fetching messages" });
  }
});

// Get unread message count
router.get("/unread-count", authMiddleware, async (req, res) => {
  try {
    const count = await Message.countDocuments({ 
      user: req.userId, 
      isRead: false 
    });
    
    res.json({ count });
  } catch (err) {
    console.error("Error counting unread messages:", err);
    res.status(500).json({ error: "Server error while counting messages" });
  }
});

// Mark message as read
router.put("/:id/read", authMiddleware, async (req, res) => {
  try {
    const message = await Message.findOne({ 
      _id: req.params.id, 
      user: req.userId 
    });
    
    if (!message) {
      return res.status(404).json({ error: "Message not found" });
    }

    message.isRead = true;
    await message.save();

    res.json({ message: "Message marked as read" });
  } catch (err) {
    console.error("Error marking message as read:", err);
    res.status(500).json({ error: "Server error while updating message" });
  }
});

// Mark all messages as read
router.put("/mark-all-read", authMiddleware, async (req, res) => {
  try {
    await Message.updateMany(
      { user: req.userId, isRead: false },
      { $set: { isRead: true } }
    );

    res.json({ message: "All messages marked as read" });
  } catch (err) {
    console.error("Error marking all messages as read:", err);
    res.status(500).json({ error: "Server error while updating messages" });
  }
});

module.exports = router;