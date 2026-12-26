# ShopKart — Full-Stack Fashion E-Commerce with Order & Inventory Automation

ShopKart is a modern, responsive full-stack fashion storefront built for **Women, Men, and Kids** with a focus on **reliable backend business automation**: server-side price and stock validation, safe inventory decrements, duplicate-order prevention, automated low-stock alerts with auto-resolution, single-restock cancellation handling, in-app notifications, and an auditable Automation Activity log.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router v6, plain modular CSS (`client/src/css/`), Context API (Auth, Cart, Wishlist, Toast), Recharts
- **Backend:** Node.js, Express, REST API, Mongoose
- **Database:** MongoDB (supports multi-document transactions on replica sets/Atlas and atomic conditional updates on standalone MongoDB)
- **Authentication:** `bcryptjs` password hashing, JWT tokens, server-side role checks (`requireAuth`, `requireAdmin`)
- **Testing:** Node.js built-in test runner (`node --test`) + Vite production build check

---

## Visual Design System

Built exclusively with the ShopKart editorial palette (no pink or purple):

| Token | Color | Usage |
| :--- | :--- | :--- |
| Deep Navy | `#14283F` | Primary actions, hero, footer, admin sidebar |
| Teal | `#087F78` | Secondary CTAs, badges, sales chart bars, accents |
| Warm Ivory | `#F7F5EF` | Storefront canvas, subtle highlights |
| Charcoal | `#252B33` | Primary body copy |
| White / Gray Borders | `#FFFFFF`, `#DDE3EA` | Cards, forms, tables |

---

## Architecture Overview

```text
shopkart/
├── package.json                    # Root convenience scripts
├── scripts/dev.js                  # Runs server and client together
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── config/                 # Env validation & MongoDB tx detection
│   │   ├── models/                 # User, Product, Order, Notification, InventoryAlert, AutomationLog
│   │   ├── middleware/             # JWT auth, requireAdmin, validation, error handler
│   │   ├── services/
│   │   │   ├── orderService.js     # Validation, pricing, idempotency, safe decrement, single restock
│   │   │   ├── automationService.js# Low-stock alerts, dedupe/resolve, notifications, activity logs
│   │   │   └── salesService.js     # Admin KPIs & non-cancelled revenue aggregation
│   │   ├── routes/                 # auth, products, account (cart/wishlist), orders, notifications, admin
│   │   └── scripts/                # seedData.js (33 products), seed.js, seedAdmin.js
│   └── tests/automation.test.js    # Automated tests for automation & security logic
└── client/
    ├── .env.example
    ├── src/
    │   ├── css/                    # Plain modular CSS design system
    │   ├── context/                # AuthContext, CartContext, WishlistContext, ToastContext
    │   ├── components/             # Navbar, Footer, ProductCard, SafeImage, StatusBadge, AdminLayout, etc.
    │   ├── pages/                  # Home, Products, ProductDetail, Cart, Wishlist, Checkout, Orders, Notifications, Auth
    │   ├── pages/admin/            # Overview, Products, Orders, Inventory & Alerts, Automation Activity
    │   ├── services/api.js         # Fetch API client using VITE_API_URL
    │   └── utils/format.js         # INR formatting, delivery fee calc, SVG image fallback
    └── tests/smoke.test.mjs        # Frontend helper & palette smoke tests
```

---

## Key Features

### Customer Storefront
- Responsive storefront with editorial hero, category tiles (**Women, Men, Kids only**), featured items, and best sellers.
- Search by product name/color/material, filter by category and price range, sort by price or rating.
- Product detail pages with size selection, live stock status, and quantity capped at available inventory.
- Persistent guest cart and wishlist via `localStorage`; automatically merges and syncs with MongoDB on login.
- Checkout with Name, Phone, Delivery Address, and **Cash on Delivery / clearly labeled Demo Payment** (no real payment gateway).
- Delivery fee rule: **Free at ₹1,000 or above; ₹50 below ₹1,000**.
- Order confirmation, order history with status history timeline, customer cancellation (for `Pending`/`Processing`), and in-app notifications.
- Automatic branded SVG fallback (`SafeImage.jsx`) so broken image links never appear.

### Admin Dashboard (Server-Enforced RBAC)
- **Overview:** Total orders, non-cancelled revenue, active product count, low-stock count, daily revenue bar chart (Recharts), recent orders, active low-stock alerts.
- **Products:** Create, edit, and deactivate/reactivate products.
- **Orders:** Filter and update order status (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`).
- **Inventory & Alerts:** Low-stock alert history (`active` / `resolved`) and inline stock editor sorted lowest-first.
- **Automation Activity:** Searchable, filterable audit log showing timestamp, event type, related order/product, summary, and outcome (`success`, `warning`, `skipped`, `failed`).

---

## Business Automation Workflow (Core Portfolio Feature)

Every automation rule lives inside reusable backend services (`server/src/services/`), never duplicated in route handlers:

1. **Order Validation & Authoritative Pricing** (`orderService.js`)
   - Re-fetches all products from MongoDB; ignores any client-submitted prices, totals, or roles.
   - Computes subtotal, delivery fee (`₹0` if `>= ₹1,000`, else `₹50`), and total server-side.
2. **Overselling & Duplicate Submission Protection**
   - Uses a unique sparse `idempotencyKey` on `Order` to return the existing order if a checkout request is retried or double-clicked (`ORDER_DUPLICATE_PREVENTED`).
   - Uses MongoDB **multi-document transactions** when connected to a replica set or MongoDB Atlas.
   - On standalone MongoDB, falls back to atomic conditional updates (`findOneAndUpdate({ _id, active: true, stock: { $gte: qty } }, { $inc: { stock: -qty } })`) with compensating rollback if any item fails.
3. **Deduplicated Low-Stock Alerts with Auto-Resolution** (`automationService.js`)
   - Threshold defaults to `5` (`LOW_STOCK_THRESHOLD`).
   - When stock drops to `<= 5`: creates **one** active `InventoryAlert` (guarded by a unique partial index `{ product: 1, status: 1 }` where `status: 'active'`) and creates an admin in-app notification.
   - Further drops update `currentStock` on the existing active alert instead of duplicating it.
   - Replenishing stock above `5` (via admin edit or cancelled-order restock) automatically marks the alert `resolved`.
4. **In-App Notifications**
   - Customer order confirmation (`ORDER_CONFIRMED`) and admin new-order alert (`NEW_ORDER_ADMIN`) on order creation.
   - Customer status update notification (`ORDER_STATUS_UPDATED` / `ORDER_CANCELLED`) whenever order status changes.
   - No fake email or AI calls: the optional SMTP hook (`ENABLE_EMAIL_NOTIFICATIONS`) is disabled by default and transparently logs `EMAIL_HOOK_SKIPPED`.
5. **Exactly-Once Cancellation Restocking**
   - Atomically flips `stockRestored: false → true` with `status: { $ne: 'Cancelled' }`.
   - Repeated or concurrent cancel calls log `STOCK_RESTORE_SKIPPED_DUPLICATE` and never restore stock twice.

---

## Setup Instructions

### Prerequisites
- Node.js **18+** (tested on Node 24)
- MongoDB running locally **or** a free MongoDB Atlas cluster

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy both example files (never commit real `.env` files):

```bash
# PowerShell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Update `server/.env`:
- `MONGODB_URI`: Your local MongoDB URI (`mongodb://127.0.0.1:27017/shopkart`) or MongoDB Atlas `mongodb+srv://...` string.
- `JWT_SECRET`: A strong random string.
- `SEED_ADMIN_EMAIL` & `SEED_ADMIN_PASSWORD` (at least 8 chars): Development-only admin account credentials.

#### Note on MongoDB Transactions & Replica Sets
- **MongoDB Atlas (Recommended):** Replica set is enabled by default — ShopKart auto-detects it via `{ hello: 1 }` and runs real multi-document ACID transactions.
- **Local Standalone MongoDB:** Works out of the box using atomic conditional stock updates + compensating rollback (`USE_TRANSACTIONS=auto`).
- **Local Replica Set (Optional):** Start `mongod --replSet rs0`, run `rs.initiate()` in `mongosh`, and connect with `mongodb://127.0.0.1:27017/shopkart?replicaSet=rs0`.

### 3. Seed the Database
Seeds **33 realistic fashion products** (11 Women, 11 Men, 11 Kids) — including **Teal Handloom Linen Kurta (`SK-W-001`) with `stock: 6`** to demonstrate the low-stock alert flow immediately:

```bash
npm run seed
npm run seed:admin
```

### 4. Start the Application
Run both server (`http://localhost:5000`) and client (`http://localhost:5173`):

```bash
npm run dev
```

Or run them in separate terminals:
```bash
npm run dev:server
npm run dev:client
```

---

## Environment Variables

### `server/.env`
| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `PORT` | Express API port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/shopkart` |
| `USE_TRANSACTIONS` | `auto`, `true`, or `false` | `auto` |
| `JWT_SECRET` | Secret for signing JWTs | Required in production |
| `JWT_EXPIRES_IN` | Token expiry window | `7d` |
| `CLIENT_URL` | Allowed CORS frontend origin(s) | `http://localhost:5173` |
| `LOW_STOCK_THRESHOLD` | Alert trigger threshold (`<= N`) | `5` |
| `FREE_DELIVERY_THRESHOLD` | Free shipping subtotal cutoff | `1000` |
| `DELIVERY_FEE` | Delivery fee below threshold | `50` |
| `SEED_ADMIN_NAME` / `EMAIL` / `PASSWORD` | Dev-only admin seed credentials | — |
| `ENABLE_EMAIL_NOTIFICATIONS` | Optional email hook (disabled by default) | `false` |

### `client/.env`
| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `VITE_API_URL` | Express API base URL | `http://localhost:5000/api` |

---

## API Routes Reference

| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server health & transaction mode |
| `POST` | `/api/auth/register` | Public | Register customer (`role` forced to `customer`) |
| `POST` | `/api/auth/login` | Public | Login and receive JWT |
| `GET` | `/api/auth/me` | Auth | Current user profile |
| `GET` | `/api/products` | Public | List products (search, category, min/max price, sort) |
| `GET` | `/api/products/:idOrSlug` | Public | Product details + related products |
| `GET/PUT` | `/api/account/cart` | Auth | Fetch or sync persisted user cart |
| `GET/PUT` | `/api/account/wishlist` | Auth | Fetch or sync persisted user wishlist |
| `POST` | `/api/orders` | Auth | Place order (server-validated, idempotent, automated) |
| `GET` | `/api/orders/mine` | Auth | Logged-in customer's order history |
| `GET` | `/api/orders/:id` | Auth | Order detail (owner or admin) |
| `POST` | `/api/orders/:id/cancel` | Auth | Cancel own `Pending`/`Processing` order (restocks once) |
| `GET` | `/api/notifications` | Auth | In-app notifications & unread count |
| `PATCH` | `/api/notifications/read-all` | Auth | Mark all notifications read |
| `GET` | `/api/admin/overview` | Admin | KPIs, sales chart data, recent orders |
| `GET/POST` | `/api/admin/products` | Admin | List or create products |
| `PATCH/DELETE` | `/api/admin/products/:id` | Admin | Edit or deactivate product |
| `PATCH` | `/api/admin/products/:id/stock` | Admin | Edit stock & sync/resolve low-stock alert |
| `GET` | `/api/admin/orders` | Admin | List all orders (status filter) |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Update status, notify customer, restock once on cancel |
| `GET` | `/api/admin/alerts` | Admin | List active & resolved low-stock alerts |
| `GET` | `/api/admin/automation-logs` | Admin | Filterable Automation Activity log & summary |

---

## Testing & Build Commands

```bash
# Run both backend and frontend automated tests
npm test

# Run individually
npm run test:server
npm run test:client

# Build frontend for production
npm run build
```

---

## Step-by-Step Portfolio Demo Flow

1. Start MongoDB, seed products (`npm run seed`) and admin (`npm run seed:admin`), and launch `npm run dev`.
2. Open the storefront at `http://localhost:5173`.
3. Register or log in as a customer.
4. Search for **Teal Handloom Linen Kurta** (seeded with **stock: 6**, price **₹1,299**).
5. Add 1 unit to cart → verify cart toast and **Free Delivery** (`₹1,299 >= ₹1,000`).
6. Complete Checkout using **Cash on Delivery** or **Demo UPI**.
7. Check Customer **Notifications** (order confirmation) and **My Orders** (`Pending`).
8. Log in as Admin and open:
   - **Dashboard Overview:** Order count, non-cancelled revenue, sales chart, and **1 active low-stock alert**.
   - **Inventory & Alerts:** Confirm `Teal Handloom Linen Kurta` is now at **5 units** with an **Active Alert**.
   - **Automation Activity:** Show `ORDER_VALIDATED`, `ORDER_CREATED`, `STOCK_DECREMENTED (6 → 5)`, `LOW_STOCK_ALERT_CREATED`, `NOTIFICATION_CUSTOMER_CREATED`, `NOTIFICATION_ADMIN_CREATED`, and `EMAIL_HOOK_SKIPPED`.
9. Update order status from `Pending` → `Shipped` and show the new customer notification.
10. Cancel the order (or restock above 5) → verify stock returns to **6** and the low-stock alert automatically switches to **Resolved**.

---

## Known Limitations

- **No real payment gateway:** Checkout intentionally uses Cash on Delivery or clearly labeled Demo Payment.
- **In-app notifications only:** Email delivery is an opt-in disabled stub (`ENABLE_EMAIL_NOTIFICATIONS=false`) with no SMTP package installed so the demo never fakes sent emails.
- **Image hosting:** Product thumbnails use Unsplash CDN URLs with an automatic local SVG fallback (`SafeImage.jsx`) if offline or blocked.
- **Single-node local MongoDB:** Real multi-document transactions require a replica set or MongoDB Atlas; standalone local MongoDB uses atomic conditional updates with compensating rollback.
- **Single-store demo scope:** No coupon engine, multi-warehouse routing, or external shipping carrier integration.

---

## Short Portfolio Description

> **ShopKart** is a full-stack fashion e-commerce web application built with React (Vite), Node.js, Express, and MongoDB. Beyond a responsive Women, Men, and Kids storefront and role-protected admin dashboard, its centerpiece is an auditable order and inventory automation engine: server-side pricing validation, idempotent checkout, transaction-safe stock decrements, deduplicated low-stock alerts that auto-resolve on restock, single-restock cancellation handling, in-app notifications, and an Admin Automation Activity log—all backed by automated unit tests.

---

## 60-Second Demo Script

- **0:00–0:10:** "Hi, I'm demonstrating **ShopKart**, a full-stack MERN fashion storefront with an automated order and inventory workflow. It uses React, plain CSS, Express, MongoDB, and JWT role-based auth."
- **0:10–0:25:** "I'll search for our **Teal Handloom Linen Kurta**—it's priced at ₹1,299 and currently has **6 units** in stock. I'll add one to my cart—notice free delivery activates above ₹1,000—and place a Cash on Delivery order."
- **0:25–0:40:** "Behind the scenes, reusable backend services validate prices on the server, guard against duplicate submissions with an idempotency key, decrement stock safely from **6 to 5**, trigger a deduplicated low-stock alert, create customer and admin in-app notifications, and record every step."
- **0:40–0:52:** "Switching to the protected **Admin Dashboard**, here is the live KPI overview, sales chart, the active low-stock alert, and the **Automation Activity** page showing the full event trail."
- **0:52–1:00:** "If I update the order to **Shipped**, the customer gets an instant notification. And if it's cancelled—even twice—stock is restored back to **6** exactly once, automatically resolving the alert."
#   S h o p k a r t  
 #   S h o p k a r t  
 