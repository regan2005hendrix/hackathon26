# Shortlist Studio

A recruiter workspace for reviewing a batch of resumes against a role, making an evidence-backed shortlist, and drafting a job post. All code and sample resumes in this repository were created for this project.

## Run the demo

Requires Node.js 20 or newer.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Select **Candidate screening** and **Try demo** to load four fictional candidates immediately. To test the upload flow, choose the PDF and DOCX files in `sample-resumes/`. The app accepts up to 10 files per batch and 5 MB per file. The job posting screen works locally too.

## How screening works

1. Paste a job description and review the suggested criteria. Mark each criterion required or preferred, add criteria, or remove them.
2. Upload PDF and DOCX resumes. The server extracts text and reviews each file independently.
3. Inspect the ranked results. Every criterion includes a source excerpt or an **Unverified** label. A missing mention never proves that a candidate lacks a skill.
4. Manually shortlist candidates, review the shortlist inside the app, and export their names, scores, matched criteria, and unverified required criteria as CSV.

Without an API key, **Local demo** mode uses transparent keyword evidence matching. It is a working prototype of the workflow, not an AI assessment. Its score describes coverage of the selected criteria and should never be used as an automatic hiring decision. The job posting screen uses an editable template in this mode. Scanned PDFs without extractable text require OCR and return a clear error.

## AI configuration

Add `GEMINI_API_KEY` to `.env.local` and restart the server. Optionally set `GEMINI_MODEL`, which defaults to `gemini-3.5-flash-lite`. The header changes to **AI connected**. The app uses Gemini to suggest screening criteria, review candidates against the approved rubric, and draft the job post. Candidate reviews cite numbered lines from the extracted resume, and the server validates those references before calculating rankings. AI requests send resume text or the job description to Gemini. If the API fails or evidence is invalid, the app reports an error instead of silently switching modes. The **Try demo** sample remains an offline preview, even when AI is connected. Upload the included PDF and DOCX files to demonstrate live AI analysis.

The Gemini key stays on the server. When Supabase is configured, AI routes require a signed-in user. Without Supabase, work remains in browser memory and disappears on refresh.

## Persistent recruiter accounts

The app supports Supabase email-link sign-in and a private Postgres workspace for each recruiter. To enable it:

1. Create an active Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the Vercel project for Production and Preview. The anon key is public by design. Never use a service-role key in a `NEXT_PUBLIC_` variable.
3. Add the deployed site URL to Supabase Auth redirect URLs and redeploy the site.

The database stores the job description, rubric, posting, and candidate review summaries. It does not store original resume files. Row-level security limits workspace rows to their signed-in owner. Without those two environment variables, the interface clearly shows **Session only** and no sign-in form.

## Posting to platforms

The posting page renders generated Markdown as a formatted preview and keeps an editable source view. **Copy & open posting page** copies the text and opens the chosen platform. The recruiter completes that platform's submission. Direct publishing requires an approved platform API or a connected company careers system; this app does not claim to submit jobs to LinkedIn, Indeed, or other boards.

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
- Generate and edit a job post, then show the platform recommendations.
- Mention that the local demo works without a key and the AI connection is available when configured.
