const bcrypt = require('bcryptjs');
const {
  findUserByEmail,
  addRefreshToken,
  isRefreshTokenActive,
  removeRefreshToken,
  findUserById
} = require('../config/db');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} = require('../utils/token');

// Cookie options helper
const getCookieOptions = () => {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production', // true in production (requires HTTPS)
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in milliseconds
  };
};

/**
 * POST /api/auth/login
 * Verify user credentials. Returns short-lived access token, sets long-lived refresh token in cookie.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    // 1. Check if email and password are provided
    if (!email || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide email and password.'
      });
    }

    // 2. Find user
    const user = findUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid email or password.'
      });
    }

    // 3. Verify password
    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid email or password.'
      });
    }

    // 4. Generate tokens
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    // 5. Store Refresh Token in whitelist
    addRefreshToken(refreshToken);

    // 6. Set Refresh Token in secure cookie
    res.cookie('refreshToken', refreshToken, getCookieOptions());

    // 7. Send Response with access token and user metadata
    res.status(200).json({
      status: 'success',
      message: 'Login successful.',
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/refresh
 * Silent Refresh endpoint. Verifies refresh token in secure cookie, generates a new access token.
 */
async function refresh(req, res, next) {
  try {
    // 1. Get token from cookies or body/headers as fallback (helps testing if cookie support isn't ready in client)
    let refreshToken = req.cookies.refreshToken;
    
    if (!refreshToken && req.body.refreshToken) {
      refreshToken = req.body.refreshToken;
    }

    if (!refreshToken) {
      return res.status(401).json({
        status: 'fail',
        message: 'Refresh token is missing. Please log in.'
      });
    }

    // 2. Check if token is active in the whitelist
    if (!isRefreshTokenActive(refreshToken)) {
      return res.status(403).json({
        status: 'fail',
        message: 'Refresh token is inactive or revoked. Please log in again.'
      });
    }

    // 3. Verify Refresh Token signature
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      // If token is expired or invalid, remove from whitelist
      removeRefreshToken(refreshToken);
      res.clearCookie('refreshToken', getCookieOptions());
      return res.status(403).json({
        status: 'fail',
        message: 'Invalid or expired refresh token. Please log in again.'
      });
    }

    // 4. Verify user still exists
    const user = findUserById(decoded.id);
    if (!user) {
      removeRefreshToken(refreshToken);
      res.clearCookie('refreshToken', getCookieOptions());
      return res.status(403).json({
        status: 'fail',
        message: 'The user belonging to this token no longer exists.'
      });
    }

    // 5. Generate new access token
    const newAccessToken = signAccessToken(user);

    res.status(200).json({
      status: 'success',
      accessToken: newAccessToken
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 * Log user out. Revokes refresh token and clears cookie.
 */
async function logout(req, res, next) {
  try {
    let refreshToken = req.cookies.refreshToken;
    if (!refreshToken && req.body.refreshToken) {
      refreshToken = req.body.refreshToken;
    }

    if (refreshToken) {
      // Revoke from database/whitelist
      removeRefreshToken(refreshToken);
    }

    // Clear client-side cookie
    res.clearCookie('refreshToken', getCookieOptions());

    res.status(200).json({
      status: 'success',
      message: 'Logged out successfully.'
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/me
 * Helper to fetch currently logged-in user profile (requires protection middleware)
 */
async function getMe(req, res, next) {
  res.status(200).json({
    status: 'success',
    user: req.user
  });
}

module.exports = {
  login,
  refresh,
  logout,
  getMe
};
