const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  category: { 
    type: String, 
    enum: ['Honey', 'Silajeet', 'Saffron/Zafran', 'Attar & Perfumes'], 
    required: true 
  },
  price: { type: Number, required: true },
  originalPrice: { type: Number },
  variantPrices: { type: Map, of: Number, default: {} },
  variantOriginalPrices: { type: Map, of: Number, default: {} },
  description: String,
  imageUrl: String,
  inStock: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);