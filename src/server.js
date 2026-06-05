// Load environment variables before doing anything else
require('dotenv').config();

const app = require('./app');
const { seedDatabase } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Seed database with pre-hashed users
    await seedDatabase();

    // Start Express server
    const server = app.listen(PORT, () => {
      console.log(`=========================================`);
      console.log(`  AI-Genius API server running on port: ${PORT}`);
      console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`  Client Dashboard: http://localhost:${PORT}`);
      console.log(`=========================================`);
    });

    // Handle system shutdowns or unhandled rejections gracefully
    process.on('unhandledRejection', (err) => {
      console.error('UNHANDLED REJECTION! Shutting down server...');
      console.error(err.name, err.message);
      server.close(() => {
        process.exit(1);
      });
    });

    process.on('SIGTERM', () => {
      console.log('SIGTERM received. Shutting down server gracefully...');
      server.close(() => {
        console.log('Process terminated.');
      });
    });

  } catch (error) {
    console.error('Fatal error during startup:', error);
    process.exit(1);
  }
}

startServer();
