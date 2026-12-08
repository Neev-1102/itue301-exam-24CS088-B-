# MediSlot Clinic Appointment Booking System

**Course:** ITUE301 — Advanced Web Development Frameworks (Set B)  
**Student ID:** 24CS088 · **Batch:** B  
**GitHub:** https://github.com/Neev-1102/itue301-exam-24CS088-B-

---

## Project Structure

```text
itue301-exam-24cs088-B/
├── .env.example
├── README.md
├── backend/
│   ├── config/db.js
│   ├── events/appointmentEvents.js
│   ├── listeners/reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── utils/
│   │   ├── asyncHandler.js
│   │   └── cache.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── components/
        │   ├── AppointmentCard.jsx
        │   ├── NavBar.jsx
        │   └── ProtectedRoute.jsx
        ├── context/AuthContext.jsx
        ├── pages/
        │   ├── BookAppointmentPage.jsx
        │   ├── DoctorPanel.jsx
        │   ├── LoginPage.jsx
        │   └── MyAppointmentsPage.jsx
        ├── App.jsx
        ├── index.css
        └── main.jsx
```

---

## MongoDB Setup Steps

1. Ensure MongoDB is running locally on port `27017` (or configure a MongoDB Atlas URI).
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/medislot
   JWT_SECRET=your_jwt_secret_key_here
   ```
3. Seed initial doctors (including one unavailable doctor) and sample accounts:
   ```bash
   cd backend
   npm install
   npm run seed
   ```
   Seeded demo accounts:
   - **Patient:** `neev@medislot.com` / `Patient@123`
   - **Doctor:** `doctor@medislot.com` / `Doctor@123` (role `'doctor'` set directly in MongoDB)

---

## Run Instructions

### Backend (Express + Mongoose)
```bash
cd backend
npm install
npm start
# or: node server.js
```
The API server starts on `http://localhost:5000` (base path `/api/v1`).

### Frontend (React + Vite)
1. Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000
   ```
2. Install dependencies and start Vite dev server (or build for production):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Production build:
   ```bash
   npm run build
   ```

---

## API Endpoints (`/api/v1`)

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public | Register a patient (`bcrypt` hash, role forced to `patient`) |
| `POST` | `/api/v1/auth/login` | Public | Verify password, return 1h JWT (`id`, `role`) |
| `GET` | `/api/v1/doctors` | Public | List doctors with fees (`node-cache` 60s TTL, `X-Cache` header) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor | Toggle `isAvailable` and invalidate `doctors:all` cache |
| `POST` | `/api/v1/appointments` | Patient | Book appointment, compute fee, emit `appointment-booked` |
| `GET` | `/api/v1/appointments/my` | Patient | List logged-in patient's appointments (newest first) |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Owner | Cancel `booked` appointment (403 if not owner) |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor | Advance status: `booked -> checked-in -> in-consultation -> completed` |

---

## Task 2: Lazy Loading Bundle Size Evidence

`DoctorPanel` is lazy-loaded via `React.lazy(() => import('./pages/DoctorPanel'))` wrapped in `<Suspense>`.

| Build Stage | Main JS Bundle | Raw Size | Gzip Size | Separate `DoctorPanel` Chunk |
|---|---|---|---|---|
| Before Lazy Loading | `dist/assets/index-CnaDDQYc.js` | `280.08 kB` | `87.94 kB` | None (bundled in main JS) |
| After Lazy Loading | `dist/assets/index-Chq933bS.js` | `277.93 kB` | `87.71 kB` | `dist/assets/DoctorPanel-32OMTht8.js` (`3.60 kB` / gzip `1.46 kB`) |

---

## Task 3: Richardson Maturity Model Assessment

MediSlot reaches **Level 2** of the Richardson Maturity Model because it organizes endpoints around domain resources (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`) and uses standard HTTP verbs (`GET`, `POST`, `PATCH`) paired with semantic HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not implement HATEOAS hypermedia links in response payloads, which would be required for Level 3.

---

## Task 5(b): `GET /api/v1/doctors` Cache Response-Time Evidence

Measured across 3 cache-miss requests (after cache invalidation via `PATCH /api/v1/doctors/:id`) and 3 cache-hit requests:

| Run | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
|---|---|---|
| Run 1 | `2.46 ms` | `1.47 ms` |
| Run 2 | `2.60 ms` | `0.71 ms` |
| Run 3 | `2.29 ms` | `0.79 ms` |
| **Average** | **`2.45 ms`** | **`0.99 ms`** |

**Interpretation:** Serving doctor records from `node-cache` in memory avoids MongoDB query execution and BSON deserialization, cutting average response latency by ~60% (from `2.45 ms` to `0.99 ms`).

---

## Task 5(d): Multi-Instance Scaling Analysis (3 Instances Behind Load Balancer)

Running 3 backend instances behind a load balancer breaks all three in-process mechanisms: `node-cache` becomes inconsistent across nodes (invalidating `doctors:all` on one instance leaves stale data on the other two), the in-process `EventEmitter` only fires reminders inside the originating instance (and loses jobs on crash), and the read-then-write slot-clash check (`findOne` + `create`) suffers race conditions when two requests hit different instances simultaneously. To achieve **stateless service design**, replace `node-cache` with a shared **Redis** cache, replace `EventEmitter` with a durable message queue (**BullMQ/Redis** or **RabbitMQ**) consumed by background workers, and enforce a **MongoDB partial unique compound index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` (`status != 'cancelled'`) so concurrency safety lives in the shared data layer rather than process memory.
