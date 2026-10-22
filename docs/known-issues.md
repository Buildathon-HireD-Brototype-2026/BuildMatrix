# 📋 HireD Known Operational Boundaries, MVP Assumptions & Roadmap

This document outlines the architectural boundaries, business assumptions, and roadmap milestones for the **HireD Transportation Management System (TMS)**.

---

## 📑 Table of Contents

- [1. Phase 1 MVP Core Business Assumptions](#1-phase-1-mvp-core-business-assumptions)
- [2. Enforced Security & Privacy Safeguards](#2-enforced-security--privacy-safeguards)
- [3. Operational Boundaries & Offline Integrations](#3-operational-boundaries--offline-integrations)
- [4. Future Roadmap Milestones (Phase 2 & Beyond)](#4-future-roadmap-milestones-phase-2--beyond)
- [5. Related Documentation](#5-related-documentation)

---

## 1. Phase 1 MVP Core Business Assumptions

1. **Dispatcher Pricing Authority**:
   - Platform Administrators retain exclusive authority to confirm or adjust freight amounts (`trip_amount`) upon accepting an inbound order.
   - The agreed trip price remains editable until the trip enters the `completed` state, at which point amounts are permanently frozen.

2. **Automated Driver Assignment**:
   - Fleet dispatchers assign trips directly to drivers.
   - Drivers do not accept or reject assignments; dispatches appear immediately in the Driver App under active dispatches to ensure guaranteed enterprise fulfillment.

3. **Confidential Revenue Splits**:
   - Corporate commercial margins and company split percentages (`company_share_percent`) are strictly hidden from drivers.
   - Incomplete trips hide all financial metrics from the driver. Completed trips expose only the driver's designated payout share (`driver_share_amount`).

4. **Transit Expense Segregation**:
   - Operational transit expenses logged by drivers during transit (highway tolls, parking permits, fuel receipts) are itemized for client reimbursement and closure reports.
   - Route expenses are reimbursed independently and are not factored into or subtracted from the baseline revenue split calculation.

---

## 2. Enforced Security & Privacy Safeguards

1. **Dual-Admin Verification State Machine**:
   - Monthly corporate billing statements (`monthly_statements`) require approval from two distinct administrators before publishing.
   - If the same administrator attempts to submit the secondary sign-off, the request is rejected with `SAME_ADMIN_VERIFICATION_DENIED` (HTTP 403).

2. **Historical Rate & Profile Immutability**:
   - At trip creation and driver assignment, the system freezes immutable snapshots of driver credentials (`driver_snapshot`) and company commercial settings (`company_snapshot`) in JSONB.
   - Future updates to an enterprise partner's split ratio (e.g. changing from 30% to 35%) apply strictly to future trips and never recalculate historical transactions.

3. **Tenant & Driver Isolation**:
   - Corporate partners may query only orders and trips associated with their authenticated `company_id`. Cross-tenant queries return `404 Not Found`.
   - Drivers may query only trips assigned to their authenticated `driver_id` (`DRV-202`). Attempting to access another driver's trip ID returns `404 Not Found`.

4. **Biometric Pre-Trip Selfie & Closing OTP**:
   - Drivers must capture a live pre-trip selfie before the system allows transitioning a trip from `assigned` to `ongoing`.
   - Trip completion strictly requires the client's 6-digit closing OTP handed over at the destination, preventing premature or fraudulent closures.

---

## 3. Operational Boundaries & Offline Integrations

1. **B2B Billing Settlement**:
   - Corporate enterprise partners settle monthly invoices directly with HireD via institutional banking rails (NEFT, RTGS, Wire Transfer).
   - In-app payment gateways (e.g., Stripe, Razorpay) are not integrated in Phase 1 MVP; external transaction references (UTR numbers) are recorded by administrators.

2. **Driver Digital Wallet Withdrawals**:
   - Driver trip earnings are credited to digital wallets immediately upon OTP verification.
   - Actual cash-out disbursements to personal driver bank accounts are executed offline through fleet payroll batches.

3. **SMS OTP Gateway Fallback**:
   - For rapid developer onboarding and testing in regions with SMS gateway latency, administrators can activate dynamic OTP bypass mode with a configurable demo code (e.g., `123456`).

---

## 4. Future Roadmap Milestones (Phase 2 & Beyond)

| Milestone | Target Capability | Description |
|---|---|---|
| **M1** | **Direct Payment Gateway** | Automated B2B credit card and corporate NetBanking checkout for invoice payments. |
| **M2** | **Automated Driver Instant Payouts** | Direct integration with UPI / IMPS payout APIs for instant driver bank account cash-out. |
| **M3** | **Conversational Booking** | Omnichannel transport booking via dedicated WhatsApp and Telegram dispatch bots. |
| **M4** | **IoT Telematics & Live GPS Tracking** | Real-time OBD-II vehicle tracking, geofenced trip auto-start, and dynamic speed monitoring. |
| **M5** | **Granular Admin Role Tiers** | Fine-grained RBAC permissions distinguishing Dispatchers, KYC Compliance Officers, and Financial Accountants. |

---

## 5. Related Documentation

- 📖 **[Root Monorepo README](../README.md)**: Ecosystem overview and demo credentials.
- 📖 **[Architecture Guidelines](architecture.md)**: System design and modular boundaries.
- 📖 **[Technical Decisions (ADRs)](technical-decisions.md)**: Architectural decision records and engineering rationale.
- 📖 **[Security Guidelines](security.md)**: Cryptographic defenses, RBAC, and data masking.
