
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const app = express();
const ExcelJS = require('exceljs');


// Firebase Admin SDK
const { getApps, initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const isVercelDeployment = process.env.VERCEL === '1';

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
const normalizeFirebasePrivateKey = value =>
  value.trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\\n/g, '\n');
const firebasePrivateKey = normalizeFirebasePrivateKey(
  process.env.FIREBASE_PRIVATE_KEY || privateKeyParts.join('')
);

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
    privateKey: firebasePrivateKey
  };
} else if (hasFirebaseEnvironmentCredentials) {
  throw new Error(
    'Firebase credentials are incomplete. Set FIREBASE_PROJECT_ID, ' +
    'FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.'
  );
} else {
  if (process.env.NODE_ENV === 'production' || isVercelDeployment) {
    throw new Error(
      'Firebase Admin credentials must be configured with environment variables in production.'
    );
  }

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

  serviceAccount.private_key = normalizeFirebasePrivateKey(serviceAccount.private_key);
}

// Initialize Firebase
const firebaseApp = getApps().find(app => app.name === '[DEFAULT]') ||
  initializeApp({ credential: cert(serviceAccount) });
const firebaseAuth = getAuth(firebaseApp);

if (typeof firebaseAuth.verifyIdToken !== 'function') {
  throw new Error('Firebase Admin Auth is missing verifyIdToken().');
}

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
app.use(express.json({ limit: '100kb' }));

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
    const decodedToken = await firebaseAuth.verifyIdToken(idToken);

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

if (!/^mongodb(?:\+srv)?:\/\//i.test(MONGO_URI)) {
  throw new Error('MONGODB_URI must be a MongoDB connection string.');
}

if (process.env.NODE_ENV === 'production' || isVercelDeployment) {
  const mongoHostname = new URL(MONGO_URI).hostname.toLowerCase();
  if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(mongoHostname)) {
    throw new Error('A local MongoDB server cannot be used in production.');
  }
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

const isRequestObject = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const respondWithApiError = (res, error, operation) => {
  console.error(`${operation} failed:`, error);

  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  ) {
    return res.status(400).json({ message: 'Please provide valid request data.' });
  }

  return res.status(500).json({ message: 'The request could not be completed.' });
};

const PRODUCT_FIELDS = [
  'name',
  'category',
  'price',
  'originalPrice',
  'variantPrices',
  'variantOriginalPrices',
  'variants',
  'description',
  'image',
  'imageUrl',
  'badge',
  'inStock'
];

const pickFields = (value, fields) => Object.fromEntries(
  fields
    .filter(field => Object.prototype.hasOwnProperty.call(value, field))
    .map(field => [field, value[field]])
);

// =====================================
// PRODUCT ROUTES
// =====================================

// Public: Get all products
app.get('/api/products', async (req, res) => {
  try {
    const products = await Product.find();
    res.json(products);
  } catch (error) {
    respondWithApiError(res, error, 'Product listing');
  }
});

// Admin only: Add product
app.post('/api/products', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    if (!isRequestObject(req.body)) {
      return res.status(400).json({ message: 'Please provide valid product details.' });
    }

    const newProduct = new Product(pickFields(req.body, PRODUCT_FIELDS));
    await newProduct.save();

    res.status(201).json(newProduct);
  } catch (error) {
    respondWithApiError(res, error, 'Product creation');
  }
});

// Admin only: Update product
app.put('/api/products/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    if (!isRequestObject(req.body)) {
      return res.status(400).json({ message: 'Please provide valid product details.' });
    }

    const productData = pickFields(req.body, PRODUCT_FIELDS);
    if (Object.keys(productData).length === 0) {
      return res.status(400).json({ message: 'Please provide product fields to update.' });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: productData },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        message: 'Product not found.'
      });
    }

    res.json(updatedProduct);
  } catch (error) {
    respondWithApiError(res, error, 'Product update');
  }
});

// Admin only: Partial update / stock status
app.patch('/api/products/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    if (
      !isRequestObject(req.body) ||
      typeof req.body.inStock !== 'boolean' ||
      Object.keys(req.body).some(field => field !== 'inStock')
    ) {
      return res.status(400).json({ message: 'A boolean inStock value is required.' });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { $set: { inStock: req.body.inStock } },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        message: 'Product not found.'
      });
    }

    res.json(updatedProduct);
  } catch (error) {
    respondWithApiError(res, error, 'Product stock update');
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
    respondWithApiError(res, error, 'Product deletion');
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
    respondWithApiError(res, error, 'Feedback listing');
  }
});

app.get('/api/admin/feedback', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const feedback = await Feedback.find()
      .select('name city text rating product purchaseVerified isVerifiedBuyer status createdAt')
      .sort({ createdAt: -1 });

    res.json(feedback);
  } catch (error) {
    respondWithApiError(res, error, 'Admin feedback listing');
  }
});

app.post('/api/feedback', async (req, res) => {
  try {
    if (!isRequestObject(req.body)) {
      return res.status(400).json({ message: 'Please provide valid feedback details.' });
    }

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
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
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
    respondWithApiError(res, error, 'Feedback submission');
  }
});

app.patch('/api/feedback/:id/status', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    if (!isRequestObject(req.body)) {
      return res.status(400).json({ message: 'A feedback status is required.' });
    }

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
    respondWithApiError(res, error, 'Feedback status update');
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
    respondWithApiError(res, error, 'Feedback deletion');
  }
});

app.patch('/api/feedback/:id/verification', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    if (!isRequestObject(req.body) || typeof req.body.isVerifiedBuyer !== 'boolean') {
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
    respondWithApiError(res, error, 'Feedback verification update');
  }
});

// =====================================
// ORDER ROUTES
// =====================================

// Public: Customer can place an order
app.post('/api/orders', async (req, res) => {
  try {
    const body = req.body;
    if (
      !isRequestObject(body) ||
      typeof body.customerName !== 'string' ||
      !body.customerName.trim() ||
      body.customerName.trim().length > 120 ||
      typeof body.phone !== 'string' ||
      !body.phone.trim() ||
      body.phone.trim().length > 24 ||
      typeof body.city !== 'string' ||
      !body.city.trim() ||
      body.city.trim().length > 80 ||
      typeof body.address !== 'string' ||
      !body.address.trim() ||
      body.address.trim().length > 500 ||
      (body.instructions !== undefined &&
        (typeof body.instructions !== 'string' || body.instructions.length > 1000)) ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 50 ||
      !Number.isFinite(body.totalAmount) ||
      body.totalAmount <= 0 ||
      body.items.some(item =>
        !isRequestObject(item) ||
        typeof item.productName !== 'string' ||
        !item.productName.trim() ||
        item.productName.trim().length > 120 ||
        (item.variant !== undefined &&
          (typeof item.variant !== 'string' || item.variant.trim().length > 120)) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99 ||
        !Number.isFinite(item.price) ||
        item.price <= 0
      )
    ) {
      return res.status(400).json({ message: 'Please provide valid order details.' });
    }

    const itemsTotal = body.items.reduce(
      (total, item) => total + item.price * item.quantity,
      0
    );
    if (Math.abs(itemsTotal - body.totalAmount) > 0.01) {
      return res.status(400).json({ message: 'The order total does not match its items.' });
    }

    const newOrder = new Order({
      customerName: body.customerName.trim(),
      phone: body.phone.trim(),
      city: body.city.trim(),
      address: body.address.trim(),
      instructions: typeof body.instructions === 'string' ? body.instructions.trim() : '',
      items: body.items.map(item => ({
        productName: item.productName.trim(),
        variant: typeof item.variant === 'string' ? item.variant.trim() : 'Standard',
        quantity: item.quantity,
        price: item.price
      })),
      totalAmount: Math.round(itemsTotal * 100) / 100
    });
    await newOrder.save();

    res.status(201).json({
      message: 'Order placed successfully',
      order: newOrder
    });
  } catch (error) {
    respondWithApiError(res, error, 'Order submission');
  }
});

// Admin only: Get all orders
app.get('/api/orders', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    respondWithApiError(res, error, 'Order listing');
  }
});

// Admin only: Update order status
app.patch('/api/orders/:id', verifyFirebaseToken, requireAdmin, async (req, res) => {
  try {
    const allowedStatuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
    if (
      !isRequestObject(req.body) ||
      typeof req.body.status !== 'string' ||
      !allowedStatuses.includes(req.body.status) ||
      Object.keys(req.body).some(field => field !== 'status')
    ) {
      return res.status(400).json({ message: 'Please provide a valid order status.' });
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true }
    );

    if (!updatedOrder) {
      return res.status(404).json({
        message: 'Order not found.'
      });
    }

    res.json(updatedOrder);
  } catch (error) {
    respondWithApiError(res, error, 'Order status update');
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
      orderId: order._id.toString(),
      customerName: order.customerName || 'N/A',
      phone: order.phone || 'N/A',
      city: order.city || 'N/A',
      address: order.address || 'N/A',
      totalAmount: order.totalAmount || 0,
      status: order.status || 'Pending',
      date: order.createdAt
        ? new Date(order.createdAt).toLocaleDateString('en-GB')
        : 'N/A'
    }));

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Orders');
    worksheet.columns = [
      { header: 'Order ID', key: 'orderId', width: 28 },
      { header: 'Customer Name', key: 'customerName', width: 24 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'City', key: 'city', width: 18 },
      { header: 'Address', key: 'address', width: 40 },
      { header: 'Total Amount', key: 'totalAmount', width: 16 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Date', key: 'date', width: 16 }
    ];
    worksheet.addRows(excelData);

    const buffer = await workbook.xlsx.writeBuffer();

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );

    res.setHeader(
      'Content-Disposition',
      'attachment; filename=Orders.xlsx'
    );
    res.setHeader('Cache-Control', 'no-store');

    res.send(Buffer.from(buffer));
  } catch (error) {
    respondWithApiError(res, error, 'Excel export');
  }
});

app.use((req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

app.use((error, req, res, next) => {
  console.error('Unhandled API error:', error);
  const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
  const message = status === 413
    ? 'Request body is too large.'
    : status === 400
      ? 'Invalid request body.'
      : 'The request could not be completed.';

  res.status(status).json({ message });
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
