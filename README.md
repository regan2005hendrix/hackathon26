# Shortlist Studio

A recruiter workspace for reviewing a batch of resumes against a role, making an evidence-backed shortlist, and drafting a job post. All code and sample resumes in this repository were created for this project.

## Run locally

Requires Node.js 20 or newer.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. Set up a database, authentication, and Gemini as described below before testing signed-in workflows. Only use fictional résumés with a test environment.

## Role drafting and screening

1. On either **Candidate screening** or **Job posting**, select **Build with AI**. Enter a role title, add role details if needed, and choose **Quick** or **Detailed**.
2. Review and edit the role draft and its Must-have / Nice-to-have criteria. Applying it updates the shared role description and rubric; it does not publish anything.
3. In screening, select files or a folder. The limits are **200 files per selection**, **4 MB per PDF or DOCX**, and **up to 500 saved reviews** per workspace, subject to a 2 MB review-metadata cap. Two files are processed at a time. Keep the tab open until analysis and saving finish.
4. Check each criterion’s résumé excerpt or **Unverified** label. A missing mention does not prove that a candidate lacks a skill. **Bulk shortlist** provides editable Top 10/20/50 previews for reviews made with the current role and criteria. Weak matches, unverified must-haves and ties at the cutoff are left unchecked for human review. Confirming adds only the selected candidates; it never rejects or contacts anyone. Older reviews remain available for manual review.

## AI configuration

Set `GEMINI_API_KEY` in the server environment. `GEMINI_MODEL` can override the default model. Signed-in role drafting sends only role inputs to Gemini. Résumé analysis separately sends the extracted résumé text and reviewer-approved criteria. The app reports an error if AI is unavailable rather than substituting mock results. Image-only PDFs require OCR before upload.

## Persistent recruiter accounts

Use `DATABASE_URL`, server-only `NEXTAUTH_SECRET`, and `NEXTAUTH_URL` for the intended environment. Optional email and Google sign-in depend on their configuration. The Vercel build runs the idempotent schema setup in `scripts/migrate-db.mjs` when configured. Saved workspaces belong to the signed-in account. The database stores the job description, rubric, draft posting and candidate review summaries, not the original résumé files.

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
- Generate and edit a job post, then show the platform recommendations.
- Use fictional fixtures and a configured test environment; the production app has no offline demo mode.
