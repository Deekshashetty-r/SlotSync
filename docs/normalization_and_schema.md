# SlotSync — Relational Schema & 3NF Normalization Analysis

## 1. Overview of Core Relations

The **SlotSync** Campus Venue Booking System is modeled around six normalized relations designed to eliminate data redundancy, prevent update anomalies, and enforce conflict-free scheduling with priority preemption:

1. **`department`** (`dept_id` PK, `dept_name`, `dept_type`, `contact_email`)
2. **`app_user`** (`user_id` PK, `name`, `email` UNIQUE, `password_hash`, `role`, `dept_id` FK)
3. **`venue`** (`venue_id` PK, `venue_name`, `venue_type`, `capacity`, `location`, `availability_status`)
4. **`booking`** (`booking_id` PK, `venue_id` FK, `user_id` FK, `event_name`, `event_type`, `priority_level`, `start_ts`, `end_ts`, `expected_attendees`, `status`, `remarks`, `created_at`)
5. **`booking_audit_log`** (`log_id` PK, `booking_id` FK, `changed_by` FK, `old_status`, `new_status`, `reason`, `changed_at`)
6. **`notification`** (`notification_id` PK, `user_id` FK, `booking_id` FK, `message`, `is_read`, `created_at`)

---

## 2. Step-by-Step Normalization Proof (1NF → 2NF → 3NF)

### First Normal Form (1NF)
* **Rule:** Every attribute must hold atomic (indivisible) values, and there must be no repeating groups or multi-valued columns.
* **How SlotSync satisfies 1NF:**
  * Every column across all six tables stores a single atomic value (e.g., `start_ts` and `end_ts` are stored as separate atomic timestamps rather than a combined string range; `role` and `status` store single enumerated values).
  * Each booking's status history is stored as separate rows in `booking_audit_log` instead of comma-separated logs inside `booking`.
  * Each row is uniquely identified by an explicit primary key (`dept_id`, `user_id`, `venue_id`, `booking_id`, `log_id`, `notification_id`).

### Second Normal Form (2NF)
* **Rule:** The relation must be in 1NF, and every non-prime attribute must be **fully functionally dependent** on the entire primary key (no partial dependencies on a subset of a composite key).
* **How SlotSync satisfies 2NF:**
  * All six relations use single-attribute surrogate primary keys (`dept_id`, `user_id`, `venue_id`, `booking_id`, `log_id`, `notification_id`).
  * Because no relation relies on a composite primary key, partial functional dependency is structurally impossible—every non-key attribute depends on the whole primary key.

### Third Normal Form (3NF)
* **Rule:** The relation must be in 2NF, and there must be **no transitive functional dependencies** (no non-prime attribute determines another non-prime attribute: $X \rightarrow Y \rightarrow Z$ where $X$ is a candidate key and $Y$ is not a superkey).
* **How SlotSync eliminates transitive dependencies:**
  * **Department details separated from `app_user`:** If `dept_name` and `dept_type` were stored inside `app_user`, we would have `user_id → dept_id → {dept_name, dept_type}` (a transitive dependency). Extracting `department` ensures `app_user` only stores `dept_id` as a foreign key.
  * **Venue attributes separated from `booking`:** If `venue_name`, `capacity`, and `location` were stored inside `booking`, we would have `booking_id → venue_id → {venue_name, capacity, location}`. Extracting `venue` eliminates duplication across bookings and prevents update anomalies when a venue's capacity or maintenance status changes.
  * **User attributes separated from `booking` and `notification`:** Requester details (`name`, `email`, `role`) reside solely in `app_user` and are referenced via `user_id`, avoiding `booking_id → user_id → {name, email}`.
  * **Audit trail separated from `booking`:** Historical status transitions (`old_status`, `new_status`, `changed_by`, `changed_at`) are isolated in `booking_audit_log` so `booking` tracks only the current state of each request.

---

## 3. Key Integrity & Business Constraints
* **Referential Integrity:** Foreign keys (`dept_id`, `venue_id`, `user_id`, `booking_id`, `changed_by`) ensure orphaned bookings, logs, or notifications cannot exist.
* **Domain & Check Constraints:**
  * `priority_level` is restricted to integers `1` through `4` (`1` = Exam/Academic Mandatory, `4` = Routine Club Activity).
  * `end_ts > start_ts` ensures valid booking intervals.
  * `expected_attendees > 0` and application/database checks against `venue.capacity` prevent over-capacity bookings.