"""Build a page-preserving index from the supplied PDF; no question/answer mappings."""
from pathlib import Path
import argparse, hashlib, json, re
import fitz
import pdfplumber

ROOT = Path(__file__).resolve().parents[1]
def clean(s): return re.sub(r'\s+', ' ', s or '').strip()
def block_chunks(lines, max_words=235, overlap=45):
    # Join complete PDF blocks; split unusually long blocks with overlap.
    batch=[]
    for line in lines:
        words=line.split()
        if len(words)>max_words:
            if batch: yield '\n'.join(batch); batch=[]
            for i in range(0,len(words),max_words-overlap):
                yield ' '.join(words[i:i+max_words])
                if i+max_words>=len(words): break
        elif sum(len(x.split()) for x in batch)+len(words)>max_words:
            yield '\n'.join(batch)
            tail=[]
            for b in reversed(batch):
                if sum(len(x.split()) for x in tail)+len(b.split())<=overlap: tail.insert(0,b)
                else: break
            batch=tail+[line]
        else: batch.append(line)
    if batch: yield '\n'.join(batch)

def ingest(pdf_path, out_path):
    pdf=fitz.open(pdf_path)
    doc_hash=hashlib.sha256(pdf_path.read_bytes()).hexdigest()
    manifest=json.loads((ROOT/'tools/image_tables.json').read_text())
    # These transcriptions are literal data from raster tables, validated against the PDF.
    # Only reuse them with the original document.
    expected_hash=(ROOT/'tools/source.sha256').read_text().strip()
    if doc_hash != expected_hash: raise ValueError('PDF differs from verified source. Review embedded image tables and update transcription/hash before re-indexing.')
    chunks=[]; section='Program Educational Objectives (PEOs)'
    def add(p,sec,txt,kind='text'):
        if not re.search(r'[A-Za-z0-9]',txt): return
        chunks.append({'id':f'C{len(chunks)+1:03}', 'pdfPage':p,'page':p+1,'section':sec.rstrip(':'),'type':kind,'text':txt.strip()})
    with pdfplumber.open(pdf_path) as pl:
        for p in pdf:
            page=p.number+1; tables=[]
            # Multi-column native PDF tables; single-column detected frames are prose.
            for table in pl.pages[p.number].find_tables():
                rows=table.extract()
                if not rows or max(map(len,rows))<2: continue
                # Preserve merged passing-requirement header by joining its lower row.
                if page==12:
                    body=rows[0][0]
                    head=[clean(x) for x in rows[1]]
                    head[3]='Minimum pass percentage (A+B)'; head[4]='Minimum pass percentage (B)'
                    txt=' | '.join(head)+'\n'+' | '.join(clean(c) for c in rows[3])
                    tables.append((table.bbox, 'Assessment & Evaluation', clean(body)+'\n'+txt))
                else:
                    txt='\n'.join(' | '.join(clean(c) for c in row) for row in rows)
                    tables.append((table.bbox,None,txt))
            items=[]
            for b in p.get_text('dict')['blocks']:
                if 'lines' not in b: continue
                pending=[]
                def flush():
                    if pending: items.append((pending[0][0],False,' '.join(x[1] for x in pending),'text')); pending.clear()
                for l in b['lines']:
                    x0,y0,x1,y1=l['bbox']; spans=l['spans']
                    s=clean(''.join(x['text'] for x in spans))
                    if not s or s=='•' or y0<40 or y0>795: continue
                    if any(y0>=bbox[1]-2 and y1<=bbox[3]+2 and x0>=bbox[0]-3 and x1<=bbox[2]+3 for bbox,_,_ in tables): continue
                    heading=(spans[0]['color']==0xff4500 or (len(s)<90 and s.endswith(':') and all('Bold' in x['font'] for x in spans if x['text'].strip()) and not s.startswith(('Clause','Penalty'))))
                    if heading:
                        flush(); items.append((y0,True,s,'text'))
                    else: pending.append((y0,s))
                flush()
            for bbox,sec,txt in tables: items.append((bbox[1],False,txt,'table'))
            for t in manifest:
                if t['pdfPage']==page: items.append((800,False,t['text'],'image_table:'+t['section']))
            items.sort(key=lambda x:x[0]); buf=[]
            def flush_buf():
                for t in block_chunks(buf): add(page,section,t)
                buf.clear()
            for _,heading,s,kind in items:
                if heading: flush_buf(); section=s.rstrip(':')
                elif kind.startswith('image_table:'): flush_buf(); add(page,kind.split(':',1)[1],s,'image_table')
                elif kind=='table': flush_buf(); add(page,section,s,'table')
                else: buf.append(s)
            flush_buf()
    result={'title':'Y25 B.Tech. – Artificial Intelligence and Data Science','filename':'KLH_Document.pdf','sha256':doc_hash,'pdfPages':len(pdf),'printedPageStart':2,'chunks':chunks,'nativeTables':sum(c['type']=='table' for c in chunks),'imageTables':sum(c['type']=='image_table' for c in chunks)}
    out_path.write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(f"Indexed {len(chunks)} chunks from {len(pdf)} PDF pages; {result['nativeTables']} native tables and {result['imageTables']} image tables.")
if __name__=='__main__':
    parser=argparse.ArgumentParser(); parser.add_argument('--pdf',type=Path,default=ROOT/'dist/KLH_Document.pdf');parser.add_argument('--out',type=Path,default=ROOT/'dist/index.json')
    args=parser.parse_args(); ingest(args.pdf,args.out)
