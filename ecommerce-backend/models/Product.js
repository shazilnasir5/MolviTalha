const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  category: {
    type: String,
    enum: ['Honey', 'Silajeet', 'Saffron (Zafran)', 'Saffron/Zafran', 'Attar & Perfumes'],
    required: true 
  },
  price: { type: Number, required: true, min: 0.01 },
  originalPrice: { type: Number, min: 0.01 },
  variantPrices: { type: Map, of: { type: Number, min: 0.01 }, default: {} },
  variantOriginalPrices: { type: Map, of: { type: Number, min: 0.01 }, default: {} },
  variants: { type: [{ type: String, maxlength: 120 }], default: [] },
  description: { type: String, maxlength: 2000 },
  image: { type: String, maxlength: 2048 },
  imageUrl: { type: String, maxlength: 2048 },
  badge: { type: String, maxlength: 60, default: 'Pure Organic' },
  inStock: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);