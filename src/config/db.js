const bcrypt = require('bcryptjs');

// Mock in-memory database
const users = [
  {
    id: '1',
    email: 'admin@ai-genius.com',
    password: 'AdminPass123!', // Will be hashed on startup
    role: 'Admin'
  },
  {
    id: '2',
    email: 'premium@ai-genius.com',
    password: 'PremiumPass123!', // Will be hashed on startup
    role: 'Premium_User'
  },
  {
    id: '3',
    email: 'free@ai-genius.com',
    password: 'FreePass123!', // Will be hashed on startup
    role: 'Free_User'
  }
];

// Active refresh tokens whitelist for token rotation / revocation
const activeRefreshTokens = new Set();

/**
 * Seed passwords by hashing them with bcrypt.
 * Runs once during server initialization.
 */
async function seedDatabase() {
  console.log('Seeding mock database...');
  for (const user of users) {
    if (!user.password.startsWith('$2a$') && !user.password.startsWith('$2b$')) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(user.password, salt);
      console.log(`Seeded user: ${user.email} (${user.role})`);
    }
  }
  console.log('Mock database seeding completed.');
}

/**
 * Find user by email
 * @param {string} email 
 * @returns {object|null}
 */
function findUserByEmail(email) {
  return users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

/**
 * Find user by ID
 * @param {string} id 
 * @returns {object|null}
 */
function findUserById(id) {
  return users.find(u => u.id === id) || null;
}

/**
 * Add refresh token to whitelist
 * @param {string} token 
 */
function addRefreshToken(token) {
  activeRefreshTokens.add(token);
}

/**
 * Check if refresh token is in whitelist
 * @param {string} token 
 * @returns {boolean}
 */
function isRefreshTokenActive(token) {
  return activeRefreshTokens.has(token);
}

/**
 * Remove refresh token from whitelist (e.g. on logout/revocation)
 * @param {string} token 
 * @returns {boolean}
 */
function removeRefreshToken(token) {
  return activeRefreshTokens.delete(token);
}

module.exports = {
  users, // raw user access if needed (for debug)
  seedDatabase,
  findUserByEmail,
  findUserById,
  addRefreshToken,
  isRefreshTokenActive,
  removeRefreshToken
};
