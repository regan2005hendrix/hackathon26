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
4. Manually shortlist candidates and export their names, scores, matched criteria, and unverified required criteria as CSV.

Without an API key, **Local demo** mode uses transparent keyword evidence matching. It is a working prototype of the workflow, not an AI assessment. Its score describes coverage of the selected criteria and should never be used as an automatic hiring decision. The job posting screen uses an editable template in this mode. Scanned PDFs without extractable text require OCR and return a clear error.

## Enable AI later

Add `OPENAI_API_KEY` to `.env.local` and restart the server. Optionally set `OPENAI_MODEL`, which defaults to `gpt-4o-mini`. The header changes to **AI connected**. Resume analysis then requests criterion-by-criterion evidence from the model and verifies that every positive excerpt appears in the extracted resume before calculating the ranking. The job posting screen also uses the model to draft text from the description. AI requests send resume text or the job description to the configured API. If the API fails or evidence is invalid, the app reports an error for that file instead of silently switching modes.

The key stays on the server. Results remain in browser memory and disappear on refresh. No resume database or account system is configured. For public deployment, add access control and usage limits before exposing the AI endpoints.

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
