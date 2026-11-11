
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const app = express();
const xlsx = require('xlsx');


// Firebase Admin SDK
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

// MongoDB Models
const Feedback = require('./models/Feedback');
const Order = require('./models/Order');
const Product = require('./models/Product');

// Get Firebase private key parts
const privateKeyParts = Object.keys(process.env)
  .filter(key => /^FIREBASE_PRIVATE_KEY_\d+$/.test(key))
  .sort((a, b) => {
    return Number(a.split('_').pop()) - Number(b.split('_').pop());
  })
  .map(key => process.env[key]);
const firebasePrivateKey = process.env.FIREBASE_PRIVATE_KEY || privateKeyParts.join('');

const hasFirebaseEnvironmentCredentials = Boolean(
  process.env.FIREBASE_PROJECT_ID ||
  process.env.FIREBASE_CLIENT_EMAIL ||
  firebasePrivateKey.trim()
);
let serviceAccount;

if (
  process.env.FIREBASE_PROJECT_ID &&
  process.env.FIREBASE_CLIENT_EMAIL &&
  firebasePrivateKey.trim()
) {
  serviceAccount = {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: firebasePrivateKey.replace(/\\n/g, '\n')
  };
} else if (hasFirebaseEnvironmentCredentials) {
  throw new Error(
    'Firebase credentials are incomplete. Set FIREBASE_PROJECT_ID, ' +
    'FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.'
  );
} else {
  const serviceAccountPath = path.resolve(__dirname, 'serviceAccountKey.json');

  if (!fs.existsSync(serviceAccountPath)) {
    throw new Error(
      'Firebase credentials are missing. Set FIREBASE_PROJECT_ID, ' +
      'FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY, or place the ' +
      'Firebase service-account file at ecommerce-backend/serviceAccountKey.json.'
    );
  }

  serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new Error(
      'The project-root serviceAccountKey.json is missing project_id, ' +
      'client_email, or private_key.'
    );
  }
}

// Initialize Firebase
const firebaseApp = initializeApp({
  credential: cert(serviceAccount)
});

console.log('Firebase getAuth Type:', typeof getAuth);
console.log('Firebase Admin Initialized:', true);

// Diagnostic logs
console.log('Firebase Auth getAuth Type:', typeof getAuth);
console.log('Firebase Admin Initialized:', true);

// Middlewares
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(null, false);
  }
}));
app.use(express.json());

app.use(async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    console.error('DB Error:', error);
    res.status(503).json({ message: 'Database connection failed.' });
  }
});

// Backend health check
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MolviTalha Backend is Running!',
    database: mongoose.connection.readyState === 1
      ? 'MongoDB Connected'
      : 'MongoDB Not Connected'
  });

});

// =====================================
// FIREBASE AUTHENTICATION MIDDLEWARE
// =====================================

const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers.authorization || '';

  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authentication required. Please login.'
    });
  }

  const idToken = authHeader.slice(7);

  try {
   const decodedToken = await getAuth(firebaseApp).verifyIdToken(idToken);

    req.user = decodedToken;

    next();
  } catch (error) {
    console.error('Firebase token verification failed:', error.message);

    return res.status(401).json({
      message: 'Invalid or expired authentication token.'
    });
  }
};

// =====================================
// ADMIN AUTHORIZATION MIDDLEWARE
// =====================================

const requireAdmin = (req, res, next) => {
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!adminEmail) {
    return res.status(500).json({
      message: 'Admin email is not configured on the server.'
    });
  }

  if (
    !req.user ||
    !req.user.email ||
    req.user.email.toLowerCase() !== adminEmail.trim().toLowerCase()
  ) {
    return res.status(403).json({
      message: 'Access denied. Admin only.'
    });
  }

  next();
};

// =====================================
// MONGODB CONNECTION
// =====================================

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error('MONGODB_URI is missing from environment variables (MONGO_URI is also supported).');
}

let mongoConnectionPromise;

const connectToDatabase = () => {
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve();
  }

  if (!mongoConnectionPromise) {
    mongoConnectionPromise = mongoose.connect(MONGO_URI)
      .then(() => {
        console.log('MongoDB Connected Successfully!');
      })
      .catch(error => {
        mongoConnectionPromise = null;
        console.error('MongoDB Connection Error:', error.message);
        throw error;
      });
  }

  return mongoConnectionPromise;
};

// =====================================
// PRODUCT ROUTES
// =====================================

// Public: Get all products
app.get('/api/products', async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin only: Add product
app.post('/api/products', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const newProduct = new Product(req.body);
    await newProduct.save();

    res.status(201).json(newProduct);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Admin only: Update product
app.put('/api/products/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        message: 'Product not found.'
      });
    }

    res.json(updatedProduct);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Admin only: Partial update / stock status
app.patch('/api/products/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        message: 'Product not found.'
      });
    }

    res.json(updatedProduct);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Admin only: Delete product
app.delete('/api/products/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);

    if (!deletedProduct) {
      return res.status(404).json({
        message: 'Product not found.'
      });
    }

    res.json({
      message: 'Product deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================
// CUSTOMER FEEDBACK ROUTES
// =====================================

app.get('/api/feedback', async (req, res) => {
  try {
    const feedback = await Feedback.find({ purchaseVerified: true, status: 'approved' })
      .select('name city text rating product purchaseVerified isVerifiedBuyer status createdAt')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(feedback);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/feedback', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const feedback = await Feedback.find()
      .select('name city text rating product purchaseVerified isVerifiedBuyer status createdAt')
      .sort({ createdAt: -1 });

    res.json(feedback);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/feedback', async (req, res) => {
  try {
    const { name, city, text, rating, product, phone } = req.body;

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 60 ||
      typeof phone !== 'string' ||
      !phone.trim() ||
      phone.trim().length > 24 ||
      typeof text !== 'string' ||
      !text.trim() ||
      text.trim().length > 500 ||
      !Number.isInteger(Number(rating)) ||
      Number(rating) < 1 ||
      Number(rating) > 5 ||
      (city !== undefined && (typeof city !== 'string' || city.trim().length > 60)) ||
      (product !== undefined && (typeof product !== 'string' || product.trim().length > 120))
    ) {
      return res.status(400).json({ message: 'Please provide valid feedback details.' });
    }

    const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const deliveredOrders = await Order.find({
      customerName: { $regex: `^${escapeRegex(name.trim())}$`, $options: 'i' },
      status: { $in: ['Delivered', 'Completed'] }
    }).select('phone items');
    const normalizePhone = value => value.replace(/\D/g, '').replace(/^0/, '92');
    const normalizedPhone = normalizePhone(phone.trim());
    const matchingOrder = deliveredOrders.find(order =>
      normalizePhone(order.phone) === normalizedPhone &&
      (
        typeof product !== 'string' ||
        !product.trim() ||
        order.items.some(item =>
          typeof item.productName === 'string' &&
          item.productName.trim().toLowerCase() === product.trim().toLowerCase()
        )
      )
    );

    if (!matchingOrder) {
      return res.status(403).json({
        message: 'We could not verify a delivered order for these details. Reviews are only available to customers who purchased this product.'
      });
    }

    const newFeedback = new Feedback({
      name: name.trim(),
      city: typeof city === 'string' ? city.trim() : '',
      text: text.trim(),
      rating: Number(rating),
      product: typeof product === 'string' ? product.trim() : '',
      purchaseVerified: true,
      isVerifiedBuyer: false,
      status: 'pending'
    });

    await newFeedback.save();
    res.status(201).json(newFeedback);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/api/feedback/:id/status', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected.' });
    }

    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true, runValidators: true }
    );

    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found.' });
    }

    res.json(feedback);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/feedback/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const feedback = await Feedback.findByIdAndDelete(req.params.id);
    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found.' });
    }

    res.json({ message: 'Feedback permanently deleted.' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/api/feedback/:id/verification', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    if (typeof req.body.isVerifiedBuyer !== 'boolean') {
      return res.status(400).json({ message: 'isVerifiedBuyer must be a boolean.' });
    }

    const feedback = await Feedback.findOneAndUpdate(
      { _id: req.params.id, purchaseVerified: true },
      { $set: { isVerifiedBuyer: req.body.isVerifiedBuyer } },
      { new: true, runValidators: true }
    );

    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found.' });
    }

    res.json(feedback);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// =====================================
// ORDER ROUTES
// =====================================

// Public: Customer can place an order
app.post('/api/orders', async (req, res) => {
  try {
    const newOrder = new Order(req.body);
    await newOrder.save();

    res.status(201).json({
      message: 'Order placed successfully',
      order: newOrder
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Admin only: Get all orders
app.get('/api/orders', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin only: Update order status
app.patch('/api/orders/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updatedOrder) {
      return res.status(404).json({
        message: 'Order not found.'
      });
    }

    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// =====================================
// EXCEL EXPORT ROUTE
// =====================================

// Admin only: Export orders to Excel
app.get('/api/orders/export', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });

    const excelData = orders.map(order => ({
      'Order ID': order._id.toString(),
      'Customer Name': order.customerName || 'N/A',
      'Phone': order.phone || 'N/A',
      'City': order.city || 'N/A',
      'Address': order.address || 'N/A',
      'Total Amount': order.totalAmount || 0,
      'Status': order.status || 'Pending',
      'Date': order.createdAt
        ? new Date(order.createdAt).toLocaleDateString('en-GB')
        : 'N/A'
    }));

    const worksheet = xlsx.utils.json_to_sheet(excelData);
    const workbook = xlsx.utils.book_new();

    xlsx.utils.book_append_sheet(workbook, worksheet, 'Orders');

    const buffer = xlsx.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx'
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    res.setHeader(
      'Content-Disposition',
      'attachment; filename=Orders.xlsx'
    );

    res.send(buffer);
  } catch (error) {
    console.error('Excel Export Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// =====================================
// START SERVER
// =====================================

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
