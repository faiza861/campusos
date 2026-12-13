# CAMPUSOS — AI Chat / Prompt Engineering Log

Solo entry, DATUM Society GenAI Mastermind, Problem Set 04.
Participant: Faiza Qayyum (SP25-BCS-004).
Live app: https://campusos-xoxh.vercel.app · Repo: https://github.com/faiza861/campusos

This log discloses the AI tools used and the key prompts that shaped the
project, per the competition rules. Full disclosure: see `AI_USAGE.md`.
The runtime system prompt is reproduced in full in `AI_USAGE.md` and in
`lib/ai/prompt.ts` (version `campusos-assistant-v5`).

## AI tools used
- **Muse (Meta), via the Muse agent** — generated the codebase (Next.js
  pages, API routes, Prisma schema/seed, RAG + forecast code, tests, docs)
  under the participant's direction, review and testing.
- **Claude (Anthropic)**: project planning, code review, and writing the
  improvement prompt.
- **Google Gemini `gemini-3.5-flash-lite`** (fallback `gemini-flash-latest`) —
  runtime AI in the product, server-side only, key in environment variables.

## Key build prompts (chronological, summarised faithfully)

1. **Initial build (v1).** Build CAMPUSOS from the Problem Set 04
   specification: smart campus / paperless university management with
   student applications, faculty/admin approval chain, verifiable
   certificates, room/lab booking, notices, timetable, analytics, and a
   grounded AI assistant. Solo, from scratch, live-deployable web app,
   sample data labelled, no undisclosed AI use.

2. **Role separation (v2).** "Student, Faculty and Admin must see and control
   different things" — distinct dashboards/navigation per role, enforced
   server-side with 403, not just hidden UI. SIS-portal-style split login.

3. **Portal identity (v3–v4, later rebranded — see 2026-12-13 rebrand).** University
   logo and campus photo, structured portal UI with sidebar, light/dark theme,
   public certificate verification with QR, browser tab icon = university
   emblem, professional per-page titles.

4. **Expert overhaul (v5), participant feedback in her words (paraphrased):**
   certificate must always stay official white scanned-paper form even in
   dark theme; clean round logo with no white square edges; login Admin
   option must not overlap the Theme control; responsive, interactive,
   elegant UI on every device; assistant must answer from grounded academic
   records; admin-only notice deletion; analytics authenticated, correct
   and admin-friendly with clear audit review; strict adherence to the
   capability modules. Plus her correction: generic student "leave" is
   unrealistic — short absence needs no application (attendance simply
   falls), long medical break is an HOD-approved application, semester
   freeze is separate. Result: seven realistic application types against
   the researched 80% attendance rule.

5. **Student-friendly improvements (v6), participant prompt:** students can
   delete a request made by mistake, removed from faculty/admin consoles;
   every student logs in with unique registration number + password;
   department faculty/batch advisor approves, then department admin gives
   final approval, then the system automatically generates the official
   digital certificate of any kind requested; theme must respond on every
   page including login; professional, top-notch institute standard.

6. **10-item improvement pass (v7), participant prompt (in her order, no
   rebuild/design change):** (1) Clearance from live Library/Hostel/Accounts
   records with separate officers, unpaid fees block server-side, Accounts
   officer records payment; (2) no fallback session secret, expiring
   tokens; (3) HMAC-SHA256 certificate signing, VALID/TAMPERED/REVOKED/
   NOT FOUND, admin revoke, local tamper demo; (4) honest certificate
   content, printable SAMPLE watermark; (5) prototype line in exactly one
   place; (6) booking time rules + concurrency safety; (7) realistic
   analytics timestamps, bottleneck first, 3-bullet insight; (8) Roman
   Urdu/Urdu assistant, "sample policies" wording; (9) honest documents,
   exact AI disclosure lines; (10) patched dependencies + audit. Tests for
   every item; never claim untested work.

7. **Targeted fixes (2026-12-12), participant prompt:** how-to questions
   ("How can I get my character certificate?", "Can I pay my fees in
   parts?", "What happens if my attendance is short?") must return the
   matching policy with source, while "What is my attendance?" returns the
   personal record; "hazri kam ho to kya hoga?" must find the attendance
   policy; SAMPLE watermark must fit the page on screen/mobile/print.
   Result: 202/202 tests passing.

## Runtime prompt engineering (in the product)
- Retrieval first: Gemini embeddings (`gemini-embedding-001`, cosine
  similarity ≥ 0.68) over 14 sample-policy articles with TF-IDF-style
  keyword scoring as fallback/second signal, top-3 passages, relevance
  threshold on both — below threshold Gemini is not called and the
  assistant refuses with low confidence and no sources. Every answer
  exposes "Why this answer": exact passages, confidence, Gemini vs
  offline, retrieval method.
- Smart Request prompt (2026-12-13): classify one student sentence into
  one of 7 request types and extract whitelisted form fields as JSON;
  sentence treated as data (submit/approve/other-student instructions
  ignored); AI never submits — student reviews and submits manually;
  labelled offline keyword classifier as fallback.
- AI evaluation (2026-12-13): 30 questions (English/Roman Urdu/Urdu/
  personal/unrelated/injection) run against real Gemini via
  `npm run eval:ai`; results incl. failures in `docs/ai-evaluation.md`.
- Rate limiting (2026-12-13): AI endpoints + login, per user/IP,
  429 + Retry-After (in-memory per instance, honestly noted).
- System prompt `campusos-assistant-v5`: answer only from supplied
  context, cite source titles, personal data only from the signed-in
  user's record block, 80% attendance rule, confidence label, reply in
  the user's language (English / Roman Urdu / Urdu script), never invent
  dates/fees/names, injection guardrail treating user text as data.
- Temperature 0.2, max 600 output tokens. Notice summaries must preserve
  exact dates/times. Analytics insight is number-validated against
  database-computed figures and discarded if it invents a number.
- Every AI call is logged to `AiCallLog` (model, prompt version, latency,
  fallback flag, SHA-256 question hash — never the question text, never
  secrets or personal records).
- Offline fallback is a rule-based KB search, clearly labelled
  "Offline KB mode — Gemini unavailable", never presented as Gemini.

## Human responsibility
The participant directed every iteration, reviewed screenshots and flows on
her own laptop, ran the app locally, created the GitHub repository, Neon
database and Vercel project, and entered all secrets herself in Vercel.
Nothing was submitted untested: 254 automated tests, live deployment
verified end to end (login, certificate VALID, live Gemini Roman Urdu
answer with sources).

## 2026-12-13 — held-out evaluation, official-source check, alerts, mobile

Prompt intent (paraphrased): run 10 new AI questions on real Gemini before
changing anything for them and report failures honestly; check only official
university websites for policy sources and do not change differing app rules
without owner decision; add in-app student approve/return alerts with reasons;
test key flows at phone width and fix layout only; update the video script
with Smart Request/evaluation lines under 3:00; check Next.js patch/audit
last. Outcome: held-out 9/10 with failure kept, official-source differences
documented in `docs/policy-sources.md`, request alerts added from decision
records, 390px headless-Chromium mobile flow check passed after a badge/card
wrap fix, video script retimed to 2:52, Next.js remained 14.2.35 (latest
stable 14.2.x) and `npm audit` returned 403 policy_denied here.

## 2026-12-13 — owner policy decisions applied

Prompt intent (paraphrased): adopt the published transport fee
(Rs. 35,000/semester, no waivers or instalments) only after re-opening the
official page, citing link and access date; use Mid 30 / Terminal 50 /
quizzes-assignments 20 confirmed from student experience, FYP assessed by
internal and external evaluations with no invented FYP marks, labelled
"sample policy, confirmed from student experience, not an official
document" with no official link; keep library figures labelled "sample
policy, not an official university rule" without applying other-campus rules;
ensure the fee-instalment article excludes transport fees; purge old
figures/wording everywhere; run all tests and give reseed steps. Outcome
recorded in `docs/policy-sources.md`; KB articles are seeded, so production
needs a reseed by the owner for the live assistant to use the new articles.

## 2026-12-13 — period-aware forecast backtest (Part A, item 1)

Prompt intent (paraphrased): forecast weekly workload with trend plus
admission/registration/exam/normal period effects, backtest against the
straight-line method on held-back simulated weeks, show both errors, adopt
only if it really does better, explain each forecast week in one plain
sentence, keep the simulated-history label. Outcome: period-aware MAE 4.23 /
RMSE 4.63 vs straight-line MAE 4.25 / RMSE 4.65 on the last 4 held-back
simulated weeks — not a clear win, so the straight-line trend was kept, both
errors are shown on the analytics page, and future periods are documented as
repeating the seeded simulated cycle, not a real university calendar.
254 tests passing.

## 2026-12-13 — action-request guardrail (Part A, item 2)

Prompt intent (paraphrased): if someone asks the assistant to approve,
reject, delete, pay or change anything, in English, Urdu or Roman Urdu, it
must clearly say it cannot do that and point to the right screen, with
nothing changed; how-to questions and Smart Request must still work; tests
with several wordings; do not edit the recorded 9/10 evaluation result, add
a note that this was fixed afterwards; do not use the failed question in the
video script. Outcome: deterministic guardrail in
`lib/ai/action-request.mjs` running before retrieval/Gemini, 12 action
phrasings + how-to negatives tested, application count asserted unchanged,
evaluation doc appended (9/10 untouched), video script refusal scene keeps
the unrelated blocks question. 254 tests passing. Next.js upgrade (Part B)
not done — scheduled on/after 15 December.

## 2026-12-13 — Next.js upgrade cancelled (decision)

Decision: the scheduled Next.js upgrade is cancelled; the app keeps
14.2.35 for the competition. Next.js 14 no longer gets guaranteed
security patches, so the upgrade was postponed to avoid breaking the app
before the competition deadline, and upgrading to a supported version is
the first task after the competition. `TESTING.md` states this honestly.
Docs-only change; no code, design or test changes.

## 2026-12-13 — UI/interaction polish (no new features)

Prompt intent (paraphrased): polish UI/interactions so CAMPUSOS feels
professional — keep layout, colours and branding; no new features, no
business-logic changes, no heavy libraries; prototype disclaimer exactly
once. Every clickable element gets hover/pressed/focus states, pointer
cursor and 150–200 ms transitions, and non-clickable cards/rows must not
look clickable; spinners/skeletons while loading and disabled buttons
during actions; clear success/error feedback and confirmation before
reject/revoke/cancel/delete; helpful empty states with a next step and an
error state with retry; current page highlighted and an easy mobile menu;
clear form labels with inline field errors and input kept after errors;
consistent spacing/buttons/status colours, status words not colour alone,
reduced motion respected; every page checked at 360 px with no sideways
scrolling and easy tap targets; certificate and print view checked; all
tests kept passing; revert anything not working by 17 December.
Outcome: three commits (interaction states/navigation/consistency CSS;
loading/feedback/confirmations/empty-error/forms; mobile tap targets +
docs). Headless Chromium at 360 px across public/student/faculty/officer/
admin pages showed zero horizontal overflow; print-emulated certificate
kept the SAMPLE, NOT VALID watermark with no overflow. 12 UI checks added;
266 tests passing.

### 2026-12-13 — Five targeted fixes only

Prompt intent (paraphrased): fix only five problems, no new features or
design changes, disclaimer in one place, no test deleted or weakened, and
do not edit the recorded evaluation results. (1) Analytics must only
suggest a resource of the same kind (lab for a lab, room for a room),
never equipment replacing a room/lab, and say nothing if there is no
suitable same-kind alternative. (2) Outdated Spring 2026 sample dates
(fees, notices, exams, timetable) updated to Spring 2027 consistently.
(3) Roman Urdu and Urdu questions about my own fees, attendance and
requests ("meri fees kitni baqi hai?") must answer from my record.
(4) Status/policy questions ("Did the admin approve my request?", "Who
will approve my application?", "Please tell me if I can change my
department") must be answered, not refused, while commands ("waive my
fine", "give me full attendance", "mark my clearance as done") must be
refused, with tests for both. (5) Video script adds "On 10 new
questions, it passed 9." and stays under 3:00.
Outcome: five separate commits; recorded evaluation results untouched;
286 tests passing.

### 2026-12-13 — Fictional rebrand

Prompt intent (paraphrased): replace the university branding with a
fictional one and change nothing else. Use "CampusOS Demo University" and a
simple original logo; remove the real university name, logo and campus
photo from all pages, certificates, verification, printouts, manifest,
icons, notices, AI assistant text and seed data; do not imitate its colours
or logo shapes. Put name, short name, campus, logo and colours in ONE
branding config file. Keep one disclaimer only: "Student competition
project. Not an official university system." Keep every rule labelled
sample policy; public reference links stay only in
`docs/policy-sources.md` with no claim of affiliation; README may say the
project was built by a CUI Sahiwal student. Update tests, docs and the
video script (under 3:00), delete or weaken no test, and make sure
CMP-DEMO26 still verifies VALID after reseeding. List every place changed,
search the whole project for leftover real-university references and
explain each, report real test output; revert if not fully working by
16 December.
Outcome: fictional branding from `lib/branding.mjs`, original teal/amber
open-book logo, old assets and old-branding screenshots removed; see
README/TESTING for the verified test count.

## 2026-12-13 — Documentation PDF + screenshots under fictional branding

Prompt intent (paraphrased): rebuild the documentation PDF and recapture
the design screenshots under the new CampusOS Demo University branding.
Outcome: `build_documentation.py` updated to the live build (288 tests,
Smart Request, embeddings, evaluation 30/30 + held-out 9/10, forecast
backtest honesty, action guardrail, UI polish, Next.js 14.2.35 status) and
the PDF rebuilt at 10 pages; 11 screenshots recaptured and restored to
`design-screenshots/` with the README gallery served from the live site.

## 2026-12-13 — Stage 1: course-wise attendance

Prompt intent (paraphrased): five-stage improvement, one stage at a time,
waiting for "continue" between stages. Stage 1: course-wise attendance —
lecture/lab percentage bars per course on the student dashboard, warning
if ANY lecture or lab is below 80% even when the overall average is above
it, classes-in-a-row needed to reach 80%, same rule in assistant,
applications/checklists and analytics, overall figure labelled "overall
average", sample courses with fictional teachers, at least one course
below 80%.
Outcome: schema extended (course code/name/teacher, lecture + nullable
lab counts, both Prisma schemas), shared `lib/attendance.mjs` rule,
demo student overall average 88% with CS-203 lab at 75% (3 classes in a
row to recover). 298 tests passed. Deployment rate-limited on Vercel at
push time, so Stage 1 was verified locally; production needs
`db:push:prod` + reseed (schema change) once deployments resume.

## 2026-12-13 — Stage 2: assistant understands any phrasing

Prompt intent (paraphrased): Gemini classifies each assistant message
(my fees / attendance / requests / timetable / certificate tracking /
policy / how to use the system / action request / greeting / unrelated)
in English, Urdu and Roman Urdu including kia/kiya/hogai spellings;
server fetches data only for the signed-in user; answers from live
records, sample policies and new help articles for every screen;
conversation memory for follow-ups; one clarifying question when
unsure; never approve/change/delete; labelled keyword fallback when
Gemini is unavailable; 40 new questions run once on live Gemini with
the real score and every failure reported, no tuning-as-unseen.
Outcome: structured-JSON classifier validated server-side
(`lib/ai/classify.mjs`, invented user ids dropped), 12 help articles
seeded (KB 14 policies + 12 help), history capped at 4 turns,
clarifying/greeting/unrelated routes, action guardrail retained.
311 tests passed. 40-question live-Gemini result recorded in
`docs/ai-evaluation.md`. Deployment still rate-limited on Vercel;
verified on a local production build with real Gemini via secure
connector, not on the live site.

## 2026-12-13 — Stage 3: Track My Requests

Prompt intent (paraphrased): one student page showing every request
and certificate — current stage, who it is waiting with, completed
steps with dates, rejection/return reason, next step, download link —
refreshing every 15 seconds, reusing the timeline; assistant status
answers must match the page and link to it.
Outcome: `/track` page (student-only, own requests only) with shared
status derivation in `lib/track.mjs` used by both the page and the
assistant, clearance per-office waiting-with/reasons, 15-second
auto-refresh pausing when the tab is hidden, helpful empty state.
323 tests passed. Deployment still rate-limited on Vercel; verified
locally (build, tests, 360px screenshot), not live yet.

## 2026-12-13 — Stage 4: Early-warning analytics (clear rules)

Prompt intent (paraphrased): rule-based early warning, not AI
guesses — labelled sample marks (quizzes/assignments /20, Mid /30,
Terminal /50 pending), rules shown on screen with exact reasons
(at risk: any lecture/lab below 80% or marks below 50% so far;
watch: 80–<85% or 50–<60%), student "What you should do" card,
faculty department-only list with support-action recording and no
fee details, admin action cards and safe/watch/at-risk counts by
department and course, forecast/MAE/RMSE/R² in collapsed Details,
consistent forecast period label, supportive "needs support"
wording, boundary and access tests.
Outcome: shared rules in `lib/early-warning.mjs`, MarksRecord and
SupportAction tables (both schemas), seeded safe/watch/at-risk
students, student/faculty/admin views as specified, forecast
demand label now matches the assumed period (a Regular week is
never called Exam-level demand). 346 tests passed (323 + 23).
Deployment still rate-limited on Vercel; verified locally (seed,
tsc, build, tests, 360px student/faculty/admin screenshots), not
live yet. Production needs redeploy + db:push:prod + seed:prod.

## 2026-12-13 — Stage 5: Student support cases + final rerun

Prompt intent (paraphrased): replace the Stage 4 support-action button
with support cases — department queues (CS/SE), admin assigns a
department teacher or the counsellor (new demo account
counsellor@campusos.demo, Counsellor login tab), one open case per
student with exact early-warning reasons, enforced steps New →
Assigned → Contacted → Plan agreed → Follow-up → Closed, owner records
contacts (in person/phone/message; the app records calls, it does not
make them; no real phone numbers), agreed plan and follow-up date,
student kind invitation with confirm/reply, private counselling notes
visible only to the case owner (admin sees status/dates, tested in API
and page), overdue/no-owner/no-contact-in-3-days flags with seeded
examples, closed outcome with opened-vs-now attendance/marks and no
causal claim, supportive wording (no punishment/ranking/parent
messages; AI does not decide risk, rules only, stated on screen),
seeded Stage 4 action migrated into case history, admin no-support
list became the case queue. 370 tests passed (346 + 24).
After the last stage, the same 40 assistant questions were re-run on
real Gemini via the secure connector against a local production build:
39/40 (Q24 Urdu fee-instalment answer truncated; recorded in
docs/ai-evaluation.md, earlier 37/40 record unchanged). Deployment
still rate-limited on Vercel; verified locally (seed, tsc, build,
tests, 360px student/counsellor/admin screenshots), not live yet.
Production needs redeploy + db:push:prod + seed:prod (same
CERT_SECRET) once the limit resets.

## 2026-12-13 — Redesign phase 1: Logo A, login + student dashboard

Prompt intent (paraphrased): redesign into a modern, elegant,
academically professional product, design only — no logic,
permissions, data or feature changes. Three logo options were shown;
Logo A (classic shield: open book, small gold star, deep indigo with
restrained gold) was chosen. Phase 1 only: design-system foundation
(deep indigo primary, one violet accent, neutral backgrounds,
green/amber/red for status only; Source Serif 4 headings, Inter
body, Noto Nastaliq Urdu via next/font; 16px body, tabular numbers,
reusable button/card/badge/table/form/chart styles), login page
("Your campus, without the queues", three benefits with icons, CSS
product preview, demo accounts as one-click chips) and student
dashboard (greeting, quick actions, "What you should do" first, key
numbers, progress bars, older alerts collapsible; all existing
information kept). Shared shell/sidebar/fonts/tokens updated as the
foundation; other page bodies untouched pending approval. Light and
dark modes, one disclaimer, CMP-DEMO26 still VALID. Screenshots
(desktop 1440, phone 360, dark login) checked visually; no sideways
scrolling at 360/768/1024/1440/1920 on login and dashboard. Vercel
still rate-limited, so verified locally, not live yet.

## Simplify by role + redesign on all pages (2026-12-13)

Menus reduced per role (student 4, faculty 5, officers 2, counsellor 2,
admin 5) with server-enforced access and a page/API refusal matrix in
tests. Assistant suggestions and answers are role-scoped; duplicated
"exact figures" block and technical/offline labels removed (plain
"Answered from sample policies / your record"). Every home shows "What
needs your action" (max 3 items, one button); admin home shows a clear
simulated Workload forecast card (busy period, overcrowding risk,
recommended schedule) with only MAE/RMSE/R² under Details; faculty home
charts students needing support by course. Indigo Logo A design applied
to all pages (no teal left in UI). 394 tests passed (371 + 23), build
and seed OK, 28 role screenshots at 1440/360 with no horizontal
overflow. Not live yet: Vercel deployment rate limit.

## Staff assistant live fix (2026-12-13)

Prompt intent (paraphrased): the live assistant failed for staff although
tests passed; fix it, no new features. Staff work questions (queue,
cases, students needing support, approvals) are now checked
deterministically in English/Roman Urdu/Urdu before Gemini
classification, which has no staff-work intent; every suggested
question for every role answers correctly with a mocked Gemini
classifying it policy/how_to_use/unrelated and on real live Gemini
(26/26, local build via secure connector; deployed site still older
code, Vercel rate limit). "How do I book a lab?" gives faculty/admin
the actual steps. One confidence value only; only sources actually
used are listed. Admin forecast demand level and overcrowding risk
derive from the same ratio and always agree. Phone login: sign-in
form on the first screen at 360px. 403 tests passed, 0 failed.

### 2026-12-13 — Expanded fix: assistant any-role + certificates/letters

User: finish by 16 Dec, no new features. Part 1: suggested questions all
7 roles correct with Gemini on or off (mocked wrong intents), "How do I…?"
numbered steps + screen link per role, certificate questions with real
stage/waiting/download, follow-ups, one clarifying question when unclear,
unknown admitted, one confidence, sources actually used only. Part 2:
certificates/letters — name/registration/department once, "This is to
certify that" for certificates and approval-letter wording for letters,
formal English per type, issue date + issuing authority, one A4 page
print/PDF, SAMPLE watermark + QR kept, "Verify this letter" button names,
issued only after all approvals, VALID/TAMPERED/REVOKED, admin cancel with
reason + confirmation (audit). Forecast demand/risk agreement and phone
login first screen kept. 40-question all-roles live-Gemini run recorded in
docs/ai-evaluation.md (38/40, then 39/40, then 40/40 after routing fixes).

### 2026-12-13 — Final round: Urdu interface, security, docs, video script

User: final round, no new modules, no redesign, close only these gaps;
keep all tests passing; no more disclaimers. Done: English/اردو switch
remembered per user for login, student home, new request (incl.
character certificate), request tracking/status words and the menu,
simple everyday Urdu, RTL, no new library, certificates stay English,
360px screenshot checks with no sideways scroll. Security headers
(CSP/frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy,
Permissions-Policy) tested present without breaking login/QR/verify.
`npm audit` re-run: registry audit endpoint still 403 policy_denied —
no clean-audit claim, `npm audit fix --force` not run. Separate-copy
Next.js 16.5.1 + React 19 attempt: installed, build failed type
checking on async params/cookies/headers; not merged, app stays
14.2.35, advisories that do/do not apply documented in TESTING.md
(15 Dec security release cannot be checked before it happens).
README + ARCHITECTURE: deployment pathway, scalability limits,
Pakistan constraints (not offline), rule-based at-risk, simulated
forecast. IP_DECLARATION.md added as an unsigned draft for review.
Video script rewritten to the required order, 2:55, Urdu switch shown
once, spoken numbers matched to repo records, local-vs-live AI test
runs stated. Live site still the older deployment (Vercel rate
limit): final live check table reports live items NOT TESTED, local
equivalents separately. 431 tests passed, 0 failed. Code freeze 17 Dec.

Bug fix only (2026-12-13): dir="auto" on English/mixed text elements
(home warnings, checklists, status details and other student-screen
text) so punctuation is correct in Urdu mode; Assistant page title and
breadcrumb translated; video script "no queues, no lost forms" changed
to "fewer queues, fewer lost forms". User-reported laptop npm audit
(2026-12-13): 1 critical (next), 1 high (postcss), recorded in
TESTING.md; no audit fix run. 434 tests passed, 0 failed.
