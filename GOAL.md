# CAMPUSOS — Task Specification (GOAL.md)

This is the original task specification the app was built from, referenced in
`AI_USAGE.md`. It records the problem statement, required modules, rules,
rubric and submission package as verified from the competition portal on
2026-12-10, plus the proposed build confirmed by the participant. Internal
build-progress notes are not part of the specification and are omitted.

---

# CAMPUSOS — GenAI Mastermind (DATUM Society, CUI Sahiwal)

## Source (verified 2026-12-10)
- Problem Set 04 specification from the GenAI Mastermind portal (https://genai-mastermind-portal.vercel.app/), enrolled participant.
- Live portal checked 2026-12-10 ~23:00 PKT (no sign-in). Key live findings below;
  they differ in places from the screenshots, so build to satisfy BOTH versions.

## LIVE PORTAL — deadlines, solo rule, deliverables (2026-12-10)
- Registration deadline: **15 Dec 2026**. Final submission deadline (live-synced):
  **20 Dec 2026**. WARNING: first load before sync showed 28 Dec 2026 11:59 PM PKT.
  Plan to 20 Dec; confirm time/discrepancy with organisers. No resubmission, no email
  submissions, no late submissions. Submission form stays locked until registration closes.
- **Solo only**: 1 participant, 1 problem set, 1 project. No teams / shared projects.
  Must be built from scratch during the challenge window; pre-existing projects/templates
  not allowed. Evaluators: Muhammad Zulqarnain Haider (GE Vernova) and Dr. Rafia Inam
  (Ericsson Research / KTH). Async scoring via the 3-min video only — no live presentation.
- Live rubric (100%): Real-World Problem Solving 25, Innovation & GenAI Integration 25,
  Technical Execution & Engineering 20, Design & Usability 15, Impact & Presentation 15.
  (Screenshot rubric had same weights, different labels.)
- Live mandatory deliverables (6): 1 Deployed link (Vercel/Netlify/Render/Railway, no
  localhost), 2 Public GitHub repo (full code, README, commit history), 3 3-min demo video
  (YouTube/Drive public/unlisted, max 3 min), 4 Design files (Figma or screenshots),
  5 Project Documentation PDF (architecture, AI usage, features, setup), 6 AI Usage
  Disclosure (every AI tool + what it generated, no hidden prompts).
  ALSO satisfy the screenshot submission form: prompt-engineering log URL, architecture
  diagram, walkthrough/test instructions with demo credentials. Broken/private link =
  automatic DQ; non-functional deployment scores 0 on Technical Execution.
- Live CAMPUSOS modules (5): (1) Unified Campus Portal — one login, role dashboards
  Student/Faculty/Admin; (2) Paperless Admin Workflows — leave, fee, clearance,
  certificate requests with tracking; (3) AI Campus Assistant — answers questions,
  summarises notices, guides users; (4) Smart Scheduling & Notices — AI-summarised
  notices, timetable, exam/deadline reminders; (5) Analytics Dashboard — attendance,
  fee, application insights.
- Live success test: judge logs in as a student, asks the AI a campus question, submits
  a leave request, sees it in the admin dashboard — all from the deployed link.
- GenAI tools (ChatGPT, Claude, Gemini, Copilot, Cursor, v0, Bolt, Lovable, etc.) allowed
  IF disclosed; undisclosed AI use = DQ / treated as plagiarism. Architecture/decisions/
  understanding must be the participant's own — they must be able to explain every part.
- Code freeze at deadline; post-deadline edits flagged, may DQ.

## Problem
AI-Powered Smart Campus & Paperless University Management System.
Universities manage thousands of academic/admin tasks still on paperwork, repeated office
visits, disconnected systems for approvals, attendance, room bookings, document verification.
Build a unified digital platform connecting students, faculty, departments, administrators.

## Required capabilities — 4 modules (must all work end-to-end, not mockups)
1. **Digital Administrative Workflows** — submit/process applications online, multi-department
   approval tracking + deadlines; generate digitally verifiable documents; searchable audit history.
2. **Smart Academic & Resource Management** — monitor academic progress, flag students needing
   support, faculty analytical dashboards; book classrooms/labs/equipment, detect scheduling
   conflicts, optimise utilisation.
3. **Predictive Campus Operations** — forecast admin workload (admission / registration / exam
   periods); predict service-office overcrowding, recommend balanced schedules.
4. **Generative AI Campus Assistant & Management Intelligence** — answer policy/procedural
   questions using verified institutional records; monitor pending approvals, identify
   bottlenecks, generate performance reports.

## Demo scenario (must be the video's spine)
Student requests a character certificate → system verifies required info → forwards to
relevant staff for approval → generates a digitally verifiable certificate once approved.

## Rubric — 100 marks
- C01 Functional Completeness & Engineering Quality — 25
- C02 AI Engineering, Prompt Engineering & Innovation — 25
- C03 UI/UX Excellence, Data Management & Product Experience — 20
- C04 Problem Relevance, Practical Impact & Real-World Applicability — 15
- C05 Deployment, Security & Responsible AI — 15
- Tie-breaker: C01, then C02. Scores confidential, decisions final.

## Hard rules (DQ risks — do not violate)
- Functional end-to-end working **live web app** (URL). No static mockups / slide-only concepts.
  This is the opposite of the offline Tkinter semester project — do NOT reuse that approach.
- Real GenAI as the **core** engine, with structured prompts, reasoning, hallucination
  mitigation, confidence/limitations shown. A generic chatbot wrapper, or hardcoded/fake
  simulated AI responses, = penalised / disqualified.
- Disclose all models/APIs/open-source/third-party services. Label all demo data
  SAMPLE / SIMULATED — never present it as verified real-world records.
- Original work created for this competition. Public repo, README + .env.example.
  No hardcoded API keys/credentials/secrets in repo or client bundle. Server-side keys only.
- Role-based auth, input validation, prompt-injection guards, no sensitive-data leaks via
  dashboards/AI outputs. AI outputs advisory, with sources cited from the verified KB.
- Auditable: Git commit history, system prompts, API logs, DB schema must be explainable.
  Inability/refusal to explain any part = unverified work.
- Code freeze at deadline: judging uses the commit state recorded at the deadline.
  Post-deadline commits/edits = deduction / DQ.
- Pakistan context: low-bandwidth / low-end-device friendly, mobile-first, realistic local
  datasets/simulations with assumptions documented, clear deployment path for a university.

## Submission package (portal fields)
1. Working Application / Live Deployment URL *
2. GitHub Source Code Repository URL *
3. Public 3-minute Google Drive Demo Video Link * (Anyone with the link can view)
4. AI Chat / Prompt Engineering Log URL * (ChatGPT / Gemini / Claude share link)
5. System Architecture Diagram URL or uploaded image
6. Walkthrough & Test Input Instructions for Evaluators * (demo credentials, sample
   inputs, how the GenAI pipeline solves the problem)
7. IP declaration: original work, grant DATUM Society & CUI Sahiwal non-exclusive
   educational & showcase licence.
- Milestones: 1 Problem analysis & local constraints, 2 Architecture & data schema,
  3 Core app & end-to-end workflow, 4 Meaningful AI/GenAI pipeline, 5 Security/privacy/
  input-validation audit, 6 Final testing, 3-min demo video & deliverables.

## Proposed build (to confirm with user)
- Stack: Next.js (App Router) + TypeScript, deployed on Vercel; SQLite/Postgres via Prisma
  (start SQLite for local dev, Postgres for live); server-side Gemini API (free tier) for
  the assistant + forecasting explanations; deterministic rules/ML (regression + conflict
  detection) for predictions, with the LLM explaining them — never inventing numbers.
- Roles: Student / Faculty / Staff (department approver) / Admin. Seeded demo accounts.
- Core data: users, applications (type, status, approvals, deadlines), documents
  (verifiable code + hash), rooms/equipment bookings, timetable, academic records
  (sample), workload forecasts, audit_log (every action timestamped).
- GenAI: RAG over a small verified policy KB (seeded, citable passages); structured system
  prompt + function-style JSON outputs for bottleneck reports; confidence + "verified /
  unverified" labels; prompt-injection guardrails; every AI call logged (model, prompt
  version, latency) for the prompt-log deliverable. Offline fallback = clearly labelled
  rule-based KB search, NOT presented as AI.
- Verification: render every page, run end-to-end demo scenario, test with API key absent
  (fallback path) and present (live path), security checklist, then record 3-min video.
