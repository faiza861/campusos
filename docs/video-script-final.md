# CAMPUSOS — Final demo video script (maximum 2:55)

Target length **2:55**, never over 3:00. Record the **live site**
(https://campusos-xoxh.vercel.app), full-screen browser, 1080p, zoom so
text is readable. Voiceover in clear English (Roman Urdu only for the
one assistant question, read as written). Captions ON, checked against
the spoken lines — evaluators may watch muted. No background music, or
very low under the voice. Scenes are in the required order: problem →
character certificate complete → clearance blocked → assistant sources
+ refusal → at-risk + counselling → booking clash → bottleneck /
forecast / audit → architecture, impact, scalability, limits. The Urdu
switch is shown once (scene b, on the new-request screen).

## Before recording — data reset (important)

1. **Reset production demo data first** (re-seed from your laptop using
   `.env.production`, same `CERT_SECRET` as Vercel) so every scene
   starts clean.
2. One silent practice run of every click. Pre-open separate browser
   windows/profiles per role (student, faculty, admin, accounts
   officer) to save switching time.
3. **After recording, reset the demo data again** the same way, so
   evaluators see the identical clean state. Do not reseed after final
   submission / code freeze (freeze: 17 Dec).

## Timed scenes and exact spoken lines

Total planned length: **2:55** (under 3:00).

### a) 0:00–0:12 — The problem (login page)
> "University paperwork means queues, lost forms and certificates
> nobody can verify. CAMPUSOS is a paperless campus system, live and
> solo-built, and every record you will see is labelled sample data."

### b) 0:12–0:55 — Character certificate, complete (43s)
*(Student Ayesha `SP25-BCS-004`: tap اردو once on the new-request
screen so the menu and form switch to Urdu right-to-left, tap English
back, then Smart Request — type exactly
`mujhe job ke liye character certificate chahiye`, Fill form with AI,
show the required-information checklist checked from her record,
submit. Faculty window approves step 1; Admin window approves final;
certificate opens; scan/show QR verify VALID.)*
> "A student describes the request in Roman Urdu. AI fills the form, but I review and submit it, and people make every approval. The
> system checks her record automatically, her batch advisor approves,
> then the registrar, and the certificate is generated with a QR code
> anyone can verify: VALID. Changes to the signed record are detected.
> The interface also switches to Urdu,
> right-to-left, remembered for each user."

### c) 0:55–1:10 — Clearance blocked by one office (15s)
*(Usman `SP25-BCS-011` clearance: Accounts BLOCKED, PKR 42,500 unpaid.
Do not resolve it in this scene — blocked is the point.)*
> "Clearance has no self-declared checkboxes. Library, Hostel and
> Accounts check their own records, and Accounts blocks the
> certificate while the fee is unpaid."

### d) 1:10–1:35 — Assistant: sources, then one refusal (25s)
*(Ask `hazri kam ho to kya hoga?` — Roman Urdu answer, sources,
confidence, Why this answer. Then ask "How many blocks exist in
CampusOS Demo University?" — refused, no sources.)*
> "The assistant retrieves sample policies first, then Gemini answers
> with sources and one confidence value, in the language asked. When
> the answer is not in the sample policies, it refuses instead of
> hallucinating, and it can never approve, change or delete anything."

### e) 1:35–1:55 — At-risk student and counselling (20s)
*(Admin/faculty support queue: Ayesha flagged — CS-203 lab 75% despite
88% overall average; assign/open counsellor case, plan + follow-up.)*
> "Attendance is course-wise: an eighty-eight percent average still
> warns when one lab is at seventy-five. Clear rules flag students who
> need support — not AI guesses — and a counsellor or teacher is
> assigned, with a plan and follow-ups. Private notes stay with the
> case owner."

### f) 1:55–2:08 — Room booking clash stopped (13s)
*(Faculty Room Booking: book Lab 1 over an existing booking; show the
clash refusal and the suggested free slot / same-kind alternative.)*
> "Room and lab booking stops clashes before they happen and suggests
> a free slot or another lab — never a projector instead of a lab."

### g) 2:08–2:32 — Bottleneck, forecast, audit search (24s)
*(Admin Home & Analytics: bottleneck + suggested action first, workload
forecast card with simulated-history label, then Audit Log search for
the certificate approval.)*
> "Admin analytics lead with the bottleneck and a suggested action.
> The workload forecast is fitted to simulated history and labelled
> that way, with its error shown. Every approval is in a searchable
> audit log."

### h) 2:32–2:55 — Architecture, impact, scalability, limits (23s)
*(Show `architecture.svg` / README briefly; end on the live login page
with the URL visible.)*
> "One Next.js app, role-based access enforced on the server, Gemini
> only on the server, signed verifiable documents. Impact: fewer queues,
> fewer lost forms, help before a student fails. Limits, honestly: free
> hosting and Gemini quota, in-memory rate limiting, and it is not
> offline — the server needs a connection. Behind this are 434
> automated tests. Thank you."

## Spoken numbers — checked against the repo records

- 434 automated tests (`TESTING.md`, last verified run in the repo).
- 88% overall average / CS-203 lab 75% / PKR 42,500 unpaid: seeded
  sample records (`prisma/seed.ts`), labelled sample data on screen.
- AI evaluation records (`docs/ai-evaluation.md`) — say this only if
  asked, it is not in the spoken script: "We tested 30 questions. The first run scored 29; after one fix, the same set scored 30. On 10 new questions, it passed 9." Those two runs were against the **live
  deployed site**. The 40-question sets (37/40, then 39/40, then 40/40
  across all roles) and the 26/26 suggested questions ran on a
  **local production build with real live Gemini** because the
  deployment was rate-limited. Never claim the local runs were the
  live site.

## Recording checklist

- [ ] Data reset before recording; reset again after
- [ ] Live URL visible at least once; no localhost in frame
- [ ] Urdu switch shown once, clearly (scene b)
- [ ] Sources + confidence readable (pause 1 second); refusal readable
- [ ] QR verify VALID readable; BLOCKED clearance readable
- [ ] Spoken numbers match the repo on recording day (434 tests)
- [ ] Captions checked word-for-word; total length 2:55 or under
- [ ] Upload as the public Google Drive video; test the link in a
      private window before submitting
