# CAMPUSOS — Final demo video script (maximum 2:55)

Total planned length: **2:55** (under 3:00). Spoken words: **296**
(maximum 380), short plain sentences at a calm pace, with pauses for
clicks. Record the **live site** (https://campusos-xoxh.vercel.app),
full-screen, 1080p, text readable. Captions ON and checked against
the exact words below — judges may watch muted. No background music,
or very low under the voice.

The script follows the portal order: (1) the problem, (2) architecture
and major features, (3) a complete working user scenario, (4) the role
of AI with realistic inputs and outputs, (5) impact and scalability.

## Before recording — data reset (important)

1. **Reset production demo data first** (re-seed from your laptop using
   `.env.production`, same `CERT_SECRET` as Vercel) so every scene
   starts clean. Never show `.env` files, keys, or database strings.
2. One silent practice run of every click. Pre-open separate browser
   windows/profiles per role (student, faculty, admin) to save
   switching time.
3. **After recording, reset the demo data again** the same way, so
   judges see the identical clean state. Do not reseed after final
   submission / code freeze (freeze: 17 Dec).

## Recording the AI clips (quota plan)

The free Gemini quota is 5 requests per minute, so plan every AI
click **at least 60 seconds apart in real recording time**:

- **Clip A** — Scene 3, Smart Request (`mujhe job ke liye character
  certificate chahiye` → Fill form with AI). Record this first.
- **Clip B** — Scene 4, assistant question (`hazri kam ho to kya
  hoga?`). Record it at least 60 seconds after Clip A.
- **Clip C** — Scene 4, refusal question ("How many blocks exist in
  CampusOS Demo University?"). Record it at least 60 seconds after
  Clip B, in case retrieval calls Gemini.

Record Clips A, B and C as separate takes and edit them into the
timeline below; record the non-AI scenes in between while you wait.
If an AI answer comes back labelled as the offline fallback, wait a
minute and re-record that clip — never present a fallback as Gemini.

## Timed scenes, exact words, and captions

### Scene 1 — 0:00–0:10 — The problem (10s)
**On screen:** Live login page, URL visible, logo and headline.
**Caption:** **Paperwork queues hurt students**
> "In Pakistan, university paperwork still means long queues, lost
> forms, and certificates nobody can verify. CAMPUSOS makes that work
> paperless."

### Scene 2 — 0:10–0:20 — Architecture (10s)
**On screen:** `architecture.svg` full-screen; point to the browser,
the Next.js server, the database, and Gemini on the server side.
**Caption:** **One app, server-side security**
> "One Next.js app serves students and staff. Server-side roles
> protect every record. Gemini runs only on the server, with a
> labelled offline fallback."

### Scene 3 — 0:20–1:28 — Character certificate, complete (68s)
**On screen:** Student Ayesha `SP25-BCS-004`, New Request. Tap اردو
once so the menu and form switch to Urdu right-to-left, tap English
back. Smart Request: type exactly
`mujhe job ke liye character certificate chahiye`, Fill form with AI
(Clip A), show the filled form and the required-information checklist
checked from her record. If the purpose box is empty after Smart
Request, type "Job application" before submitting. Submit. Faculty
window approves step 1.
Admin window gives final approval. Certificate opens; show the QR
code, then the public verify page: VALID.
**Caption:** **Certificate approved and verifiable**
> "Ayesha needs a character certificate for a job. She writes one
> sentence in Roman Urdu. AI fills the form, but I review and submit it, and people make every approval. Before submitting, she switches
> the interface to Urdu, then back to English. Now the system
> verifies the required information from her record: enrolment, fees,
> discipline record and attendance. It forwards the request to
> relevant staff for approval. Her batch advisor approves first. Then
> the registrar gives final approval. Once approved, it generates a
> digitally verifiable certificate. The QR code opens the public
> check: VALID. Changes to the signed record are detected."

### Scene 4 — 1:28–1:58 — The AI assistant (30s)
**On screen:** Assistant. Ask `hazri kam ho to kya hoga?` (Clip B);
show the Roman Urdu answer, its sources, one confidence value, and
"Why this answer". Then ask "How many blocks exist in CampusOS Demo
University?" (Clip C); show the refusal with no sources.
**Caption:** **Grounded answers, honest refusals**
> "The assistant searches sample policies before answering. It shows
> its sources and one confidence value. Asked something outside those
> policies, it refuses instead of guessing. The assistant can only
> answer questions. It cannot approve, change or delete anything, and
> each role only sees its own data."

### Scene 5 — 1:58–2:08 — Clearance blocked (10s)
**On screen:** Usman `SP25-BCS-011` clearance detail: Accounts
BLOCKED, PKR 42,500 unpaid. Do not resolve it — blocked is the point.
**Caption:** **Unpaid fees block clearance**
> "Clearance needs Library, Hostel, and Accounts. With PKR 42,500
> unpaid, Accounts blocks it. No self-declared checkboxes."

### Scene 6 — 2:08–2:18 — At-risk student (10s)
**On screen:** Support queue: Ayesha flagged, CS-203 lab 75% despite
an 88% overall average; her assigned counsellor case.
**Caption:** **Rules flag students early**
> "Clear rules, not AI guesses, flag Ayesha: one lab at seventy-five
> percent, despite an eighty-eight percent average. A counsellor is
> assigned."

### Scene 7 — 2:18–2:28 — Booking clash stopped (10s)
**On screen:** Faculty Room Booking: book Lab 1 over an existing
booking; show the clash refusal and the suggested free slot.
**Caption:** **Booking clashes stopped instantly**
> "Booking Lab One over an existing class is refused instantly, with
> the next free slot suggested."

### Scene 8 — 2:28–2:40 — Bottleneck, forecast, audit (12s)
**On screen:** Admin Home & Analytics: bottleneck and suggested
action first, workload forecast card with its simulated-history
label, then Audit Log search for the certificate approval.
**Caption:** **Bottlenecks, forecast, audit trail**
> "Admins see the bottleneck first. This forecast uses simulated
> history, labelled honestly. Every approval is searchable in the
> audit log."

### Scene 9 — 2:40–2:55 — Impact, scalability, limits (15s)
**On screen:** Back to the live login page, URL visible; end still.
**Caption:** **Fewer queues, honest limits**
> "The result: fewer queues, fewer lost forms, earlier help. Pilot
> one department, then scale campus-wide. Limits are honest: free
> hosting and Gemini quota, and no offline mode. 434 automated tests
> pass. Thank you."

## If you run over — cut in this order

1. Scene 7 (booking clash) — cut the whole scene; it is the least
   central to the required scenario.
2. Scene 5 (clearance) — shorten to the BLOCKED screen with only the
   last two sentences.
3. Scene 8 — drop the audit-log search shot; keep bottleneck and the
   simulated-history label.
4. Scene 2 — hold `architecture.svg` for 6 seconds instead of 10;
   keep the spoken lines.
5. Scene 6 — drop "A counsellor is assigned." and show the case only.
Never cut Scene 3's approval chain or QR verify, Scene 4's refusal,
or the honest limits in Scene 9.

## Scene-to-rubric map (100 marks)

| Scene | Rubric category it earns marks in |
|---|---|
| 1 Problem | Problem Relevance, Practical Impact & Real World Applicability (15) |
| 2 Architecture | Deployment, Security & Responsible AI (15); Functional Completeness & Engineering Quality (25) |
| 3 Character certificate | Functional Completeness & Engineering Quality (25); UI/UX Excellence, Data Management & Product Experience (20); AI Engineering, Prompt Engineering & Innovation (25) |
| 4 AI assistant | AI Engineering, Prompt Engineering & Innovation (25); Deployment, Security & Responsible AI (15) |
| 5 Clearance blocked | Functional Completeness & Engineering Quality (25); Problem Relevance & Impact (15) |
| 6 At-risk student | Problem Relevance & Impact (15); UI/UX & Data (20) |
| 7 Booking clash | Functional Completeness & Engineering Quality (25) |
| 8 Bottleneck/forecast/audit | UI/UX Excellence, Data Management & Product Experience (20); Functional Completeness (25) |
| 9 Impact and limits | Problem Relevance & Impact (15); Deployment, Security & Responsible AI (15) |

## Claims — checked against the repo (not spoken, for questions)

- **434 automated tests** pass (`TESTING.md`, last verified run).
- **At-risk detection is rule-based** (attendance and marks thresholds
  shown on screen), not an AI prediction. **The workload forecast is
  fitted to simulated history** and labelled that way; it is not AI
  and not real university data.
- 88% overall average / CS-203 lab 75% / PKR 42,500 unpaid are seeded
  sample records (`prisma/seed.ts`), labelled sample data on screen.
- AI evaluation records (`docs/ai-evaluation.md`), say only if asked:
  "We tested 30 questions. The first run scored 29; after one fix, the same set scored 30. On 10 new questions, it passed 9." Those two
  runs were against the **live deployed site**. The 40-question sets
  (37/40, then 39/40, then 40/40 across all roles) and the first
  26/26 suggested-questions run used a **local production build with
  real Gemini** while deployment was rate-limited. On 14 Dec 2026 the
  final live check passed on the deployed site, including all 26
  suggested questions, Smart Request, and the full certificate flow
  with QR VALID and a newly created certificate revoked; TAMPERED was
  not tested live (it needs a production database edit) and is covered
  by the local test suite. Never claim everything was live-tested.

## Recording checklist

- [ ] Data reset before recording; reset again after
- [ ] AI Clips A, B, C recorded separately, each AI click at least
      60 seconds after the previous one, then edited together
- [ ] Live URL visible; no localhost, keys, or `.env` in frame
- [ ] Urdu switch shown once, clearly (Scene 3)
- [ ] Sources, confidence, refusal, QR VALID, and BLOCKED readable
- [ ] Bold caption on every scene, 3–6 words, checked against speech
- [ ] Spoken numbers match the repo on recording day (434 tests)
- [ ] Total length 2:55 or under; upload as the public Google Drive
      video and test the link in a private window before submitting
