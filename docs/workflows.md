# 🔄 HireD End-to-End Operational Workflows & User Journeys

This document defines the complete operational workflows, lifecycle state machines, and end-to-end user journeys across the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Master Operational Lifecycle Flowchart](#1-master-operational-lifecycle-flowchart)
- [2. Transport Order & Trip State Machine](#2-transport-order--trip-state-machine)
- [3. End-to-End Role-Based Journeys](#3-end-to-end-role-based-journeys)
  - [3.1 B2B Enterprise Partner Journey (B2B Portal)](#31-b2b-enterprise-partner-journey-b2b-portal)
  - [3.2 Admin Fleet Dispatcher Journey (Admin Portal)](#32-admin-fleet-dispatcher-journey-admin-portal)
  - [3.3 Commercial Driver Journey (Driver Mobile App)](#33-commercial-driver-journey-driver-mobile-app)
- [4. Critical Business Sub-Workflows](#4-critical-business-sub-workflows)
  - [4.1 Multi-Step Driver KYC Onboarding & Verification](#41-multi-step-driver-kyc-onboarding--verification)
  - [4.2 Atomic Trip Closure & Wallet Settlement Transaction](#42-atomic-trip-closure--wallet-settlement-transaction)
  - [4.3 Dual-Admin Monthly Invoicing Verification](#43-dual-admin-monthly-invoicing-verification)
- [5. Related Documentation](#5-related-documentation)

---

## 1. Master Operational Lifecycle Flowchart

```mermaid
flowchart TD
    Start(["B2B Partner books transport order<br/>(or Admin logs offline phone request)"]) --> OrderIntake["Order created with status: 'received'<br/>Public code generated: ORD-XXXXXX"]
    
    OrderIntake --> AdminReview{"Admin Dispatcher Decision"}
    
    AdminReview -->|"Reject with Reason"| OrderRejected["Order status: 'rejected'<br/>Partner notified via email<br/>Order closed"]
    
    AdminReview -->|"Accept Order"| OrderAccepted["Order status: 'accepted'<br/>Trip generated: TRP-XXXXXX<br/>Admin confirms Trip Amount (INR)"]
    
    OrderAccepted --> AssignCheck{"Driver Assigned at Acceptance?"}
    
    AssignCheck -->|"Yes"| TripAssigned["Trip status: 'assigned'<br/>Immutable driver snapshot frozen"]
    AssignCheck -->|"No"| TripUnassigned["Trip status: 'unassigned'<br/>Enters dynamic dispatch pool"]
    
    TripUnassigned --> DispatchAction["Admin inspects Driver Roster & Calendar<br/>Assigns available driver"]
    DispatchAction --> TripAssigned
    
    TripAssigned --> DriverView["Trip surfaces in Driver App 'Trips' tab<br/>(Direct dispatch - no driver rejection)"]
    
    DriverView --> PreSelfie["Driver captures live Pre-Trip Selfie<br/>POST /trips/:id/selfie"]
    PreSelfie --> StartTrip["Driver begins journey<br/>POST /trips/:id/start<br/>Trip status: 'ongoing'"]
    
    StartTrip --> InTransit["In Transit Execution<br/>- Real-time client trip tracking<br/>- Driver logs en-route expenses (tolls/parking)"]
    
    InTransit --> Arrival["Driver arrives at delivery destination<br/>Client receiver verifies cargo"]
    
    Arrival --> OTPHandover["Client displays 6-digit Closing OTP<br/>from B2B Portal trip screen<br/>Hands code over to driver"]
    
    OTPHandover --> CloseTrip["Driver enters 6-digit OTP & Closure Selfie<br/>POST /trips/:id/close"]
    
    CloseTrip --> AtomicClose["Database Atomic Transaction:<br/>1. Trip status: 'completed', end_time = NOW()<br/>2. Frozen company split applied (e.g. 30% driver)<br/>3. payroll_records entry inserted<br/>4. Driver wallet credited with driver_share_amount<br/>5. wallet_transactions credit audit logged"]
    
    AtomicClose --> MonthEnd["Month-End Corporate Billing"]
    MonthEnd --> Consolidate["Admin 1 consolidates closed trips<br/>Statement status: 'draft'"]
    Consolidate --> Admin1Sign["Admin 1 submits first approval<br/>Status: 'pending_verification'"]
    Admin1Sign --> Admin2Sign["Admin 2 (distinct user ID) submits approval<br/>Status: 'verified'"]
    Admin2Sign --> PublishStatement["Finance Admin publishes statement<br/>Status: 'published'"]
    PublishStatement --> PartnerInvoice["Statement published to B2B Partner Portal<br/>Offline institutional settlement"]
```

---

## 2. Transport Order & Trip State Machine

```mermaid
stateDiagram-v2
    [*] --> received: Order placed by Corporate Partner
    received --> accepted: Admin accepts order & sets trip amount
    received --> rejected: Admin rejects order with reason
    received --> cancelled: Partner cancels order before dispatch
    
    state "Trip Generated" as TripGen {
        [*] --> unassigned: Trip created without driver
        unassigned --> assigned: Admin assigns driver from roster
        [*] --> assigned: Trip created with driver specified
        assigned --> assigned: Admin reassigns to different driver
        assigned --> ongoing: Driver uploads start selfie & starts trip
        ongoing --> completed: Driver enters client 6-digit OTP & closure selfie
        assigned --> cancelled: Admin cancels trip
        ongoing --> cancelled: Emergency trip cancellation
    }
    
    accepted --> TripGen
    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
```

---

## 3. End-to-End Role-Based Journeys

### 3.1 B2B Enterprise Partner Journey (B2B Portal)

1. **Authentication**:
   - Partner logs in at `http://localhost:5174` with corporate email and password.
   - Enjoys session persistence with automatic token refresh.
2. **Order Intake**:
   - Fills out the order creation wizard (`/orders/create`): pickup location, delivery address, scheduled pickup date/time, vehicle category, and special delivery notes.
   - Addresses resolve using the backend's server-side Google Places autocomplete proxy (`/api/v1/geo/places/autocomplete`).
   - System calculates estimated driving distance (km), duration (minutes), and indicative fare.
   - On submission, an unguessable public reference code (e.g. `ORD-9K2M4X`) is generated and displayed.
3. **Live Dispatch Oversight**:
   - Partner tracks order progress on the Orders dashboard (`/orders`) and live Trip Tracking view (`/trips/:id`).
   - Milestones update in real time: `Order Received` ➔ `Accepted` ➔ `Driver Dispatched` ➔ `In Transit` ➔ `Arrived`.
4. **Client Delivery OTP Handover**:
   - The trip details screen displays the secure **6-Digit Client Closure OTP**.
   - Upon cargo delivery at the destination, the partner's on-site receiver inspects the goods and verbally shares this code with the driver.
5. **Auditing & Billing**:
   - Partners inspect completed trip closure dossiers with timestamps, driver identity selfies, and delivery photos.
   - Month-end consolidated invoices become downloadable in the portal once verified by two platform administrators.

---

### 3.2 Admin Fleet Dispatcher Journey (Admin Portal)

1. **Operations Dashboard**:
   - Dispatcher logs in at `http://localhost:5173`.
   - Views high-level KPI cards: incoming orders, active transit dispatches, verified online drivers, and pending driver KYC submissions.
2. **Orders Inbox & Pricing**:
   - Inspects inbound orders submitted by corporate partners.
   - Confirms or adjusts the gross freight price (`trip_amount`).
   - Accepts order to generate an operational trip record.
3. **Dynamic Driver Assignment & Reassignment**:
   - Reviews the live Driver Roster and Driver Calendar to identify available drivers with matching vehicle qualifications (`bike`, `car`, `truck`).
   - Assigns a driver to an unassigned trip, freezing the driver's credential snapshot in JSONB.
   - Retains flexibility to reassign the dispatch to a different driver before the trip starts. Once the trip starts (`ongoing`), driver reassignment is locked unless explicitly supported by business rules (e.g. documented emergency vehicle breakdown or medical relief).
4. **Driver KYC Compliance Queue**:
   - Opens the paginated KYC review queue (`/drivers`).
   - Inspects driver personal data, Driving License front/back images, Aadhaar card, PAN card, and emergency nominee details.
   - Approves the dossier to activate the driver and generate their digital wallet, or rejects with structured feedback and field-specific notes.
5. **Two-Person Billing Verification**:
   - Admin 1 consolidates closed trips for a billing month into a Draft statement.
   - Admin 1 submits initial approval.
   - Admin 2 (a different administrator user ID) inspects line items and submits secondary approval, transitioning the statement to `verified`. Finance Admin then publishes the statement to `published` status for corporate partner access.

---

### 3.3 Commercial Driver Journey (Driver Mobile App)

1. **Phone-First Signup & Dynamic OTP**:
   - Driver opens app on phone (`http://localhost:8081` or Expo Go).
   - Enters 10-digit mobile phone number.
   - If bypass mode is active, the app automatically pre-fills the configured demo OTP (`123456`). In live mode, an SMS OTP is verified.
   - Sets secure password.
2. **Multi-Step KYC Onboarding**:
   - Steps: 1. Personal & Address ➔ 2. Driving License ➔ 3. Aadhaar Card ➔ 4. PAN Card ➔ 5. Emergency Nominee.
   - Pincode autocomplete queries `/api/v1/geo/pincode/:pincode` for instant district and state resolution.
   - Driver captures identity face photo and uploads document proofs.
   - Submits dossier for administrative review.
3. **Duty Shift Management**:
   - Toggles on-duty/off-duty availability with one tap on the home dashboard.
   - Schedules working shifts on the driver calendar.
4. **Dispatch Execution & Financial Privacy**:
   - Dispatches assigned by administrators appear immediately in the "Trips" tab without an accept/reject barrier.
   - Customer gross freight fares and company commission percentages are completely hidden from the driver.
5. **Biometric Pre-Trip Selfie & Transit**:
   - Driver captures a live pre-trip face selfie before starting transit.
   - Taps "Start Trip", updating status to `ongoing`.
   - Logs en-route toll, parking, or fuel expenses by uploading receipt images.
6. **OTP Delivery Completion & Instant Payout**:
   - Upon arriving at the drop location, driver requests the 6-digit closing OTP from the recipient.
   - Driver enters the OTP and captures a final closure selfie.
   - On successful verification, the backend instantly completes the trip and credits the driver's digital wallet with their designated share (e.g. ₹1,500.00).
   - Driver inspects their updated wallet balance and transaction ledger on the "Wallet" tab.

---

## 4. Critical Business Sub-Workflows

### 4.1 Multi-Step Driver KYC Onboarding & Verification

```text
Step 1: Personal Info & Pincode (pincode auto-resolves District & State via Postgres cache)
   │
   ▼
Step 2: Profile Face Selfie (Live biometric capture)
   │
   ▼
Step 3: Driving License (Front image, Back image, License number, Expiry date, License type)
   │
   ▼
Step 4: Government Identity (Aadhaar front/back, PAN card image and number)
   │
   ▼
Step 5: Nominee Registration (Emergency contact name, relation, phone, ID proof)
   │
   ▼
Dossier Submission ──► Status: 'under_review' ──► Admin KYC Queue
                                                        │
                      ┌─────────────────────────────────┴─────────────────────────────────┐
                      ▼                                                                   ▼
              [Admin Approves]                                                    [Admin Rejects]
                      │                                                                   │
              - Status: 'active'                                                  - Status: 'rejected'
              - Digital wallet created                                            - Specific fields tagged
              - Push notification sent                                            - Driver re-uploads rejected step
```

### 4.2 Atomic Trip Closure & Wallet Settlement Transaction

When a driver submits the closing 6-digit OTP code (`POST /api/v1/trips/:id/close`):

1. **Validation**: The backend matches the submitted code against the trip's `closing_otp` and verifies `status === 'ongoing'`.
2. **Transaction Begin**:
   - Locks the `trips` row: updates status to `completed` and records `end_time = NOW()`.
   - Reads the snapshotted company revenue split (`driver_share_percent`, e.g. 30.00%).
   - Computes:
     $$\text{driver\_amount} = \text{trip\_amount} \times \left(\frac{\text{driver\_share\_percent}}{100}\right)$$
     $$\text{company\_amount} = \text{trip\_amount} - \text{driver\_amount}$$
   - Inserts record into `payroll_records` with status `'credited'`.
   - Acquires row lock on the driver's `wallets` entry: increments `balance += driver_amount`.
   - Inserts audit entry into `wallet_transactions` (`type = 'credit'`, `amount = driver_amount`).
3. **Transaction Commit**: Emits instant response to the driver displaying their credited earnings.

---

## 5. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and development accounts.
- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular boundaries.
- 📖 **[API Documentation](api-documentation.md)**: RESTful endpoints catalogue and Swagger reference.
- 📖 **[Security Guidelines](security.md)**: Cryptographic defenses, RBAC, and data masking.
- 📖 **[Database Documentation](database.md)**: Tables, constraints, and audit logs.
