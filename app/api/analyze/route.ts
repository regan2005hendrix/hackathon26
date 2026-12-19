import { NextRequest, NextResponse } from 'next/server';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { Criterion } from '../../../lib/screening';
import { aiReview } from '../../../lib/ai';
import { requireRecruiter } from '../../../lib/require-auth';

export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    const authError = await requireRecruiter();
    if (authError) return authError;
    if (!process.env.GEMINI_API_KEY) return NextResponse.json({ error: 'AI analysis is not configured.' }, { status: 503 });
    const form = await request.formData();
    const file = form.get('file');
    const criteria = JSON.parse(String(form.get('criteria') || '[]')) as Criterion[];
    if (!(file instanceof File) || !Array.isArray(criteria) || criteria.length === 0 || criteria.length > 12) return NextResponse.json({ error: 'Select a file and at least one criterion.' }, { status: 400 });
    if (file.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'File exceeds the 4 MB limit.' }, { status: 400 });
    if (!criteria.every(c => typeof c.label === 'string' && c.label.length <= 80 && typeof c.weight === 'number' && c.weight >= 1 && c.weight <= 3)) return NextResponse.json({ error: 'Invalid criteria.' }, { status: 400 });
    const buffer = Buffer.from(await file.arrayBuffer());
    let text = '';
    if (/\.pdf$/i.test(file.name)) {
      if(buffer.subarray(0,5).toString()!=='%PDF-')return NextResponse.json({error:'This is not a valid PDF file.'},{status:400});
      const document = await getDocument({ data: new Uint8Array(buffer), useSystemFonts: true }).promise;
      const pages: string[] = [];
      for (let number = 1; number <= Math.min(document.numPages, 30); number++) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        pages.push(content.items.map(item => 'str' in item ? item.str + ('hasEOL' in item && item.hasEOL ? '\n' : ' ') : '').join(''));
      }
      text = pages.join('\n');
    }
    else if (/\.docx$/i.test(file.name)) {
      if(buffer.subarray(0,2).toString()!=='PK')return NextResponse.json({error:'This is not a valid DOCX file.'},{status:400});
      text = (await mammoth.extractRawText({ buffer })).value;
    }
    else return NextResponse.json({ error: 'Only PDF and DOCX files are supported.' }, { status: 400 });
    if (text.trim().length < 30) return NextResponse.json({ error: 'Could not extract readable text. Scanned PDFs need OCR.' }, { status: 422 });
    const review = await aiReview(file.name, text, criteria);
    return NextResponse.json({ review });
  } catch (error) { console.error('Resume analysis failed', error); return NextResponse.json({ error: error instanceof Error ? error.message : 'This file could not be read.' }, { status: 422 }); }
}
