import fs from 'node:fs';
import {Retriever,validateAnswer} from '../dist/retrieval.mjs';
import {tests,unseen} from './queries.mjs';
const index=JSON.parse(fs.readFileSync(new URL('../dist/index.json',import.meta.url)));
const r=new Retriever(index.chunks);
let pass=0;
for(const [i,t] of [...tests,...unseen].entries()){
 const result=r.search(t.q);
 const evidence=result.hits.map(h=>h.chunk.text).join(' ').replace(/\s+/g,' ').toLowerCase();
 const pages=result.hits.map(h=>h.chunk.page);
 if(t.nearDomain){console.log('REVIEW: '+t.q+' — related evidence may be retrieved; live LLM must abstain for uncovered details.');continue;}
 const fails=t.outside? (result.supported?['scope false positive']:[]):[...t.pages.filter(p=>!pages.includes(p)).map(p=>'page '+p),...t.contains.filter(s=>!evidence.includes(s.toLowerCase())).map(s=>'phrase '+s)];
 const ok=fails.length===0;pass+=Number(ok);
 console.log(`${ok?'PASS':'FAIL'} ${i+1}: ${t.q}\n        ${result.hits.map(h=>h.chunk.id+'@'+h.chunk.page+'('+h.score.toFixed(1)+')').join(' ')}${fails.length?'\n        MISSING: '+fails.join('; '):''}`);
}
console.log(`Retrieval/scope checks: ${pass}/${tests.length+unseen.filter(t=>!t.nearDomain).length}`);
try {validateAnswer({status:'answered',points:[{text:'bad',sources:['C999']}]},r.search(tests[0].q).hits);throw new Error('invalid citation accepted')} catch(e){if(e.message==='invalid citation accepted')throw e;console.log('PASS: unknown source rejected')}
if(pass!==tests.length+unseen.filter(t=>!t.nearDomain).length)process.exitCode=1;
