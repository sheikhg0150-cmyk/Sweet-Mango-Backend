const mongoose = require('mongoose');

const stockHistorySchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  previousStock: { type: Number, required: true },
  newStock: { type: Number, required: true },
  changeAmount: { type: Number, required: true },
  changeType: { type: String, enum: ['sale', 'restock', 'adjustment', 'damage'], required: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  notes: { type: String },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('StockHistory', stockHistorySchema);