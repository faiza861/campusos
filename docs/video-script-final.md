# CAMPUSOS — Final 3-minute demo video script

Target length **2:50–3:00**, never over 3:00. Record the **live site**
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

### 0:00–0:15 — Problem (login page on screen)
> "University paperwork means queues, lost forms and no way to verify a
> certificate. CAMPUSOS is a paperless campus system for COMSATS Sahiwal —
> live, solo-built, and every record you will see is labelled sample data."

### 0:15–0:55 — Clearance: blocked, pays, three offices, Registrar
*(Log in as Usman `SP25-BCS-011` / `demo1234`, submit Clearance, show
Accounts BLOCKED. Then Accounts officer records PKR 42,500 payment;
Library, Hostel, Accounts approve their own parts; Admin/Registrar
approves; certificate opens.)*
> "Usman applies for clearance. There are no self-declared checkboxes —
> Library, Hostel and Accounts each check their own live record, and
> Accounts is blocked because his fee balance is unpaid. The Registrar
> cannot approve early. The Accounts officer records the payment, each
> office approves only its own part, the Registrar gives final approval —
> and the certificate is generated automatically."

### 0:55–1:20 — QR verify VALID, then TAMPERED
*(Scan/show QR → verify page VALID. Then show the tampered record result
TAMPERED — use the local demo tamper, or a pre-recorded clip, and say so.)*
> "Anyone can verify it without logging in: VALID, matching the CAMPUSOS
> demo record, with the SAMPLE watermark. The certificate is HMAC-signed
> over its printed fields — change one field in the record and
> verification flips to TAMPERED. A fake certificate cannot pass."

### 1:20–1:55 — AI assistant: Roman Urdu, sources, confidence
*(Student assistant: type `hazri kam ho to kya hoga?` — answer in Roman
Urdu with sources and confidence visible. Keep sources on screen.)*
> "The AI assistant answers only from sample policies — retrieval first,
> then Gemini, with sources and a confidence label. Asked in Roman Urdu
> what happens if attendance is short, it answers in Roman Urdu, citing
> the attendance policy and the eighty-percent rule."

### 1:55–2:15 — Refusal (trustworthy AI)
*(Ask: "How many blocks exist in CUI Sahiwal?" → refused, Low confidence,
no sources.)*
> "And when the answer is not in the sample policies, it refuses — Low
> confidence, no invented source. It would rather say 'not in sample
> policies' than hallucinate."

### 2:15–2:40 — Admin analytics: bottleneck first
*(Admin → Analytics: top bottleneck + suggested action, 3-bullet insight,
simulated history label visible.)*
> "For management, analytics lead with the top bottleneck and a suggested
> action. Every figure is computed from the database; the AI insight may
> only quote those numbers, and the weekly history is honestly labelled
> simulated."

### 2:40–3:00 — Engineering proof + close
*(Show GitHub repo briefly: README, TESTING.md, architecture diagram.)*
> "Behind this are 212 automated tests — role permissions, clearance
> blocking, certificate tampering, booking conflicts, assistant routing —
> all passing, with the prompt log and AI disclosure in the public repo.
> CAMPUSOS: paperless, verifiable, and honest about its limits. Thank you."

## Recording checklist

- [ ] Data reset before recording; reset again after
- [ ] Live URL visible at least once; no localhost in frame
- [ ] Sources + confidence readable in the assistant scene (pause 1 second)
- [ ] VALID and TAMPERED both clearly readable
- [ ] Spoken numbers match reality on recording day (212 tests)
- [ ] Captions checked word-for-word; total length under 3:00
- [ ] Upload as the public Google Drive video the portal asks for; test
      the link in a private window before submitting
