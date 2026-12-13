# CAMPUSOS — Final 3-minute demo video script

Target length **2:55**, never over 3:00. Record the **live site**
(https://campusos-xoxh.vercel.app), full-screen browser, 1080p, zoom so
text is readable. Voiceover in clear English (Roman Urdu only for the one
assistant question, read as written). Turn captions ON in your editor and
check every caption against the spoken lines below — evaluators may watch
muted. No background music, or keep it very low under the voice.

## Before recording — data reset (important)

1. **Reset production demo data first** (re-seed from your laptop using
   `.env.production`, same `CERT_SECRET` as Vercel) so the clearance demo
   starts clean: Usman unpaid, no half-finished approvals.
2. Do one silent practice run of every click below. Log out between roles
   quickly, or use separate browser profiles/windows per role to save time.
3. **After recording, reset the demo data again** the same way, so
   evaluators who open the live link see the identical clean state your
   video shows. Do not reseed after final submission / code freeze.

## Timed scenes and exact spoken lines

Total planned length: **2:55** (under 3:00).

### 0:00–0:12 — Problem (login page on screen)
> "University paperwork means queues, lost forms and no way to verify a
> certificate. CAMPUSOS is a paperless campus system for a demo university —
> live, solo-built, and every record you will see is labelled sample data."

### 0:12–0:37 — Smart Request (student fills, human approves)
*(Student → My Requests → Smart Request. Type exactly:
`mujhe job ke liye character certificate chahiye`. Click Fill form with AI;
show the character-certificate form filled, then pause on Submit without
claiming the AI submitted it.)*
> "A student can describe the request in Roman Urdu. AI fills the form, but I review and submit it, and people make every approval."

### 0:37–1:12 — Clearance: blocked, pays, three offices, Registrar
*(Usman `SP25-BCS-011` clearance: Accounts BLOCKED. Accounts officer records
PKR 42,500 payment; Library, Hostel and Accounts approve only their own
parts; Registrar final approval; certificate opens. Pre-open role windows
to keep this scene tight.)*
> "For clearance there are no self-declared checkboxes. Library, Hostel
> and Accounts check their own live records, and Accounts is blocked while
> the fee is unpaid. After payment, each office approves only its own part,
> the Registrar approves last, and the certificate is generated."

### 1:12–1:32 — QR verify VALID, then TAMPERED
*(QR/verify page VALID. Then show TAMPERED from the local demo tamper or a
pre-recorded clip, and say so.)*
> "Anyone can verify it without logging in: VALID, matching the CAMPUSOS
> demo record, with the SAMPLE watermark. It is HMAC-signed over its
> printed fields. Changes to the signed record are detected."

### 1:32–1:57 — AI assistant: Roman Urdu, sources, confidence
*(Ask `hazri kam ho to kya hoga?`; keep the Roman Urdu answer, sources,
confidence and Why this answer visible.)*
> "The assistant retrieves sample policies first, then Gemini answers with
> sources and confidence. Asked in Roman Urdu about short attendance, it
> answers in Roman Urdu and cites the eighty-percent rule."

### 1:57–2:10 — Refusal (trustworthy AI)
*(Ask: "How many blocks exist in CampusOS Demo University?" → refused, Low confidence,
no sources.)*
> "When the answer is not in the sample policies, it refuses instead of
> hallucinating."

### 2:10–2:30 — Admin analytics: bottleneck first
*(Admin → Analytics bottleneck, then Student Support queue: no-owner and
overdue flags, assign Ayesha to the counsellor. Keep it quick.)*
> "Analytics lead with the bottleneck and a suggested action. Course-wise
> attendance warns when any lab falls below eighty percent, students track
> every request, and at-risk students get a support case with an assigned
> counsellor or teacher, a plan and follow-ups. Private counselling notes
> stay with the case owner. AI does not decide who is at risk — clear
> rules do."

### 2:30–2:55 — Evaluation, engineering proof + close
*(Briefly show the GitHub README/TESTING.md/ai-evaluation.md; do not linger.)*
> "We tested 30 questions. The first run scored 29; after one fix, the same set scored 30. On 10 new questions, it passed 9. On 40 assistant questions it scored 39. Behind this are 420 automated tests, a public prompt log
> and AI disclosure. CAMPUSOS: paperless, verifiable, and honest about its
> limits. Thank you."

## Recording checklist

- [ ] Data reset before recording; reset again after
- [ ] Live URL visible at least once; no localhost in frame
- [ ] Sources + confidence readable in the assistant scene (pause 1 second)
- [ ] VALID and TAMPERED both clearly readable
- [ ] Spoken numbers match reality on recording day (420 tests)
- [ ] Captions checked word-for-word; total length under 3:00
- [ ] Upload as the public Google Drive video the portal asks for; test
      the link in a private window before submitting
