# Bloodline — Blood Management System

Bloodline is a MERN application for submitting blood requests, reviewing them, and managing blood inventory. Members track their own requests while administrators manage approvals, stock levels, and an auditable movement history.

## Deployment

- **Live application:** [Bloodline](https://blood-management-system-rho.vercel.app/)
- **API health check:** [Bloodline API](https://bloodline-api-4b4f.onrender.com/api/health)

## Application preview

![Member Dashboard](docs/screenshots/member-dashboard.png)

![Administrator Dashboard](client/src/assets/landing/admin-dashboard-demo.png)

![Blood Inventory Management](client/src/assets/landing/blood-inventory-demo.png)

## Why Bloodline

Requests, stock balances, and status updates are difficult to coordinate when they live in separate manual records. Bloodline brings those workflows into one role-aware application: members submit and track requests; administrators review them and record stock changes. This is a software workflow project, not a clinically validated system.

## Features

| Members | Administrators |
| --- | --- |
| Register, sign in, manage name and phone | View operational dashboard and request summaries |
| Create blood requests and track status | Approve or reject pending requests; fulfill approved requests |
| Filter and inspect personal request history; cancel eligible requests | View and filter requests; manage account activation |
| Read personal notifications and mark them as read | Restock eight blood groups, set minimum thresholds, and inspect stock movements |

Both roles use a responsive application layout with protected routes and a notification center. Inventory routes and data are restricted to administrators.

## Technology

| Layer | Implemented tools |
| --- | --- |
| Client | React 19, Vite 8, React Router 7, Axios, CSS Modules, Bootstrap, React Icons, React Toastify |
| API | Node.js, Express 5, Mongoose 9, Zod 4 |
| Data | MongoDB |
| Authentication and security | JWT bearer tokens, bcryptjs, Helmet, CORS, express-rate-limit |
| Tests | Vitest, React Testing Library, Supertest, mongodb-memory-server |

## Architecture

```mermaid
flowchart LR
    Browser[React client] -->|Axios /api/v1| API[Express API]
    API --> Auth[JWT authentication and role checks]
    Auth --> Validation[Zod request validation]
    Validation --> Controllers[Auth, request, stock, user, notification controllers]
    Controllers --> Models[Mongoose models]
    Models --> DB[(MongoDB)]
    Controllers -->|request and stock events| Notifications[(Notifications)]
```

### Blood request lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: Member submits
    PENDING --> APPROVED: Admin approves
    PENDING --> REJECTED: Admin rejects with reason
    PENDING --> CANCELLED: Owner cancels
    APPROVED --> FULFILLED: Admin fulfills if stock is sufficient
    APPROVED --> CANCELLED: Owner cancels
    REJECTED --> [*]
    FULFILLED --> [*]
    CANCELLED --> [*]
```

Approval changes request status without deducting stock. Fulfillment deducts units and writes a stock movement within a MongoDB transaction.

## Repository layout

```text
client/
  src/components/    Shared UI and route guards
  src/context/       Authentication state
  src/layouts/       Public auth and protected app layouts
  src/pages/         Member and administrator pages
  src/services/      Axios client and API services
server/
  controllers/       API behavior
  middleware/        Authentication, authorization, validation, errors
  models/            Mongoose schemas
  routes/            /api/v1 route definitions
  scripts/           Administrator and stock initialization
  tests/             API, model, and security tests
  validators/        Zod request schemas
```

## Run locally

**Prerequisites:** Node.js and npm compatible with the package versions above, plus MongoDB running as a replica set. MongoDB transactions used by restocking and fulfillment require a replica set, including for local development.

From the repository root:

```bash
npm install --prefix server
npm install --prefix client
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit both `.env` files with your local values. Start MongoDB as a replica set and set `MONGO_URI` to its connection string. For a local MongoDB installation, create a data directory, run `mongod --replSet rs0 --dbpath <data-directory>`, then run `mongosh --eval 'rs.initiate()'` in another terminal. Use the resulting replica-set name in `MONGO_URI`. Initialize stock and an administrator:

```bash
npm --prefix server run seed:stock
npm --prefix server run seed:admin
```

In separate terminals, start the API and client:

```bash
npm --prefix server run dev
npm --prefix client run dev
```

The example configuration serves the client at `http://localhost:5173` and the API at `http://localhost:5000`; the frontend API base is `http://localhost:5000/api/v1`. The stock seed creates any missing blood-group records at zero units with a minimum threshold of five; it does not overwrite existing records. The admin seed requires the four `ADMIN_*` values and refuses to replace an existing member account.

### Environment variables

Copy the tracked example files, then use local values. Do not commit `.env` files or real credentials.

| File | Variable | Purpose / safe example |
| --- | --- | --- |
| `server/.env` | `PORT` | API port, e.g. `5000` |
| | `MONGO_URI` | Replica-set connection string, e.g. `mongodb://127.0.0.1:27017/bloodline?replicaSet=rs0` |
| | `JWT_SECRET` | Long random local secret, e.g. `replace-with-a-long-random-secret` |
| | `JWT_ACCESS_EXPIRES_IN` | Access-token lifetime, e.g. `1h` |
| | `CLIENT_URL` | Allowed browser origin, e.g. `http://localhost:5173` |
| | `NODE_ENV` | Optional runtime mode: `development`, `production`, or `test` |
| | `ADMIN_NAME` | Bootstrap administrator name, e.g. `System Admin` |
| | `ADMIN_EMAIL` | Bootstrap email, e.g. `admin@example.invalid` |
| | `ADMIN_PASSWORD` | Strong, unique bootstrap password; replace the example value |
| | `ADMIN_PHONE` | Bootstrap phone, e.g. `+10000000000` |
| `client/.env` | `VITE_API_URL` | API base, e.g. `http://localhost:5000/api/v1` |

`MONGO_URI` and `JWT_SECRET` are required at API startup. `ADMIN_*` values are needed for `seed:admin`. Production requires `CLIENT_URL`.

## API access

All paths below are relative to `/api/v1`. Protected endpoints use `Authorization: Bearer <accessToken>`; backend role checks are authoritative.

| Group | Main endpoints | Access |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Register/login public; `/me` authenticated. Registration creates `user` accounts only. |
| Requests | `POST /requests`, `GET /requests/my`, `PATCH /requests/:requestId/cancel` | Members; `/my` returns the authenticated member's requests. |
| Request review | `GET /requests`, `PATCH /requests/:requestId/approve`, `PATCH /requests/:requestId/reject`, `PATCH /requests/:requestId/fulfill` | Administrators only. |
| Stock | `GET /stocks`, `GET /stocks/movements`, `PATCH /stocks/:bloodGroup/restock`, `PATCH /stocks/:bloodGroup/minimum-units` | Administrators only. Encode `+` in URL path segments, e.g. `O%2B`. |
| Users | `PATCH /users/me`, `GET /users`, `PATCH /users/:userId/status` | Profile update authenticated; list and status change administrators only. |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/read-all`, `PATCH /notifications/:notificationId/read` | Authenticated; scoped to the current recipient. |
| Dashboard | `GET /dashboard/summary` | Administrators only. |

The member dashboard uses member-scoped request data. Admin and member request lists support pagination and their validated filters; free-text request search in the UI applies to the current page.

## Data integrity and security

- Zod validates request bodies and query parameters; Mongoose enforces model constraints. Public registration accepts no role field.
- Passwords are hashed with bcryptjs and excluded from normal user queries and JSON responses. JWTs are checked against the current account, including its active status and role.
- Authentication endpoints are rate-limited. Helmet, configured CORS, request-size limits, and centralized error handling protect the API surface.
- Restocking updates the balance and creates an incoming `StockMovement` in one MongoDB transaction. Fulfillment conditionally deducts only when sufficient units exist and commits the request status, outgoing movement, and notifications together. Stock history records blood group, direction, quantity, resulting balance, administrator, and timestamp.
- Minimum stock thresholds drive low-stock and out-of-stock indicators and alerts. Approval does not reserve or deduct inventory.

## Tests and checks

```bash
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
npm --prefix server test
```

Frontend tests use Vitest and React Testing Library. Backend tests use Vitest, Supertest, and an in-memory MongoDB server for model and API behavior. The in-memory MongoDB test dependency may need to download a MongoDB binary on first use.

## Current scope

Donation scheduling and appointments are outside the active application routes. The deployed application is an educational demonstration, not a clinically validated system. Practical next steps include broader accessibility and end-to-end testing, and operational monitoring. Clinical use would require separate safety, privacy, and regulatory review.
