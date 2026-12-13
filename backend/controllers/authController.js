import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { generateToken } from '../utils/generateToken.js';

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;
const PHONE_REGEX = /^\+?\d{10,15}$/;

export const normalizePhone = (phone) =>
  String(phone || '')
    .trim()
    .replace(/[\s\-()]/g, '');

export const normalizeUsername = (username) =>
  String(username || '')
    .trim()
    .toLowerCase();

export const sanitizeUser = (user) => ({
  id: user._id.toString(),
  firstName: user.firstName || user.name || '',
  name: user.firstName || user.name || '',
  username: user.username,
  phone: user.phone,
  role: user.role,
  organization: user.organization || 'EcoGas Household',
  location: user.location || 'Coimbatore, Tamil Nadu',
  status: user.status || 'Active',
  wasteAdded: user.wasteAdded ?? 0,
  verifiedWasteKg: user.verifiedWasteKg ?? 0,
  biogasGenerated: +(user.biogasGenerated ?? 0).toFixed(1),
  points: user.points ?? 0,
  reservedPoints: user.reservedPoints ?? 0,
  totalPointsEarned: user.totalPointsEarned ?? 0,
  totalPointsRedeemed: user.totalPointsRedeemed ?? 0,
  pendingWithdrawalAmount: +(user.pendingWithdrawalAmount ?? 0).toFixed(2),
  totalPaidAmount: +(user.totalPaidAmount ?? 0).toFixed(2),
  purchases: user.purchases ?? 0,
});

// Ensure the default admin account exists in MongoDB without creating duplicates
export const ensureAdminAccount = async () => {
  await User.syncIndexes();

  const firstName = (process.env.ADMIN_FIRST_NAME || 'EcoGas Admin').trim();
  const username = normalizeUsername(process.env.ADMIN_USERNAME);
  const phone = normalizePhone(process.env.ADMIN_PHONE);

  if (!username || !phone) {
    console.warn('[Seed] ADMIN_USERNAME and ADMIN_PHONE must be configured; skipping admin bootstrap.');
    return;
  }

  const existingAdmin = await User.findOne({
    $or: [{ username }, { phone }],
  }).select('+password');

  if (existingAdmin) {
    if (existingAdmin.role === 'admin') {
      console.log(`[Seed] Admin account "${existingAdmin.username}" already exists.`);
      return;
    }

    const bootstrapPassword = process.env.ADMIN_PASSWORD;
    if (!bootstrapPassword) {
      console.warn('[Seed] ADMIN_PASSWORD is not set; refusing to promote an existing account.');
      return;
    }
    if (!(await existingAdmin.matchPassword(bootstrapPassword))) {
      console.warn('[Seed] Configured admin identifiers matched an account, but the password did not; refusing role promotion.');
      return;
    }

    existingAdmin.role = 'admin';
    await existingAdmin.save();
    console.log(`[Seed] Promoted configured admin account "${existingAdmin.username}".`);
    return;
  }

  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    console.warn('[Seed] ADMIN_PASSWORD is not set in environment; skipping admin account creation.');
    return;
  }

  await User.create({
    firstName,
    name: firstName,
    username,
    phone,
    password,
    role: 'admin',
    organization: 'EcoGas Central Hub',
    location: 'Coimbatore, Tamil Nadu',
    status: 'Active',
  });

  console.log(`[Seed] Created initial admin account "${username}".`);
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res, next) => {
  try {
    const { firstName, username, phone, password, confirmPassword } = req.body;

    const cleanFirstName = String(firstName || '').trim();
    const cleanUsername = normalizeUsername(username);
    const cleanPhone = normalizePhone(phone);

    if (!cleanFirstName || !cleanUsername || !cleanPhone || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'All fields (first name, username, phone number, password, confirm password) are required.',
        detail: 'All fields (first name, username, phone number, password, confirm password) are required.',
      });
    }

    if (!USERNAME_REGEX.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3-30 characters using only letters, numbers, underscores, dots, or hyphens.',
        detail: 'Username must be 3-30 characters using only letters, numbers, underscores, dots, or hyphens.',
      });
    }

    if (!PHONE_REGEX.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid phone number (10-15 digits).',
        detail: 'Please enter a valid phone number (10-15 digits).',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
        detail: 'Password must be at least 6 characters long.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password and confirm password do not match.',
        detail: 'Password and confirm password do not match.',
      });
    }

    const [usernameExists, phoneExists] = await Promise.all([
      User.findOne({ username: cleanUsername }),
      User.findOne({ phone: cleanPhone }),
    ]);

    if (usernameExists) {
      return res.status(409).json({
        success: false,
        message: 'Username is already taken.',
        detail: 'Username is already taken.',
      });
    }

    if (phoneExists) {
      return res.status(409).json({
        success: false,
        message: 'Phone number is already registered.',
        detail: 'Phone number is already registered.',
      });
    }

    // Normal registrations always receive role "user" regardless of any input
    const user = await User.create({
      firstName: cleanFirstName,
      name: cleanFirstName,
      username: cleanUsername,
      phone: cleanPhone,
      password,
      role: 'user',
      organization: 'EcoGas Household',
      location: 'Coimbatore, Tamil Nadu',
    });

    await Notification.create({
      user: user._id,
      title: 'Welcome to EcoGas!',
      message: 'Your EcoGas account has been created. Start contributing bio-waste or booking clean bio-CNG.',
      type: 'account',
    });

    return res.status(201).json({
      success: true,
      message: 'Account created successfully! Please sign in.',
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Authenticate user via username or phone number & password
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res, next) => {
  try {
    const { identifier, usernameOrPhone, username, phone, password } = req.body;
    const rawIdentifier = identifier ?? usernameOrPhone ?? username ?? phone;

    if (!rawIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide username or phone number and password.',
        detail: 'Please provide username or phone number and password.',
      });
    }

    const cleanUsername = normalizeUsername(rawIdentifier);
    const cleanPhone = normalizePhone(rawIdentifier);

    const user = await User.findOne({
      $or: [{ username: cleanUsername }, { phone: cleanPhone }],
    }).select('+password');

    if (!user || !user.password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/phone number or password.',
        detail: 'Invalid username/phone number or password.',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/phone number or password.',
        detail: 'Invalid username/phone number or password.',
      });
    }

    if (user.status === 'Suspended' || user.status === 'Deactivated') {
      const msg = `Your account has been ${user.status.toLowerCase()}. Please contact support.`;
      return res.status(403).json({
        success: false,
        message: msg,
        detail: msg,
      });
    }

    const token = generateToken({
      id: user._id.toString(),
      username: user.username,
      role: user.role,
    });

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Get current authenticated user profile
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Update authenticated user profile (non-privilege fields only)
// @route   PATCH /api/auth/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    const { firstName, organization, location } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
        detail: 'User not found.',
      });
    }

    if (firstName && String(firstName).trim()) {
      user.firstName = String(firstName).trim();
      user.name = user.firstName;
    }
    if (organization && String(organization).trim()) {
      user.organization = String(organization).trim();
    }
    if (location && String(location).trim()) {
      user.location = String(location).trim();
    }

    await user.save();

    return res.status(200).json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    return next(error);
  }
};

// @desc    Log out user
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'User logged out successfully.',
  });
};
