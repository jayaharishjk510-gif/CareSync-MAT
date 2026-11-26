# CareSync — Family Medication & Adherence Tracker

> **A modern, full-stack healthcare web application designed to help patients manage medication schedules, confirm doses, track pharmacy inventory, and securely share adherence updates with designated family caregivers.**

---

## 1. Project Overview & Architecture

CareSync addresses one of the most critical challenges in family healthcare: **medication adherence and caregiver peace of mind**. It allows patients to maintain granular medication routines while providing a privacy-first bridge for family caregivers to receive gentle alerts only when doses are missed or refills run low.

### Three Core Modules:
1. **Module 1 — Patient & Medication Management:**
   - Patient profiles with timezone support.
   - Prescription tracking (form, dosage, units, doctor, instructions).
   - Flexible schedules (multiple doses per day, active days of week, overdue grace periods).
   - Automated stock inventory with automatic decrements and low-stock threshold triggers.
2. **Module 2 — Reminders & Dose Adherence Tracking:**
   - Idempotent future dose generation engine based on active schedules.
   - Real-time dose status progression (`upcoming` → `pending` → `taken` or `missed`).
   - One-click dose confirmation with duplicate-deduction prevention.
   - Comprehensive adherence analytics (completion percentage, 7-day adherence rate, streaks, and Recharts visual graphs).
3. **Module 3 — Caregiver Coordination & Notifications:**
   - Invitation & acceptance workflow between patients and caregivers.
   - Granular patient consent management (enable/revoke schedules, adherence, missed dose alerts, stock alerts).
   - Multi-channel notification pipeline (In-App, Nodemailer Email, and optional Twilio SMS).
   - Notification deduplication engine and audit logs.

---

## 2. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, Tailwind CSS, Lucide React, Recharts, date-fns, Progressive Web App (PWA) |
| **Backend** | Node.js (v24), Express, Mongoose ODM, node-cron, Nodemailer, Twilio SDK |
| **Authentication** | JWT (JSON Web Tokens), bcryptjs, Role-Based Access Control (RBAC) |
| **Validation & Security** | Zod schemas, Helmet, CORS, Express Rate Limiting |
| **Database** | MongoDB Atlas Free Tier (with automatic In-Memory zero-config development fallback) |
| **Testing** | Node.js native test runner (`node:test`, `node:assert`), Supertest |

---

## 3. Getting Started & Installation

### Prerequisites
- **Node.js** (v18+ or v20+ or v24+)
- **npm** (comes with Node.js)
- *(Optional)* MongoDB Atlas Free Tier account or local MongoDB instance. If no MongoDB is running, CareSync will automatically spin up an in-memory MongoDB instance for development!

### Clone & Install

```bash
# Clone the repository
git clone https://github.com/your-username/care-sync.git
cd "Care-Sync Medication tracker"

# Install dependencies for both backend and frontend
npm run install:all
```

*(Alternatively, run `npm install` inside `backend/` and `npm install` inside `frontend/`)*

---

## 4. Environment Configuration

### Backend Configuration (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/caresync
JWT_SECRET=caresync_super_secret_jwt_key_2026_dev
PORT=5000
CLIENT_URL=http://localhost:5173

# Optional Email Notification Settings (Nodemailer)
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM="CareSync Health" <no-reply@caresync.local>

# Optional SMS Notification Settings (Twilio)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
```

> **Note on Email & SMS:** If SMTP or Twilio credentials are left blank, CareSync automatically operates in **Safe Simulation Mode**: simulated emails and SMS alerts are logged cleanly to the console and permanently saved to the in-app notification audit trail.

### Frontend Configuration (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 5. MongoDB Atlas Free Tier Setup Guide

CareSync is built to run smoothly on MongoDB Atlas's M0 Free Tier (512MB storage, shared RAM). Follow these steps to configure your cloud cluster:

1. **Sign Up / Log In:** Go to [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) and create a free account.
2. **Create a Free Cluster:**
   - Click **"Build a Database"**.
   - Select **M0 Free** (Shared).
   - Choose a cloud provider (AWS / Google Cloud / Azure) and a region close to your server.
   - Click **"Create Deployment"**.
3. **Create Database Credentials:**
   - Under **"Security Quickstart"**, select **Username and Password**.
   - Enter a username (e.g. `caresync_admin`) and a secure password. Click **"Create User"**.
4. **Network Access / IP Whitelist:**
   - In **"Where would you like to connect from?"**, choose **My Local Environment**.
   - For development access from any network, add IP `0.0.0.0/0` (Description: `Allow from anywhere`).
5. **Get the Connection String:**
   - Click **"Connect"** → **"Drivers"** (Node.js).
   - Copy the URI string:
     ```text
     mongodb+srv://caresync_admin:<password>@cluster0.abcde.mongodb.net/caresync?retryWrites=true&w=majority
     ```
   - Replace `<password>` with your database user password.
6. **Paste into `backend/.env`:**
   ```env
   MONGODB_URI=mongodb+srv://caresync_admin:YourSecurePassword@cluster0.abcde.mongodb.net/caresync?retryWrites=true&w=majority
   ```

---

## 6. Seed Synthetic Demo Data

To populate the application with realistic demo patients, caregivers, medications, schedules, and past 7-day adherence history, run:

```bash
# From root directory:
npm run seed

# Or directly from backend/:
cd backend
npm run seed
```

### Pre-configured Demo Accounts:
| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Patient** | `demo.patient@caresync.com` | `Password123!` | John Doe (4 active medications, schedules, 7-day adherence) |
| **Caregiver** | `demo.caregiver@caresync.com` | `Password123!` | Sarah Doe (Linked to John with full consent) |

*You can also click the "Demo as Patient" or "Demo as Caregiver" buttons directly on the Landing and Login pages for instant one-click login!*

---

## 7. Progressive Web App (PWA) Features & Offline Mode

CareSync is fully configured as an installable **Progressive Web App (PWA)**:

- **Web App Manifest (`manifest.webmanifest`):** Declares application metadata, primary orientation (`portrait-primary`), healthcare teal theme (`#0d9488`), high-resolution PNG & SVG icons, maskable icons, and quick app shortcuts for **"Today's Doses"** and **"Medications"**.
- **Service Worker (`sw.js`):**
  - **App Shell Precaching:** Precaches core assets (HTML, CSS, JS, fonts, and icons) on install.
  - **Intelligent API Caching:** Network-First with cache fallback strategy for `/api/` endpoints (e.g., today's doses, medication list, inventory). If your network drops or you're traveling without internet, the app serves the latest cached schedule rather than failing.
  - **Offline Navigation Fallback:** Returns the cached single-page app shell when navigating offline.
- **In-App Install Prompt:** Captures `beforeinstallprompt` to present a non-intrusive, native-looking install card allowing users to install CareSync to their Android / iOS home screen or Windows / macOS desktop with one click.
- **Offline / Online Banner:** Real-time network detection warns the user when working offline and seamlessly notifies them when reconnected.

---

## 8. Running the Application

### Option A: Running Backend and Frontend Simultaneously
Open two terminal windows:

**Terminal 1 (Backend API):**
```bash
npm run dev:backend
# API will start on http://localhost:5000
```

**Terminal 2 (Frontend Client):**
```bash
npm run dev:frontend
# Vite will serve UI on http://localhost:5173
```

Visit **http://localhost:5173** in your browser.

---

## 8. Complete API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new patient or caregiver.
- `POST /api/auth/login` — Authenticate and receive JWT token.
- `GET /api/auth/me` — Retrieve current authenticated user profile.
- `PUT /api/auth/profile` — Update user profile details and timezone.

### Medications (`/api/medications`)
- `GET /api/medications` — List patient's medications (`?activeOnly=true`). Caregivers can query `?patientId=<id>` with consent.
- `GET /api/medications/:id` — Get single medication details.
- `POST /api/medications` — Create a new medication record (Patient only).
- `PUT /api/medications/:id` — Update medication details or stock thresholds.
- `DELETE /api/medications/:id` — Soft-deactivate a medication and its schedules.

### Schedules (`/api/schedules`)
- `GET /api/schedules` — List schedules (`?medicationId=<id>`).
- `POST /api/schedules` — Create a medication schedule (times of day, days of week, grace period) and automatically generate upcoming doses.
- `PUT /api/schedules/:id` — Update schedule.
- `DELETE /api/schedules/:id` — Deactivate schedule.

### Doses & Adherence (`/api/doses`)
- `GET /api/doses/today` — Retrieve today's dose schedule and daily completion rate.
- `GET /api/doses/history` — Paginated dose logs with status and date filters.
- `POST /api/doses/:id/take` — Confirm dose taken; idempotently deducts stock and prevents duplicate deductions.
- `POST /api/doses/:id/miss` — Manually mark dose as missed.
- `POST /api/doses/generate` — Generate future doses on demand.
- `GET /api/adherence/stats` — Adherence analytics (rate, streak, Recharts chart data).

### Stock & Inventory (`/api/stock`)
- `GET /api/stock/overview` — Current stock counts, thresholds, and low-stock warnings.
- `POST /api/stock/refill` — Record a pharmacy refill (creates refill log and increments inventory).
- `GET /api/stock/refills` — Paginated refill history logs.

### Caregivers & Consent (`/api/caregivers`)
- `POST /api/caregivers/invite` — Patient invites caregiver by email.
- `GET /api/caregivers/linked` — Patient lists linked caregivers and consent statuses.
- `PUT /api/caregivers/linked/:id/consent` — Update granular permissions or revoke overall consent.
- `DELETE /api/caregivers/linked/:id` — Unlink caregiver relationship.
- `GET /api/caregivers/invitations` — Caregiver lists received pending invitations.
- `POST /api/caregivers/invitations/:id/respond` — Caregiver accepts or rejects invitation.
- `GET /api/caregivers/patients` — Caregiver views list of linked patients.

### Notifications & Audits (`/api/notifications`)
- `GET /api/notifications` — List notification audit logs (`?unreadOnly=true`).
- `PATCH /api/notifications/:id/read` — Mark single notification as read.
- `POST /api/notifications/mark-all-read` — Mark all notifications as read.

---

## 9. Automated Testing & Verification

CareSync includes an automated integration test suite covering 17 critical workflows:

```bash
# Run backend test suite
npm run test
```

### Verified Test Cases:
1. Patient registration & JWT token generation.
2. Duplicate email rejection (409 Conflict).
3. Caregiver registration & authentication.
4. Security: 401 Unauthorized check for unauthenticated requests.
5. Medication CRUD & initial stock configuration.
6. Role-Based Access Control (RBAC): Caregivers forbidden from creating patient medications (403).
7. Schedule creation & automatic dose generation.
8. Dose generation idempotency (duplicate doses strictly prevented).
9. Today's dose retrieval & completion calculation.
10. Dose confirmation with idempotent stock deduction.
11. Caregiver invitation workflow.
12. Caregiver acceptance of invitation.
13. Authorized access: Caregiver views patient records with consent.
14. Consent revocation: Immediate 403 Forbidden enforcement upon revocation.
15. Notification deduplication: Caregiver missed dose alerts deduplicated per channel.
16. Pharmacy stock refill recording and inventory increment.
17. Adherence rate calculation and graph aggregation.

**Test Results: 17 Passed, 0 Failed.**

---

## 10. Scheduled Tasks & Reliability

CareSync uses `node-cron` to execute idempotent background tasks:
- **Every Minute:** Scans for due doses (`upcoming` → `pending`), evaluates overdue doses past grace period (`pending` → `missed`), and triggers deduplicated caregiver alerts.
- **Every Hour:** Generates future dose slots for active patients and monitors inventory thresholds for low-stock warnings.

> **Reliability Notice:** `node-cron` requires a continuously running Node.js process (e.g. VPS, Railway, Render with background worker, Heroku, or Docker container). Serverless environments (like AWS Lambda or Vercel Serverless Functions) go to sleep between requests; for serverless hosting, trigger the scheduler via an external HTTP cron webhook (e.g. Cron-Job.org or Google Cloud Scheduler).

---

## 11. Security & Privacy Protections

- **Password Security:** Salted hashes generated with `bcryptjs` (cost factor 10).
- **Strict Data Isolation:** All database queries verify user ownership or active, non-revoked caregiver consent.
- **Minimal Medical Disclosure:** Outbound notifications (Email/SMS) do not contain sensitive medical diagnoses or prescription histories — only gentle reminders to check in.
- **Deduplication Compound Indexes:** Unique compound indexes prevent duplicate doses (`patientId + medicationId + scheduledTime`) and duplicate notification alerts.
- **Defensive API Headers:** Protected by `helmet`, CORS filtering, and rate-limiting on authentication endpoints.

---

## 12. License

This project is licensed under the MIT License.

# CareSync-MAT
