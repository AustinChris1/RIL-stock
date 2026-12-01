# RIL Stock: Mini Inventory & Order Management System

A full-stack app for viewing products, placing orders and managing inventory, built for the Renaissance Innovation Labs fullstack assessment.

- **Live demo:** https://ril-stock.vercel.app
- **Admin key (demo):** `rilstock-admin`
- **Docs on the site:** https://ril-stock.vercel.app/docs
- **API collection:** [`docs/RIL-Stock.postman_collection.json`](docs/RIL-Stock.postman_collection.json)

| Layer    | Tech                                                                  |
| -------- | --------------------------------------------------------------------- |
| Backend  | Node.js, Express 5, TypeScript                                        |
| Frontend | React 19, Vite, TypeScript, Motion (animations), Lucide (icons)       |
| Storage  | Local JSON files (`products.json`, `orders.json`); Vercel Blob when deployed |
| Tests    | Vitest + Supertest (45 tests), Postman collection with test scripts   |

---

## Setup

Requires **Node.js 20.11+**.

```bash
npm install          # installs server + client (npm workspaces)
npm run dev          # API on http://localhost:4000, UI on http://localhost:5173
```

Other scripts (run from the repo root):

| Command              | What it does                                                     |
| -------------------- | ---------------------------------------------------------------- |
| `npm test`           | Runs the backend test suite                                      |
| `npm run typecheck`  | Type-checks server and client                                    |
| `npm run build`      | Builds the client and compiles the server                        |
| `npm start`          | Runs the compiled server, which also serves the built UI on :4000 |
| `npm run seed:reset` | Resets local data to the seed catalogue and clears orders        |

Configuration (optional, see [`.env.example`](.env.example)):

| Variable                | Default            | Purpose                                                  |
| ----------------------- | ------------------ | -------------------------------------------------------- |
| `PORT`                  | `4000`             | API port                                                 |
| `ADMIN_API_KEY`         | `rilstock-admin`   | Key required in the `x-admin-key` header for admin routes |
| `DATA_DIR`              | `server/data`      | Where `products.json` and `orders.json` are stored       |
| `BLOB_READ_WRITE_TOKEN` | not set            | When set (on Vercel), data is stored in Vercel Blob      |

On first start, `server/data/products.json` is created from the seed catalogue and `orders.json` is created empty. Every change is written to these files, so data persists across server restarts.

---

## Approach

### Architecture

```
server/src/
├── routes/        URL -> controller mapping, admin guard per route
├── controllers/   HTTP only: validate input, call a service, send the response
├── validators/    Request validation (plain TypeScript, no library)
├── services/      Use cases: list/create/update products, place/complete orders
├── domain/        Pure business rules: pricing, stock checks, stock deduction (no I/O)
├── data/          Storage behind one DataStore interface (FileStore, BlobStore)
├── middleware/    Admin key check, central error handler
└── utils/         Money maths, ID generation, AppError, validation helpers
```

A request flows **route → controller → validator → service → domain rules → data store**. Each layer has one job, so the business rules in `domain/order.logic.ts` can be unit tested without HTTP or files, and the storage can be swapped (JSON files locally, Vercel Blob in production) without touching any business logic.

### Order lifecycle and inventory rules

1. **Placing an order** (`POST /api/orders`) creates it with status **`Pending`**.
   - Every product must exist (`422 UNKNOWN_PRODUCT`) and have enough stock (`409 INSUFFICIENT_STOCK`).
   - Repeated lines for the same product are merged before checking stock, so `[{A,2},{A,2}]` is checked as 4.
   - Prices come from the catalogue, never from the client. Any extra field such as `price` is rejected. The product name and unit price are copied onto the order, so later price edits never change an existing order.
2. **Completing an order** (`PATCH /api/orders/:id/status`, admin) deducts the stock.
   - Stock is re-checked at completion, because other orders may have used it since this one was placed.
   - Deduction is **all-or-nothing**: every line is checked before any product changes. If one line is short, nothing is deducted and the order stays `Pending`.
   - Completed orders are final (`409 INVALID_STATUS_TRANSITION`).
3. **Stock can never go negative.** This is enforced on order completion, on product updates (`quantity` must be ≥ 0) and on stock adjustments (`422 INVALID_STOCK_ADJUSTMENT`).

### Correct totals

Prices are stored as normal decimals (e.g. `22999.99`) so the JSON stays readable. All arithmetic, though, is done in whole kobo (`price × 100`), which avoids floating-point errors like `0.1 + 0.2 = 0.30000000000000004`. Prices are limited to 2 decimal places.

### Consistent data under concurrent requests

- **Local (FileStore):** every read-modify-write runs inside an async lock, so two requests can never interleave and oversell. Files are written atomically (write to a temp file, then rename), so a crash can't leave half-written JSON. If saving `orders.json` fails after `products.json` was saved, the products change is rolled back.
- **Deployed (BlobStore):** serverless instances share no memory, so a lock isn't enough. Products and orders live in one JSON document, and each write only succeeds if the document hasn't changed since it was read (an ETag check). If another request wrote first, the transaction re-reads and retries. A live test fires 4 simultaneous completions at a product with 2 units: exactly 2 succeed and stock ends at 0.
- **Keeping Blob usage low:** Blob's free tier limits operations per month, so each instance keeps the last JSON it saw in memory. Reads within 10 seconds cost no Blob operations, and a write is a single conditional `put` straight from that copy. Correctness doesn't depend on the cache: a stale write is rejected by the ETag check and retried on fresh data. A "not found" or "out of stock" answer based on cached data is re-checked against fresh data before it is returned.

### Error format

Every error has the same shape, with a stable `code` the frontend can rely on:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Insufficient stock: Wireless Mouse (requested 50, available 40)",
    "details": [{ "productId": "PRD-1A2B3C4D", "productName": "Wireless Mouse", "requested": 50, "available": 40 }]
  }
}
```

Validation errors list **every** invalid field at once (`details: [{ field, message }]`), so a form can highlight them all. Unexpected errors are logged and returned as a generic `500` without leaking internals.

### Frontend

The React app has three sections:

- **Shop:** product photos, search, sort and "in stock only" filtering, a cart drawer with quantity steppers (capped at available stock), and checkout.
- **My orders:** orders placed from this browser, plus lookup by order ID, with a status timeline and itemised receipt.
- **Admin:** unlocked with the admin key. It shows stock and revenue stats, a product table with quick restock buttons and add/edit forms (inline validation errors), and an orders list that can be expanded and completed.
- **Docs** (`/docs`): this README, rendered with a table of contents, plus a visual **How it works** page (`/docs/how-it-works`) with an interactive step-through of an order's life.

Product photos are from Wikimedia Commons under free licences, bundled in `client/public/products/` (see [image credits](docs/IMAGE_CREDITS.md)). Products added without a photo get a generated illustration instead.

---

## API documentation

Base URL: `http://localhost:4000` locally, or `https://ril-stock.vercel.app`.
Admin routes need the header `x-admin-key: <ADMIN_API_KEY>`.
Successful responses are wrapped as `{ "data": ... }`; lists also include `{ "meta": { "count": n } }`.

### Products

| Method  | Endpoint                   | Auth  | Description                                  |
| ------- | -------------------------- | ----- | -------------------------------------------- |
| `GET`   | `/api/products`            | –     | List products, with optional search/filter/sort |
| `GET`   | `/api/products/:id`        | –     | Get one product                              |
| `POST`  | `/api/products`            | Admin | Add a product                                |
| `PUT`   | `/api/products/:id`        | Admin | Update details and/or stock quantity         |
| `PATCH` | `/api/products/:id/stock`  | Admin | Restock or remove stock by a relative amount |

**Query parameters for `GET /api/products`:**

| Param      | Example      | Meaning                                                  |
| ---------- | ------------ | -------------------------------------------------------- |
| `search`   | `keyboard`   | Case-insensitive match on name or description            |
| `minPrice` | `1000`       | Price ≥ value                                            |
| `maxPrice` | `50000`      | Price ≤ value                                            |
| `inStock`  | `true`       | `true` = quantity > 0, `false` = out of stock            |
| `sort`     | `price_asc`  | `name_asc`, `name_desc`, `price_asc`, `price_desc`, `stock_asc`, `stock_desc` |

**`POST /api/products`**

```json
{ "name": "HDMI Cable", "description": "Braided 4K cable, 2m", "price": 3500, "quantity": 50, "imageUrl": "https://..." }
```

`name` is 2–100 characters and must be unique (case-insensitive, otherwise `409 DUPLICATE_PRODUCT`). `description` is required. `price` must be > 0 with at most 2 decimals. `quantity` must be a whole number ≥ 0. `imageUrl` is optional (an http/https URL, or a site path such as `/products/webcam.jpg`). Responds `201` with the product, including its generated `id` (e.g. `PRD-9F3A1C2B`).

**`PUT /api/products/:id`**: send any subset of the fields above, e.g. `{ "price": 3999.99, "quantity": 10 }`.

**`PATCH /api/products/:id/stock`**: `{ "adjustment": 10 }` to restock, `{ "adjustment": -3 }` to remove stock. Returns `422` if the result would go below zero.

### Orders

| Method  | Endpoint                  | Auth  | Description                               |
| ------- | ------------------------- | ----- | ----------------------------------------- |
| `POST`  | `/api/orders`             | –     | Place an order (status `Pending`)         |
| `GET`   | `/api/orders`             | –     | List orders, newest first (`?status=Pending` or `?status=Completed`) |
| `GET`   | `/api/orders/:id`         | –     | Get one order                             |
| `PATCH` | `/api/orders/:id/status`  | Admin | `{ "status": "Completed" }`: complete the order and deduct stock |

**`POST /api/orders`**

```json
{
  "customerName": "Ada Obi",
  "customerEmail": "ada@example.com",
  "items": [
    { "productId": "PRD-1A2B3C4D", "quantity": 2 },
    { "productId": "PRD-3C4D5E6F", "quantity": 1 }
  ]
}
```

Response `201`:

```json
{
  "data": {
    "id": "ORD-20261201-7C1E9A",
    "customerName": "Ada Obi",
    "customerEmail": "ada@example.com",
    "items": [
      { "productId": "PRD-1A2B3C4D", "productName": "Wireless Mouse", "unitPrice": 8500, "quantity": 2, "lineTotal": 17000 },
      { "productId": "PRD-3C4D5E6F", "productName": "USB-C Hub (5-in-1)", "unitPrice": 22999.99, "quantity": 1, "lineTotal": 22999.99 }
    ],
    "totalAmount": 39999.99,
    "status": "Pending",
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-01T10:00:00.000Z",
    "completedAt": null
  }
}
```

### Other

| Method | Endpoint            | Description                                     |
| ------ | ------------------- | ----------------------------------------------- |
| `GET`  | `/api/health`       | Health check                                    |
| `GET`  | `/api/admin/verify` | Returns `200` if the `x-admin-key` is valid (used by the admin login screen) |

### Status codes

| Code  | When                                                                 |
| ----- | -------------------------------------------------------------------- |
| `200` / `201` | Success / created                                            |
| `400` | Invalid body or query (`VALIDATION_ERROR`), malformed JSON (`INVALID_JSON`) |
| `401` | Missing or wrong admin key                                           |
| `404` | Product, order or route not found                                    |
| `409` | Insufficient stock, duplicate product name, order already completed  |
| `422` | Order references a product that doesn't exist; stock adjustment would go negative |

### Postman

Import [`docs/RIL-Stock.postman_collection.json`](docs/RIL-Stock.postman_collection.json). It contains all 20 requests with example bodies and **test scripts**. Run it with the Collection Runner to walk through the full flow: create a product → place an order → reject over-ordering → complete the order → confirm stock was deducted → reject completing twice. Change the `baseUrl` variable to `http://localhost:4000` to run it locally.

---

## Testing

```bash
npm test
```

45 automated tests:

- **Domain unit tests:** money maths, merging duplicate lines, totals, unknown products, insufficient stock, and all-or-nothing stock deduction.
- **API tests (Supertest):** every endpoint, including validation, auth, duplicates and malformed JSON. They also confirm that data **survives a server restart** (a fresh app instance reads the same files), that a failed completion leaves no partial changes, and that **5 concurrent completions for 3 units never oversell**.
- **Blob storage tests:** an in-memory fake of Vercel Blob with real ETag rules. They test retries when several serverless instances write at once, that cached reads cost no Blob operations, and that a stale "out of stock" answer is re-checked before rejecting.

Every test runs against its own temporary data folder, so tests never touch real data.

---

## Assumptions

- **Stock is deducted on completion, not when the order is placed**, as the brief says ("reduce product stock when an order is successfully completed"). Placing an order checks stock but doesn't reserve it, so stock is re-checked at completion. Reserving stock for pending orders would be a natural next step.
- **Orders have two statuses**, `Pending` and `Completed`, as specified. Completed is final. There is no cancellation flow.
- **No user accounts.** Admin actions are protected by a single shared key (`x-admin-key`), and customers identify themselves by name/email. The browser remembers the IDs of orders it placed, and any order can be looked up by its ID.
- **Products are not deleted**, so every order keeps a valid product reference. Orders also keep a copy of the product name and price in case the product changes later.
- **Currency is Nigerian Naira (₦)**, with up to 2 decimal places.
- **Deployed storage:** Vercel's serverless functions can't write to disk, so the live demo stores the same JSON (products + orders) in Vercel Blob, a free external store as the brief allows. Locally, data lives in plain JSON files.
- The demo admin key is published here on purpose so reviewers can try the admin features. In real use it would be a secret set with `ADMIN_API_KEY`.

---

## What I'd improve next

1. **Protect the order list.** `GET /api/orders` is public, as in the brief's example endpoints, which means anyone can see every customer's name and email. With accounts it would be admin-only, and customers would see only their own orders.
2. **Reserve stock when an order is placed.** Pending orders would hold their units (with an expiry), so completion could never fail for lack of stock and the shop would show truly available quantities.
3. **Cancellation and an audit trail.** A `Cancelled` status that returns reserved stock, plus a log of every stock movement (who, when, why), so any stock figure can be explained.
4. **Idempotent order placement.** An `Idempotency-Key` header, so a double click or network retry can't create the same order twice.
5. **Pagination** for product and order lists, once there's real data volume.
6. **A database when the data grows.** A single JSON document is rewritten on every change. That's fine at this scale, but SQLite or Postgres would give row-level updates, real transactions and indexes.
7. **Automation:** GitHub Actions running typecheck and tests on every push, ESLint, and end-to-end UI tests with Playwright.
8. **Image uploads** for admins instead of pasting a URL.

---

## Deployment (Vercel)

The repo is ready for Vercel: [`vercel.json`](vercel.json) builds the React app as static files, and [`api/index.js`](api/index.js) runs the same Express app as a serverless function.

1. Import the repository in Vercel (no extra settings needed; `vercel.json` covers them).
2. In **Storage**, create a **Blob** store (private) and connect it to the project. This sets `BLOB_READ_WRITE_TOKEN`, which switches the API to Blob storage automatically.
3. Optionally set `ADMIN_API_KEY`, then deploy.
