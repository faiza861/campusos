# CAMPUSOS — Design Screenshots

> **File format note:** screenshots are stored here as base64 text
> (`*.png.b64`) because this repository is maintained through a text-only
> push tool — the same pattern as `assets-base64/` in this repo. To view
> one, decode it, e.g. `base64 -d 01-login-light.png.b64 > 01-login-light.png`
> (macOS/Linux) or in PowerShell:
> `[IO.File]::WriteAllBytes("01-login-light.png", [Convert]::FromBase64String((Get-Content -Raw 01-login-light.png.b64)))`.
> The decoded files are the original PNG screenshots, byte for byte.


Captured 12 December 2026 from the live deployment at
https://campusos-xoxh.vercel.app (desktop 1440 px wide, full page unless
noted; mobile 390 × 844). Read-only navigation only — no applications were
submitted, approved, paid or deleted for these shots; the one live action
was the AI Assistant question in shot 05.

**Sample data note:** all people, records, fees, attendance and applications
shown are seeded SAMPLE / simulated demonstration data. Certificates carry a
diagonal "SAMPLE, NOT VALID" watermark. CAMPUSOS is a student prototype for
the DATUM Society GenAI Mastermind (Problem Set 04), CUI Sahiwal — not an
official COMSATS system.

| File | Screen | Account / viewport | What it shows |
| --- | --- | --- | --- |
| `01-login-light.png.b64` | Sign in (light theme) | Public, 1440×900 | Sahiwal Campus photo panel, round COMSATS emblem, Student/Faculty/Officer/Admin tabs, registration-number student login, published demo accounts |
| `02-login-dark.png.b64` | Sign in (dark theme) | Public, 1440×900 | Same login in dark theme — the sign-in panel follows the theme toggle |
| `03-student-dashboard.png.b64` | Student dashboard | Student SP25-BCS-004, 1440 px full page | Request counts, 88% attendance, my requests with approval-stage badges, fee status PAID, latest notices |
| `04-my-requests.png.b64` | My Requests | Student SP25-BCS-004, 1440 px full page | New-application form with required-information verification checklist (enrolment, dues, discipline, 80% attendance rule) and the student's request list with delete-own-mistake option |
| `05-ai-assistant-roman-urdu.png.b64` | AI Campus Assistant | Student SP25-BCS-004, 1440 px full page | Live Gemini answer to the Roman Urdu question "hazri kam ho to kya hoga?" — grounded in sample policies, Confidence: High, sources cited (Medical Leave and Short-Attendance Condonation; Attendance Policy and the 80% Rule) |
| `06-clearance-detail.png.b64` | Clearance certificate application #3 | Admin, 1440 px full page | Per-office clearance status from real records — Library RETURNED (book issued + PKR 300 fine), Hostel BLOCKED (PKR 8,000 dues), Accounts BLOCKED (PKR 45,000 unpaid) — with approval timeline through Registrar final approval |
| `07-officer-clearance-queue.png.b64` | Accounts clearance queue | Accounts Officer, 1440 px full page | Officer decides only the Accounts part; blocked case with reason, approve disabled while unpaid, and the record-fee-payment section (Accounts officer only) |
| `08-admin-analytics.png.b64` | Analytics & Predictive Operations | Admin, 1440 px full page | Top bottleneck + suggested action first, 3-bullet management insight from exact computed numbers, turnaround/aging, attendance risk, fees, room utilisation, 4-week workload forecast from labelled simulated history, performance report |
| `09-certificate-cmp-demo26.png.b64` | Character Certificate CMP-DEMO26 | Public, 1440 px full page | White-paper certificate in both themes' place: emblem, good character and conduct statement, SAMPLE NOT VALID watermark, QR code, SHA-256 fingerprint, HMAC-SHA256 signature, live verify URL |
| `10-verify-valid.png.b64` | Verify a certificate | Public, 1440 px full page | Public verification of CMP-DEMO26 showing VALID — matches the CAMPUSOS demo record, with the certificate as held in the record and how verification works |
| `11-mobile-login.png.b64` | Sign in (mobile) | Public, 390×844 | Responsive mobile login: campus banner, theme toggle, role tabs and registration-number field with no overlap |
