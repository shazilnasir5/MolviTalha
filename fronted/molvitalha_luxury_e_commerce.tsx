import React, { useState, useEffect, useMemo } from 'react';
import type { FormEvent } from 'react';
import { signInWithEmailAndPassword, signOut } from '@firebase/auth';
import { auth } from './src/firebase.js';

import { 
  ShoppingBag, 
  Search, 
  ShieldCheck, 
  Award, 
  Star, 
  Truck, 
  RefreshCw, 
  ChevronRight, 
  Trash2, 
  Plus, 
  Minus, 
  X, 
  Check, 
  Lock, 
  FileSpreadsheet, 
  LogOut, 
  Menu,
  Sparkles,
  ArrowRight,
  AlertCircle,
  Phone,
  MessageCircle,
  Edit3
} from 'lucide-react';


const configuredApiBaseUrl = import.meta.env.VITE_API_URL?.trim()
  .replace(/\/+$/, '')
  .replace(/(?:\/api)+$/i, '');
const API_BASE_URL = configuredApiBaseUrl || (import.meta.env.DEV
  ? 'http://localhost:5000'
  : '');


// Get Firebase ID token for secure Admin API requests
const getAdminAuthHeaders = async (): Promise<HeadersInit> => {
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error('Please login as admin first.');
  }

  const token = await currentUser.getIdToken();

  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
};

// Type Definitions
type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  originalPrice: number;
  image: string;
  description: string;
  badge: string;
  inStock: boolean;
  variants: string[];
  variantPrices?: Record<string, number>;
  variantOriginalPrices?: Record<string, number>;
};

type ApiProduct = {
  _id: string;
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  image?: string;
  imageUrl?: string;
  description?: string;
  badge?: string;
  variants?: string[];
  variantPrices?: Record<string, number>;
  variantOriginalPrices?: Record<string, number>;
  inStock?: boolean;
};

type ApiOrder = {
  _id: string;
  createdAt?: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  instructions?: string;
  items: Array<{
    productName: string;
    variant?: string;
    price: number;
    quantity: number;
  }>;
  totalAmount: number;
  status: string;
};

const mapApiProduct = (product: ApiProduct, cachedProduct?: Product): Product => ({
  id: product._id,
  name: product.name,
  category: product.category === 'Saffron/Zafran'
    ? 'Saffron (Zafran)'
    : product.category,
  price: product.price,
  originalPrice: product.originalPrice ?? product.price,
  image: product.image || product.imageUrl || cachedProduct?.image || '',
  description: product.description ?? cachedProduct?.description ?? '',
  badge: product.badge || cachedProduct?.badge || 'Pure Organic',
  inStock: product.inStock ?? true,
  variants: product.variants?.length
    ? product.variants
    : cachedProduct?.variants.length
      ? cachedProduct.variants
      : ['Standard'],
  variantPrices: product.variantPrices ?? cachedProduct?.variantPrices,
  variantOriginalPrices: product.variantOriginalPrices ?? cachedProduct?.variantOriginalPrices
});

type ProductForm = {
  name: string;
  category: string;
  image: string;
  description: string;
  badge: string;
  variants: string;
  variantPrices: Record<string, string>;
  variantOriginalPrices: Record<string, string>;
};

type CartItem = {
  id: string;
  name: string;
  price: number;
  image: string;
  category: string;
  selectedVariant: string;
  quantity: number;
};

type OrderItem = {
  name: string;
  variant: string;
  price: number;
  quantity: number;
};

type Order = {
  id: string;
  date: string;
  customerName: string;
  phone: string;
  city: string;
  address: string;
  instructions: string;
  items: OrderItem[];
  totalAmount: number;
  status: string;
};

type ToastType = 'success' | 'info' | 'error';

type CheckoutForm = {
  name: string;
  phone: string;
  city: string;
  address: string;
  instructions: string;
};

type Toast = {
  message: string;
  type: ToastType;
};

type FeedbackStatus = 'pending' | 'approved' | 'rejected';

type CustomerFeedback = {
  id: string;
  name: string;
  city: string;
  text: string;
  rating: number;
  product: string;
  purchaseVerified: boolean;
  isVerifiedBuyer: boolean;
  status?: FeedbackStatus;
};

// Initial Catalog Data
const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-2',
    name: 'Wild Acacia Flower Honey',
    category: 'Honey',
    price: 3200,
    originalPrice: 3800,
    image: 'https://images.unsplash.com/photo-1587049352851-8d4e89133924?auto=format&fit=crop&q=80&w=800',
    description: 'Light, crystal-clear organic wildflower honey with a delicate mild floral aroma and slow crystallization property. Harvested from wild mountain flora without pasteurization or thermal processing.',
    badge: 'Pure Organic',
    inStock: true,
    variants: ['500g Glass Jar', '1000g Jar']
  },
  {
    id: 'prod-3',
    name: 'Gold Grade Himalayan Shilajit (Silajeet)',
    category: 'Silajeet',
    price: 3800,
    originalPrice: 4800,
    image: '/Product%203.png',
    description: 'Authentic 100% pure Himalayan Shilajit resin purified through traditional sun-dried methodology. Contains 85+ trace minerals & high fulvic acid for maximum daily energy and stamina.',
    badge: 'Triple Purified',
    inStock: true,
    variants: ['15g Mineral Pot', '30g Gold Reserve']
  },
  {
    id: 'prod-4',
    name: 'Super Negin Royal Irani Saffron (Zafran)',
    category: 'Saffron (Zafran)',
    price: 1850,
    originalPrice: 2200,
    image: '/product-7-image.png',
    description: 'Premium All-Red Grade A1 Kashmiri Saffron. Intense floral aroma, vibrant golden color yield, and high crocin content for culinary, milk infusions, and natural health remedies.',
    badge: 'Grade A1',
    inStock: true,
    variants: ['1 Gram', '2 Grams', '5 Grams Box']
  },
  {
    id: 'prod-5',
    name: 'MolviTalha Artisanal Attar & Fragrance Collection',
    category: 'Attar & Perfumes',
    price: 2800,
    originalPrice: 3500,
    image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&q=80&w=800',
    description: 'Concentrated alcohol-free pure essential perfume oils. Long-lasting, regal projection handcrafted using rare botanicals, naturally extracted roses, and aged agarwood.',
    badge: 'Alcohol Free',
    inStock: true,
    variants: [
      'Royal Cambodi Oud (12ml)',
      'White Musk Imperial (12ml)',
      'Kasturi Deer Musk (12ml)',
      'Shamama Tul Amber (12ml)',
      'Turkish Rose Gold (12ml)'
    ]
  }
];

const CATEGORY_HERO_CONTENT: Record<string, { eyebrow: string; title: string; description: string }> = {
  All: {
    eyebrow: 'Handpicked Organic Wellness & Fragrances',
    title: 'Authentic Sidr Honey, Himalayan Shilajit & Concentrated Fragrances',
    description: 'Handcrafted pure remedies presented by MolviTalha. Certified raw mountain resins, Grade A1 Kashmiri Zafran threads, and long-lasting non-alcoholic pure Attar oils.'
  },
  Honey: {
    eyebrow: 'Pure, Naturally Harvested Honey',
    title: 'Discover Our Wildflower Honey',
    description: 'Enjoy the delicate floral aroma of our pure wildflower honey, carefully harvested and kept free from pasteurization or thermal processing.'
  },
  Silajeet: {
    eyebrow: 'Authentic Himalayan Wellness',
    title: 'Explore Pure Himalayan Shilajit',
    description: 'Discover our triple-purified Himalayan Shilajit resin, prepared using traditional sun-dried methodology.'
  },
  'Saffron (Zafran)': {
    eyebrow: 'Grade A1 Saffron',
    title: 'Bring Home Premium Zafran',
    description: 'Explore premium all-red saffron threads with an intense floral aroma and vibrant golden color.'
  },
  'Attar & Perfumes': {
    eyebrow: 'Alcohol-Free Fragrance Collection',
    title: 'Find Your Signature Attar',
    description: 'Discover concentrated, long-lasting perfume oils handcrafted with naturally extracted botanicals and aged agarwood.'
  }
};

// Initial Demo Orders
const INITIAL_ORDERS: Order[] = [
  {
    id: 'MT-8901',
    date: '2026-10-30 14:32',
    customerName: 'Muhammad Hamza',
    phone: '03001234567',
    city: 'Lahore',
    address: 'House 42, Block C, Model Town',
    instructions: 'Please call before delivery',
    items: [
      { name: 'Wild Acacia Flower Honey', variant: '500g Glass Jar', price: 3200, quantity: 2 },
      { name: 'Gold Grade Himalayan Shilajit', variant: '30g Gold Reserve', price: 3800, quantity: 1 }
    ],
    totalAmount: 10200,
    status: 'Pending'
  }
];

// Brand Guarantees
const GUARANTEES = [
  {
    icon: ShieldCheck,
    title: '100% Pure & Organic',
    description: 'No chemical additives or artificial processing in any product.'
  },
  {
    icon: Truck,
    title: 'Fast Nationwide COD',
    description: 'Express delivery across Pakistan with Cash on Delivery.'
  },
  {
    icon: RefreshCw,
    title: 'Money Back Guarantee',
    description: '7 Days easy return policy if purity verification fails.'
  },
  {
    icon: Award,
    title: 'Certified Excellence',
    description: 'Lab tested remedies and natural pure fragrance extracts.'
  }
];

export default function App() {
  // Products & Orders State
  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('molvitalha_products');
    const storedProducts = saved ? JSON.parse(saved) as Product[] : INITIAL_PRODUCTS;
    return storedProducts
      .filter(product => product.id !== 'prod-1')
      .map(product => product.id === 'prod-3'
        ? { ...product, image: '/Product%203.png' }
        : product.id === 'prod-4'
          ? { ...product, image: '/product-7-image.png' }
          : product);
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('molvitalha_orders');
    return saved ? JSON.parse(saved) as Order[] : INITIAL_ORDERS;
  });
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const [customerFeedback, setCustomerFeedback] = useState<CustomerFeedback[]>([]);
  const [adminFeedback, setAdminFeedback] = useState<CustomerFeedback[]>([]);
  const [isLoadingAdminFeedback, setIsLoadingAdminFeedback] = useState(false);
  const [feedbackUpdatingIds, setFeedbackUpdatingIds] = useState<string[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('molvitalha_cart');
    const storedCart = saved ? JSON.parse(saved) as CartItem[] : [];
    return storedCart
      .filter(item => item.id !== 'prod-1')
      .map(item => item.id === 'prod-3'
        ? { ...item, image: '/Product%203.png' }
        : item.id === 'prod-4'
          ? { ...item, image: '/product-7-image.png' }
          : item);
  });

  // UI State Controls
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<string>('');
  const [productQty, setProductQty] = useState<number>(1);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isPrivacyPolicyOpen, setIsPrivacyPolicyOpen] = useState(false);
  const [isTermsOfServiceOpen, setIsTermsOfServiceOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [adminTab, setAdminTab] = useState<'orders' | 'products' | 'feedback'>('orders');
  
  const [isProductFormOpen, setIsProductFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [stockUpdatingIds, setStockUpdatingIds] = useState<string[]>([]);

  const [productForm, setProductForm] = useState<ProductForm>({
    name: '',
    category: 'Honey',
    image: '',
    description: '',
    badge: '',
    variants: '',
    variantPrices: {},
    variantOriginalPrices: {}
  });

  // Admin Credentials
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Checkout Data
  const [checkoutForm, setCheckoutForm] = useState<CheckoutForm>({
    name: '',
    phone: '',
    city: '',
    address: '',
    instructions: ''
  });

  const [feedbackForm, setFeedbackForm] = useState({
    name: '',
    city: '',
    text: '',
    product: '',
    phone: ''
  });
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  // Toast Notification
  const [toast, setToast] = useState<Toast | null>(null);

  // Sync Data to Local Storage
  useEffect(() => {
    localStorage.setItem('molvitalha_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('molvitalha_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    let isMounted = true;

    fetch(`${API_BASE_URL}/api/products`)
      .then(async response => {
        if (!response.ok) {
          throw new Error(`Could not load products (HTTP ${response.status}).`);
        }
        return response.json() as Promise<ApiProduct[]>;
      })
      .then(apiProducts => {
        if (!Array.isArray(apiProducts)) {
          throw new Error('The server returned an invalid product list.');
        }

        if (isMounted) {
          setProducts(currentProducts => {
            const persistedProducts = apiProducts.map(product =>
              mapApiProduct(
                product,
                currentProducts.find(cachedProduct => cachedProduct.id === product._id)
              )
            );
            const persistedIds = new Set(persistedProducts.map(product => product.id));
            const localProducts = currentProducts.filter(product =>
              !/^[a-f\d]{24}$/i.test(product.id) && !persistedIds.has(product.id)
            );

            return [...persistedProducts, ...localProducts];
          });
        }
      })
      .catch(error => {
        console.error('Product loading error:', error);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isAdminLoggedIn) return;

    let isMounted = true;
    setIsLoadingOrders(true);

    const loadOrders = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/orders`, {
          headers: await getAdminAuthHeaders()
        });
        if (!response.ok) {
          throw new Error(`Could not load orders (HTTP ${response.status}).`);
        }

        const apiOrders = await response.json() as ApiOrder[];
        if (!Array.isArray(apiOrders)) {
          throw new Error('The server returned an invalid order list.');
        }

        if (isMounted) {
          setOrders(apiOrders.map(order => ({
            id: order._id,
            date: order.createdAt
              ? new Date(order.createdAt).toLocaleString('en-PK', {
                dateStyle: 'short',
                timeStyle: 'short'
              })
              : '',
            customerName: order.customerName,
            phone: order.phone,
            city: order.city,
            address: order.address,
            instructions: order.instructions ?? '',
            items: order.items.map(item => ({
              name: item.productName,
              variant: item.variant ?? 'Standard',
              price: item.price,
              quantity: item.quantity
            })),
            totalAmount: order.totalAmount,
            status: order.status
          })));
        }
      } catch (error) {
        console.error('Order loading error:', error);
        if (isMounted) {
          showToast(error instanceof Error ? error.message : 'Could not load orders.', 'error');
        }
      } finally {
        if (isMounted) {
          setIsLoadingOrders(false);
        }
      }
    };

    void loadOrders();

    return () => {
      isMounted = false;
    };
  }, [isAdminLoggedIn]);

  useEffect(() => {
    let isMounted = true;

    fetch(`${API_BASE_URL}/api/feedback`)
      .then(async response => {
        if (!response.ok) {
          throw new Error('Failed to load customer feedback.');
        }
        return response.json();
      })
      .then((feedback: Array<Omit<CustomerFeedback, 'id'> & { _id: string }>) => {
        if (isMounted) {
          setCustomerFeedback(feedback.filter(item => item.status === 'approved').map(item => ({
            ...item,
            id: item._id,
            status: 'approved'
          })));
        }
      })
      .catch(error => {
        console.error('Feedback loading error:', error);
        if (isMounted) {
          showToast('Could not load customer feedback from the server.', 'error');
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('molvitalha_cart', JSON.stringify(cart));
  }, [cart]);

  // Set default variant on product selection
  useEffect(() => {
    if (selectedProduct && selectedProduct.variants.length > 0) {
      setSelectedVariant(selectedProduct.variants[0]);
      setProductQty(1);
    }
  }, [selectedProduct]);

  // Helper Toast Alert
  const showToast = (message: string, type: ToastType = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const getVariantPrice = (product: Product, variant: string): number | undefined => {
    const variantPrice = product.variantPrices?.[variant];
    if (variantPrice !== undefined && Number.isFinite(variantPrice) && variantPrice > 0) {
      return variantPrice;
    }

    return product.variants[0] === variant ? product.price : undefined;
  };

  const getVariantOriginalPrice = (product: Product, variant: string): number | undefined => {
    const variantOriginalPrice = product.variantOriginalPrices?.[variant];
    if (variantOriginalPrice !== undefined && Number.isFinite(variantOriginalPrice) && variantOriginalPrice > 0) {
      return variantOriginalPrice;
    }

    return product.originalPrice;
  };

  const getProductReviewSummary = (productName: string) => {
    const matchingReviews = customerFeedback.filter(
      feedback => feedback.product.trim().toLocaleLowerCase() === productName.trim().toLocaleLowerCase()
    );
    const ratingTotal = matchingReviews.reduce((total, feedback) => total + feedback.rating, 0);

    return {
      count: matchingReviews.length,
      average: matchingReviews.length > 0 ? ratingTotal / matchingReviews.length : 0
    };
  };

  // Cart Operations
  const addToCart = (product: Product, variantChoice?: string, quantity: number = 1) => {
    const variantToUse = variantChoice || (product.variants && product.variants.length > 0 ? product.variants[0] : 'Standard');
    const variantPrice = getVariantPrice(product, variantToUse);

    if (variantPrice === undefined) {
      showToast(`Please ask the admin to set a price for ${variantToUse}.`, 'error');
      return;
    }
    
    const existingIndex = cart.findIndex(
      item => item.id === product.id && item.selectedVariant === variantToUse
    );

    if (existingIndex > -1) {
      const updatedCart = [...cart];
      updatedCart[existingIndex].quantity += quantity;
      setCart(updatedCart);
    } else {
      setCart([...cart, {
        id: product.id,
        name: product.name,
        price: variantPrice,
        image: product.image,
        category: product.category,
        selectedVariant: variantToUse,
        quantity: quantity
      }]);
    }
    showToast(`Added ${product.name} (${variantToUse}) to cart`);
  };

  const updateCartQty = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeFromCart(index);
      return;
    }
    const updatedCart = [...cart];
    updatedCart[index].quantity = newQty;
    setCart(updatedCart);
  };

  const removeFromCart = (index: number) => {
    const itemToRemove = cart[index];
    const updatedCart = cart.filter((_, i) => i !== index);
    setCart(updatedCart);
    if (itemToRemove) {
      showToast(`Removed ${itemToRemove.name} from cart`, 'info');
    }
  };

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  }, [cart]);

  const cartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const handleFeedbackSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (feedbackRating === 0) {
      showToast('Please select a star rating', 'error');
      return;
    }

    setIsSubmittingFeedback(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: feedbackForm.name.trim(),
          city: feedbackForm.city.trim(),
          text: feedbackForm.text.trim(),
          product: feedbackForm.product,
          phone: feedbackForm.phone.trim(),
          rating: feedbackRating
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to submit feedback.');
      }

      const newFeedback: CustomerFeedback = {
        id: data._id,
        name: data.name,
        city: data.city,
        text: data.text,
        rating: data.rating,
        product: data.product,
        purchaseVerified: data.purchaseVerified,
        isVerifiedBuyer: data.isVerifiedBuyer,
        status: data.status ?? 'pending'
      };

      if (newFeedback.status === 'approved') {
        setCustomerFeedback(currentFeedback => [newFeedback, ...currentFeedback]);
      }
      setFeedbackForm({ name: '', city: '', text: '', product: '', phone: '' });
      setFeedbackRating(0);
      showToast('Thank you! Your feedback is waiting for admin approval.');
    } catch (error) {
      console.error('Feedback submission error:', error);
      showToast(error instanceof Error ? error.message : 'Failed to submit feedback.', 'error');
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  // Handle Order Placement to Express / MongoDB Server
  const handlePlaceOrder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (cart.length === 0) {
      showToast('Your shopping bag is currently empty', 'error');
      return;
    }

    if (!checkoutForm.name || !checkoutForm.phone || !checkoutForm.address || !checkoutForm.city) {
      showToast('Please fill out all required shipping details', 'error');
      return;
    }

    const orderPayload = {
      customerName: checkoutForm.name,
      phone: checkoutForm.phone,
      city: checkoutForm.city,
      address: checkoutForm.address,
      instructions: checkoutForm.instructions,
      items: cart.map(item => ({
        productName: item.name,
        variant: item.selectedVariant,
        price: item.price,
        quantity: item.quantity
      })),
      totalAmount: cartTotal
    };

    try {
      const response = await fetch(`${API_BASE_URL}/api/orders`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json' 
        },
        body: JSON.stringify(orderPayload)
      });

      const data = await response.json();

      if (response.ok) {
        const newOrder: Order = {
          id: data.order?._id || `MT-${Math.floor(1000 + Math.random() * 9000)}`,
          date: new Date().toLocaleString('en-PK', { dateStyle: 'short', timeStyle: 'short' }),
          customerName: checkoutForm.name,
          phone: checkoutForm.phone,
          city: checkoutForm.city,
          address: checkoutForm.address,
          instructions: checkoutForm.instructions,
          items: cart.map(i => ({
            name: i.name,
            variant: i.selectedVariant,
            price: i.price,
            quantity: i.quantity
          })),
          totalAmount: cartTotal,
          status: 'Pending'
        };

        setOrders(currentOrders => [newOrder, ...currentOrders]);
        setCart([]);
        setIsCheckoutOpen(false);
        setCheckoutForm({
          name: '',
          phone: '',
          city: '',
          address: '',
          instructions: ''
        });

        alert(`Shukriya! Order placed successfully .\n\nOrder Ref: ${newOrder.id}\nWe will call you on ${newOrder.phone} to confirm dispatch.`);
        showToast('Order placed successfully!');
      } else {
        showToast(data.message || data.error || 'Failed to submit order to database', 'error');
      }
    } catch (err) {
      console.error('Server connection error:', err);
      showToast('Could not submit the order. Please try again.', 'error');
    }
  };

  // Filter products based on Category and Search Query
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesCat = activeCategory === 'All' || product.category === activeCategory;
      const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            product.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [products, activeCategory, searchQuery]);

  const handleCategorySelection = (category: string) => {
    setActiveCategory(category);
    setSearchQuery('');
    setMobileMenuOpen(false);
    if (category === 'All') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById('product-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const heroContent = CATEGORY_HERO_CONTENT[activeCategory] ?? CATEGORY_HERO_CONTENT.All;

  // Firebase Admin Login Handler
  const handleAdminLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginError('');

    try {
      await signInWithEmailAndPassword(
        auth,
        adminUsername.trim(),
        adminPassword
      );

      setIsAdminLoggedIn(true);
      showToast('Logged into Admin Dashboard successfully');
    } catch (error: any) {
      console.error('Firebase Login Error:', error);
      setLoginError('Invalid email or password');
    }
  };

  // Firebase Admin Logout Handler
  const handleAdminLogout = async () => {
    try {
      await signOut(auth);
      setIsAdminLoggedIn(false);
      setAdminUsername('');
      setAdminPassword('');
      showToast('Logged out of Admin Portal', 'info');
    } catch (error) {
      console.error('Logout Error:', error);
      setLoginError('Logout failed. Please try again.');
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/orders/${orderId}`,
        {
          method: 'PATCH',
          headers: await getAdminAuthHeaders(),
          body: JSON.stringify({ status: newStatus })
        }
      );

      if (!response.ok) {
        throw new Error('Order update failed');
      }

      setOrders(currentOrders =>
        currentOrders.map(order =>
          order.id === orderId ? { ...order, status: newStatus } : order
        )
      );

      showToast(`Order status updated to ${newStatus}`);
    } catch (err) {
      console.error('Order update error:', err);
      showToast('Order update failed. Please login again.', 'error');
    }
  };

  const loadAdminFeedback = async () => {
    setIsLoadingAdminFeedback(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/feedback`, {
        headers: await getAdminAuthHeaders()
      });
      const responseText = await response.text();
      let data: Array<Omit<CustomerFeedback, 'id'> & { _id: string }> | { message?: string; error?: string } = [];
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(`Could not load feedback (HTTP ${response.status}). Please restart the backend and try again.`);
        }
      }

      if (!response.ok) {
        const errorData = Array.isArray(data) ? null : data;
        throw new Error(errorData?.message || errorData?.error || `Could not load feedback (HTTP ${response.status}).`);
      }
      if (!Array.isArray(data)) {
        throw new Error('The server returned an invalid feedback list.');
      }

      setAdminFeedback(data.map(item => ({
        ...item,
        id: item._id,
        status: item.status ?? 'pending'
      })));
    } catch (error) {
      console.error('Admin feedback loading error:', error);
      showToast(error instanceof Error ? error.message : 'Could not load customer feedback.', 'error');
    } finally {
      setIsLoadingAdminFeedback(false);
    }
  };

  const updateFeedbackStatus = async (feedbackId: string, status: Exclude<FeedbackStatus, 'pending'>) => {
    if (feedbackUpdatingIds.includes(feedbackId)) return;
    setFeedbackUpdatingIds(currentIds => [...currentIds, feedbackId]);
    try {
      const response = await fetch(`${API_BASE_URL}/api/feedback/${feedbackId}/status`, {
        method: 'PATCH',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({ status })
      });
      const responseText = await response.text();
      let data: { status?: FeedbackStatus; message?: string; error?: string } = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(`Feedback update failed (HTTP ${response.status}). Please try again.`);
        }
      }
      if (!response.ok) {
        throw new Error(data.message || data.error || `Feedback update failed (HTTP ${response.status}).`);
      }
      if (data.status !== status) {
        throw new Error('The server did not confirm the feedback status change.');
      }

      setAdminFeedback(currentFeedback => currentFeedback.map(feedback =>
        feedback.id === feedbackId ? { ...feedback, status: data.status } : feedback
      ));
      setCustomerFeedback(currentFeedback => {
        const feedback = adminFeedback.find(item => item.id === feedbackId);
        if (!feedback || !feedback.purchaseVerified || status !== 'approved') {
          return currentFeedback.filter(item => item.id !== feedbackId);
        }

        const approvedFeedback = { ...feedback, status };
        return [approvedFeedback, ...currentFeedback.filter(item => item.id !== feedbackId)];
      });
      showToast(status === 'approved' ? 'Feedback approved and published.' : 'Feedback rejected and hidden.', 'success');
    } catch (error) {
      console.error('Feedback moderation error:', error);
      showToast(error instanceof Error ? error.message : 'Could not update feedback.', 'error');
    } finally {
      setFeedbackUpdatingIds(currentIds => currentIds.filter(id => id !== feedbackId));
    }
  };

  const deleteFeedback = async (feedbackId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this feedback?')) return;
    if (feedbackUpdatingIds.includes(feedbackId)) return;
    setFeedbackUpdatingIds(currentIds => [...currentIds, feedbackId]);
    try {
      const response = await fetch(`${API_BASE_URL}/api/feedback/${feedbackId}`, {
        method: 'DELETE',
        headers: await getAdminAuthHeaders()
      });
      const responseText = await response.text();
      let data: { message?: string; error?: string } = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(`Feedback delete failed (HTTP ${response.status}). Please try again.`);
        }
      }
      if (!response.ok) {
        throw new Error(data.message || data.error || `Feedback delete failed (HTTP ${response.status}).`);
      }

      setAdminFeedback(currentFeedback => currentFeedback.filter(feedback => feedback.id !== feedbackId));
      setCustomerFeedback(currentFeedback => currentFeedback.filter(feedback => feedback.id !== feedbackId));
      showToast('Feedback permanently deleted.', 'success');
    } catch (error) {
      console.error('Feedback deletion error:', error);
      showToast(error instanceof Error ? error.message : 'Could not delete feedback.', 'error');
    } finally {
      setFeedbackUpdatingIds(currentIds => currentIds.filter(id => id !== feedbackId));
    }
  };

  const updateFeedbackVerification = async (feedbackId: string, isVerifiedBuyer: boolean) => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/feedback/${feedbackId}/verification`,
        {
          method: 'PATCH',
          headers: await getAdminAuthHeaders(),
          body: JSON.stringify({ isVerifiedBuyer })
        }
      );
      const responseBody = await response.text();
      let data: { isVerifiedBuyer?: boolean; message?: string; error?: string } = {};
      if (responseBody) {
        try {
          data = JSON.parse(responseBody);
        } catch {
          throw new Error(`Feedback verification failed (HTTP ${response.status}). Restart the backend server and try again.`);
        }
      }

      if (!response.ok) {
        throw new Error(data.message || data.error || `Feedback verification failed (HTTP ${response.status}).`);
      }
      if (typeof data.isVerifiedBuyer !== 'boolean') {
        throw new Error('The server response did not confirm the verification change. Please refresh and try again.');
      }
      const verifiedStatus = data.isVerifiedBuyer;

      setAdminFeedback(currentFeedback => currentFeedback.map(feedback =>
        feedback.id === feedbackId
          ? { ...feedback, isVerifiedBuyer: verifiedStatus }
          : feedback
      ));
      setCustomerFeedback(currentFeedback => currentFeedback.map(feedback =>
        feedback.id === feedbackId
          ? { ...feedback, isVerifiedBuyer: verifiedStatus }
          : feedback
      ));
      showToast(isVerifiedBuyer ? 'Review marked as Verified Buyer.' : 'Verified Buyer badge removed.', 'info');
    } catch (error) {
      console.error('Feedback verification error:', error);
      showToast(error instanceof Error ? error.message : 'Feedback verification update failed.', 'error');
    }
  };

  const toggleStockStatus = async (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const newStockStatus = !product.inStock;

    if (stockUpdatingIds.includes(productId)) return;
    setStockUpdatingIds(currentIds => [...currentIds, productId]);

    try {
      if (/^[a-f\d]{24}$/i.test(productId)) {
        const response = await fetch(
          `${API_BASE_URL}/api/products/${productId}`,
          {
            method: 'PATCH',
            headers: await getAdminAuthHeaders(),
            body: JSON.stringify({ inStock: newStockStatus })
          }
        );
        const responseText = await response.text();
        let updatedProduct: { inStock?: boolean; message?: string; error?: string } = {};
        if (responseText) {
          try {
            updatedProduct = JSON.parse(responseText);
          } catch {
            throw new Error(`Stock update failed (HTTP ${response.status}). Please try again.`);
          }
        }

        if (!response.ok) {
          throw new Error(updatedProduct.message || updatedProduct.error || `Stock update failed (HTTP ${response.status}).`);
        }
        if (updatedProduct.inStock !== newStockStatus) {
          throw new Error('The server did not confirm the stock status change. Refresh and try again.');
        }
      }

      setProducts(currentProducts =>
        currentProducts.map(p =>
          p.id === productId ? { ...p, inStock: newStockStatus } : p
        )
      );

      showToast(newStockStatus ? 'Product is now in stock.' : 'Product stock disabled.', 'success');
    } catch (err) {
      console.error('Stock update error:', err);
      showToast(err instanceof Error ? err.message : 'Stock update failed. Please try again.', 'error');
    } finally {
      setStockUpdatingIds(currentIds => currentIds.filter(id => id !== productId));
    }
  };

  const openProductForm = (product?: Product) => {
    if (product) {
      setEditingProductId(product.id);
      setProductForm({
        name: product.name,
        category: product.category,
        image: product.image,
        description: product.description,
        badge: product.badge,
        variants: product.variants.join(', '),
        variantPrices: Object.fromEntries(product.variants.map((variant, index) => [
          variant,
          String(product.variantPrices?.[variant] ?? (index === 0 ? product.price : ''))
        ])),
        variantOriginalPrices: Object.fromEntries(product.variants.map(variant => [
          variant,
          String(product.variantOriginalPrices?.[variant] ?? product.originalPrice)
        ]))
      });
    } else {
      setEditingProductId(null);
      setProductForm({
        name: '',
        category: 'Honey',
        image: '',
        description: '',
        badge: '',
        variants: '',
        variantPrices: {},
        variantOriginalPrices: {}
      });
    }
    setIsProductFormOpen(true);
  };

  // Connected with Express/MongoDB API for Both CREATE and UPDATE
  const saveProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsedVariants = productForm.variants
      .split(',')
      .map(v => v.trim())
      .filter(Boolean);

    if (parsedVariants.length === 0) {
      showToast('Please add at least one product variant', 'error');
      return;
    }

    const parsedVariantPrices = Object.fromEntries(parsedVariants.map(variant => [
      variant,
      Number(productForm.variantPrices[variant])
    ]));
    const parsedVariantOriginalPrices = Object.fromEntries(parsedVariants.map(variant => [
      variant,
      Number(productForm.variantOriginalPrices[variant])
    ]));

    if (parsedVariants.some(variant => !Number.isFinite(parsedVariantPrices[variant]) || parsedVariantPrices[variant] <= 0)) {
      showToast('Please enter a valid price for every product variant', 'error');
      return;
    }

    if (parsedVariants.some(variant => !Number.isFinite(parsedVariantOriginalPrices[variant]) || parsedVariantOriginalPrices[variant] <= 0)) {
      showToast('Please enter a valid original price for every product variant', 'error');
      return;
    }

    const newProductData = {
      name: productForm.name.trim(),
      category: productForm.category,
      price: parsedVariantPrices[parsedVariants[0]],
      variantPrices: parsedVariantPrices,
      originalPrice: parsedVariantOriginalPrices[parsedVariants[0]],
      variantOriginalPrices: parsedVariantOriginalPrices,
      image: productForm.image.trim(),
      description: productForm.description.trim(),
      badge: productForm.badge.trim() || 'Pure Organic',
      variants: parsedVariants
    };

    try {
      const persistedProductId = editingProductId && /^[a-f\d]{24}$/i.test(editingProductId)
        ? editingProductId
        : null;
      const response = await fetch(
        persistedProductId
          ? `${API_BASE_URL}/api/products/${persistedProductId}`
          : `${API_BASE_URL}/api/products`,
        {
          method: persistedProductId ? 'PUT' : 'POST',
          headers: await getAdminAuthHeaders(),
          body: JSON.stringify(newProductData)
        }
      );
      const responseData = await response.json() as ApiProduct & { message?: string };

      if (!response.ok) {
        throw new Error(responseData.message || `Product save failed (HTTP ${response.status}).`);
      }
      if (typeof responseData._id !== 'string') {
        throw new Error('The server did not confirm the saved product.');
      }

      const savedProduct = mapApiProduct(responseData);
      setProducts(currentProducts => editingProductId
        ? currentProducts.map(product =>
          product.id === editingProductId ? savedProduct : product
        )
        : [savedProduct, ...currentProducts]
      );
      showToast(editingProductId
        ? 'Product updated successfully in the database!'
        : 'New product added to the database!');
      setIsProductFormOpen(false);
    } catch (error) {
      console.error('Product save error:', error);
      showToast(error instanceof Error ? error.message : 'Could not save product.', 'error');
    }
  };

  const deleteProduct = async (productId: string) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    if (window.confirm(`Are you sure you want to delete "${product.name}"?`)) {
      try {
        if (/^[a-f\d]{24}$/i.test(productId)) {
          const response = await fetch(
            `${API_BASE_URL}/api/products/${productId}`,
            {
              method: 'DELETE',
              headers: await getAdminAuthHeaders()
            }
          );

          if (!response.ok) {
            throw new Error(`Product delete failed (HTTP ${response.status}).`);
          }
        }

        setProducts(currentProducts => currentProducts.filter(p => p.id !== productId));
        setCart(currentCart => currentCart.filter(item => item.id !== productId));
        showToast('Product removed from catalog', 'info');
      } catch (error) {
        console.error('Product deletion error:', error);
        showToast(error instanceof Error ? error.message : 'Could not delete product.', 'error');
      }
    }
  };

  // Download Excel File Trigger securely with Admin Auth Headers
  const exportOrdersToExcel = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/orders/export`,
        {
          headers: await getAdminAuthHeaders()
        }
      );

      if (!response.ok) {
        let errorMessage = `Excel export failed (HTTP ${response.status}).`;
        try {
          const errorData = await response.json() as { message?: string; error?: string };
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch {
          // Keep the HTTP status when the server does not return JSON.
        }
        throw new Error(errorMessage);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = 'Orders.xlsx';

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      showToast('Orders Excel downloaded successfully');
    } catch (error) {
      console.error('Excel export error:', error);
      showToast(error instanceof Error ? error.message : 'Unable to download Excel.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0f12] text-amber-50 font-sans antialiased selection:bg-amber-500 selection:text-black flex flex-col justify-between">
      
      {/* Toast Alert Component */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-zinc-900 border border-amber-500/50 text-amber-100 px-5 py-3.5 rounded-xl shadow-2xl backdrop-blur-md animate-bounce">
          <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold">{toast.message}</span>
        </div>
      )}
      <a
        href="https://wa.me/923482416028"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        title="Chat on WhatsApp"
        className="fixed bottom-6 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg shadow-black/40 transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <img src="/whatsapp-icon.png" alt="" aria-hidden="true" className="h-8 w-8 object-contain" />
      </a>

      {/* Top Notification Announcement Bar */}
      <div className="bg-gradient-to-r from-amber-950 via-amber-900 to-amber-950 text-amber-200 text-xs py-2 px-4 sm:px-8 border-b border-amber-500/20 flex justify-between items-center font-medium tracking-wide">
        <div className="hidden md:flex items-center gap-2 text-amber-300">
          <Award className="w-3.5 h-3.5" />
          <span>Verified Organic & 100% Guaranteed Pure Remedies</span>
        </div>
        <div className="mx-auto md:mx-0 text-center">
          <span className="text-amber-400 font-bold">FREE EXPRESS SHIPPING</span> ON ALL ORDERS OVER RS. 10,000 ACROSS PAKISTAN
        </div>
        <div className="hidden md:flex items-center gap-4">
          <button 
            onClick={() => setIsAdminOpen(true)}
            className="flex items-center gap-1.5 hover:text-white transition-colors text-amber-300/80 text-[11px]"
          >
            <Lock className="w-3 h-3" /> Admin Portal
          </button>
        </div>
      </div>

      {/* Main Navigation Header */}
      <header className="storefront-header sticky top-0 z-40 bg-[#0d0f12]/90 backdrop-blur-md border-b border-amber-900/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <button 
              className="md:hidden text-amber-400 p-2 border border-amber-900/40 rounded-lg hover:bg-zinc-900"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div 
              className="cursor-pointer select-none" 
              onClick={() => handleCategorySelection('All')}
            >
              <span className="text-2xl sm:text-3xl font-serif font-bold tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-600 bg-clip-text text-transparent">
                MolviTalha
              </span>
              <span className="block text-[9px] uppercase tracking-[0.35em] text-emerald-400 font-bold -mt-1">
                Pure Organic & Perfumes
              </span>
            </div>
          </div>

          {/* Search Input */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <input
              type="text"
              placeholder="Search Sidr Honey, Pure Shilajit, Kashmiri Zafran, Attars..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900/90 border border-amber-900/40 rounded-full py-2.5 pl-10 pr-10 text-xs text-amber-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500 transition-all shadow-inner"
            />
            <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-3" />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')} 
                className="absolute right-3 top-2.5 text-zinc-500 hover:text-amber-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Bag / Cart Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-600 hover:from-amber-500 hover:to-amber-600 text-black font-bold px-4 py-2.5 rounded-full flex items-center gap-2.5 transition-all shadow-lg shadow-amber-900/20 text-xs sm:text-sm active:scale-95"
            >
              <ShoppingBag className="w-4 h-4 text-black" />
              <span className="hidden sm:inline">Shopping Bag</span>
              {cartCount > 0 && (
                <span className="bg-black text-amber-400 text-[11px] font-black w-5 h-5 rounded-full flex items-center justify-center border border-amber-400">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-[60] bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              id="mobile-navigation-drawer"
              aria-label="Store navigation"
              className="flex h-full w-[min(84vw,340px)] flex-col border-r border-amber-900/30 bg-zinc-950 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-5">
                <span className="font-serif text-xl font-bold text-amber-300">MolviTalha</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-900 hover:text-amber-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="border-b border-zinc-800 p-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search products..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className="w-full rounded-lg border border-amber-900/40 bg-zinc-900 py-2.5 pl-9 pr-3 text-sm text-amber-100 placeholder-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-amber-400" />
                </div>
              </div>

              <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
                {['All', 'Honey', 'Silajeet', 'Saffron (Zafran)', 'Attar & Perfumes'].map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleCategorySelection(category)}
                    className={`block w-full rounded-lg px-4 py-3 text-left text-sm transition-colors ${
                      activeCategory === category
                        ? 'bg-amber-500/10 font-semibold text-amber-300'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-amber-200'
                    }`}
                  >
                    {category === 'All' ? 'Home' : category}
                  </button>
                ))}
              </nav>

              <div className="border-t border-zinc-800 bg-zinc-900/70 p-4">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setIsAdminOpen(true);
                  }}
                  aria-label="Log in to Admin Portal"
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-semibold text-amber-100 transition-colors hover:bg-zinc-800"
                >
                  <Lock className="h-5 w-5 text-amber-400" />
                  Log in
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Category Tabs Header Nav */}
        <nav className="border-t border-amber-900/20 bg-zinc-950/60 py-3 px-4 overflow-x-auto scrollbar-none">
          <div className="max-w-7xl mx-auto flex items-center justify-center min-w-max gap-2 sm:gap-6">
            {['All', 'Honey', 'Silajeet', 'Saffron (Zafran)', 'Attar & Perfumes'].map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategorySelection(cat)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
                  activeCategory === cat
                    ? 'bg-amber-500 text-black font-bold shadow-md shadow-amber-500/20 scale-105'
                    : 'text-zinc-400 hover:text-amber-300 hover:bg-zinc-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* Hero Banner Section */}
      {activeCategory === 'All' && (
        <section className="relative overflow-hidden bg-gradient-to-b from-[#14181f] via-[#0d0f12] to-[#0d0f12] border-b border-amber-900/20 py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs tracking-wider uppercase mb-6 shadow-inner">
              <Sparkles className="w-3.5 h-3.5" /> {heroContent.eyebrow}
            </div>
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-100 via-amber-300 to-amber-500 max-w-4xl mx-auto leading-tight">
              {heroContent.title}
            </h1>
            <p className="mt-5 text-zinc-400 max-w-2xl mx-auto text-xs sm:text-base leading-relaxed">
              Handcrafted pure remedies presented by <strong className="text-amber-300 font-semibold">MolviTalha</strong>. Certified raw mountain resins, Grade A1 Kashmiri Zafran threads, and long-lasting non-alcoholic pure Attar oils.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs font-semibold">
              <button
                onClick={() => handleCategorySelection('Honey')}
                className="bg-zinc-900 border border-amber-500/30 hover:border-amber-400 text-amber-200 px-5 py-2.5 rounded-full transition-all flex items-center gap-2"
              >
                Explore Sidr Honey <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              </button>
              <button
                onClick={() => handleCategorySelection('Silajeet')}
                className="bg-amber-500 text-black px-5 py-2.5 rounded-full hover:bg-amber-400 transition-all font-bold"
              >
                Buy Pure Shilajit
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Product Catalog Grid */}
      <main id="product-catalog" className="scroll-mt-36 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1">
        <div className="flex justify-between items-end mb-8 border-b border-zinc-800/80 pb-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-amber-100">
              {activeCategory === 'All' ? 'Our Signature Natural Collection' : activeCategory}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Showing {filteredProducts.length} verified pure items in catalog
            </p>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-zinc-900/40 rounded-2xl border border-zinc-800">
            <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-3 opacity-60" />
            <h3 className="text-lg font-bold text-amber-200">No products found</h3>
            <p className="text-xs text-zinc-400 mt-1">Try resetting your search query or switching categories.</p>
            <button 
              onClick={() => handleCategorySelection('All')}
              className="mt-4 bg-amber-500 text-black font-bold px-4 py-2 rounded-xl text-xs"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="storefront-product-grid grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 sm:gap-6 lg:gap-8">
            {filteredProducts.map((product) => {
              const reviewSummary = getProductReviewSummary(product.name);

              return (
                <div
                  key={product.id}
                  className="storefront-product-card group bg-zinc-900/70 rounded-2xl border border-amber-900/20 hover:border-amber-500/50 transition-all duration-300 overflow-hidden flex flex-col justify-between hover:shadow-2xl hover:shadow-amber-950/30"
                >
                <div>
                  <div 
                    className="storefront-product-image relative aspect-square overflow-hidden bg-zinc-950 cursor-pointer"
                    onClick={() => setSelectedProduct(product)}
                  >
                    <img 
                      src={product.image} 
                      alt={product.name} 
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    />
                    <div className="absolute top-3 left-3">
                      <span className="bg-amber-500 text-black text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md shadow-md">
                        {product.badge}
                      </span>
                    </div>
                    {!product.inStock && (
                      <div className="absolute inset-0 bg-black/70 flex items-center justify-center backdrop-blur-[2px]">
                        <span className="bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-md uppercase tracking-wider">
                          Out of Stock
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="storefront-product-info p-5">
                    <div className="flex items-center gap-1.5 text-amber-400 text-xs mb-2">
                      <div className="flex" aria-label={`${reviewSummary.average.toFixed(1)} out of 5 from ${reviewSummary.count} reviews`}>
                        {[...Array(5)].map((_, i) => {
                          const fillRatio = Math.max(0, Math.min(1, reviewSummary.average - i));

                          return (
                            <span key={i} className="relative inline-flex">
                              <Star className="w-3.5 h-3.5 text-zinc-600" />
                              {fillRatio > 0 && (
                                <Star
                                  aria-hidden="true"
                                  className="absolute left-0 top-0 w-3.5 h-3.5 fill-amber-400 text-amber-400"
                                  style={{ clipPath: `inset(0 ${(1 - fillRatio) * 100}% 0 0)` }}
                                />
                              )}
                            </span>
                          );
                        })}
                      </div>
                      <span className="font-bold text-amber-200 ml-1">
                        {reviewSummary.count > 0 ? reviewSummary.average.toFixed(1) : '—'}
                      </span>
                      <span className="text-zinc-500">
                        {reviewSummary.count > 0
                          ? `(${reviewSummary.count} ${reviewSummary.count === 1 ? 'review' : 'reviews'})`
                          : '(No reviews)'}
                      </span>
                    </div>

                    <h3 
                      onClick={() => setSelectedProduct(product)} 
                      className="font-serif font-bold text-lg text-amber-100 hover:text-amber-400 cursor-pointer transition-colors leading-snug"
                    >
                      {product.name}
                    </h3>

                    <p className="text-zinc-400 text-xs mt-2.5 line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {product.variants.slice(0, 3).map((v, i) => (
                        <span key={i} className="bg-zinc-950 text-amber-300/80 border border-zinc-800 text-[10px] px-2 py-0.5 rounded">
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="storefront-product-bottom p-5 pt-0 border-t border-zinc-800/60 mt-4 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-zinc-500 line-through block">
                      Rs. {getVariantOriginalPrice(product, product.variants[0])?.toLocaleString()}
                    </span>
                    <span className="text-xl font-bold text-amber-400">
                      Rs. {(getVariantPrice(product, product.variants[0]) ?? product.price).toLocaleString()}
                    </span>
                  </div>

                  <button
                    disabled={!product.inStock}
                    onClick={() => setSelectedProduct(product)}
                    className="storefront-add-button bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-600 text-black font-bold text-xs px-4 py-2.5 rounded-xl transition-colors flex items-center gap-1.5 shadow"
                  >
                    Add to Cart <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Brand Guarantee Banner */}
        <section className="mt-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {GUARANTEES.map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={index} className="bg-zinc-900/40 border border-amber-900/20 p-5 rounded-2xl flex items-start gap-4">
                <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400 shrink-0">
                  <Icon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-amber-100">{item.title}</h4>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{item.description}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Customer Reviews Section */}
        <section className="mt-20 border-t border-zinc-800/80 pt-12">
          <div className="text-center mb-10">
            <h3 className="text-2xl font-serif font-bold text-amber-100">Customer Feedback & Reviews</h3>
            <p className="text-xs text-zinc-400 mt-1">Reviews from customers and verified buyers</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {customerFeedback.map((t) => (
              <div key={t.id} className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl flex flex-col justify-between">
                <div>
                  <div className="flex gap-1 text-amber-400 mb-3">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${star <= t.rating ? 'fill-amber-400' : 'text-zinc-700'}`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-zinc-300 italic leading-relaxed font-sans">"{t.text}"</p>
                  {t.product && <p className="text-[10px] text-zinc-500 mt-3">{t.product}</p>}
                </div>
                <div className="mt-6 border-t border-zinc-800/80 pt-3 flex justify-between items-center">
                  <div>
                    <h5 className="font-bold text-xs text-amber-200">{t.name}</h5>
                    {t.city && <span className="text-[10px] text-zinc-500">{t.city}</span>}
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${t.isVerifiedBuyer ? 'text-emerald-400 bg-emerald-950/80 border border-emerald-800' : 'text-amber-300 bg-amber-950/50 border border-amber-800'}`}>
                    {t.isVerifiedBuyer ? 'Verified Buyer' : 'Customer Review'}
                  </span>
                </div>
              </div>
            ))}
            {customerFeedback.length === 0 && (
              <p className="md:col-span-3 text-center text-sm text-zinc-500 py-6">
                No customer reviews yet. Be the first to share your experience.
              </p>
            )}
          </div>

          <form
            onSubmit={handleFeedbackSubmit}
            className="mt-8 max-w-2xl mx-auto bg-zinc-900/50 border border-zinc-800 p-6 sm:p-8 rounded-2xl"
          >
            <h4 className="text-lg font-serif font-bold text-amber-100">Share Your Feedback</h4>
            <p className="text-xs text-zinc-400 mt-1">
              Reviews are available to customers with a delivered order. Enter the name and phone number used at checkout.
            </p>

            <div className="mt-5">
              <span className="block text-xs font-semibold text-amber-300 mb-2">Your rating *</span>
              <div className="flex gap-2" role="group" aria-label="Choose a rating from 1 to 5 stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFeedbackRating(star)}
                    aria-label={`${star} star${star === 1 ? '' : 's'}`}
                    aria-pressed={feedbackRating === star}
                    className="rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Star className={`w-7 h-7 transition-colors ${star <= feedbackRating ? 'fill-amber-400 text-amber-400' : 'text-zinc-600 hover:text-amber-300'}`} />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
              <input
                type="text"
                required
                maxLength={60}
                value={feedbackForm.name}
                onChange={(e) => setFeedbackForm({ ...feedbackForm, name: e.target.value })}
                placeholder="Your name"
                aria-label="Your name"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-amber-100 placeholder:text-zinc-500"
              />
              <input
                type="text"
                maxLength={60}
                value={feedbackForm.city}
                onChange={(e) => setFeedbackForm({ ...feedbackForm, city: e.target.value })}
                placeholder="City (optional)"
                aria-label="City (optional)"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-amber-100 placeholder:text-zinc-500"
              />
            </div>
            <select
              value={feedbackForm.product}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, product: e.target.value })}
              aria-label="Product reviewed (optional)"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-amber-100 mt-4"
            >
              <option value="">General store feedback (optional product)</option>
              {products.map(product => (
                <option key={product.id} value={product.name}>{product.name}</option>
              ))}
            </select>
            <input
              type="tel"
              required
              maxLength={24}
              value={feedbackForm.phone}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, phone: e.target.value })}
              placeholder="Phone number used at checkout *"
              aria-label="Phone number used at checkout"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-amber-100 placeholder:text-zinc-500 mt-4"
            />
            <p className="text-[10px] text-zinc-500 mt-2">
              This number is only used to verify your delivered order and is never shown with your review.
            </p>
            <textarea
              required
              maxLength={500}
              rows={4}
              value={feedbackForm.text}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, text: e.target.value })}
              placeholder="Write your feedback..."
              aria-label="Write your feedback"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-amber-100 placeholder:text-zinc-500 mt-4 resize-y"
            />
            <button
              type="submit"
              disabled={isSubmittingFeedback}
              className="mt-4 bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-black font-bold px-5 py-3 rounded-xl text-xs uppercase tracking-wider transition-colors"
            >
              {isSubmittingFeedback ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </section>
      </main>

      {/* Detailed Product Selection Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="storefront-product-modal bg-zinc-900 border border-amber-500/40 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl relative">
            <button 
              onClick={() => setSelectedProduct(null)} 
              className="absolute top-4 right-4 text-amber-400 p-2 bg-black/40 rounded-full hover:bg-black/80 transition-all z-10"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="storefront-product-modal-image bg-zinc-950 aspect-square relative">
                <img src={selectedProduct.image} alt={selectedProduct.name} className="w-full h-full object-cover" />
                <span className="absolute top-3 left-3 bg-amber-500 text-black text-[10px] font-bold uppercase px-2.5 py-1 rounded">
                  {selectedProduct.badge}
                </span>
              </div>

              <div className="p-6 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">{selectedProduct.category}</span>
                  <h3 className="font-serif font-bold text-xl text-amber-100 mt-1 leading-snug">{selectedProduct.name}</h3>
                  
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-2xl font-bold text-amber-400">
                      {getVariantPrice(selectedProduct, selectedVariant) === undefined
                        ? 'Price not set'
                        : `Rs. ${getVariantPrice(selectedProduct, selectedVariant)?.toLocaleString()}`}
                    </span>
                    {getVariantOriginalPrice(selectedProduct, selectedVariant) !== undefined && (
                      <span className="text-xs text-zinc-500 line-through">
                        Rs. {getVariantOriginalPrice(selectedProduct, selectedVariant)?.toLocaleString()}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-300 mt-4 leading-relaxed">{selectedProduct.description}</p>

                  <div className="mt-5">
                    <label className="block text-xs font-semibold text-amber-300 mb-2">Select Packing / Size:</label>
                    <div className="grid grid-cols-1 gap-2">
                      {selectedProduct.variants?.map((variant) => (
                        <button
                          key={variant}
                          onClick={() => setSelectedVariant(variant)}
                          className={`p-2.5 rounded-xl text-xs text-left font-medium border transition-all flex items-center justify-between ${
                            selectedVariant === variant
                              ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                          }`}
                        >
                          <span>{variant}</span>
                          <span className="flex items-center gap-2">
                            <span>
                              {getVariantPrice(selectedProduct, variant) === undefined
                                ? 'Price not set'
                                : `Rs. ${getVariantPrice(selectedProduct, variant)?.toLocaleString()}`}
                            </span>
                            {selectedVariant === variant && <Check className="w-4 h-4 text-amber-400" />}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-3">
                    <span className="text-xs text-zinc-400">Quantity:</span>
                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-1">
                      <button 
                        onClick={() => setProductQty(Math.max(1, productQty - 1))}
                        className="p-1 text-zinc-400 hover:text-amber-400"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold text-amber-200">{productQty}</span>
                      <button 
                        onClick={() => setProductQty(productQty + 1)}
                        className="p-1 text-zinc-400 hover:text-amber-400"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  disabled={!selectedProduct.inStock || getVariantPrice(selectedProduct, selectedVariant) === undefined}
                  onClick={() => {
                    addToCart(selectedProduct, selectedVariant, productQty);
                    setSelectedProduct(null);
                  }}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold py-3 rounded-xl mt-6 text-xs sm:text-sm uppercase tracking-wider transition-all"
                >
                  Add To Shopping Bag
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer Overlay */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex justify-end backdrop-blur-sm">
          <div className="bg-zinc-900 w-full max-w-md h-full flex flex-col justify-between p-6 shadow-2xl border-l border-amber-900/30">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                <h3 className="font-serif font-bold text-lg text-amber-100">Shopping Bag ({cartCount})</h3>
              </div>
              <button onClick={() => setIsCartOpen(false)} className="text-zinc-400 hover:text-amber-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {cart.length === 0 ? (
                <div className="text-center py-20 text-zinc-500">
                  <ShoppingBag className="w-12 h-12 mx-auto mb-2 opacity-30" />
                  <p className="text-xs">Your shopping bag is empty.</p>
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-zinc-950 p-3.5 rounded-xl border border-zinc-800">
                    <div className="flex-1 pr-3">
                      <h4 className="font-bold text-xs text-amber-100">{item.name}</h4>
                      <span className="text-[10px] text-amber-400 block">{item.selectedVariant}</span>
                      <span className="block text-xs font-bold text-zinc-400 mt-1">
                        Rs. {(item.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg">
                      <button onClick={() => updateCartQty(idx, item.quantity - 1)} className="text-zinc-400 hover:text-amber-400">
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold text-amber-200 min-w-[16px] text-center">{item.quantity}</span>
                      <button onClick={() => updateCartQty(idx, item.quantity + 1)} className="text-zinc-400 hover:text-amber-400">
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <button onClick={() => removeFromCart(idx)} className="text-zinc-600 hover:text-red-400 ml-3">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-zinc-800 space-y-3">
                <div className="flex justify-between text-sm font-bold text-amber-300">
                  <span>Subtotal Total</span>
                  <span>Rs. {cartTotal.toLocaleString()}</span>
                </div>
                <p className="text-[10px] text-zinc-500">Shipping & Cash on Delivery charges calculated at checkout.</p>
                <button
                  onClick={() => { setIsCartOpen(false); setIsCheckoutOpen(true); }}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold py-3 rounded-xl text-xs uppercase tracking-wider transition-all"
                >
                  Proceed To Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Express Web Checkout Modal */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-amber-500/40 rounded-2xl max-w-lg w-full p-6 relative shadow-2xl">
            <button onClick={() => setIsCheckoutOpen(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-amber-400">
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-serif font-bold text-xl text-amber-100 mb-1">Direct Express Checkout</h3>
            <p className="text-xs text-zinc-400 mb-5">Provide your shipping address for Cash on Delivery dispatch</p>
            
            <form onSubmit={handlePlaceOrder} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-amber-300 mb-1">Full Customer Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Syed Muhammad Ali"
                  value={checkoutForm.name}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, name: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-300 mb-1">Phone Number (For Verification Call) *</label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 03001234567"
                  value={checkoutForm.phone}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, phone: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-300 mb-1">City *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Islamabad, Lahore, Karachi..."
                  value={checkoutForm.city}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, city: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-300 mb-1">Detailed Street Address *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="House number, Street name, Sector/Area..."
                  value={checkoutForm.address}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, address: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100 focus:outline-none focus:border-amber-500"
                ></textarea>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-300 mb-1">Delivery Instructions (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Deliver before 5 PM"
                  value={checkoutForm.instructions}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, instructions: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-xs font-bold text-amber-400 flex justify-between items-center">
                <span>Grand Total (Pay Cash On Delivery)</span>
                <span className="text-base">Rs. {cartTotal.toLocaleString()}</span>
              </div>

              <button 
                type="submit" 
                className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold py-3 rounded-xl text-xs uppercase tracking-wider transition-all"
              >
                Confirm & Place Order
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Admin Management Modal */}
      {isAdminOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-amber-500/30 rounded-2xl max-w-4xl w-full h-[85vh] p-6 flex flex-col relative shadow-2xl">
            <button onClick={() => setIsAdminOpen(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-amber-400">
              <X className="w-5 h-5" />
            </button>

            {!isAdminLoggedIn ? (
              <form onSubmit={handleAdminLogin} className="m-auto max-w-sm w-full space-y-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/30 rounded-full flex items-center justify-center mx-auto text-amber-400 mb-3">
                    <Lock className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-serif font-bold text-amber-300">Admin Portal Login</h3>
                  <p className="text-xs text-zinc-400 mt-1">Authorized access only for order and product management</p>
                </div>

                {loginError && <p className="text-xs text-red-400 text-center font-semibold bg-red-950/40 py-2 rounded-lg border border-red-900">{loginError}</p>}
                
                <div>
                  <label className="block text-xs text-amber-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="Enter admin email"
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                  />
                </div>

                <div>
                  <label className="block text-xs text-amber-300 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    placeholder="Enter admin password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                  />
                </div>

                <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold py-2.5 rounded-xl text-xs uppercase tracking-wider">
                  Login To Dashboard
                </button>
              </form>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="flex justify-between items-center mb-4 border-b border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-amber-400" />
                    <h3 className="font-serif font-bold text-amber-200">MolviTalha Store Management Portal</h3>
                  </div>
                  <button onClick={handleAdminLogout} className="text-xs text-red-400 hover:underline flex items-center gap-1">
                    <LogOut className="w-3.5 h-3.5" /> Logout
                  </button>
                </div>

                <div className="flex gap-2 border-b border-zinc-800 mb-4">
                  <button
                    onClick={() => setAdminTab('orders')}
                    className={`px-4 py-2 text-xs font-semibold border-b-2 ${adminTab === 'orders' ? 'text-amber-300 border-amber-400' : 'text-zinc-400 border-transparent'}`}
                  >
                    Orders Registry ({orders.length})
                  </button>
                  <button
                    onClick={() => setAdminTab('products')}
                    className={`px-4 py-2 text-xs font-semibold border-b-2 ${adminTab === 'products' ? 'text-amber-300 border-amber-400' : 'text-zinc-400 border-transparent'}`}
                  >
                    Products Catalog ({products.length})
                  </button>
                  <button
                    onClick={() => {
                      setAdminTab('feedback');
                      void loadAdminFeedback();
                    }}
                    className={`px-4 py-2 text-xs font-semibold border-b-2 ${adminTab === 'feedback' ? 'text-amber-300 border-amber-400' : 'text-zinc-400 border-transparent'}`}
                  >
                    Reviews / Feedback ({adminFeedback.length})
                  </button>
                </div>

                {adminTab === 'orders' ? (
                  <>
                    <div className="flex justify-between items-center mb-3">
                      <span className="text-xs text-zinc-400">Manage received customer orders</span>
                      <button 
                        onClick={exportOrdersToExcel} 
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 shadow"
                      >
                        <FileSpreadsheet className="w-4 h-4" /> Export Excel Sheet (.xlsx)
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                      {isLoadingOrders ? (
                        <p className="text-center text-sm text-zinc-400 py-8">Loading orders...</p>
                      ) : orders.length === 0 ? (
                        <p className="text-center text-sm text-zinc-500 py-8">No orders found.</p>
                      ) : orders.map((o) => (
                        <div key={o.id} className="bg-zinc-950 border border-zinc-800 p-4 rounded-xl text-xs space-y-2">
                          <div className="flex justify-between font-bold text-amber-400">
                            <span>Order #{o.id} - {o.customerName} ({o.phone})</span>
                            <span className="text-sm">Rs. {o.totalAmount.toLocaleString()}</span>
                          </div>
                          <p className="text-zinc-300">{o.address}, {o.city}</p>
                          {o.instructions && <p className="text-[11px] text-amber-300/80 italic">Note: {o.instructions}</p>}
                          
                          <div className="flex justify-between items-center pt-2 border-t border-zinc-900 gap-3">
                            <span className="text-zinc-400 text-[11px]">
                              {o.items.map(i => `${i.quantity}x ${i.name} (${i.variant})`).join(', ')}
                            </span>
                            <select
                              value={o.status}
                              onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                              className="bg-zinc-900 text-amber-200 border border-zinc-700 rounded px-2.5 py-1 text-[11px] focus:outline-none"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Shipped">Shipped</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : adminTab === 'products' ? (
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    <div className="flex justify-between items-center gap-3 mb-2">
                      <p className="text-xs text-zinc-400">Total catalog products: {products.length}</p>
                      <button
                        onClick={() => openProductForm()}
                        className="bg-amber-500 hover:bg-amber-400 text-black font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1 shadow"
                      >
                        <Plus className="w-4 h-4" /> Add New Product
                      </button>
                    </div>

                    {products.map(product => (
                      <div key={product.id} className="bg-zinc-950 border border-zinc-800 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <img src={product.image} alt={product.name} className="w-14 h-14 rounded-lg object-cover bg-zinc-900 shrink-0" />
                          <div>
                            <h4 className="font-semibold text-xs sm:text-sm text-amber-100">{product.name}</h4>
                            <p className="text-[11px] text-zinc-400 mt-0.5">{product.category} · Rs. {product.price.toLocaleString()}</p>
                            <span className={`text-[10px] font-bold ${product.inStock ? 'text-emerald-400' : 'text-red-400'}`}>
                              {product.inStock ? '● In Stock' : '● Out of Stock'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleStockStatus(product.id)}
                            disabled={stockUpdatingIds.includes(product.id)}
                            className="border border-zinc-700 text-zinc-300 hover:text-white px-2.5 py-1.5 rounded-lg text-[11px]"
                          >
                            {stockUpdatingIds.includes(product.id)
                              ? 'Updating...'
                              : product.inStock ? 'Disable Stock' : 'Enable Stock'}
                          </button>
                          <button
                            onClick={() => openProductForm(product)}
                            className="bg-amber-500/20 border border-amber-500/40 text-amber-200 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            onClick={() => deleteProduct(product.id)}
                            className="border border-red-900/70 text-red-300 hover:bg-red-950 px-2.5 py-1.5 rounded-lg text-[11px] flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    <p className="text-xs text-zinc-400 mb-3">
                      Approve feedback to publish it. Rejected feedback stays saved but is hidden from customers.
                    </p>
                    {isLoadingAdminFeedback ? (
                      <p className="text-center text-sm text-zinc-400 py-8">Loading customer feedback...</p>
                    ) : adminFeedback.length === 0 ? (
                      <p className="text-center text-sm text-zinc-500 py-8">No customer feedback submitted yet.</p>
                    ) : adminFeedback.map(feedback => (
                      <div key={feedback.id} className="bg-zinc-950 border border-zinc-800 p-4 rounded-xl space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-sm text-amber-100">{feedback.name}</h4>
                              {feedback.city && <span className="text-[11px] text-zinc-500">{feedback.city}</span>}
                            </div>
                            <div className="flex gap-1 mt-1" aria-label={`${feedback.rating} out of 5 stars`}>
                              {[1, 2, 3, 4, 5].map(star => (
                                <Star
                                  key={star}
                                  className={`w-3.5 h-3.5 ${star <= feedback.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'}`}
                                />
                              ))}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <span className={`w-fit text-[10px] px-2 py-1 rounded font-semibold ${
                              feedback.status === 'approved'
                                ? 'text-emerald-400 bg-emerald-950/80 border border-emerald-800'
                                : feedback.status === 'rejected'
                                  ? 'text-red-300 bg-red-950/60 border border-red-800'
                                  : 'text-amber-300 bg-amber-950/50 border border-amber-800'
                            }`}>
                              {feedback.status ?? 'pending'}
                            </span>
                            <span className={`w-fit text-[10px] px-2 py-1 rounded font-semibold ${feedback.isVerifiedBuyer ? 'text-emerald-400 bg-emerald-950/80 border border-emerald-800' : 'text-amber-300 bg-amber-950/50 border border-amber-800'}`}>
                              {feedback.isVerifiedBuyer ? 'Verified Buyer' : 'Customer Review'}
                            </span>
                          </div>
                        </div>
                        {feedback.product && <p className="text-[11px] text-zinc-500">{feedback.product}</p>}
                        <p className="text-xs text-zinc-300 leading-relaxed">{feedback.text}</p>
                        <div className="flex flex-wrap gap-2">
                          {feedback.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={feedbackUpdatingIds.includes(feedback.id)}
                              onClick={() => updateFeedbackStatus(feedback.id, 'approved')}
                              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white"
                            >
                              Approve & Publish
                            </button>
                          )}
                          {feedback.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={feedbackUpdatingIds.includes(feedback.id)}
                              onClick={() => updateFeedbackStatus(feedback.id, 'rejected')}
                              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-amber-700 text-amber-300 hover:bg-amber-950/50 disabled:opacity-50"
                            >
                              Reject & Hide
                            </button>
                          )}
                          {feedback.purchaseVerified && (
                            <button
                              type="button"
                              disabled={feedbackUpdatingIds.includes(feedback.id)}
                              onClick={() => updateFeedbackVerification(feedback.id, !feedback.isVerifiedBuyer)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold disabled:opacity-50 ${feedback.isVerifiedBuyer ? 'border border-amber-700 text-amber-300 hover:bg-amber-950/50' : 'bg-emerald-700 hover:bg-emerald-600 text-white'}`}
                            >
                              {feedback.isVerifiedBuyer ? 'Remove Verified Buyer Badge' : 'Mark as Verified Buyer'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={feedbackUpdatingIds.includes(feedback.id)}
                            onClick={() => deleteFeedback(feedback.id)}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-red-800 text-red-300 hover:bg-red-950/50 disabled:opacity-50"
                          >
                            {feedbackUpdatingIds.includes(feedback.id) ? 'Please wait...' : 'Delete Permanently'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Admin Product Form Drawer Modal */}
      {isProductFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-amber-500/40 rounded-2xl max-w-lg w-full p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setIsProductFormOpen(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-amber-400">
              <X className="w-5 h-5" />
            </button>

            <h3 className="font-serif font-bold text-lg text-amber-100 mb-4">
              {editingProductId ? 'Edit Product Catalog Item' : 'Add New Product Item'}
            </h3>

            <form onSubmit={saveProduct} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-amber-300 mb-1">Product Title *</label>
                <input
                  type="text"
                  required
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-amber-300 mb-1">Category *</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                  >
                    <option value="Honey">Honey</option>
                    <option value="Silajeet">Silajeet</option>
                    <option value="Saffron (Zafran)">Saffron (Zafran)</option>
                    <option value="Attar & Perfumes">Attar & Perfumes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-amber-300 mb-1">Badge</label>
                  <input
                    type="text"
                    value={productForm.badge}
                    onChange={(e) => setProductForm({ ...productForm, badge: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-300 mb-1">Image URL / Local Path *</label>
                <input
                  type="text"
                  required
                  value={productForm.image}
                  onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-300 mb-1">Variants (Comma separated) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 500g Jar, 1000g Jar"
                  value={productForm.variants}
                  onChange={(e) => setProductForm({ ...productForm, variants: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                />
              </div>

              {productForm.variants
                .split(',')
                .map(variant => variant.trim())
                .filter(Boolean)
                .map(variant => (
                  <div key={variant} className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1">{variant} Price (Rs.) *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={productForm.variantPrices[variant] ?? ''}
                        onChange={(e) => setProductForm({
                          ...productForm,
                          variantPrices: {
                            ...productForm.variantPrices,
                            [variant]: e.target.value
                          }
                        })}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1">{variant} Original Price (Rs.) *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={productForm.variantOriginalPrices[variant] ?? ''}
                        onChange={(e) => setProductForm({
                          ...productForm,
                          variantOriginalPrices: {
                            ...productForm.variantOriginalPrices,
                            [variant]: e.target.value
                          }
                        })}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                      />
                    </div>
                  </div>
                ))}

              <div>
                <label className="block text-xs font-semibold text-amber-300 mb-1">Description *</label>
                <textarea
                  required
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-amber-100"
                ></textarea>
              </div>

              <button type="submit" className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold py-3 rounded-xl text-xs uppercase tracking-wider mt-2">
                Save Product
              </button>
            </form>
          </div>
        </div>
      )}

      {isPrivacyPolicyOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsPrivacyPolicyOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-policy-title"
            className="bg-zinc-900 border border-amber-500/40 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="privacy-policy-title" className="text-2xl font-serif font-bold text-amber-100">
                  Privacy Policy
                </h2>
                <p className="text-xs text-zinc-500 mt-1">MolviTalha customer information policy</p>
              </div>
              <button
                type="button"
                onClick={() => setIsPrivacyPolicyOpen(false)}
                aria-label="Close privacy policy"
                className="text-zinc-400 hover:text-amber-400 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-6 space-y-5 text-sm text-zinc-300 leading-relaxed">
              <div>
                <h3 className="font-bold text-amber-300">Information Collection</h3>
                <p className="mt-1">
                  We collect your name, phone number, city, delivery address, and any delivery instructions you provide solely to process and deliver your order.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">Data Protection</h3>
                <p className="mt-1">
                  We do not sell your personal information or share it with third parties for marketing purposes. Your information is used only as needed to handle your order.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">Cookies & Browser Storage</h3>
                <p className="mt-1">
                  We may use browser storage or similar technologies to support the website's basic functions and improve your experience.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">Privacy Questions</h3>
                <p className="mt-1">
                  If you have a question about your data or privacy, contact us by phone or WhatsApp:
                </p>
                <a
                  href="https://wa.me/923482416028"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-2 text-emerald-400 hover:text-emerald-300 font-semibold"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp: +92 348 2416028
                </a>
              </div>
            </div>
          </section>
        </div>
      )}

      {isTermsOfServiceOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsTermsOfServiceOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-of-service-title"
            className="bg-zinc-900 border border-amber-500/40 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="terms-of-service-title" className="text-2xl font-serif font-bold text-amber-100">
                  Terms of Service
                </h2>
                <p className="text-xs text-zinc-500 mt-1">Terms for using the MolviTalha store</p>
              </div>
              <button
                type="button"
                onClick={() => setIsTermsOfServiceOpen(false)}
                aria-label="Close terms of service"
                className="text-zinc-400 hover:text-amber-400 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-6 space-y-5 text-sm text-zinc-300 leading-relaxed">
              <div>
                <h3 className="font-bold text-amber-300">1. Store Rules & Acceptance</h3>
                <p className="mt-1">
                  By browsing this website or placing an order, you agree to these Terms of Service. Please review them before completing a purchase.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">2. Prices & Payment</h3>
                <p className="mt-1">
                  Product prices may change without prior notice. Cash on Delivery (COD) is available for orders placed through this website. Any applicable delivery or COD charges will be shown or confirmed during order processing. Payment instructions for any other payment method will be confirmed directly by MolviTalha.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">3. Order Acceptance & Cancellation</h3>
                <p className="mt-1">
                  Orders are subject to product availability and confirmation. MolviTalha may cancel or decline an order if an item is unavailable, the delivery details are incomplete or incorrect, or the order appears suspicious. We will make reasonable efforts to contact you using the details provided.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">4. Natural Products & Health Disclaimer</h3>
                <p className="mt-1">
                  Honey, Shilajit, saffron, and attar are natural products, so minor variations in colour, texture, aroma, or appearance may occur between batches. Product information is provided for general purposes and is not medical advice. These products are not a substitute for professional medical advice, diagnosis, or treatment, and are not intended to cure or permanently treat any disease.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">5. Shipping & Delivery</h3>
                <p className="mt-1">
                  We aim to deliver within 3–5 working days in most serviceable areas. Delivery times are estimates and may vary due to location, weather, courier operations, or other circumstances outside our control. We will contact you if there is a significant issue with your order.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">6. Returns, Exchanges & Refunds</h3>
                <p className="mt-1">
                  If your order arrives damaged, defective, or has a product-quality issue, contact us within 7 days of delivery at +92 348 2416028. Please include your order details and clear photos where applicable so we can review your claim. Eligible claims may be resolved with a replacement, exchange, or refund after assessment. Contact us before returning any item for instructions.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">7. Intellectual Property</h3>
                <p className="mt-1">
                  The MolviTalha name, branding, website text, images, and other content belong to MolviTalha or their respective rights holders. You may not copy, reproduce, or use this content without prior permission.
                </p>
              </div>
              <div>
                <h3 className="font-bold text-amber-300">8. Contact Us</h3>
                <p className="mt-1">
                  For questions about these terms, orders, delivery, or returns, contact us by phone or WhatsApp:
                </p>
                <a
                  href="https://wa.me/923482416028"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-2 text-emerald-400 hover:text-emerald-300 font-semibold"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp: +92 348 2416028
                </a>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Footer Section */}
      <footer className="bg-zinc-950 border-t border-amber-900/30 pt-12 pb-8 text-xs text-zinc-400 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <span className="text-xl font-serif font-bold text-amber-300">MolviTalha</span>
            <p className="mt-2 text-zinc-500 leading-relaxed">
              Premium organic Sidr Honey, pure Himalayan Shilajit, Zafran, and non-alcoholic Attars.
            </p>
          </div>

          <div>
            <h5 className="font-bold text-amber-200 mb-3">Product Categories</h5>
            <ul className="space-y-2">
              {['Honey', 'Silajeet', 'Saffron (Zafran)', 'Attar & Perfumes'].map((cat) => (
                <li key={cat}>
                  <button onClick={() => handleCategorySelection(cat)} className="hover:text-amber-400 transition-colors">
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-amber-200 mb-3">Customer Support</h5>
            <ul className="space-y-2 text-zinc-500">
              <li>Cash on Delivery Policy</li>
              <li>7 Days Money Back Guarantee</li>
              <li>Purity & Lab Testing Certificate</li>
              <li>Nationwide Express Dispatch</li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-amber-200 mb-3">Contact & Orders</h5>
            <p className="text-zinc-500 leading-relaxed">
              Direct Helpline / WhatsApp Support Available.
            </p>
            <div className="mt-3 flex flex-col items-start gap-3 text-amber-400 font-bold">
              <a href="tel:+923482416028" className="inline-flex items-center gap-2 hover:text-amber-300">
                <Phone className="w-4 h-4" /> +92 348 2416028
              </a>
              <a
                href="https://wa.me/923482416028"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300"
              >
                <img src="/whatsapp-icon.png" alt="WhatsApp" className="w-4 h-4 object-contain" />
                +92 348 2416028
              </a>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-6 border-t border-zinc-900 flex flex-col sm:flex-row justify-between items-center gap-4 text-zinc-600 text-[11px]">
          <p>© 2026 MolviTalha Pure Organic Store. All Rights Reserved.</p>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setIsPrivacyPolicyOpen(true)}
              className="hover:text-amber-400 transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setIsTermsOfServiceOpen(true)}
              className="hover:text-amber-400 transition-colors"
            >
              Terms of Service
            </button>
          </div>
        </div>
      </footer>

    </div>
  );
}