# SlotSync — College Venue & Classroom Booking System

A raw PostgreSQL 16 + Node.js/Express + React venue and classroom booking system built for our DBMS Problem-Based Learning (PBL) project. Designed with strict ACID compliance, concurrency control, and database-enforced business rules (no ORMs).

---

## Tech Stack
* **Database:** PostgreSQL 16 (Docker, Port `5434`, Timezone `Asia/Kolkata`)
* **Backend:** Node.js 22, Express.js, `pg` (node-postgres), JWT Authentication
* **Frontend:** React (Vite + Tailwind CSS)

---

## Core DBMS Features
* **10-Table Normalized Schema (3NF):** `department_club`, `app_user`, `admin`, `venue`, `event_priority`, `event`, `booking`, `approval`, `audit_log`, `notification`.
* **Overlap Prevention (GiST Exclusion Constraint):** Partial GiST constraint using half-open `[)` timestamp ranges allows back-to-back bookings while blocking overlapping `APPROVED` slots.
* **Multi-Admin Scoping:** Department HODs manage departmental labs/classrooms via `managed_by_dept_id`; Central Administration manages common halls and auditoriums.
* **Priority & 48-Hour Preemption:** 4 priority tiers enforced inside stored functions; higher-priority events can preempt lower-priority bookings only outside the 48-hour lock window with explicit admin confirmation.
* **5 Stored Functions:** `request_booking`, `approve_booking`, `reject_booking`, `cancel_booking`, and `get_alternatives` (using `RANK()`).
* **Triggers:** Past-date booking rejection, automatic `audit_log` tracking (`JSONB` old/new state), and status-change notifications.
* **Concurrency Control:** Row-level locking (`SELECT ... FOR UPDATE`) prevents race conditions during simultaneous approvals.
* **DB-Level Security:** `club_role`, `faculty_role`, and `admin_role` enforced via `GRANT`/`REVOKE` and `SECURITY DEFINER` functions.
* **Analytical Views, Indexes & Reports:** `v_live_availability`, `v_pending_queue`, `v_venue_utilization`, `v_dept_usage`, and targeted partial/composite B-Tree indexes (`db/indexes.sql`).

---

## Repository Structure
```text
SlotSync/
├── db/
│   ├── schema.sql            # 10 tables, constraints, partial GiST exclusion
│   ├── functions.sql         # 5 core stored functions
│   ├── triggers.sql          # Audit, past-date, and notification triggers
│   ├── views.sql             # 4 analytical & operational SQL views
│   ├── indexes.sql           # Partial & composite B-Tree performance indexes
│   ├── reports.sql           # Complex SQL report queries (CTEs, JOINs, HAVING)
│   ├── roles.sql             # PostgreSQL roles & GRANT/REVOKE security
│   ├── benchmark_seed.sql    # Synthetic 10k-row load generator for EXPLAIN ANALYZE
│   └── concurrency_demo.sql  # Two-terminal row-locking viva demo
├── backend/                  # Express REST API, JWT auth, and SJEC seed.js (79 venues)
├── frontend/                 # React UI (User portal + Admin portal at /admin)
├── docs/
│   ├── normalization_and_schema.md
│   └── benchmark_and_tests.md
└── docker-compose.yml        # PostgreSQL 16 container setup
```

---

## Startup Steps

### 1. Start PostgreSQL 16 with Docker Compose
```powershell
docker compose up -d
```

### 2. Load the Database Schema, Functions, Triggers, Views, Indexes & Roles
Run these commands from the repository root in PowerShell:

```powershell
Get-Content db/schema.sql    | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/functions.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/triggers.sql  | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/views.sql     | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/indexes.sql   | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/roles.sql     | docker exec -i slotsync_db psql -U postgres -d slotsync
```

### 3. Configure & Run the Backend API
Create `backend/.env` (untracked by Git):

```env
PORT=5000
DATABASE_URL=postgresql://postgres:slotsync_password@localhost:5434/slotsync
JWT_SECRET=slotsync_local_dev_secret
```

Install dependencies, seed the 79 SJEC venues and demo data, and start the backend server:

```powershell
cd backend
npm install
node seed.js
node --env-file=.env server.js
```

### 4. Run the Frontend (Vite)
In a second terminal from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser (Admin panel at `/admin`).

---

## Demo Login Credentials

All seeded demo accounts use the password **`Password@123`**:

| Role | Email | Password | Department / Club |
| :--- | :--- | :--- | :--- |
| **Admin (Super Admin)** | `admin@slotsync.edu` | `Password@123` | Central Administration |
| **Admin (Dept HOD)** | `cse.hod@slotsync.edu` | `Password@123` | Computer Science & Engineering |
| **Faculty** | `faculty.cse@slotsync.edu` | `Password@123` | Computer Science & Engineering |
| **Faculty** | `faculty.csbs@slotsync.edu` | `Password@123` | Computer Science & Business Systems (CSBS) |
| **Club Member** | `coding.club@slotsync.edu` | `Password@123` | Coding Club |
| **Club Member** | `nucleus.club@slotsync.edu` | `Password@123` | NUCLEUS Club |
