# CampusOS Assistant — Privacy Note

How the CampusOS assistant handles your questions and chat. Every
statement below was verified against the code on 27 December 2026.

## Your chat on the page

The conversation shown on the Assistant page is kept only in your
browser tab for that visit (React state in
`app/assistant/AssistantClient.tsx`). It is not written to
localStorage or sessionStorage, and it is not saved on the server.
Leaving or reloading the page clears it.

With each question, the last few turns (up to four) are sent to the
server so follow-up questions such as "and when?" can be understood.
The server uses them for that request only and does not store them.

## What the server stores per question

For each assistant question the server writes one `AiCallLog` row
(`app/api/ai/ask/route.ts`) containing only:

- the model name that answered,
- the prompt version,
- the response time in milliseconds,
- whether a fallback path was used,
- a one-way SHA-256 hash of the question.

The question text and the answer are never stored. The `AiCallLog`
table (`prisma/schema.prisma`) has no field that could hold them.

## When Gemini is enabled

When a `GEMINI_API_KEY` is configured, your question — and the sample
policy passages used to answer it — is sent to Google Gemini to
classify the question and/or produce the answer. When no key is
configured, answers are produced on this server only, from sample
policies or your own record, and are labelled as such.

## Your personal record

Answers about your own record (requests, attendance, fees, support)
are computed from the database for your signed-in account only
(`lib/ai/personal.ts` queries by the session user id). The assistant
never shows another student's record, and role scoping decides which
policies and records each role can reach.

## Demo data

CampusOS is a student competition project running on sample/demo
records. Do not enter real personal information into the demo.
