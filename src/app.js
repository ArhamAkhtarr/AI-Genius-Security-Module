const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/aiRoutes');
const { errorHandler, notFoundHandler } = require('./middleware/errorMiddleware');

const app = express();

// 1. Enable Cross-Origin Resource Sharing (CORS) with credentials support
app.use(cors({
  origin: true, // Allow all origins in dev, or specify frontend origin
  credentials: true
}));

// 2. Request body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 3. Cookie parsing (essential for Reading HttpOnly Refresh Token Cookie)
app.use(cookieParser());

// 4. Serve the client-side demonstration dashboard
app.use(express.static('public'));

// 5. API Routes
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);

// 6. Handle unhandled routes (404)
app.use(notFoundHandler);

// 7. Centralized global error handling
app.use(errorHandler);

module.exports = app;
