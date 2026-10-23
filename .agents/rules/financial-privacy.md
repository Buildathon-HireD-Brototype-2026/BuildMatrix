# Financial Confidentiality & Rate Immutability Rules

These rules enforce strict data integrity and business privacy for the **HireD PRD**.

---

## 1. Rate Immutability for Closed Trips

- **Historical Rate Protection**: When a trip is closed (`status === 'completed'`), the applied company rate and calculated amounts (`driver_share_amount`, `platform_share_amount`, `driver_share_percent`, `platform_share_percent`) must be locked and persisted to both `trips` and `payroll_records`.
- **Future Changes Only**: If an Admin alters a company's rate split later, that update applies strictly to future trips. Previously closed trips and existing payroll records must NEVER be recalculated using the company's current rate.

---

## 2. Driver Fare & Split Percentage Confidentiality

- **Never Expose Customer Fare**: Gross freight fare (`trip_amount`) must NEVER be visible or returned to a driver in ANY status (assigned, ongoing, or completed).
- **Never Expose Split Percentages**: Commission split rates (`driver_share_percent`, `platform_share_percent`, `company_share_percent`, `company_rate_percent`) must NEVER be visible or returned to a driver.
- **Trip Status Behavior for Drivers**:
  - **Incomplete Trips (`unassigned`, `assigned`, `ongoing`)**:
    - `trip_amount`: HIDDEN / STRIPPED
    - `driver_share_percent`: HIDDEN / STRIPPED
    - `driver_share_amount`: HIDDEN / STRIPPED
    - UI Displays: 🔒 *"Payout credited after completion"*
  - **Completed Trips (`completed`)**:
    - `trip_amount`: HIDDEN / STRIPPED
    - `driver_share_percent`: HIDDEN / STRIPPED
    - `driver_share_amount`: VISIBLE (Displays: *"Trip Payout: ₹X,XXX"*)

---

## 3. Backend API Sanitization Enforcement

- Every driver-facing trip return point (`getTripById`, `getDriverTrips`, `startTrip`, `uploadStartSelfie`, `closeTrip`) must invoke `sanitizeTripForUser()`.
- `getTripReport` (`/trips/:id/report`) must sanitize the `financials` object for drivers so that `agreed_fare`, `driver_share_percent`, and platform shares are completely excluded.
- `wallet_transactions` descriptions must NEVER mention commission rates (e.g. use `Trip payout for #TRP-101`, never include `(80% driver share)`).
