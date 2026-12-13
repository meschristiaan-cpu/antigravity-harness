# AegisMD — Application Screenshots & Demo Video

Visual showcase captured directly against the live full-stack `GOAL-001` build (`Node 22 + Express + node:sqlite + React/Vite`) at `1280×800`.

## End-to-End Demo Video

- **[`aegis_md_demo.webm`](./aegis_md_demo.webm)** (`1280×800` WebM) — Full walkthrough covering unauthenticated redirect, clinician sign-in (`Dr. Marcus Webb`), patient registration (`Elena Morales`, `MRN-DEMO-2026`), adding `DIAGNOSIS` & `ALLERGY` entries, category filtering, immutable amendment (`SUPERSEDED` → `ACTIVE`) and terminal voiding (`VOIDED` + disabled actions), anti-IDOR `403` isolation, and Admin (`Dr. Elena Vance`) SHA-256 `Chain Verified` Audit Trail with zero PHI.

## Application Screenshots

### 1. Clinical Portal Login Gate
![AegisMD Clinical Portal Login](./screenshots/01_login.png)

### 2. Register New Patient Modal
![Register New Patient Modal](./screenshots/02_register_patient_modal.png)

### 3. Clinician Patient Roster (Care-Team Scoped)
![Clinician Patient Roster](./screenshots/03_patient_roster.png)

### 4. Patient Dossier — Category Filter (`Allergies`)
![Dossier Category Filter](./screenshots/04_category_filter_allergies.png)

### 5. Immutable Clinical Entry Lifecycle (`SUPERSEDED`, `VOIDED`, `ACTIVE`)
![Clinical Entry Lifecycle](./screenshots/05_dossier_timeline_lifecycle.png)

### 6. Zero-Trust Anti-IDOR Isolation (`403 Access Restricted`, Zero PHI)
![Anti-IDOR 403 Access Restricted](./screenshots/06_rbac_isolation_403.png)

### 7. Admin Security & Clinical Audit Trail (`Chain Verified`, Zero PHI)
![Admin Hash-Chained Audit Trail](./screenshots/07_admin_audit_trail.png)
