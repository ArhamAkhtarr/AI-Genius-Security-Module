const jwt = require('jsonwebtoken');

/**
 * Generate a short-lived access token
 * @param {object} user - User object containing id, email, and role
 * @returns {string} Signed JWT
 */
function signAccessToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m'
  });
}

/**
 * Generate a long-lived refresh token
 * @param {object} user - User object containing id
 * @returns {string} Signed JWT
 */
function signRefreshToken(user) {
  const payload = {
    id: user.id
  };

  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  });
}

/**
 * Verify access token
 * @param {string} token 
 * @returns {object} Decoded payload
 */
function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

/**
 * Verify refresh token
 * @param {string} token 
 * @returns {object} Decoded payload
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
};
