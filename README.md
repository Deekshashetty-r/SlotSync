# SlotSync — College Venue & Classroom Booking System

**SlotSync** is a centralized, real-time college venue and classroom booking system built as a **V Semester CSBS DBMS Project-Based Learning (PBL)** project. It allows independent student clubs and academic departments to book classrooms, department labs, seminar halls, and the college auditorium while preventing double-bookings at the database level and resolving competing requests through a **Hybrid Priority + FCFS** engine.

> **Core Philosophy:** This is a database-first project. **No ORM is used.** All concurrency control, conflict resolution, overlap prevention, audit logging, and notifications are enforced directly inside **PostgreSQL 16** using raw SQL, constraints, triggers, views, and stored functions.

---

## 1. Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Database** | PostgreSQL 16 (with `btree_gist` extension, Timezone: `Asia/Kolkata`) |
| **Backend** | Node.js + Express.js (`pg` driver, raw parameterized SQL — **no ORM**) |
| **Frontend** | React + Tailwind CSS + FullCalendar |
| **Authentication** | JWT + `bcrypt` password hashing + Role-Based Access Control (RBAC) |
| **DevOps & Tools** | Docker / Docker Compose, pgAdmin 4, Postman, dbdiagram.io, Git/GitHub |

---

## 2. Folder Structure

```text
SlotSync/
├── docker-compose.yml          # PostgreSQL 16 container config (Port 5434 -> 5432)
├── .gitignore                  # Ignores node_modules, .env, build outputs
├── README.md                   # Project overview, setup, and team workflow
│
├── db/                         # [Owner: Member A & Member D] Database Engine
│   ├── schema.sql              # 10 tables, constraints, & partial GiST exclusion constraint
│   ├── functions.sql           # request_booking, approve_booking, reject_booking, cancel_booking, get_alternatives
│   ├── triggers.sql            # Audit logging, past-date check, auto-notifications
│   ├── views.sql               # v_live_availability, v_pending_queue, v_venue_utilization, v_dept_usage (Member D)
│   ├── roles.sql               # PostgreSQL DB-level roles (GRANT / REVOKE)
│   ├── indexes.sql             # B-tree & GiST indexes + EXPLAIN ANALYZE benchmarks
│   ├── seed.sql                # College departments, clubs, venues, users, & 100+ bookings (Member B)
│   └── concurrency_demo.sql    # Two-terminal locking demo script for viva
│
├── backend/                    # [Owner: Member B] Express REST API
│   ├── .env.example            # DB credentials, JWT_SECRET, PORT
│   ├── package.json
│   └── src/
│       ├── config/db.js        # pg connection pool
│       ├── middleware/         # JWT auth & role-check middleware (CLUB_MEMBER, FACULTY, ADMIN)
│       ├── routes/             # auth, venues, availability, bookings, admin, notifications
│       └── controllers/        # Calls DB functions & views (NEVER raw INSERT/UPDATE on booking)
│
├── frontend/                   # [Owner: Member C & Member D] React + Tailwind App
│   ├── package.json
│   └── src/
│       ├── pages/
│       │   ├── user/           # [Member C] Login, Register, Venue List, Calendar, Booking Form, My Bookings
│       │   └── admin/          # [Member D] Dashboard, Ranked Queue, Preemption Modal, Venues, Audit Log, Reports
│       ├── components/         # Shared Navbar, Notifications, Alternative Venues card
│       └── services/api.js     # Axios/Fetch wrapper for Express API
│
└── docs/                       # [Owner: Member C & Team] Reports & Diagrams
    ├── er_diagram.png          # Updated ER diagram matching frozen schema
    ├── normalization_3nf.md    # Functional dependencies & 3NF proof
    ├── api_contract.md         # REST API table & Postman collection
    └── test_report.md          # 12-point test plan results & EXPLAIN ANALYZE table
```

---

## 3. Roles, Multi-Admin Scoping & Conflict Rules

### User Roles & Venue Ownership
* **`CLUB_MEMBER`**: Independent student club representatives (10+ clubs). Can request any available venue.
* **`FACULTY`**: Department staff (8+ departments). Can request any available venue.
* **`ADMIN`**: Scoped by `department_club` via `venue.managed_by_dept_id`:
  * **Department HODs** approve/reject bookings for their own department's labs and classrooms.
  * **Central Administration (AD)** approves/rejects bookings for common seminar halls and the auditorium.

### Event Priority Tiers (`1` is Highest)
| Level | Priority Name | Examples |
| :---: | :--- | :--- |
| **1** | Exam / Academic Mandatory | Internal exams, university sessions |
| **2** | Departmental / Official | Seminars, workshops, HOD/Dean events |
| **3** | Major Club Event | College fests, hackathons, competitions |
| **4** | Routine Club Activity | Weekly meetings, practice, rehearsals |

### Hybrid Conflict-Resolution Rules
1. **Competing `PENDING` Requests:** Ranked automatically via `RANK() OVER (PARTITION BY venue_id ORDER BY priority_level ASC, request_timestamp ASC)` — **higher priority wins; ties are broken by FCFS**.
2. **Database-Enforced Non-Overlap:** A partial GiST exclusion constraint (`WHERE status = 'APPROVED'`) makes double-booking physically impossible at the database level.
3. **Back-to-Back Bookings Allowed:** Uses half-open time ranges `tstzrange(start_ts, end_ts, '[)')`, so `10:00–11:00` and `11:00–12:00` do **not** clash.
4. **Preemption Rule:** A strictly higher-priority request can bump an already `APPROVED` lower-priority booking **only if**:
   * An admin explicitly confirms preemption, **and**
   * The bumped booking starts **more than 48 hours away**.
   * Equal priority **never** preempts.
5. **Smart Relocation:** When a booking is preempted or rejected, `get_alternatives()` suggests free venues with sufficient capacity for the same slot, and a trigger sends an in-app notification.

---

## 4. DBMS Concepts Demonstrated

| Concept | Implementation in SlotSync |
| :--- | :--- |
| **Normalization (3NF)** | 10 normalized tables with documented functional dependencies |
| **Integrity Constraints** | `PK`, `FK`, `NOT NULL`, `UNIQUE`, `CHECK` (`end_ts > start_ts`, `capacity > 0`, valid enums) |
| **Exclusion Constraint** | Partial GiST constraint with `btree_gist` blocking overlapping `APPROVED` bookings |
| **ACID & Row Locking** | `SELECT ... FOR UPDATE` on `venue` inside `request_booking()` to prevent race conditions |
| **Stored Functions** | `request_booking`, `approve_booking`, `reject_booking`, `cancel_booking`, `get_alternatives` |
| **Window Functions** | `RANK()` for the hybrid priority + FCFS approval queue |
| **Triggers** | Automatic `audit_log` tracking, past-date rejection, and `notification` generation |
| **Views** | `v_live_availability`, `v_pending_queue`, `v_venue_utilization`, `v_dept_usage` |
| **Indexing** | B-tree & GiST indexes benchmarked with `EXPLAIN ANALYZE` on 10,000+ rows |
| **DB-Level Security** | PostgreSQL roles with `GRANT` / `REVOKE` for club, faculty, and admin |

---

## 5. Local Setup (Docker + PostgreSQL 16)

### Prerequisites
* [Docker Desktop](https://www.docker.com/products/docker-desktop/)
* [Node.js 18+](https://nodejs.org/)
* [pgAdmin 4](https://www.pgadmin.org/) (optional, for visual inspection)

### Step 1: Start the Database
```powershell
git clone https://github.com/<your-username>/SlotSync.git
cd SlotSync
docker compose up -d
```
> **Note:** Docker maps PostgreSQL to host port **`5434`** (`5434:5432`) to avoid conflicts with any local PostgreSQL installation on port `5432`.

### Step 2: Load Schema & Functions
```powershell
Get-Content db/schema.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/functions.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
```

### Step 3: Verify Tables
```powershell
docker exec -it slotsync_db psql -U postgres -d slotsync -c "\dt"
```

### pgAdmin Connection Details
* **Host:** `localhost`
* **Port:** `5434`
* **Database:** `slotsync`
* **Username:** `postgres`
* **Password:** `slotsync_password`

---

## 6. Team Work Split & Git Workflow

| Member | Primary Responsibility |
| :---: | :--- |
| **Member A (Lead)** | Database schema, GiST exclusion constraint, stored functions, preemption logic, triggers, DB roles, concurrency demo |
| **Member B** | Express REST API, JWT/bcrypt auth, role middleware, Postman collection, college seed scripts & 10,000+ row generator |
| **Member C** | React frontend (clubs & faculty side), FullCalendar, 3NF normalization write-up, updated ER diagram, final report & PPT |
| **Member D** | React frontend (admin dashboard, ranked queue, preemption UI, reports), SQL views (`v_*`), and analytics queries |

### Branching Rules
* **`main`**: Always stable and demo-ready. Never push directly to `main`.
* **`dev`**: Team integration branch. All Pull Requests target `dev` and require at least one teammate review.
* **`feature/<member>-<task>`**: Personal feature branches (e.g., `feature/a-schema`, `feature/b-auth-api`, `feature/c-calendar`).