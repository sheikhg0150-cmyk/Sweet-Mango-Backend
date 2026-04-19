const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema({
  date: { type: Date, required: true, default: Date.now },
  period: { type: String, enum: ['daily', 'monthly', 'yearly'], required: true },
  totalOrders: { type: Number, default: 0 },
  totalRevenue: { type: Number, default: 0 },
  totalDiscount: { type: Number, default: 0 },
  totalProductsSold: { type: Number, default: 0 },
  averageOrderValue: { type: Number, default: 0 },
  topProducts: [{
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    productName: String,
    quantitySold: Number,
    revenue: Number
  }],
  paymentBreakdown: {
    cash: { type: Number, default: 0 },
    bank_transfer: { type: Number, default: 0 },
    easypaisa: { type: Number, default: 0 },
    jazzcash: { type: Number, default: 0 },
    credit_card: { type: Number, default: 0 }
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Sale', saleSchema);