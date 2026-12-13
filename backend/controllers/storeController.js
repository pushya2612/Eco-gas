import Fertilizer from '../models/Fertilizer.js';
import FertilizerOrder, { FERTILIZER_ORDER_STATUSES } from '../models/FertilizerOrder.js';
import Setting from '../models/Setting.js';
import User from '../models/User.js';
import { createNotification } from './notificationController.js';

const INITIAL_FERTILIZERS = [
  {
    name: 'Organic Compost',
    slug: 'organic-compost',
    description: 'Nutrient-rich aerobically cured compost derived from sorted vegetable and plant bio-waste.',
    benefits: ['Improves soil aeration and water retention', 'Adds slow-release macro & micronutrients', '100% chemical-free'],
    applications: ['Home kitchen gardens', 'Potted plants & lawns', 'Organic vegetable farming'],
    unit: 'kg',
    pricePerUnit: 35,
    stock: 250,
    isActive: true,
  },
  {
    name: 'Liquid Organic Fertilizer',
    slug: 'liquid-organic-fertilizer',
    description: 'Concentrated bio-extracted liquid nutrient tonic for rapid foliar and root-zone absorption.',
    benefits: ['Fast nutrient uptake for flowering & fruiting', 'Boosts beneficial soil microbes', 'Easy drip-irrigation mixing'],
    applications: ['Drip fertigation', 'Foliar spray on crops', 'Hydroponic & terrace gardens'],
    unit: 'litre',
    pricePerUnit: 95,
    stock: 140,
    isActive: true,
  },
  {
    name: 'Vermicompost',
    slug: 'vermicompost',
    description: 'Fine earthworm-processed organic humus rich in natural growth hormones and humic acids.',
    benefits: ['Enhances seed germination', 'Balances soil pH naturally', 'Suppresses root pathogens'],
    applications: ['Seedbeds & nurseries', 'Fruit orchards', 'Indoor & balcony plants'],
    unit: 'kg',
    pricePerUnit: 45,
    stock: 200,
    isActive: true,
  },
  {
    name: 'Digested Bio-Slurry Manure',
    slug: 'digested-bio-slurry-manure',
    description: 'Stabilized anaerobic digester co-product packed with readily available nitrogen and organic carbon.',
    benefits: ['High organic nitrogen & phosphorus', 'Odour-free stabilized bio-solids', 'Replaces synthetic urea'],
    applications: ['Paddy & cereal crops', 'Sugarcane & banana fields', 'Soil conditioning'],
    unit: 'kg',
    pricePerUnit: 30,
    stock: 300,
    isActive: true,
  },
  {
    name: 'Enriched Organic Manure',
    slug: 'enriched-organic-manure',
    description: 'Bio-digested manure fortified with rock phosphate, neem cake, and beneficial microbial consortia.',
    benefits: ['Long-lasting soil fertility', 'Natural pest deterrence from neem cake', 'Higher crop yield resilience'],
    applications: ['Commercial horticulture', 'Plantation crops', 'High-yield organic farms'],
    unit: 'kg',
    pricePerUnit: 55,
    stock: 180,
    isActive: true,
  },
];

export const ensureInitialFertilizers = async () => {
  const count = await Fertilizer.countDocuments();
  if (count === 0) {
    await Fertilizer.insertMany(INITIAL_FERTILIZERS);
    console.log('[Seed] Seeded 5 initial EcoGas Organic Store fertilizer products.');
  }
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
    imageUrl: p.imageUrl || '',
    description: p.description,
    benefits: p.benefits || [],
    applications: p.applications || [],
    unit: p.unit,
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

const serializeOrder = (o) => ({
  id: o._id.toString(),
  orderId: o.orderId,
  userId: o.user?._id ? o.user._id.toString() : o.user?.toString?.() || '',
  userName: o.userName,
  userPhone: o.userPhone || o.user?.phone || '',
  items: o.items,
  subtotal: o.subtotal,
  deliveryCharge: o.deliveryCharge,
  totalAmount: o.totalAmount,
  deliveryAddress: o.deliveryAddress,
  contactPhone: o.contactPhone,
  paymentMethod: o.paymentMethod,
  paymentStatus: o.paymentStatus,
  status: o.status,
  adminNotes: o.adminNotes || '',
  createdAt: o.createdAt,
});

// @desc    Get fertilizer catalog
// @route   GET /api/store/products
// @access  Private
export const getProducts = async (req, res, next) => {
  try {
    const showAll = req.query.all === 'true' && req.user?.role === 'admin';
    const filter = showAll ? {} : { isActive: true };
    const [products, settings] = await Promise.all([
      Fertilizer.find(filter).sort({ createdAt: 1 }).lean(),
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

// @desc    Add a genuine customer review (User only, must have purchased product)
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

    const hasPurchased = await FertilizerOrder.exists({
      user: req.user._id,
      status: { $ne: 'Cancelled' },
      'items.fertilizer': product._id,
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

// @desc    Place a fertilizer store order with atomic stock checks
// @route   POST /api/store/orders
// @access  Private (role === 'user')
export const createFertilizerOrder = async (req, res, next) => {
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
      const existing = await FertilizerOrder.findOne({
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

    // Aggregate quantities per product ID to avoid duplicate line loopholes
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
          fertilizer: updatedProduct._id,
          name: updatedProduct.name,
          unit: updatedProduct.unit,
          pricePerUnit: updatedProduct.pricePerUnit,
          quantity: qty,
          lineTotal,
        });
      }
    } catch (stockErr) {
      // Roll back already decremented items if a later item failed stock check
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

    const settings = await Setting.findOne({ key: 'global_settings' }).lean();
    const deliveryCharge = settings?.deliveryCharge ?? 40;
    const subtotal = +orderItems.reduce((sum, i) => sum + i.lineTotal, 0).toFixed(2);
    const totalAmount = +(subtotal + deliveryCharge).toFixed(2);
    const chosenMethod = ['Cash on Delivery', 'UPI on Delivery', 'EcoGas Wallet'].includes(paymentMethod)
      ? paymentMethod
      : 'Cash on Delivery';

    let paymentStatus = 'Pending';
    let walletDeducted = false;

    if (chosenMethod === 'EcoGas Wallet') {
      const debited = await User.findOneAndUpdate(
        { _id: req.user._id, walletBalance: { $gte: totalAmount } },
        { $inc: { walletBalance: -totalAmount } },
        { new: true },
      );
      if (!debited) {
        await Promise.all(
          decremented.map((d) =>
            Fertilizer.findByIdAndUpdate(d.productId, { $inc: { stock: d.qty } }),
          ),
        );
        return res.status(400).json({
          success: false,
          message: 'Insufficient EcoGas Wallet balance for this order.',
          detail: 'Insufficient EcoGas Wallet balance for this order.',
        });
      }
      debited.walletBalance = +debited.walletBalance.toFixed(2);
      await debited.save();
      walletDeducted = true;
      paymentStatus = 'Paid';
    }

    const orderId = `FRT-${Math.floor(100000 + Math.random() * 900000)}`;
    const displayName = req.user.firstName || req.user.name;

    let order;
    try {
      order = await FertilizerOrder.create({
        orderId,
        user: req.user._id,
        userName: displayName,
        userPhone: req.user.phone || '',
        items: orderItems,
        subtotal,
        deliveryCharge,
        totalAmount,
        deliveryAddress: cleanAddress,
        contactPhone: cleanPhone,
        paymentMethod: chosenMethod,
        paymentStatus,
        status: 'Pending',
        idempotencyKey: idempotencyKey ? String(idempotencyKey) : undefined,
      });
    } catch (orderErr) {
      await Promise.all(
        decremented.map((d) =>
          Fertilizer.findByIdAndUpdate(d.productId, { $inc: { stock: d.qty } }),
        ),
      );
      if (walletDeducted) {
        await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: totalAmount } });
      }
      throw orderErr;
    }

    await Promise.all([
      createNotification({
        user: req.user._id,
        audience: 'user',
        title: 'Fertilizer Order Placed',
        message: `Order #${orderId} for ₹${totalAmount} has been placed and is awaiting Admin confirmation.`,
        type: 'order',
      }),
      createNotification({
        audience: 'admin',
        title: 'New Fertilizer Store Order',
        message: `${displayName} placed Order #${orderId} (₹${totalAmount}).`,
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

// @desc    Get authenticated user's fertilizer orders
// @route   GET /api/store/orders
// @access  Private
export const getMyFertilizerOrders = async (req, res, next) => {
  try {
    const orders = await FertilizerOrder.find({ user: req.user._id })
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

const restoreOrderStockAndRefund = async (order) => {
  const locked = await FertilizerOrder.findOneAndUpdate(
    { _id: order._id, stockRestored: false },
    { $set: { stockRestored: true } },
    { new: true },
  );
  if (!locked) return;

  await Promise.all(
    locked.items.map((item) =>
      Fertilizer.findByIdAndUpdate(item.fertilizer, { $inc: { stock: item.quantity } }),
    ),
  );

  if (locked.paymentMethod === 'EcoGas Wallet' && locked.paymentStatus === 'Paid') {
    await User.findByIdAndUpdate(locked.user, { $inc: { walletBalance: locked.totalAmount } });
    locked.paymentStatus = 'Refunded';
    await locked.save();
  }
};

// @desc    User cancels an eligible fertilizer order
// @route   PATCH /api/store/orders/:id/cancel
// @access  Private (owner only)
export const cancelFertilizerOrder = async (req, res, next) => {
  try {
    const order = await FertilizerOrder.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
        detail: 'Order not found.',
      });
    }

    if (!['Pending', 'Confirmed'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: `Orders in "${order.status}" status cannot be cancelled.`,
        detail: `Orders in "${order.status}" status cannot be cancelled.`,
      });
    }

    order.status = 'Cancelled';
    await order.save();
    await restoreOrderStockAndRefund(order);

    await Promise.all([
      createNotification({
        user: req.user._id,
        audience: 'user',
        title: 'Fertilizer Order Cancelled',
        message: `Order #${order.orderId} has been cancelled.`,
        type: 'order',
      }),
      createNotification({
        audience: 'admin',
        title: 'Fertilizer Order Cancelled by User',
        message: `${order.userName} cancelled Order #${order.orderId}.`,
        type: 'order',
      }),
    ]);

    const refreshed = await FertilizerOrder.findById(order._id).lean();
    return res.status(200).json({
      success: true,
      message: `Order #${order.orderId} cancelled.`,
      order: serializeOrder(refreshed),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin creates a new fertilizer product
// @route   POST /api/admin/store/products
// @access  Private (Admin)
export const adminCreateProduct = async (req, res, next) => {
  try {
    const { name, description, benefits, applications, unit, pricePerUnit, stock, isActive } = req.body;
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

    const product = await Fertilizer.create({
      name: cleanName,
      slug,
      imageUrl,
      description: cleanDesc,
      benefits: parseList(benefits),
      applications: parseList(applications),
      unit: unit === 'litre' ? 'litre' : 'kg',
      pricePerUnit: price,
      stock: qty,
      isActive: isActive !== 'false' && isActive !== false,
    });

    return res.status(201).json({
      success: true,
      message: 'Product added to EcoGas Organic Store.',
      product: serializeProduct(product),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin updates fertilizer product details, price, stock, image, or active status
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

    const { name, description, benefits, applications, unit, pricePerUnit, stock, isActive } = req.body;
    const parseList = (v) =>
      Array.isArray(v)
        ? v.map((s) => String(s).trim()).filter(Boolean)
        : String(v || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

    if (name !== undefined && String(name).trim()) product.name = String(name).trim();
    if (description !== undefined && String(description).trim()) product.description = String(description).trim();
    if (benefits !== undefined) product.benefits = parseList(benefits);
    if (applications !== undefined) product.applications = parseList(applications);
    if (unit === 'kg' || unit === 'litre') product.unit = unit;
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

// @desc    Admin lists all fertilizer store orders
// @route   GET /api/admin/store/orders
// @access  Private (Admin)
export const adminGetOrders = async (req, res, next) => {
  try {
    const orders = await FertilizerOrder.find()
      .populate('user', 'firstName name username phone')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    return res.status(200).json({
      success: true,
      orders: orders.map(serializeOrder),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Admin updates fertilizer order status
// @route   PATCH /api/admin/store/orders/:id/status
// @access  Private (Admin)
export const adminUpdateOrderStatus = async (req, res, next) => {
  try {
    const { status, adminNotes, paymentStatus } = req.body;
    if (!FERTILIZER_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status.',
        detail: 'Invalid order status.',
      });
    }

    const order = await FertilizerOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
        detail: 'Order not found.',
      });
    }

    order.status = status;
    if (adminNotes !== undefined) order.adminNotes = String(adminNotes).trim();
    if (paymentStatus && ['Pending', 'Paid', 'Refunded'].includes(paymentStatus)) {
      order.paymentStatus = paymentStatus;
    }
    if (status === 'Delivered' && order.paymentStatus === 'Pending') {
      order.paymentStatus = 'Paid';
    }
    await order.save();

    if (status === 'Cancelled') {
      await restoreOrderStockAndRefund(order);
    }

    await createNotification({
      user: order.user,
      audience: 'user',
      title: `Fertilizer Order ${status}`,
      message: `Your EcoGas Organic Store order #${order.orderId} status is now "${status}".`,
      type: 'order',
    });

    const refreshed = await FertilizerOrder.findById(order._id)
      .populate('user', 'firstName name username phone')
      .lean();

    return res.status(200).json({
      success: true,
      message: `Order #${order.orderId} updated to ${status}.`,
      order: serializeOrder(refreshed),
    });
  } catch (error) {
    return next(error);
  }
};
