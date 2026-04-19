const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  nameUrdu: { type: String },
  pricePerKg: { type: Number, required: true },
  farmOrigin: { type: String, required: true },
  stock: { type: Number, required: true, default: 0 },
  minStockAlert: { type: Number, default: 50 },
  discountCrates: { type: Number, default: 5 },
  discountPercentage: { type: Number, default: 10 },
  crateWeight: { type: Number, default: 5 },
  isAvailable: { type: Boolean, default: false },
  season: { type: String, enum: ['summer', 'winter', 'spring', 'year-round'], default: 'summer' },
  seasonStart: { type: Date },
  seasonEnd: { type: Date },
  seasonStatus: { type: String, enum: ['upcoming', 'active', 'ending-soon', 'ended'], default: 'upcoming' },
  description: { type: String },
  images: [{ type: String }],
  nutritionalInfo: {
    calories: String,
    vitamins: String,
    benefits: String
  },
  ratings: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rating: { type: Number, min: 1, max: 5 },
    review: String,
    date: { type: Date, default: Date.now }
  }],
  averageRating: { type: Number, default: 0 },
  totalReviews: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

productSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  this.isAvailable = this.stock > 0;
  
  // Update season status
  const now = new Date();
  if (this.seasonStart && this.seasonEnd) {
    if (now < this.seasonStart) this.seasonStatus = 'upcoming';
    else if (now > this.seasonEnd) this.seasonStatus = 'ended';
    else if ((this.seasonEnd - now) / (1000 * 60 * 60 * 24) <= 14) this.seasonStatus = 'ending-soon';
    else this.seasonStatus = 'active';
  }
  
  next();
});

module.exports = mongoose.model('Product', productSchema);