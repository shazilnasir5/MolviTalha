const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  city: { type: String, default: '', trim: true, maxlength: 60 },
  text: { type: String, required: true, trim: true, maxlength: 500 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  product: { type: String, default: '', trim: true, maxlength: 120 },
  purchaseVerified: { type: Boolean, default: false },
  isVerifiedBuyer: { type: Boolean, default: false },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true });

module.exports = mongoose.model('Feedback', feedbackSchema);
