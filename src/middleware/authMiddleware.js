const { verifyAccessToken } = require('../utils/token');
const { findUserById } = require('../config/db');

/**
 * Protect middleware: Ensures the user is authenticated via Bearer token in the Authorization header.
 */
async function protect(req, res, next) {
  try {
    let token;

    // 1. Check if Authorization header exists and starts with "Bearer"
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        status: 'fail',
        message: 'You are not logged in. Please log in to gain access.'
      });
    }

    // 2. Verify the token signature and expiration
    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
          status: 'fail',
          code: 'TOKEN_EXPIRED',
          message: 'Your access token has expired. Please refresh your token.'
        });
      }
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid access token. Please login again.'
      });
    }

    // 3. Verify user still exists in database (in case user was deleted)
    const currentUser = findUserById(decoded.id);
    if (!currentUser) {
      return res.status(401).json({
        status: 'fail',
        message: 'The user belonging to this token no longer exists.'
      });
    }

    // 4. Attach user payload (id, email, role) to the request object
    req.user = {
      id: currentUser.id,
      email: currentUser.email,
      role: currentUser.role
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Authorization factory middleware: Restricts access to specific roles.
 * @param {...string} roles - Allowed roles (e.g. 'Admin', 'Premium_User', 'Free_User')
 */
function restrictTo(...roles) {
  return (req, res, next) => {
    // req.user is populated by protect middleware
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'fail',
        message: 'You do not have permission to perform this action.'
      });
    }
    next();
  };
}

module.exports = {
  protect,
  restrictTo
};
