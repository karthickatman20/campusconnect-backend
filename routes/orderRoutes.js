const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const Product = require("../models/Product");

// ✅ Create new order
router.post("/", async (req, res) => {
  try {
    const { productId, buyerId, from } = req.body;

    if (!productId || !buyerId || !from)
      return res.status(400).json({ error: "Missing required fields" });

    const product = await Product.findById(productId).populate("user", "name phone");
    if (!product) return res.status(404).json({ error: "Product not found" });

    // Create order
    const order = await Order.create({
      product: productId,
      buyer: buyerId,
      from,
    });

    // ✅ Instead of deleting, mark as sold/claimed
    await Product.findByIdAndUpdate(productId, { 
      isSold: true 
    });

    res.status(201).json({
      message: "✅ Product successfully ordered",
      order,
    });
  } catch (err) {
    console.error("Order creation error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// ✅ Get orders for logged-in user only
router.get("/", async (req, res) => {
  try {
    const buyerId = req.query.buyerId; // Get from frontend
    if (!buyerId) return res.status(400).json({ error: "Buyer ID required" });

    const orders = await Order.find({ buyer: buyerId })
      .populate({
        path: "product",
        populate: { path: "user", select: "name phone" },
      })
      .populate("buyer", "name");

    res.json(orders);
  } catch (err) {
    console.error("Error fetching orders:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// ✅ Cancel order and restore product
router.delete("/:id", async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate("product");
    if (!order) return res.status(404).json({ error: "Order not found" });

    // ✅ Mark product as available again
    if (order.product) {
      await Product.findByIdAndUpdate(order.product._id, { 
        isSold: false 
      });
    }

    // Delete the order
    await Order.findByIdAndDelete(req.params.id);

    res.json({ message: "✅ Order cancelled successfully" });
  } catch (err) {
    console.error("Cancel order error:", err);
    res.status(500).json({ error: "Failed to cancel order" });
  }
});

module.exports = router;
