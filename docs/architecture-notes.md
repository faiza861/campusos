# CAMPUSOS — Architecture Notes

I keep this file beside the visual diagram so the design stays editable and
reviewable in plain text. The rendered version is
[campusos-architecture.svg](assets/campusos-architecture.svg), and the live
deployment is <https://campusos-mauve.vercel.app/>.

## Layer responsibilities

| Layer | Responsibility in my design |
|---|---|
| **1 · Users and role-based access** | Student, Faculty, Library/Hostel/Accounts officers, Counsellor, Admin/Registrar and the anonymous public verifier. Each role sees only its own short menu and dashboard. |
| **2 · Client application** | Next.js 15.5.31 App Router with React 18.3.1 and TypeScript 5.9.3. Mobile-first pages, English/Roman Urdu/اردو with RTL, light/dark themes, assistant suggestion chips, print-clean documents and the public QR verify page. |
| **3 · Backend** | Next.js route handlers and middleware on Node.js 20. Server-enforced role-based access control, scrypt passwords with an HMAC-signed session cookie, approval and clearance workflows, booking conflict detection, HMAC-SHA256 document signing, audit history, analytics, rate limits and request guards. |
| **4 · Grounded AI layer** | A single topic registry drives routing, the fallback topic list and Did-you-mean chips. Retrieval runs over labelled sample policies and role-scoped staff articles; Google Gemini, server-side only, may only rewrite the retrieved passage, and the server validates the rewrite before showing it. Any failure falls back to a labelled offline answer. |
| **5 · Data** | Prisma 5.22 with SQLite locally and PostgreSQL on Neon in production, from two synced schemas. Serializable transactions and advisory locks on Postgres make simultaneous decisions produce exactly one winner. |
| **6 · Delivery and external services** | Vercel auto-deploys the `main` branch. GitHub Actions runs the SQLite test suites and Postgres concurrency races with dummy in-job secrets and no production access. Google Gemini is the only external AI service, and the app still works in labelled offline mode without it. |

## Data flow: certificate journey

1. A student signs in and submits a request, optionally starting from one
   Smart Request sentence that only pre-fills fields for review.
2. The backend checks eligibility and the student's own records, then routes the
   request through the named approval chain.
3. Faculty and, for clearance, the Library, Hostel and Accounts officers decide
   only their own parts. An unpaid fee balance blocks Accounts and final approval.
4. The Admin/Registrar gives final approval. Only then does the system generate
   the document, sign it with HMAC-SHA256 and attach a QR code.
5. Anyone can open the public verify page; the server recomputes the digests and
   reports VALID, TAMPERED, REVOKED or NOT FOUND, disclosing only printed fields.

## Trust boundaries

- **Browser → backend:** everything from the browser is untrusted. Middleware
  rejects cross-origin, non-JSON and over-1 MB state-changing requests, and every
  handler re-checks the session and role before touching data.
- **Backend → AI:** Gemini receives only the question and the retrieved passages
  needed to rewrite an answer. It never receives secrets, never writes to the
  database and never approves anything.
- **Backend → database:** Prisma is the only data path. Personal answers are
  computed from the signed-in user's records only, and private counselling notes
  never leave their case owner.
- **Demo → real deployment:** demo accounts are public by design for evaluation.
  Before real use I would re-password or delete them and set `DEMO_MODE=false`,
  in the order documented in [OPERATIONS.md](OPERATIONS.md).

## Editable Mermaid source

```mermaid
flowchart TB
    subgraph users["1 · Users and role-based access"]
        student["Student<br/>Requests · Progress · Support"]
        faculty["Faculty<br/>Review queue · Booking"]
        officers["Library · Hostel · Accounts<br/>Own clearance part only"]
        counsellor["Counsellor<br/>Assigned cases only"]
        admin["Admin / Registrar<br/>Final approval · Analytics · Audit"]
        verifier["Public verifier<br/>QR certificate check"]
    end

    subgraph client["2 · Client — Next.js 15.5.31 + React 18.3.1 + TypeScript"]
        ui["Role dashboards<br/>Mobile-first · Light/dark"]
        i18n["English / Roman Urdu / اردو<br/>RTL interface"]
        assistantui["Assistant UI<br/>Chips · Sources · Confidence"]
        printdoc["Documents<br/>Print-clean A4 · QR verify"]
    end

    subgraph backend["3 · Backend — Next.js route handlers + middleware"]
        rbac["Session + RBAC<br/>scrypt · HMAC cookie"]
        workflow["Workflows<br/>Approvals · Clearance · Deadlines"]
        booking["Booking<br/>Conflict detection"]
        signing["Documents<br/>HMAC-SHA256 + QR"]
        audit["Audit + analytics<br/>History · Trends · Bottlenecks"]
        guards["Guards<br/>Origin · Body cap · Rate limits"]
    end

    subgraph ai["4 · Grounded AI layer — advisory only"]
        registry["Topic registry<br/>Routing · Fallback · Did-you-mean"]
        retrieval["Retrieval<br/>Labelled sample policies"]
        rewrite["Validated Gemini rewrite<br/>Server-side only"]
        offline["Offline fallback<br/>Labelled, never faked"]
        privacy["Privacy guardrails<br/>Hash-only question log"]
    end

    subgraph data["5 · Data — Prisma 5.22"]
        sqlite["SQLite<br/>Local development"]
        postgres["PostgreSQL on Neon<br/>Production"]
        tx["Transactions + advisory locks<br/>Exactly one winner"]
    end

    subgraph delivery["6 · Delivery and external services"]
        vercel["Vercel<br/>campusos-mauve.vercel.app"]
        ci["GitHub Actions CI<br/>SQLite suites · Postgres races"]
        gemini["Google Gemini API<br/>External AI service"]
    end

    users -->|HTTPS| client
    client -->|JSON APIs| backend
    backend --> ai
    ai -.->|question + passages only| gemini
    backend -->|Prisma queries| data
    vercel -->|auto-deploys main| client
    ci -.->|tests every push and PR| backend
```

## Author

I am **Faiza Qayyum**, a Computer Science student at COMSATS University
Islamabad (CUI), Sahiwal Campus. I built CAMPUSOS through AI-assisted
development and vibe coding under my direction, and it won the DATUM Society
GenAI Mastermind 2026 (Problem Set 04) with **85.15/100**.
