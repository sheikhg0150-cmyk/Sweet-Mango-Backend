const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const StockHistory = require('../models/StockHistory');
const { protect, authorize } = require('../middleware/auth');

// Create order (public)
router.post('/', async (req, res) => {
  try {
    const { productId, quantityKg, ...orderData } = req.body;
    
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    
    if (product.stock < quantityKg) {
      return res.status(400).json({ 
        error: `Only ${product.stock}kg available in stock` 
      });
    }
    
    const crateWeight = product.crateWeight || 5;
    const numberOfCrates = Math.ceil(quantityKg / crateWeight);
    const subtotal = product.pricePerKg * quantityKg;
    
    let discountAmount = 0;
    if (numberOfCrates >= (product.discountCrates || 5)) {
      discountAmount = (subtotal * (product.discountPercentage || 10)) / 100;
    }
    
    const totalAmount = subtotal - discountAmount;
    const deliveryFee = quantityKg > 5 ? 0 : 150;
    const grandTotal = totalAmount + deliveryFee;
    
    // Update stock
    product.stock -= quantityKg;
    product.isAvailable = product.stock > 0;
    await product.save();
    
    // Record stock history
    await StockHistory.create({
      productId: product._id,
      productName: product.name,
      previousStock: product.stock + quantityKg,
      newStock: product.stock,
      changeAmount: -quantityKg,
      changeType: 'sale',
      notes: `Order from ${orderData.customerName}`
    });
    
    const order = new Order({
      ...orderData,
      productId,
      productName: product.name,
      quantityKg,
      numberOfCrates,
      pricePerKg: product.pricePerKg,
      subtotal,
      discountAmount,
      totalAmount,
      deliveryFee,
      grandTotal
    });
    
    await order.save();
    
    // Return complete order details with order number
    res.status(201).json({ 
      success: true, 
      orderId: order._id,
      orderNumber: order.orderNumber,
      grandTotal: order.grandTotal,
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail,
        customerCity: order.customerCity,
        customerAddress: order.customerAddress,
        productName: order.productName,
        quantityKg: order.quantityKg,
        numberOfCrates: order.numberOfCrates,
        pricePerKg: order.pricePerKg,
        subtotal: order.subtotal,
        discountAmount: order.discountAmount,
        totalAmount: order.totalAmount,
        deliveryFee: order.deliveryFee,
        grandTotal: order.grandTotal,
        paymentMethod: order.paymentMethod,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        createdAt: order.createdAt
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get all orders (admin/staff)
router.get('/', protect, authorize('admin'), async (req, res) => {
  try {
    const { status, paymentStatus, startDate, endDate } = req.query;
    let query = {};
    
    if (status) query.orderStatus = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (startDate && endDate) {
      query.createdAt = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }
    
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .populate('productId', 'name images')
      .populate('assignedTo', 'name');
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single order
router.get('/:id', protect, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('productId')
      .populate('assignedTo', 'name');
    
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update order status
router.patch('/:id/status', protect, authorize('admin'), async (req, res) => {
  try {
    const { orderStatus, adminNotes, assignedTo } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { orderStatus, adminNotes, assignedTo, updatedAt: Date.now() },
      { new: true }
    );
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update payment
router.patch('/:id/payment', protect, authorize('admin'), async (req, res) => {
  try {
    const { paidAmount, transactionId, paymentMethod, notes } = req.body;
    const order = await Order.findById(req.params.id);
    
    if (!order) return res.status(404).json({ error: 'Order not found' });
    
    const newPaidAmount = (order.paymentDetails.paidAmount || 0) + paidAmount;
    const paymentStatus = newPaidAmount >= order.grandTotal ? 'completed' : newPaidAmount > 0 ? 'partial' : 'pending';
    
    order.paymentDetails = {
      transactionId,
      paidAmount: newPaidAmount,
      remainingAmount: order.grandTotal - newPaidAmount,
      paymentDate: Date.now(),
      notes
    };
    order.paymentStatus = paymentStatus;
    if (paymentMethod) order.paymentMethod = paymentMethod;
    
    await order.save();
    res.json(order);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Cancel order
router.post('/:id/cancel', protect, authorize('admin'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    
    // Restore stock
    const product = await Product.findById(order.productId);
    if (product) {
      product.stock += order.quantityKg;
      product.isAvailable = true;
      await product.save();
    }
    
    order.orderStatus = 'cancelled';
    await order.save();
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;