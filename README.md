# SlotSync — College Venue & Classroom Booking System

A raw PostgreSQL 16 + Node.js/Express + React venue and classroom booking system built for our DBMS Problem-Based Learning (PBL) project. Designed with strict ACID compliance, concurrency control, and database-enforced business rules (no ORMs).

---

## Tech Stack
* **Database:** PostgreSQL 16 (Docker, Port `5434`, Timezone `Asia/Kolkata`)
* **Backend:** Node.js, Express.js, `pg` (node-postgres), JWT Authentication
* **Frontend:** React (Vite + Tailwind CSS)

---

## Core DBMS Features
* **10-Table Normalized Schema (3NF):** `department_club`, `app_user`, `admin`, `venue`, `event_priority`, `event`, `booking`, `approval`, `audit_log`, `notification`.
* **Overlap Prevention (GiST Exclusion Constraint):** Partial GiST constraint using half-open `[)` timestamp ranges allows back-to-back bookings while blocking overlapping `APPROVED` slots.
* **Multi-Admin Scoping:** Department HODs manage departmental labs/classrooms via `managed_by_dept_id`; Administration manages common halls and auditoriums.
* **Priority & 48-Hour Preemption:** 4 priority tiers enforced inside stored functions; higher-priority events can preempt lower-priority bookings only outside the 48-hour lock window.
* **5 Stored Functions:** `request_booking`, `approve_booking`, `reject_booking`, `cancel_booking`, and `get_alternatives` (using `RANK()`).
* **Triggers:** Past-date booking rejection, automatic `audit_log` tracking (`JSONB` old/new state), and status-change notifications.
* **Concurrency Control:** Row-level locking (`SELECT ... FOR UPDATE`) prevents race conditions during simultaneous approvals.
* **DB-Level Security:** `club_role`, `faculty_role`, and `admin_role` enforced via `GRANT`/`REVOKE` and `SECURITY DEFINER` functions.
* **Analytical Views & Reports:** `v_live_availability`, `v_pending_queue`, `v_venue_utilization`, and `v_dept_usage`.

---

## Repository Structure
```text
SlotSync/
├── db/
│   ├── schema.sql            # 10 tables, constraints, partial GiST exclusion
│   ├── functions.sql         # 5 core stored functions
│   ├── triggers.sql          # Audit, past-date, and notification triggers
│   ├── views.sql             # 4 analytical & operational SQL views
│   ├── reports.sql           # Complex SQL report queries (CTEs, JOINs, HAVING)
│   ├── roles.sql             # PostgreSQL roles & GRANT/REVOKE security
│   └── concurrency_demo.sql  # Two-terminal row-locking viva demo
├── backend/                  # Express REST API, JWT auth, and seed.js
├── frontend/                 # React UI (User booking portal + Admin dashboard)
├── docs/                     # ER diagram, 3NF proof, test reports
└── docker-compose.yml        # PostgreSQL 16 container setup
## Load the database

Run these commands from the repository root in PowerShell:

```powershell
Get-Content db/schema.sql    | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/functions.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/triggers.sql  | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/views.sql     | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/roles.sql     | docker exec -i slotsync_db psql -U postgres -d slotsync
```
## Run the BackeCreate API
backend/.env
```
PORT=5000
DB_HOST=localhost
DB_PORT=5434
DB_NAME=slotsync
DB_USER=postgres
DB_PASSWORD=slotsync_password
JWT_SECRET=slotsync_local_dev_secret
```
Install dependencies, seed the database, and start the server:
```
cd backend
npm install
node seed.js
node server.js
```

