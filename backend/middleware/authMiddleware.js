import { verifyToken } from '../utils/generateToken.js';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authorization token provided.',
      detail: 'Access denied. No authorization token provided.',
    });
  }

  try {
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User belonging to this token no longer exists.',
        detail: 'User belonging to this token no longer exists.',
      });
    }

    if (user.status === 'Suspended' || user.status === 'Deactivated') {
      const msg = `Your account is ${user.status.toLowerCase()}. Please contact support.`;
      return res.status(403).json({
        success: false,
        message: msg,
        detail: msg,
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    console.error('JWT Verification Error:', err.message);
    return res.status(401).json({
      success: false,
      message: 'Authentication token is invalid or expired. Please sign in again.',
      detail: 'Authentication token is invalid or expired. Please sign in again.',
    });
  }
};
