const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const { protect, authorize } = require('../middleware/auth');

// Daily sales report
router.get('/daily', protect, authorize('admin'), async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = new Date(date || Date.now());
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);
    
    const orders = await Order.find({
      createdAt: { $gte: targetDate, $lt: nextDay }
    });
    
    const totalRevenue = orders.reduce((sum, o) => sum + o.grandTotal, 0);
    const totalOrders = orders.length;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    
    // Product breakdown
    const productSales = {};
    orders.forEach(order => {
      if (!productSales[order.productName]) {
        productSales[order.productName] = { quantity: 0, revenue: 0 };
      }
      productSales[order.productName].quantity += order.quantityKg;
      productSales[order.productName].revenue += order.grandTotal;
    });
    
    const topProducts = Object.entries(productSales)
      .map(([name, data]) => ({ productName: name, ...data }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
    
    // Payment breakdown
    const paymentBreakdown = {
      cash: 0, bank_transfer: 0, easypaisa: 0, jazzcash: 0, credit_card: 0
    };
    orders.forEach(order => {
      if (paymentBreakdown[order.paymentMethod] !== undefined) {
        paymentBreakdown[order.paymentMethod] += order.grandTotal;
      }
    });
    
    res.json({
      date: targetDate,
      totalRevenue,
      totalOrders,
      avgOrderValue,
      topProducts,
      paymentBreakdown,
      orders: orders.slice(0, 20)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Monthly sales report
router.get('/monthly', protect, authorize('admin'), async (req, res) => {
  try {
    const { year, month } = req.query;
    const targetYear = parseInt(year) || new Date().getFullYear();
    const targetMonth = parseInt(month) || new Date().getMonth() + 1;
    
    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0);
    
    const orders = await Order.find({
      createdAt: { $gte: startDate, $lte: endDate }
    });
    
    const totalRevenue = orders.reduce((sum, o) => sum + o.grandTotal, 0);
    const totalOrders = orders.length;
    
    // Daily breakdown
    const dailyBreakdown = {};
    for (let i = 1; i <= endDate.getDate(); i++) {
      dailyBreakdown[i] = { revenue: 0, orders: 0 };
    }
    
    orders.forEach(order => {
      const day = new Date(order.createdAt).getDate();
      dailyBreakdown[day].revenue += order.grandTotal;
      dailyBreakdown[day].orders += 1;
    });
    
    // Product performance
    const productPerformance = {};
    orders.forEach(order => {
      if (!productPerformance[order.productName]) {
        productPerformance[order.productName] = { 
          quantity: 0, 
          revenue: 0,
          orders: 0
        };
      }
      productPerformance[order.productName].quantity += order.quantityKg;
      productPerformance[order.productName].revenue += order.grandTotal;
      productPerformance[order.productName].orders += 1;
    });
    
    res.json({
      year: targetYear,
      month: targetMonth,
      totalRevenue,
      totalOrders,
      averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      dailyBreakdown,
      topProducts: Object.entries(productPerformance)
        .map(([name, data]) => ({ productName: name, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Inventory status report
router.get('/inventory', protect, authorize('admin'), async (req, res) => {
  try {
    const products = await Product.find().sort({ stock: 1 });
    
    const lowStock = products.filter(p => p.stock > 0 && p.stock <= (p.minStockAlert || 50));
    const outOfStock = products.filter(p => p.stock === 0);
    const inStock = products.filter(p => p.stock > 0);
    
    const seasonStatus = {
      active: products.filter(p => p.seasonStatus === 'active'),
      upcoming: products.filter(p => p.seasonStatus === 'upcoming'),
      endingSoon: products.filter(p => p.seasonStatus === 'ending-soon'),
      ended: products.filter(p => p.seasonStatus === 'ended')
    };
    
    res.json({
      summary: {
        totalProducts: products.length,
        totalStock: products.reduce((sum, p) => sum + p.stock, 0),
        lowStockCount: lowStock.length,
        outOfStockCount: outOfStock.length
      },
      lowStock,
      outOfStock,
      inStock,
      seasonStatus,
      allProducts: products
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Payment summary report
router.get('/payments', protect, authorize('admin'), async (req, res) => {
  try {
    const orders = await Order.find();
    
    const paymentSummary = {
      totalPending: 0,
      totalPartial: 0,
      totalCompleted: 0,
      totalRefunded: 0,
      pendingAmount: 0,
      completedAmount: 0,
      partialAmount: 0,
      byMethod: {
        cash: { count: 0, amount: 0 },
        bank_transfer: { count: 0, amount: 0 },
        easypaisa: { count: 0, amount: 0 },
        jazzcash: { count: 0, amount: 0 },
        credit_card: { count: 0, amount: 0 }
      }
    };
    
    orders.forEach(order => {
      // Count by status
      paymentSummary[`total${order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1)}`]++;
      
      // Amount by status
      if (order.paymentStatus === 'pending') {
        paymentSummary.pendingAmount += order.grandTotal;
      } else if (order.paymentStatus === 'partial') {
        paymentSummary.partialAmount += (order.paymentDetails.paidAmount || 0);
        paymentSummary.pendingAmount += (order.paymentDetails.remainingAmount || 0);
      } else if (order.paymentStatus === 'completed') {
        paymentSummary.completedAmount += order.grandTotal;
      }
      
      // By method
      if (paymentSummary.byMethod[order.paymentMethod]) {
        paymentSummary.byMethod[order.paymentMethod].count++;
        paymentSummary.byMethod[order.paymentMethod].amount += order.grandTotal;
      }
    });
    
    const pendingOrders = await Order.find({ paymentStatus: { $in: ['pending', 'partial'] } })
      .select('orderNumber customerName customerPhone grandTotal paymentDetails paymentStatus')
      .sort({ createdAt: -1 });
    
    res.json({
      summary: paymentSummary,
      pendingOrders
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;