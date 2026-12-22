"""Generate the one-page hackathon design handout."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'docs/Design_Note.pdf'
W,H=A4
c=canvas.Canvas(str(out),pagesize=A4)
c.setTitle('KLH Academic AI - RAG Design Note')
navy=HexColor('#17334f'); blue=HexColor('#285687'); dim=HexColor('#56687a'); mint=HexColor('#dcefe8')
c.setFillColor(navy);c.rect(0,H-124,W,124,fill=1,stroke=0)
c.setFillColor(HexColor('#b7d9cd'));c.setFont('Helvetica-Bold',10);c.drawString(40,H-34,'GENESIS AI 1.0 HACKATHON')
c.setFillColor(white);c.setFont('Helvetica-Bold',26);c.drawString(40,H-68,'KLH Academic AI')
c.setFont('Helvetica',13);c.drawString(40,H-91,'Academic Rules Assistant | One-page RAG design note')
def para(s,x,y,w,size=10.3,leading=14,color=dim,bold=False):
 st=ParagraphStyle('body',fontName='Helvetica-Bold' if bold else 'Helvetica',fontSize=size,leading=leading,textColor=color,spaceAfter=0)
 p=Paragraph(s,st); pw,ph=p.wrap(w,1000);p.drawOn(c,x,y-ph);return y-ph
def section(title,txt,y):
 c.setFillColor(navy);c.setFont('Helvetica-Bold',13);c.drawString(40,y,title)
 return para(txt,40,y-8,W-80)-23
y=H-151
y=para('<b>Knowledge boundary:</b> KLH_Document.pdf, Y25 B.Tech. Artificial Intelligence and Data Science. 28 PDF pages (printed 2-29), 108 passages, 6 structured tables. No online academic sources or prewritten chatbot answers.',40,y,W-80,10.5,14)-19
# pipeline strip
labels=['PDF + tables','Page chunks','Hybrid retrieval','LLM + citations']
cw=(W-80-3*8)/4
for i,label in enumerate(labels):
 x=40+i*(cw+8);c.setFillColor(HexColor('#edf3f9'));c.roundRect(x,y-36,cw,36,6,fill=1,stroke=0)
 c.setFillColor(blue);c.setFont('Helvetica-Bold',10);c.drawCentredString(x+cw/2,y-22,label)
y-=62
y=section('Chunking & table preservation','PyMuPDF extracts layout blocks and section headings; pdfplumber captures multi-column tables. Three raster tables use visually verified literal transcriptions (degree-title matrix, absolute and relative grading). Page-aware blocks target 235 words with up to 45 words of block overlap. Tables remain intact with headers and rows. Each chunk carries an ID, section, printed page and PDF page. A source SHA-256 prevents silently applying image transcriptions to a different PDF.',y)
y=section('Retrieval & context assembly','Browser-local BM25 ranks normalized words, with extra weight for headings; TF-IDF character trigrams provide fuzzy matching. Compound-question clauses are searched separately and adjacent same-section chunks are included to bridge page breaks. Up to nine passages are selected automatically. Low-overlap queries return the unavailable message. A lexical score is not proof that a rule exists.',y)
y=section('Prompt & answer validation','The LLM receives only retrieved passages and the student question. Its system instruction requires exact figures, conditions and exceptions; it forbids outside knowledge and asks for JSON answer points with chunk IDs. Missing or partial coverage is stated explicitly. The interface rejects unknown IDs, maps valid IDs to section/page citations, and opens the original PDF at the cited page. IDs are checked, not factual entailment.',y)
y=section('Testing & demonstration','All 10 official queries retrieved their required pages and evidence phrases. One unseen paraphrase, three clearly unrelated queries and invalid-source rejection passed. A near-domain missing rule requires live LLM review. Connect OpenAI, Gemini or a local Ollama model for full RAG; evidence mode deliberately displays raw passages without claiming LLM generation.',y)
c.setFillColor(mint);c.roundRect(40,42,W-80,41,6,fill=1,stroke=0)
para('<b>Verification status:</b> Retrieval and portal flow tested. Live LLM output was not evaluated without a provider key or local model; answer quality and abstention require a configured-model demo.',50,75,W-100,9.2,12,navy)
assert y>88, f'Layout exceeds single page: {y}'
c.setFillColor(dim);c.setFont('Helvetica',8.6);c.drawString(40,23,'Source: supplied KLH Y25 academic regulations | Submission design note')
c.save()
print(out)
