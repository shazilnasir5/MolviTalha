const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  productName: { type: String, required: true, trim: true, maxlength: 120 },
  variant: { type: String, default: 'Standard', trim: true, maxlength: 120 },
  quantity: { type: Number, required: true, min: 1, max: 99 },
  price: { type: Number, required: true, min: 0.01 }
});

const orderSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, required: true, trim: true, maxlength: 24 },
  city: { type: String, required: true, trim: true, maxlength: 80 },
  address: { type: String, required: true, trim: true, maxlength: 500 },
  instructions: { type: String, default: '', trim: true, maxlength: 1000 },
  items: { type: [orderItemSchema], required: true, validate: [items => items.length > 0, 'At least one order item is required.'] },
  totalAmount: { type: Number, required: true, min: 0.01 },
  status: {
    type: String,
    enum: ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled', 'Completed'],
    default: 'Pending'
  }
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);