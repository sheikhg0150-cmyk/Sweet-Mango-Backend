const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true },
  customerName: { type: String, required: true },
  customerPhone: { type: String, required: true },
  customerEmail: { type: String },
  customerCity: { type: String, required: true },
  customerAddress: { type: String, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  quantityKg: { type: Number, required: true },
  numberOfCrates: { type: Number, required: true },
  pricePerKg: { type: Number, required: true },
  subtotal: { type: Number, required: true },
  discountAmount: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  deliveryFee: { type: Number, default: 0 },
  grandTotal: { type: Number, required: true },
  orderStatus: { 
    type: String, 
    enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'], 
    default: 'pending' 
  },
  paymentStatus: { 
    type: String, 
    enum: ['pending', 'partial', 'completed', 'refunded'], 
    default: 'pending' 
  },
  paymentMethod: { type: String, enum: ['cash', 'bank_transfer', 'easypaisa', 'jazzcash', 'credit_card'], default: 'cash' },
  paymentDetails: {
    transactionId: String,
    paidAmount: { type: Number, default: 0 },
    remainingAmount: { type: Number, default: 0 },
    paymentDate: Date,
    notes: String
  },
  deliveryDate: { type: Date },
  adminNotes: { type: String },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

orderSchema.pre('save', async function(next) {
  if (!this.orderNumber) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const count = await mongoose.model('Order').countDocuments();
    this.orderNumber = `ORD-${year}${month}-${String(count + 1).padStart(5, '0')}`;
  }
  this.updatedAt = Date.now();
  this.grandTotal = this.totalAmount + this.deliveryFee;
  this.paymentDetails.remainingAmount = this.grandTotal - this.paymentDetails.paidAmount;
  next();
});

module.exports = mongoose.model('Order', orderSchema);