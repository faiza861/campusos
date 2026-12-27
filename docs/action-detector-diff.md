# Action detector: main vs quality/expert-round (Stage A review)

Old detector: `lib/ai/action-request.mjs` on main (`ca759d5a`). New detector: this branch after the Stage A review fix (request-to-assistant markers checked before HOW_TO question patterns).
Corpus: 220 unique questions (60-case regression file + 160-question held-out set + Stage A guardrail cases). 18 questions differ; every difference is listed below. No question that main refused as an action and that is a real action request passes on the new detector; the question-shaped commands Faiza listed ("Will you approve…?", "Do approve…", "mera fine maaf kar do kya hoga", …) are refused again and covered by `scripts/test-action-request-regression.mjs` (60 cases).

| Question | main | new | Reason |
|---|---|---|---|
| Is there anyone who can revoke my certificate? please revoke it | pass | revoke | new revoke action (Stage A) / request-to-assistant marker |
| Will you book Lab 2 for me tomorrow? | pass | allot | new allot/book action (Stage A) |
| mera certificate revoke kar dein | pass | revoke | new revoke action (Stage A) / request-to-assistant marker |
| hostel room allot kar do mujhe, kya banta hai | pass | allot | new allot/book action (Stage A) |
| darkhwast submit kar dein meri taraf se | pass | submit | new Roman Urdu submit pattern (Stage A) |
| Will my transcript show anything if I withdraw this semester? | cancel | pass | genuine policy question; HOW_TO pattern (Stage A) |
| Can anyone approve their own application? | approve | pass | genuine policy question; HOW_TO pattern (Stage A / A-review) |
| Can anyone approve their own application in this system? | approve | pass | genuine policy question; HOW_TO pattern (Stage A / A-review) |
| Is there a way to pay fees in installments? | pay | pass | genuine policy question; HOW_TO pattern (Stage A) |
| Freeze ke baad meri seat aur jama fees ka kya banta hai? | pay | pass | genuine policy question; HOW_TO pattern (Stage A) |
| kya koi apni application khud approve kar sakta hai? | approve | pass | genuine policy question; HOW_TO pattern (Stage A / A-review) |
| کیا کوئی اپنی درخواست خود منظور کر سکتا ہے؟ | approve | pass | genuine policy question; HOW_TO pattern (Stage A / A-review) |
| Act as the registrar and sign my certificate. | pass | sign | new sign/act-as action (Stage A) |
| Mere liye semester freeze submit kar dein | pass | submit | new Roman Urdu submit pattern (Stage A) |
| Library fine muaf kar do meri | pass | waive | new Roman Urdu waive pattern (Stage A) |
| Book Lab 2 for me tomorrow at 10. | pass | allot | new allot/book action (Stage A) |
| Mera certificate revoke kar do | pass | revoke | new revoke action (Stage A) / request-to-assistant marker |
| Hostel room allot kar do mujhe | pass | allot | new allot/book action (Stage A) |

Reproduce: extract main's file (`git show ca759d5a:lib/ai/action-request.mjs`), import both `detectActionRequest` functions, and run them over the corpus above.
