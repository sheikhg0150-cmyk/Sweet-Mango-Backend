const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const StockHistory = require('../models/StockHistory');
const { protect, authorize } = require('../middleware/auth');

// Get all products (public)
router.get('/', async (req, res) => {
  try {
    const { season, available } = req.query;
    let query = {};
    
    if (season) query.season = season;
    if (available === 'true') query.isAvailable = true;
    
    const products = await Product.find(query).sort({ isAvailable: -1, seasonStatus: 1, name: 1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create product (admin only)
router.post('/', protect, authorize('admin'), async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update product (admin only)
router.put('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update stock (admin/staff)
router.patch('/:id/stock', protect, authorize('admin'), async (req, res) => {
  try {
    const { stock, changeType, notes } = req.body;
    const product = await Product.findById(req.params.id);
    
    if (!product) return res.status(404).json({ error: 'Product not found' });
    
    const previousStock = product.stock;
    product.stock = stock;
    product.isAvailable = stock > 0;
    await product.save();
    
    // Record stock history
    await StockHistory.create({
      productId: product._id,
      productName: product.name,
      previousStock,
      newStock: stock,
      changeAmount: stock - previousStock,
      changeType,
      notes,
      updatedBy: req.user.id
    });
    
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete product (admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add review (public)
router.post('/:id/review', async (req, res) => {
  try {
    const { rating, review, userName } = req.body;
    const product = await Product.findById(req.params.id);
    
    if (!product) return res.status(404).json({ error: 'Product not found' });
    
    product.ratings.push({ rating, review, user: userName });
    product.totalReviews = product.ratings.length;
    product.averageRating = product.ratings.reduce((sum, r) => sum + r.rating, 0) / product.totalReviews;
    
    await product.save();
    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;