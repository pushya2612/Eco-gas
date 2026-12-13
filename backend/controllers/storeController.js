import Fertilizer from '../models/Fertilizer.js';
import Order, { ORDER_STATUSES, ORDER_TIMELINE_STEPS } from '../models/Order.js';
import Setting from '../models/Setting.js';
import User from '../models/User.js';
import { createNotification } from './notificationController.js';

const INITIAL_PRODUCTS = [
  // Organic Fertilizers (Fertilizer Store)
  {
    name: 'Organic Compost',
    slug: 'organic-compost',
    productType: 'fertilizer',
    category: 'Compost',
    description: 'Nutrient-rich aerobically cured compost derived from sorted vegetable and plant bio-waste.',
    benefits: ['Improves soil aeration and water retention', 'Adds slow-release macro & micronutrients', '100% chemical-free'],
    applications: ['Home kitchen gardens', 'Potted plants & lawns', 'Organic vegetable farming'],
    unit: 'kg',
    weightKg: 1,
    pricePerUnit: 35,
    stock: 250,
    isActive: true,
  },
  {
    name: 'Liquid Organic Fertilizer',
    slug: 'liquid-organic-fertilizer',
    productType: 'fertilizer',
    category: 'Liquid Fertilizer',
    description: 'Concentrated bio-extracted liquid nutrient tonic for rapid foliar and root-zone absorption.',
    benefits: ['Fast nutrient uptake for flowering & fruiting', 'Boosts beneficial soil microbes', 'Easy drip-irrigation mixing'],
    applications: ['Drip fertigation', 'Foliar spray on crops', 'Hydroponic & terrace gardens'],
    unit: 'litre',
    weightKg: 1,
    pricePerUnit: 95,
    stock: 140,
    isActive: true,
  },
  {
    name: 'Vermicompost',
    slug: 'vermicompost',
    productType: 'fertilizer',
    category: 'Vermicompost',
    description: 'Fine earthworm-processed organic humus rich in natural growth hormones and humic acids.',
    benefits: ['Enhances seed germination', 'Balances soil pH naturally', 'Suppresses root pathogens'],
    applications: ['Seedbeds & nurseries', 'Fruit orchards', 'Indoor & balcony plants'],
    unit: 'kg',
    weightKg: 1,
    pricePerUnit: 45,
    stock: 200,
    isActive: true,
  },
  {
    name: 'Digested Bio-Slurry Manure',
    slug: 'digested-bio-slurry-manure',
    productType: 'fertilizer',
    category: 'Bio-Slurry',
    description: 'Stabilized anaerobic digester co-product packed with readily available nitrogen and organic carbon.',
    benefits: ['High organic nitrogen & phosphorus', 'Odour-free stabilized bio-solids', 'Replaces synthetic urea'],
    applications: ['Paddy & cereal crops', 'Sugarcane & banana fields', 'Soil conditioning'],
    unit: 'kg',
    weightKg: 1,
    pricePerUnit: 30,
    stock: 300,
    isActive: true,
  },
  {
    name: 'Enriched Organic Manure',
    slug: 'enriched-organic-manure',
    productType: 'fertilizer',
    category: 'Enriched Manure',
    description: 'Bio-digested manure fortified with rock phosphate, neem cake, and beneficial microbial consortia.',
    benefits: ['Long-lasting soil fertility', 'Natural pest deterrence from neem cake', 'Higher crop yield resilience'],
    applications: ['Commercial horticulture', 'Plantation crops', 'High-yield organic farms'],
    unit: 'kg',
    weightKg: 1,
    pricePerUnit: 55,
    stock: 180,
    isActive: true,
  },
  // Clean Bio-CNG Products (Biogas Store)
  {
    name: 'Smart Composite Biogas Cylinder (5 kg)',
    slug: 'smart-composite-biogas-5kg',
    productType: 'biogas',
    category: 'Household Biogas',
    description: 'Lightweight 100% rust-free composite cylinder filled with 96% pure refined bio-CNG and IoT telemetry valve.',
    benefits: ['High calorific clean cooking fuel', 'IoT low-level pressure indicator', 'Zero fossil LPG emissions'],
    applications: ['Household kitchens', 'Apartment cooking', 'Outdoor clean fuel'],
    unit: 'cylinder',
    weightKg: 5,
    pricePerUnit: 400,
    stock: 95,
    isActive: true,
  },
  {
    name: 'Standard Piped Smart-Meter Biogas (10 kg)',
    slug: 'piped-smart-meter-biogas-10kg',
    productType: 'biogas',
    category: 'Smart-Meter Biogas',
    description: '10 kg compressed bio-methane cylinder refill / smart-meter allocation for daily household & café usage.',
    benefits: ['Consistent burner pressure', 'Odorized for safety', 'Carbon-neutral origin'],
    applications: ['Large households', 'Community kitchens', 'Cafés & bakeries'],
    unit: 'cylinder',
    weightKg: 10,
    pricePerUnit: 800,
    stock: 60,
    isActive: true,
  },
  {
    name: 'Commercial Heavy-Duty Biogas Cylinder (15 kg)',
    slug: 'commercial-heavy-duty-biogas-15kg',
    productType: 'biogas',
    category: 'Commercial Biogas',
    description: 'High-capacity reinforced steel bio-CNG cylinder engineered for canteens, restaurants, and institutional kitchens.',
    benefits: ['Extended burn duration', 'Eligible for ESG carbon credits', 'Priority zero-emission delivery'],
    applications: ['Institutional canteens', 'Hotels & restaurants', 'Food processing units'],
    unit: 'cylinder',
    weightKg: 15,
    pricePerUnit: 1200,
    stock: 45,
    isActive: true,
  },
];

export const ensureInitialFertilizers = async () => {
  await Fertilizer.updateMany(
    { $or: [{ productType: { $exists: false } }, { productType: null }] },
    { $set: { productType: 'fertilizer' } },
  );
  for (const prod of INITIAL_PRODUCTS) {
    await Fertilizer.updateOne(
      { slug: prod.slug },
      { $setOnInsert: prod },
      { upsert: true },
    );
  }
  console.log('[Seed] Verified EcoGas Biogas & Organic Fertilizer Store catalog.');
};

const serializeProduct = (p) => {
  const reviews = Array.isArray(p.reviews) ? p.reviews : [];
  const reviewCount = reviews.length;
  const averageRating =
    reviewCount > 0
      ? +(reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviewCount).toFixed(1)
      : null;

  return {
    id: p._id.toString(),
    name: p.name,
    slug: p.slug,
    productType: p.productType || 'fertilizer',
    category: p.category || 'Organic Compost',
    imageUrl: p.imageUrl || '',
    description: p.description,
    benefits: p.benefits || [],
    applications: p.applications || [],
    unit: p.unit,
    weightKg: p.weightKg || 1,
    pricePerUnit: p.pricePerUnit,
    stock: p.stock,
    isActive: p.isActive,
    reviewCount,
    averageRating,
    reviews: reviews
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => ({
        id: r._id?.toString() || '',
        userName: r.userName,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
      })),
    createdAt: p.createdAt,
  };
};

export const buildOrderTimeline = (deliveryStatus, existingTimeline = [], note = '') => {
  const targetIdx = ORDER_TIMELINE_STEPS.indexOf(deliveryStatus);
  const existingMap = new Map((existingTimeline || []).map((t) => [t.step, t]));

  return ORDER_TIMELINE_STEPS.map((step, idx) => {
    const prev = existingMap.get(step);
    const done = targetIdx >= 0 && idx <= targetIdx;
    return {
      step,
      done,
      timestamp: done ? (prev?.timestamp || new Date()) : null,
      note: idx === targetIdx && note ? note : (prev?.note || ''),
    };
  });
};

export const serializeOrder = (o) => ({
  id: o._id.toString(),
  orderId: o.orderId,
  userId: o.user?._id ? o.user._id.toString() : o.user?.toString?.() || '',
  customerName: o.customerName || o.user?.firstName || o.user?.name || 'Customer',
  customerUsername: o.customerUsername || o.user?.username || '',
  customerPhone: o.customerPhone || o.user?.phone || '',
  orderCategory: o.orderCategory,
  items: o.items || [],
  totalQuantity: (o.items || []).reduce((s, i) => s + Number(i.quantity || 0), 0),
  productSummary: (o.items || []).map((i) => `${i.name} × ${i.quantity}`).join(', '),
  subtotal: o.subtotal,
  deliveryCharge: o.deliveryCharge,
  totalAmount: o.totalAmount,
  deliveryAddress: o.deliveryAddress,
  contactPhone: o.contactPhone,
  paymentMethod: o.paymentMethod,
  paymentStatus: o.paymentStatus,
  deliveryStatus: o.deliveryStatus,
  status: o.deliveryStatus, // backward-compatible alias
  timeline: o.timeline || [],
  adminNotes: o.adminNotes || '',
  createdAt: o.createdAt,
  updatedAt: o.updatedAt,
});

// @desc    Get store catalog (supports ?type=biogas|fertilizer & ?all=true for Admin)
// @route   GET /api/store/products
// @access  Private
export const getProducts = async (req, res, next) => {
  try {
    const showAll = req.query.all === 'true' && req.user?.role === 'admin';
    let typeFilter = {};
    if (req.query.type === 'biogas') {
      typeFilter = { productType: 'biogas' };
    } else if (req.query.type === 'fertilizer') {
      typeFilter = {
        $or: [
          { productType: 'fertilizer' },
          { productType: { $exists: false } },
          { productType: null },
        ],
      };
    }
    const filter = {
      ...(showAll ? {} : { isActive: true }),
      ...typeFilter,
    };

    const [products, settings] = await Promise.all([
      Fertilizer.find(filter).sort({ productType: 1, createdAt: 1 }).lean(),
      Setting.findOne({ key: 'global_settings' }).lean(),
    ]);

    return res.status(200).json({
      success: true,
      deliveryCharge: settings?.deliveryCharge ?? 40,
      products: products.map(serializeProduct),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Add a genuine customer review (Customer only, must have purchased product)
// @route   POST /api/store/products/:id/reviews
// @access  Private (role === 'user')
export const addProductReview = async (req, res, next) => {
  try {
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be an integer between 1 and 5.',
        detail: 'Rating must be an integer between 1 and 5.',
      });
    }
    if (!comment) {
      return res.status(400).json({
        success: false,
        message: 'Review comment is required.',
        detail: 'Review comment is required.',
      });
    }

    const product = await Fertilizer.findById(req.params.id);
    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
        detail: 'Product not found.',
      });
    }

    const hasPurchased = await Order.exists({
      user: req.user._id,
      deliveryStatus: { $ne: 'Cancelled' },
      'items.product': product._id,
    });

    if (!hasPurchased) {
      return res.status(403).json({
        success: false,
        message: 'Only verified buyers of this product can submit a review.',
        detail: 'Only verified buyers of this product can submit a review.',
      });
    }

    const alreadyReviewed = product.reviews.some((r) => r.user.equals(req.user._id));
    if (alreadyReviewed) {
      return res.status(409).json({
        success: false,
        message: 'You have already reviewed this product.',
        detail: 'You have already reviewed this product.',
      });
    }

    product.reviews.push({
      user: req.user._id,
      userName: req.user.firstName || req.user.name || req.user.username,
      rating,
      comment,
    });
    await product.save();

    return res.status(201).json({
      success: true,
      message: 'Thank you for your review!',
      product: serializeProduct(product),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Place a unified store order (Biogas Store or Fertilizer Store)
// @route   POST /api/store/orders
// @access  Private (role === 'user')
export const createOrder = async (req, res, next) => {
  try {
    const { items, deliveryAddress, contactPhone, paymentMethod, idempotencyKey } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your cart is empty.',
        detail: 'Your cart is empty.',
      });
    }

    const cleanAddress = String(deliveryAddress || '').trim();
    const cleanPhone = String(contactPhone || '').trim();
    if (!cleanAddress || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: 'Delivery address and contact phone are required.',
        detail: 'Delivery address and contact phone are required.',
      });
    }

    if (idempotencyKey) {
      const existing = await Order.findOne({
        user: req.user._id,
        idempotencyKey: String(idempotencyKey),
      }).lean();
      if (existing) {
        return res.status(200).json({
          success: true,
          message: 'Order already placed.',
          order: serializeOrder(existing),
        });
      }
    }

    const requestedMap = new Map();
    for (const rawItem of items) {
      const productId = String(rawItem.productId || rawItem.fertilizerId || '');
      const qty = Math.floor(Number(rawItem.quantity));
      if (!productId || !Number.isFinite(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: 'Invalid item or quantity in cart.',
          detail: 'Invalid item or quantity in cart.',
        });
      }
      requestedMap.set(productId, (requestedMap.get(productId) || 0) + qty);
    }

    const decremented = [];
    const orderItems = [];

    try {
      for (const [productId, qty] of requestedMap.entries()) {
        const updatedProduct = await Fertilizer.findOneAndUpdate(
          { _id: productId, isActive: true, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          { new: true },
        );

        if (!updatedProduct) {
          const found = await Fertilizer.findById(productId).lean();
          const msg = !found || !found.isActive
            ? 'One of the products in your cart is unavailable.'
            : `Insufficient stock for ${found.name}. Only ${found.stock} ${found.unit} left.`;
          throw Object.assign(new Error(msg), { statusCode: 400 });
        }

        decremented.push({ productId, qty });
        const lineTotal = +(updatedProduct.pricePerUnit * qty).toFixed(2);
        orderItems.push({
          product: updatedProduct._id,
          name: updatedProduct.name,
          productType: updatedProduct.productType || 'fertilizer',
          productCategory: updatedProduct.category || 'Organic Fertilizer',
          unit: updatedProduct.unit,
          pricePerUnit: updatedProduct.pricePerUnit,
          quantity: qty,
          lineTotal,
        });
      }
    } catch (stockErr) {
      await Promise.all(
        decremented.map((d) =>
          Fertilizer.findByIdAndUpdate(d.productId, { $inc: { stock: d.qty } }),
        ),
      );
      return res.status(stockErr.statusCode || 400).json({
        success: false,
        message: stockErr.message,
        detail: stockErr.message,
      });
    }

    const hasBiogas = orderItems.some((i) => i.productType === 'biogas');
    const hasFertilizer = orderItems.some((i) => i.productType === 'fertilizer');
    const orderCategory = hasBiogas && hasFertilizer
      ? 'Mixed'
      : hasBiogas
        ? 'Biogas'
        : 'Fertilizer';

    const settings = await Setting.findOne({ key: 'global_settings' }).lean();
    const deliveryCharge = orderCategory === 'Biogas' ? 0 : (settings?.deliveryCharge ?? 40);
    const subtotal = +orderItems.reduce((sum, i) => sum + i.lineTotal, 0).toFixed(2);
    const totalAmount = +(subtotal + deliveryCharge).toFixed(2);
    const chosenMethod = ['Cash on Delivery', 'UPI on Delivery'].includes(paymentMethod)
      ? paymentMethod
      : 'Cash on Delivery';

    const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
    const displayName = req.user.firstName || req.user.name;

    let order;
    try {
      order = await Order.create({
        orderId,
        user: req.user._id,
        customerName: displayName,
        customerUsername: req.user.username || '',
        customerPhone: req.user.phone || '',
        orderCategory,
        items: orderItems,
        subtotal,
        deliveryCharge,
        totalAmount,
        deliveryAddress: cleanAddress,
        contactPhone: cleanPhone,
        paymentMethod: chosenMethod,
        paymentStatus: 'Pending',
        deliveryStatus: 'Order Placed',
        timeline: buildOrderTimeline('Order Placed', [], 'Order placed by customer'),
        idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      });

      await User.findByIdAndUpdate(req.user._id, { $inc: { purchases: 1 } });
    } catch (orderErr) {
      await Promise.all(
        decremented.map((d) =>
          Fertilizer.findByIdAndUpdate(d.productId, { $inc: { stock: d.qty } }),
        ),
      );
      throw orderErr;
    }

    await Promise.all([
      createNotification({
        user: req.user._id,
        audience: 'user',
        title: `${orderCategory} Order Placed (#${orderId})`,
        message: `Your ${orderCategory.toLowerCase()} order #${orderId} for ₹${totalAmount} has been placed.`,
        type: 'order',
      }),
      createNotification({
        audience: 'admin',
        title: `New ${orderCategory} Order (#${orderId})`,
        message: `${displayName} ordered ${orderItems.map((i) => `${i.name} × ${i.quantity}`).join(', ')} (₹${totalAmount}).`,
        type: 'order',
      }),
    ]);

    return res.status(201).json({
      success: true,
      message: `Order #${orderId} placed successfully!`,
      order: serializeOrder(order),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get authenticated customer's unified orders
// @route   GET /api/store/orders
// @access  Private (role === 'user')
export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      orders: orders.map(serializeOrder),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Customer tracks their own order by Order ID
// @route   GET /api/store/orders/track/:orderId
// @access  Private (role === 'user')
export const trackMyOrder = async (req, res, next) => {
  try {
    const code = String(req.params.orderId || '').trim();
    const order = await Order.findOne({
      user: req.user._id,
      orderId: { $regex: `^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    }).lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order "${code}" was not found in your account.`,
        detail: `Order "${code}" was not found in your account.`,
      });
    }

    return res.status(200).json({
      success: true,
      order: serializeOrder(order),
    });
  } catch (error) {
    return next(error);
  }
};

const restoreOrderStock = async (order) => {
  const locked = await Order.findOneAndUpdate(
    { _id: order._id, stockRestored: false },
    { $set: { stockRestored: true } },
    { new: true },
  );
  if (!locked) return;

  await Promise.all(
    locked.items.map((item) =>
      Fertilizer.findByIdAndUpdate(item.product, { $inc: { stock: item.quantity } }),
    ),
  );
};

// @desc    Customer cancels an eligible order
// @route   PATCH /api/store/orders/:id/cancel
// @access  Private (role === 'user', owner only)
export const cancelMyOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
        detail: 'Order not found.',
      });
    }

    if (!['Order Placed', 'Order Confirmed'].includes(order.deliveryStatus)) {
      return res.status(400).json({
        success: false,
        message: `Orders in "${order.deliveryStatus}" status cannot be cancelled.`,
        detail: `Orders in "${order.deliveryStatus}" status cannot be cancelled.`,
      });
    }

    order.deliveryStatus = 'Cancelled';
    if (order.paymentStatus === 'Paid') {
      order.paymentStatus = 'Refunded';
    }
    await order.save();
    await restoreOrderStock(order);

    await Promise.all([
      createNotification({
        user: req.user._id,
        audience: 'user',
        title: `Order Cancelled (#${order.orderId})`,
        message: `Your order #${order.orderId} has been cancelled.`,
        type: 'order',
      }),
      createNotification({
        audience: 'admin',
        title: `Order Cancelled (#${order.orderId})`,
        message: `${order.customerName} cancelled order #${order.orderId}.`,
        type: 'order',
      }),
    ]);

    const refreshed = await Order.findById(order._id).lean();
    return res.status(200).json({
      success: true,
      message: `Order #${order.orderId} cancelled.`,
      order: serializeOrder(refreshed),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin creates a new Biogas or Fertilizer product
// @route   POST /api/admin/store/products
// @access  Private (Admin)
export const adminCreateProduct = async (req, res, next) => {
  try {
    const {
      name,
      productType,
      category,
      description,
      benefits,
      applications,
      unit,
      weightKg,
      pricePerUnit,
      stock,
      isActive,
    } = req.body;

    const cleanName = String(name || '').trim();
    const cleanDesc = String(description || '').trim();
    const price = Number(pricePerUnit);
    const qty = Number(stock ?? 0);

    if (!cleanName || !cleanDesc || !Number.isFinite(price) || price < 1 || !Number.isFinite(qty) || qty < 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid product name, description, positive price, and non-negative stock.',
        detail: 'Please provide valid product name, description, positive price, and non-negative stock.',
      });
    }

    const type = productType === 'biogas' ? 'biogas' : 'fertilizer';
    const slugBase = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;
    const parseList = (v) =>
      Array.isArray(v)
        ? v.map((s) => String(s).trim()).filter(Boolean)
        : String(v || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

    const imageUrl = req.file ? `/uploads/fertilizers/${req.file.filename}` : String(req.body.imageUrl || '').trim();
    const allowedUnits = ['kg', 'litre', 'cylinder', 'unit'];

    const product = await Fertilizer.create({
      name: cleanName,
      slug,
      productType: type,
      category: String(category || (type === 'biogas' ? 'Biogas Cylinder' : 'Organic Compost')).trim(),
      imageUrl,
      description: cleanDesc,
      benefits: parseList(benefits),
      applications: parseList(applications),
      unit: allowedUnits.includes(unit) ? unit : 'kg',
      weightKg: Number(weightKg) > 0 ? Number(weightKg) : 1,
      pricePerUnit: price,
      stock: qty,
      isActive: isActive !== 'false' && isActive !== false,
    });

    return res.status(201).json({
      success: true,
      message: 'Product added to EcoGas Store.',
      product: serializeProduct(product),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin updates product details, price, stock, image, or active status
// @route   PATCH /api/admin/store/products/:id
// @access  Private (Admin)
export const adminUpdateProduct = async (req, res, next) => {
  try {
    const product = await Fertilizer.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
        detail: 'Product not found.',
      });
    }

    const { name, productType, category, description, benefits, applications, unit, weightKg, pricePerUnit, stock, isActive } = req.body;
    const parseList = (v) =>
      Array.isArray(v)
        ? v.map((s) => String(s).trim()).filter(Boolean)
        : String(v || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

    if (name !== undefined && String(name).trim()) product.name = String(name).trim();
    if (productType === 'biogas' || productType === 'fertilizer') product.productType = productType;
    if (category !== undefined && String(category).trim()) product.category = String(category).trim();
    if (description !== undefined && String(description).trim()) product.description = String(description).trim();
    if (benefits !== undefined) product.benefits = parseList(benefits);
    if (applications !== undefined) product.applications = parseList(applications);
    if (['kg', 'litre', 'cylinder', 'unit'].includes(unit)) product.unit = unit;
    if (weightKg !== undefined && Number(weightKg) > 0) product.weightKg = Number(weightKg);
    if (pricePerUnit !== undefined) {
      const price = Number(pricePerUnit);
      if (!Number.isFinite(price) || price < 1) {
        return res.status(400).json({ success: false, message: 'Invalid price.', detail: 'Invalid price.' });
      }
      product.pricePerUnit = price;
    }
    if (stock !== undefined) {
      const qty = Number(stock);
      if (!Number.isFinite(qty) || qty < 0) {
        return res.status(400).json({ success: false, message: 'Stock cannot be negative.', detail: 'Stock cannot be negative.' });
      }
      product.stock = qty;
    }
    if (isActive !== undefined) {
      product.isActive = isActive === true || isActive === 'true';
    }
    if (req.file) {
      product.imageUrl = `/uploads/fertilizers/${req.file.filename}`;
    }

    await product.save();
    return res.status(200).json({
      success: true,
      message: 'Product updated.',
      product: serializeProduct(product),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin unified Orders list (All Orders, Biogas Purchases, Fertilizer Purchases)
// @route   GET /api/admin/orders
// @access  Private (Admin)
export const adminGetOrders = async (req, res, next) => {
  try {
    const category = String(req.query.category || 'All').trim();
    const status = String(req.query.status || 'All').trim();
    const paymentStatus = String(req.query.paymentStatus || 'All').trim();
    const search = String(req.query.search || '').trim();
    const sortBy = String(req.query.sortBy || 'newest').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const filter = {};
    if (category === 'Biogas') {
      filter.$or = [{ orderCategory: 'Biogas' }, { 'items.productType': 'biogas' }];
    } else if (category === 'Fertilizer') {
      filter.$or = [{ orderCategory: 'Fertilizer' }, { 'items.productType': 'fertilizer' }];
    }
    if (status && status !== 'All') {
      filter.deliveryStatus = status;
    }
    if (paymentStatus && paymentStatus !== 'All') {
      filter.paymentStatus = paymentStatus;
    }
    if (search) {
      const regex = { $regex: search, $options: 'i' };
      const searchCond = [
        { orderId: regex },
        { customerName: regex },
        { customerUsername: regex },
        { customerPhone: regex },
        { 'items.name': regex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const sortSpec =
      sortBy === 'oldest'
        ? { createdAt: 1 }
        : sortBy === 'amount_desc'
          ? { totalAmount: -1, createdAt: -1 }
          : sortBy === 'amount_asc'
            ? { totalAmount: 1, createdAt: -1 }
            : { createdAt: -1 };

    const [totalCount, orders] = await Promise.all([
      Order.countDocuments(filter),
      Order.find(filter)
        .populate('user', 'firstName name username phone')
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      orders: orders.map(serializeOrder),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin searches & tracks an order by Order ID
// @route   GET /api/admin/orders/track/:orderId
// @access  Private (Admin)
export const adminTrackOrder = async (req, res, next) => {
  try {
    const code = String(req.params.orderId || '').trim();
    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Please enter an Order ID to track.',
        detail: 'Please enter an Order ID to track.',
      });
    }

    const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const order = await Order.findOne({ orderId: { $regex: escaped, $options: 'i' } })
      .populate('user', 'firstName name username phone location')
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order "${code}" not found.`,
        detail: `Order "${code}" not found.`,
      });
    }

    return res.status(200).json({
      success: true,
      order: serializeOrder(order),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin updates order delivery/payment status & synchronizes 6-step timeline
// @route   PATCH /api/admin/orders/:id/status
// @access  Private (Admin)
export const adminUpdateOrderStatus = async (req, res, next) => {
  try {
    const { deliveryStatus, status, paymentStatus, adminNotes } = req.body;
    const nextStatus = deliveryStatus || status;

    if (nextStatus && !ORDER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order delivery status.',
        detail: 'Invalid order delivery status.',
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
        detail: 'Order not found.',
      });
    }

    if (nextStatus) {
      order.deliveryStatus = nextStatus;
      order.timeline = buildOrderTimeline(
        nextStatus,
        order.timeline,
        adminNotes ? String(adminNotes).trim() : '',
      );
    }

    if (paymentStatus && ['Pending', 'Paid', 'Refunded'].includes(paymentStatus)) {
      order.paymentStatus = paymentStatus;
    }
    if (nextStatus === 'Delivered' && order.paymentStatus === 'Pending') {
      order.paymentStatus = 'Paid';
    }
    if (adminNotes !== undefined) {
      order.adminNotes = String(adminNotes).trim();
    }

    await order.save();

    if (nextStatus === 'Cancelled') {
      await restoreOrderStock(order);
    }

    if (nextStatus) {
      await createNotification({
        user: order.user,
        audience: 'user',
        title: `Order ${nextStatus} (#${order.orderId})`,
        message: `Your ${order.orderCategory.toLowerCase()} order #${order.orderId} is now "${nextStatus}".`,
        type: 'order',
      });
    }

    const refreshed = await Order.findById(order._id)
      .populate('user', 'firstName name username phone')
      .lean();

    return res.status(200).json({
      success: true,
      message: `Order #${order.orderId} updated.`,
      order: serializeOrder(refreshed),
    });
  } catch (error) {
    return next(error);
  }
};
