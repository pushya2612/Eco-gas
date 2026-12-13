export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before checking roles.',
        detail: 'Authentication required before checking roles.',
      });
    }

    const userRole = (req.user.role || '').toLowerCase();
    const allowedRoles = roles.map((r) => r.toLowerCase());

    if (!allowedRoles.includes(userRole)) {
      const msg = `Access forbidden: Role '${req.user.role}' is not authorized to access this resource.`;
      return res.status(403).json({
        success: false,
        message: msg,
        detail: msg,
      });
    }

    return next();
  };
};

export const requireAdmin = authorizeRoles('admin');
export const requireUser = authorizeRoles('user');
