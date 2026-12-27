# CAMPUSOS — 3-minute demo video script (timed spine)

Total: exactly 3:00. Record the screen at 1080p.
All data shown is SAMPLE / SIMULATED — say so in narration. The login footer
carries the single disclaimer
("Student competition project. Not an official university system."); certificates carry a SAMPLE, NOT VALID watermark.
The assistant answers from sample policies (not official university records).
Mention the competition only in narration and the end card.

Demo logins (password `demo1234` for all): student by registration number
`SP25-BCS-004` (Ayesha Khan) and `SP25-BCS-011` (Usman Ali, the unpaid
clearance student); Library Officer `library@campusos.demo`; Hostel Officer
`hostel@campusos.demo`; Accounts Officer `accounts@campusos.demo`; Admin /
Registrar `admin@campusos.demo`. Students sign in by registration number,
officers and admin by email (Officer / Admin tabs).

## 0:00–0:25 — Unpaid clearance is blocked (25s)

- "Clearance used to mean paper forms and self-declared checkboxes. In
  CAMPUSOS the offices decide from their own records — and an unpaid student
  cannot get a clearance certificate."
- Log in as **Usman Ali** (`SP25-BCS-011` / `demo1234`, Student tab) →
  **My Requests → Clearance certificate** → Submit. Show the three office
  parts (Library / Hostel / Accounts) and the **Accounts part BLOCKED**:
  unpaid fee balance PKR 42,500 from his fee record. No certificate can be
  issued while that balance stands, and the Registrar cannot approve yet.

## 0:25–0:50 — The student pays (Accounts officer records it) (25s)

- Log in as the **Accounts Officer** (`accounts@campusos.demo`, Officer tab)
  → Accounts Clearance & Fees. First show that approving Usman's Accounts
  part while unpaid is refused (blocked). Then **record the fee payment** of
  PKR 42,500 (only the Accounts officer can do this) → balance PKR 0.
- Narration: "The payment is recorded by Accounts, audit-logged, and only
  then does the Accounts part unblock."

## 0:50–1:35 — Three offices + Registrar approve (45s)

- As **Library Officer** (`library@campusos.demo`), approve only the Library
  part from the Library clearance queue.
- As **Hostel Officer** (`hostel@campusos.demo`), approve only the Hostel
  part. (Another office's part would be refused.)
- As **Accounts Officer** (`accounts@campusos.demo`), approve the Accounts
  part → "Offices cleared — awaiting Registrar".
- As **Admin / Registrar** (`admin@campusos.demo`, Admin tab) →
  **Applications** → open the clearance → **Approve** → the Clearance
  Certificate is generated automatically: white paper, large diagonal
  **SAMPLE, NOT VALID** watermark, `CMP-XXXXXX` code, SHA-256 fingerprint,
  HMAC-SHA256 signature and QR code.

## 1:35–2:00 — QR scanned, then tamper shows TAMPERED (25s)

- Log out → public **Verify** page → scan the certificate **QR** code (or
  enter the live demonstration code `CMP-LMKBUF`) → **VALID**: the printed fields match the CAMPUSOS demo
  record as signed, with the certificate picture shown.
- Tamper demonstration (local recording setup only, prepared before
  recording): run `npm run demo:tamper` against the local demo database,
  refresh `/verify?code=CMP-DEMO26` → **TAMPERED** (a printed field was
  altered, so the signature no longer matches). Then run
  `npm run demo:restore` and refresh → **VALID** again. Never run this
  against production — the script refuses non-local databases.

## 2:00–2:30 — Roman Urdu question answered with source (30s)

- Log in as the student (`SP25-BCS-004`) → **AI Assistant** → ask in Roman
  Urdu: **"mujhe character certificate kaise milega?"**
- Show the answer in Roman Urdu with the cited source, **Character
  Certificate Procedure**, from the sample policies, with its confidence
  label (and the honest offline label if no Gemini key is configured; with a
  key, Gemini answers in Roman Urdu from the same sample policies). Urdu
  script questions are answered in Urdu script the same way, and unrelated
  questions are refused rather than guessed.

## 2:30–3:00 — Admin bottleneck + close (30s)

- Log in as **Admin** (`admin@campusos.demo`) → **Analytics**. The first
  thing on the page is the **Top bottleneck** — the stage where the most
  applications are waiting — with one **Suggested action**. Below it: the
  3-bullet management insight (every figure computed from the database),
  approval turnaround, attendance and fee figures, and the workload forecast
  from the clearly labelled simulated history.
- Close: "CAMPUSOS: one login, paperless campus, records-based clearance,
  verifiable documents, and an assistant that answers in your language from
  sample policies it can cite. Built solo for the GenAI Mastermind, Problem
  Set 04."
- End card: deployed link, GitHub repo, demo credentials above.
