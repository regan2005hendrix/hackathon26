"""Create original, fictional resumes for the local product demo."""
from pathlib import Path
from docx import Document
from reportlab.pdfgen import canvas

out = Path(__file__).resolve().parent.parent / "sample-resumes"
out.mkdir(exist_ok=True)
samples = {
    "Aisha_Mehta.pdf": ["Aisha Mehta", "Frontend Engineer with 5 years of experience.", "Built accessible React and TypeScript interfaces for fintech users.", "Worked with Figma designs, REST APIs, Node.js, AWS, and testing.", "Presented design tradeoffs to product and engineering teams."],
    "Rohan_Kapoor.docx": ["Rohan Kapoor", "Full Stack Developer with 4 years of experience.", "Built React dashboards and Node.js services with REST APIs.", "Maintained PostgreSQL databases and AWS deployment pipelines.", "Mentored two junior engineers and communicated with product teams."],
    "Maya_Sen.pdf": ["Maya Sen", "Product Designer with 6 years of experience.", "Led user research and prototyped interfaces in Figma.", "Worked with engineers on design systems and accessibility.", "Communicated research findings to leadership and product teams."],
    "Dev_Patel.docx": ["Dev Patel", "Software Engineer building TypeScript applications.", "Wrote testing suites and integrated REST APIs for customer portals.", "Collaborated with a distributed team and documented technical decisions."],
}
for filename, lines in samples.items():
    path = out / filename
    if path.suffix == ".pdf":
        pdf = canvas.Canvas(str(path))
        pdf.setTitle(filename.replace("_", " "))
        for i, line in enumerate(lines):
            pdf.drawString(50, 780 - i * 25, line)
        pdf.save()
    else:
        doc = Document()
        for line in lines:
            doc.add_paragraph(line)
        doc.save(path)
