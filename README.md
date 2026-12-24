# Shortlist Studio

A recruiter workspace for screening batches of resumes, building a shortlist, preparing screening calls, and drafting job posts.

## Run locally

Use Node.js 24 to run the app and its TypeScript tests. Install dependencies with `npm ci`. Set up the server variables in `.env.local` and initialize a test database as described below, then start the app.

```bash
npm run dev
```

Open `http://localhost:3000` and sign in. Use the fictional PDF and DOCX files in `sample-resumes/` for testing.

## Role drafting and screening

1. On either **Candidate screening** or **Job posting**, select **Build with AI**. Enter a role title, add role details if needed, and choose **Quick** or **Detailed**.
2. Review and edit the role draft and its Must-have / Nice-to-have criteria. Applying it updates the shared role description and rubric; it does not publish anything.
3. In screening, select files or a folder. The limits are **200 files per selection**, **4 MB per PDF or DOCX**, and **up to 500 saved reviews** across all sessions in an account. The combined review data also has a 2,000,000-character limit when serialized as JSON. Two files are processed at a time. Keep the tab open until analysis and saving finish.
4. Check each criterion’s résumé excerpt or **Unverified** label. A missing mention does not prove that a candidate lacks a skill. **Bulk shortlist** provides editable Top 10/20/50 previews for reviews made with the current role and criteria. Weak matches, unverified must-haves and ties at the cutoff are left unchecked for human review. Confirming adds only the selected candidates; it never rejects or contacts anyone. Older reviews remain available for manual review.

## Hiring sessions

A hiring session owns its role description, criteria, draft, candidate reviews and shortlist. Choose **New session** to start without carrying over any previous candidates, and use the session switcher to return to earlier roles. Bulk shortlisting and CSV exports only use the session you are viewing. An existing account's original workspace appears as **Previous session**.

An account can have 20 saved sessions, including archived sessions. Archive hides a session without deleting its data or freeing storage. Restore brings it back. Confirming deletion removes the selected session's stored content, including its call guides, notes, and summaries.

## Call prep

1. Select **Prepare call** on a candidate review or shortlist card, or open **Call prep** and choose a reviewed candidate in the active hiring session.
2. Generate a short guide with job-specific questions and tips on what to listen for. Edit each prompt to fit the call. Gemini uses the role and saved screening evidence, including resume excerpts, so you can prepare without another upload. Clarify gaps in the evidence during the call.
3. Lead the call and type notes (up to 12,000 characters). The app does not record audio.
4. Request a draft summary. Gemini receives only the typed notes for this step. Compare the summary with the notes, edit it if needed, and approve the final text (up to 4,000 characters).

## AI configuration

Set `GEMINI_API_KEY` in the server environment. `GEMINI_MODEL` can override the default model. Signed-in role drafting sends only role inputs to Gemini. Résumé analysis separately sends the extracted résumé text and reviewer-approved criteria. The app reports an error if AI is unavailable rather than substituting mock results. Image-only PDFs require OCR before upload.

## Persistent recruiter accounts

Set `DATABASE_URL` for PostgreSQL, a server-only `NEXTAUTH_SECRET`, and `NEXTAUTH_URL` (locally, `http://localhost:3000`). Configure at least one sign-in method for new accounts.

- For email verification and password resets, set `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM`. `SMTP_PORT` defaults to 465. Email sign-in requires a verified address.
- For Google sign-in, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Register the callback URL ending in `/api/auth/callback/google` on the same origin as `NEXTAUTH_URL`.

Saved workspaces belong to the signed-in account. The database stores the job description, rubric, draft posting, candidate reviews, resume excerpts, and call prep records. The app does not store original resume files in the database.

With `DATABASE_URL` configured, the Vercel build runs the base migration, including the Call prep table. The production build also adds the hiring session column. Run both commands against an isolated database when setting up or upgrading a local or preview environment.

```bash
node --env-file=.env.local scripts/migrate-db.mjs
node --env-file=.env.local scripts/migrate-hiring-sessions.mjs
```

The second command adds a nullable column and does not rewrite account records. The first signed-in session load migrates that account's legacy workspace atomically without duplicating its candidate data. The old client cannot save once an account has migrated. A rollback must continue serving a session-aware client and route; the old single-workspace app cannot display the new session data. Never drop the new column during a rollback.

## Posting to platforms

The posting page renders generated Markdown as a formatted preview and keeps an editable source view. The distribution guide links to the LinkedIn, Naukri, Internshala, Indeed, Wellfound and Hirist employer sites, with Dribbble for design roles. **Copy & open employer site** copies the current draft and opens the chosen platform. The recruiter completes that platform's submission. Direct publishing requires an approved platform API or a connected company careers system; this app does not claim to submit jobs to LinkedIn, Indeed, or other boards.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

`sample-resumes/` contains four original, fictional test files. `scripts/make_samples.py` is the source used to create them and requires `reportlab` and `python-docx` only if regenerating the fixtures.

## Demo video outline

- Introduce yourself and the recruiter problem.
- Show the editable role criteria, then upload the four sample files.
- Open one strong match and one candidate with unverified criteria, shortlist the chosen candidate, and export CSV.
- Generate a call guide for that candidate, type fictional notes, and check the draft summary before approving it.
- Generate and edit a job post, then show the platform recommendations.
- Use fictional fixtures and a configured test environment; the production app has no offline demo mode.
