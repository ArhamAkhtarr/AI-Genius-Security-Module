# AI-Genius — JWT Authentication & RBAC Security Module

AI-Genius is a secure, stateless authentication and authorization subsystem built using **Node.js/Express** and **JSON Web Tokens (JWT)**. It features Role-Based Access Control (RBAC), secure dual-token lifecycle management (Access & Refresh tokens), and a beautiful glassmorphic demonstration client dashboard.

---

## Features Implemented

1. **Dual-Token Architecture**:
   - **Access Token**: Short-lived (15 minutes), containing `{ id, email, role }` in the payload, returned in JSON payload for client-side storage.
   - **Refresh Token**: Long-lived (7 days), stored in a secure `httpOnly`, `sameSite=strict`, and `secure` (production) cookie to prevent XSS-based token theft.

2. **Role-Based Access Control (RBAC)**:
   - Customized `protect` middleware that parses and validates JWT headers.
   - Customized `restrictTo(...roles)` authorization gatekeeper.
   - Restricts access to Mock AI models based on tier rules:
     - `GET /api/ai/free-model` — Accessible by all logged-in users.
     - `POST /api/ai/premium-model` — Accessible only by `Premium_User` and `Admin`.
     - `DELETE /api/ai/purge-cache` — Accessible only by `Admin`.

3. **Silent Token Refresh**:
   - Client-side fetch interceptor detects token expiration (`TOKEN_EXPIRED` 401 code).
   - In the background, it requests `POST /api/auth/refresh`, validates cookies against the backend's active refresh whitelist, issues a new Access Token, and retries the original request seamlessly.

4. **Premium Control Panel & Live Logger**:
   - A modern dark-mode control console served statically at `http://localhost:5000`.
   - Real-time terminal request monitor printing HTTP traffic and token lifecycle logs.
   - An token expiry simulator to demo silent refreshes.

---

## Seed Accounts (Quick Presets)

The database automatically hashes credentials at startup. You can log in using these accounts:

| User Role | Email Address | Password | Access Rights |
|---|---|---|---|
| **Admin** | `admin@ai-genius.com` | `AdminPass123!` | Free Model, Premium Model, Purge Cache |
| **Premium User** | `premium@ai-genius.com` | `PremiumPass123!` | Free Model, Premium Model |
| **Free User** | `free@ai-genius.com` | `FreePass123!` | Free Model only |

---

## Project Structure

```text
AI-Genius/
├── public/                     # Client demonstration dashboard
│   ├── index.html              # Sleek dark-mode dashboard
│   ├── css/style.css           # Glassmorphic CSS definitions
│   └── js/app.js               # Token lifecycle and silent refresh loop
├── src/                        # Node.js Express API Backend
│   ├── config/db.js            # Mock DB preloaded with users & token whitelist
│   ├── controllers/
│   │   ├── authController.js   # Auth endpoints logic (login, silent refresh, logout)
│   │   └── aiController.js     # Mock AI endpoints logic (free, premium, purge)
│   ├── middleware/
│   │   ├── authMiddleware.js   # JWT verification and RBAC restrictions
│   │   └── errorMiddleware.js  # Global centralized JSON error mapper
│   ├── routes/
│   │   ├── authRoutes.js       # Auth endpoint routes
│   │   └── aiRoutes.js         # AI model routes
│   ├── utils/token.js          # JWT sign and verify helpers
│   ├── app.js                  # App middlewares configuration
│   └── server.js               # Startup and DB seeding script
├── .env.example                # Config key templates
├── .env                        # Local variables (auto-loaded)
└── ai-genius.postman_collection.json # Postman integration tests
```

---

## Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Configure Variables**:
   Copy `.env.example` to `.env` and fill in secrets if desired (defaults are pre-configured in `.env.example`).
3. **Start the API Server**:
   ```bash
   npm start
   ```
   *For hot-reloading development server:*
   ```bash
   npm run dev
   ```
4. **Access the Console**:
   Open [http://localhost:5000](http://localhost:5000) in your web browser.

---

## Verification (Postman)
Import `ai-genius.postman_collection.json` directly into Postman to run integrated collections validating the auth flow, RBAC access gates, and refresh tokens.
