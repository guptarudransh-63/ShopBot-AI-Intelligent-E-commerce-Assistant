# ShopBot AI — Intelligent E-commerce Assistant & Sales Platform

A complete, production-structured full-stack e-commerce platform combining a modern React storefront, two-phase inventory reservations, idempotent order confirmation, an AI shopping assistant powered by **Gemini function calling** (with deterministic database-grounded fallback), **Socket.IO real-time human support handoff**, and an **Admin Operations Console**.

> **Demo Payment Notice:** Checkout uses a clearly labelled **Mock Demo Payment Provider** (`mock_card`, `mock_upi`, `mock_cod`). No real financial transactions are processed.

---

## ✨ Key Features

- **Customer Storefront (`React 18` + `Tailwind CSS`):** Hero AI launcher, featured/trending/deals sections, category browsing, live search, price/category/stock filters, pagination, product gallery, ratings & verified-purchase reviews, dark/light theme toggle.
- **Shopping Cart & 2-Phase Checkout:** Server-calculated subtotals, coupon codes (`WELCOME10`, `SAVE500`, `FESTIVE15`), 18% GST & shipping rules, **inventory reservations** with countdown TTL to prevent overselling, automatic expired-reservation sweeping, and **idempotent order confirmation**.
- **AI Shopping Assistant (`@google/generative-ai` + Deterministic Fallback):**
  - 10 real backend tool functions (never hallucinates prices, stock, or order IDs):
    1. `search_products`
    2. `get_product_details`
    3. `check_inventory`
    4. `recommend_products`
    5. `compare_products`
    6. `add_to_cart`
    7. `get_cart_summary`
    8. `get_order_status`
    9. `create_support_ticket`
    10. `request_human_support`
  - Automatically runs in **Deterministic Fallback Mode** when `GEMINI_API_KEY` is omitted or unreachable, clearly distinguishing fallback mode from live Gemini mode.
- **Real-Time Human Customer Support (`Socket.IO`):** JWT-authenticated handshake, strict room authorization, online/offline presence, typing indicators, live conversation queue, claim/assign workflow, AI-to-human handoff (AI stops replying once transferred), conversation closure, and support tickets.
- **Admin Operations Console (`Recharts`):** Revenue & orders KPI cards, sales trend area chart, order status bar chart, low-stock inventory alerts, best-selling products, full product CRUD with validated image uploads, order lifecycle & refund review, customer management, coupon CRUD, and active inventory reservation monitoring.
- **Role-Based Access Control (RBAC):** `customer`, `agent`, and `admin` roles strictly enforced in Express middleware and Socket.IO handlers.

---

## 🏗 Project Structure

```text
├── backend/
│   ├── ai/            # Gemini function calling + deterministic fallback + 10 tools
│   ├── config/        # Environment & MongoDB connection (with replica set detection)
│   ├── controllers/   # Express HTTP controllers
│   ├── middleware/    # JWT auth, RBAC, Zod validation, Multer upload, rate limiter
│   ├── models/        # 13 Mongoose schemas (User, Product, Category, Cart, DraftOrder,
│   │                  #   InventoryReservation, Order, Review, Conversation, Message,
│   │                  #   SupportTicket, Coupon, AuditLog)
│   ├── routes/        # REST API route definitions
│   ├── scripts/       # Idempotent seed script & studio SVG artwork generator
│   ├── services/      # Core business logic separated from HTTP handlers
│   ├── socket/        # Authenticated Socket.IO real-time support server
│   ├── tests/         # Jest + Supertest + mongodb-memory-server test suite
│   └── utils/         # Errors, JWT, Zod schemas, audit logger, helpers
├── frontend/
│   ├── public/products/  # 32 studio-grade product SVG images
│   └── src/
│       ├── api/       # Axios client with JWT interceptor
│       ├── components/# Navbar, Footer, ProductCard, FloatingChatWidget, ProtectedRoute
│       ├── context/   # Theme, Auth, Cart, Socket, Chat providers
│       ├── hooks/     # Custom React hooks
│       ├── layouts/   # MainLayout & AdminLayout
│       ├── pages/     # Storefront, Account, Assistant, Admin & Support Console pages
│       ├── routes/    # React Router v6 route definitions
│       ├── tests/     # Vitest + React Testing Library test suite
│       └── utils/     # Formatting & idempotency helpers
├── postman/           # Importable Postman API collection
└── .env.example       # Environment variable reference
```

---

## 🔐 Demo Accounts (Created by Seed Script)

| Role | Email | Password |
|---|---|---|
| **Customer** | `customer@shopbot.ai` | `Password@123` |
| **Support Agent** | `agent@shopbot.ai` | `Password@123` |
| **Admin** | `admin@shopbot.ai` | `Password@123` |

Active demo coupons: `WELCOME10` (10% off ≥ ₹999), `SAVE500` (₹500 off ≥ ₹4,999), `FESTIVE15` (15% off ≥ ₹10,000).

---

## 🚀 Installation & Local Setup

### Prerequisites
- Node.js `>= 18` (tested on `v26.8.1`)
- MongoDB `>= 6` (local `mongod` or MongoDB Atlas)

### 1. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Edit `backend/.env` to set a strong `JWT_SECRET` and optionally your `GEMINI_API_KEY`.

> **MongoDB Transactions Requirement:**
> Multi-document ACID transactions (`session.withTransaction`) require MongoDB running as a **replica set** (e.g., MongoDB Atlas or local `mongod --replSet rs0`). When connected to a standalone local `mongod`, ShopBot AI automatically detects it and uses **atomic conditional `findOneAndUpdate` guards + manual rollback compensation + unique `idempotencyKey` constraints** to preserve consistency without crashing.

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Seed Database (Repeatable / Idempotent)

```bash
cd backend
npm run seed
```

### 4. Start Development Servers

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend && npm run dev
```

---

## 🧪 Automated Testing

```bash
# Backend: Jest + Supertest + mongodb-memory-server
cd backend && npm test

# Frontend: Vitest + React Testing Library
cd frontend && npm test

# Production Frontend Build
cd frontend && npm run build
```

---

## 🚢 Deployment Notes

1. **Database:** Provision MongoDB Atlas (replica set enabled by default for full ACID transactions).
2. **Backend:** Deploy `backend/` to Render / Railway / Fly.io / Cloud Run with environment variables `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (≥ 24 chars), `CLIENT_URL` (your deployed frontend origin), and optional `GEMINI_API_KEY`.
3. **Frontend:** Deploy `frontend/dist` (built with `npm run build`) to Vercel / Netlify / Cloudflare Pages with `VITE_API_URL` and `VITE_SOCKET_URL` pointing to the deployed backend.
4. **File Uploads:** Replace local `uploads/` disk storage with S3/GCS/Cloudinary when running multiple stateless backend replicas.
5. **API Testing:** Import `postman/ShopBot_AI.postman_collection.json` into Postman.
