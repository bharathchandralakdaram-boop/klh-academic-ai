import {Retriever, SYSTEM_PROMPT, UNAVAILABLE, makeContext, validateAnswer} from './retrieval.mjs';
const $=id=>document.getElementById(id);
const element=(tag,cls,text)=>{let n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const append=(parent,...children)=>{for(const n of children)parent.append(n);return parent;};
let index, retriever, official=[], byId=new Map(), modelConfig={provider:'evidence',key:'',model:''},busy=false,history=[],conversationId=0,testsRunning=false,stopTests=false;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4000);}
function selectView(view){for(const name of ['chat','sources','tests'])$(name+'View').hidden=name!==view;document.querySelectorAll('.nav[data-view]').forEach(n=>n.classList.toggle('active',n.dataset.view===view));$('viewTitle').textContent={chat:'Assistant',sources:'Source library',tests:'Test queries'}[view];$('sidebar').classList.remove('open');}
document.querySelectorAll('.nav[data-view]').forEach(n=>n.onclick=()=>selectView(n.dataset.view));
$('menu').onclick=()=>$('sidebar').classList.toggle('open');
$('newChat').onclick=()=>{conversationId++;$('messages').replaceChildren();$('welcome').hidden=false;selectView('chat');$('question').value='';resize();$('question').focus()};
function resize(){const t=$('question');t.style.height='auto';t.style.height=Math.min(t.scrollHeight,150)+'px'}
$('question').addEventListener('input',resize);
$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('askForm').requestSubmit()}});
document.querySelectorAll('.quick').forEach(b=>b.onclick=()=>ask(b.dataset.prompt));
$('askForm').addEventListener('submit',e=>{e.preventDefault();const q=$('question').value.trim();if(q)ask(q)});
function settings(){ $('provider').value=modelConfig.provider;$('apiKey').value=modelConfig.key;$('model').value=modelConfig.model;updateFields(false);$('settingsDialog').showModal();}
$('openSettings').onclick=settings;$('statusButton').onclick=settings;$('closeSettings').onclick=()=>$('settingsDialog').close();
function updateFields(change){const p=$('provider').value;$('apiFields').hidden=!['openai','gemini'].includes(p);$('localFields').hidden=p!=='local';if(change){$('model').value=p==='gemini'?'gemini-2.5-flash':p==='openai'?'gpt-4o-mini':'';$('apiKey').value=p===modelConfig.provider?modelConfig.key:''}}
$('provider').onchange=()=>updateFields(true);
$('settingsForm').onsubmit=e=>{e.preventDefault();const p=$('provider').value,key=$('apiKey').value.trim(),model=$('model').value.trim();if(['gemini','openai'].includes(p)&&(!key||!model)){toast('Enter an API key and model name.');return}modelConfig={provider:p,key:p==='gemini'||p==='openai'?key:'',model};$('settingsDialog').close();updateMode();toast(p==='evidence'?'Evidence mode selected.':'Model configured. Ask a question to test the connection.');};
function updateMode(){const p=modelConfig.provider;const name={evidence:'Evidence mode',gemini:'Gemini configured',openai:'OpenAI configured',local:'Local model configured'}[p];$('modelLabel').textContent=name;$('statusButton').querySelector('.status-dot').classList.toggle('amber',p==='evidence');$('composerMode').textContent=p==='evidence'?'Evidence mode · connect an LLM for generated answers':'RAG mode · retrieved passages sent to configured model';}
function renderPassage(container,c){
 container.replaceChildren();
 if(c.type==='text'){container.textContent=c.text;return;}
 const lines=c.text.split('\n');
 let tbl;
 for(const line of lines){
  if(!line.includes(' | ')){tbl=null;container.append(element('p','table-intro',line));continue;}
  if(!tbl){const wrap=element('div','table-wrap');tbl=element('table','data-table');wrap.append(tbl);container.append(wrap);const head=element('thead');tbl.append(head);const tr=element('tr');head.append(tr);for(const col of line.split(' | '))tr.append(element('th','',col));tbl.append(element('tbody'));continue;}
  const tr=element('tr');for(const col of line.split(' | '))tr.append(element('td','',col));tbl.querySelector('tbody').append(tr);
 }
}
function openPassage(c){$('sourceTitle').textContent=c.section;$('sourceMeta').textContent='Printed p. '+c.page+' · PDF viewer p. '+c.pdfPage+' · '+c.id+' · '+(c.type==='image_table'?'Verified image table':c.type==='table'?'Extracted table':'Text passage');renderPassage($('sourceText'),c);$('pdfLink').href='KLH_Document.pdf#page='+c.pdfPage;$('sourceDialog').showModal();}
$('closeSource').onclick=()=>$('sourceDialog').close();
function citation(c){const b=element('button','citation',c.section+' · p. '+c.page);b.type='button';b.title='Open '+c.id+' (PDF viewer p. '+c.pdfPage+')';b.onclick=()=>openPassage(c);return b}
function evidenceCard(c){const card=element('div','evidence-card');append(card,element('h4','',c.section),element('div','meta',`Printed p. ${c.page} · PDF p. ${c.pdfPage} · ${c.type.replace('_',' ')}`));const preview=element('div','excerpt',c.text.length>620?c.text.slice(0,620)+'…':c.text);if(c.type!=='text'){renderPassage(preview,c);append(card,preview);card.append(citation(c));return card;}append(card,preview);if(c.text.length>620){const expand=element('button','citation','Read full passage');expand.onclick=()=>openPassage(c);card.append(expand)}else card.append(citation(c));return card}
function addHistory(q){history.unshift(q);history=[...new Set(history)].slice(0,8);$('history').replaceChildren();history.forEach(x=>{const b=element('button','history-button',x);b.title=x;b.onclick=()=>ask(x);$('history').append(b)})}
function scrollEnd(){requestAnimationFrame(()=>$('chatScroll').scrollTop=$('chatScroll').scrollHeight)}
async function generate(question,hits,config){
 const content=makeContext(question,hits);
 let url,body,headers={'Content-Type':'application/json'};
 if(config.provider==='openai'){
  url='https://api.openai.com/v1/chat/completions';headers.Authorization='Bearer '+config.key;
  body={model:config.model,messages:[{role:'system',content:SYSTEM_PROMPT},{role:'user',content}],response_format:{type:'json_object'}};
 }else if(config.provider==='gemini'){
  url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(config.model.replace(/^models\//,''))+':generateContent';
  headers['x-goog-api-key']=config.key;
  body={systemInstruction:{parts:[{text:SYSTEM_PROMPT}]},contents:[{role:'user',parts:[{text:content}]}],generationConfig:{responseMimeType:'application/json',temperature:0.1}};
 }else if(config.provider==='local'){
  if(!['localhost','127.0.0.1','::1'].includes(location.hostname))throw Error('Local mode is available through the included localhost server.');
  url='/api/generate';body={system:SYSTEM_PROMPT,content};
 }else throw Error('Choose a language model first.');
 let response;
 try{response=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});}catch(e){throw Error('Could not reach the configured model. Check your internet connection, provider or local server.')}
 if(!response.ok){throw Error('Model request failed (HTTP '+response.status+'). Check your key, model name and provider limits.')}
 const data=await response.json();
 const raw=config.provider==='openai'?data.choices?.[0]?.message?.content:config.provider==='gemini'?data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join(''):data.answer;
 if(!raw)throw Error('The model returned no usable answer.');
 return validateAnswer(raw,hits);
}
async function solve(q,config){
 const result=retriever.search(q);
 if(!result.supported)return {kind:'unavailable',result};
 if(config.provider==='evidence')return {kind:'evidence',result};
 try{return{kind:'generated',answer:await generate(q,result.hits,config),result};}
 catch(e){return{kind:'error',error:e.message,result};}
}
function renderSolution(parent,sol){
 const {kind,result}=sol;
 if(kind==='unavailable'||(kind==='generated'&&sol.answer.status==='unavailable')){
  append(parent,element('p','answer-copy',UNAVAILABLE));return;
 }
 if(kind==='generated'){
  if(sol.answer.status==='partial')parent.append(element('div','notice','Some parts of the question are not covered by the retrieved regulations.'));
  let ids=new Set();
  for(const p of sol.answer.points){const point=element('div','point',p.text+' ');for(const id of p.sources){ids.add(id);point.append(citation(byId.get(id)))}parent.append(point)}
  const section=element('div','source-heading','Referenced passages');parent.append(section);const row=element('div','source-links');for(const id of ids)row.append(citation(byId.get(id)));parent.append(row);
 }else{
  const notice=kind==='error'?'LLM generation failed: '+sol.error+' Retrieved evidence is shown below; this is not a generated answer.':'Evidence mode: these passages were retrieved automatically. Connect a model to generate a concise answer with citations.';
  parent.append(element('div','notice',notice));
  const hits=result.hits;
  // Display all retrieved evidence, with the first three expanded and remaining collapsed.
  for(const h of hits.slice(0,3))parent.append(evidenceCard(h.chunk));
  if(hits.length>3){const d=element('details','evidence-card');d.append(element('summary','', 'See '+(hits.length-3)+' more retrieved passages'));for(const h of hits.slice(3))d.append(evidenceCard(h.chunk));parent.append(d)}
 }
}
async function ask(q){
 if(!retriever){toast('The source is still loading. Try again shortly.');return}
 if(busy){toast('Please wait for the current question to finish.');return}
 selectView('chat');$('welcome').hidden=true;$('question').value='';resize();addHistory(q);busy=true;$('send').disabled=true;
 const session=conversationId; const cfg={...modelConfig};
 const user=element('div','message user');user.append(element('div','user-bubble',q));$('messages').append(user);
 const assistant=element('div','message');assistant.append(element('div','assistant-icon','KL'));const body=element('div','message-body');assistant.append(body);$('messages').append(assistant);
 const head=element('div','answer-head','Academic Assistant');const mode=element('span','mode-tag'+(cfg.provider==='evidence'?' evidence':''),cfg.provider==='evidence'?'EVIDENCE':'RAG');head.append(mode);
 const loading=element('p','loading');loading.append(element('span','pulse'),document.createTextNode('Retrieving relevant regulations…'));append(body,head,loading);scrollEnd();
 try{const sol=await solve(q,cfg);if(session!==conversationId)return;loading.remove();if(sol.kind==='error'){mode.textContent='EVIDENCE';mode.classList.add('evidence')}if(sol.kind==='unavailable'){mode.textContent='NOT FOUND';mode.classList.add('evidence')}renderSolution(body,sol);requestAnimationFrame(()=>assistant.scrollIntoView({block:'nearest',behavior:'smooth'}));}catch(e){loading.remove();body.append(element('p','notice','Unable to process this question. Try again.'))}
 finally{busy=false;$('send').disabled=false;}
}
function showSources(text=''){
 const q=text.toLowerCase().trim();const hits=q?index.chunks.filter(c=>(c.section+' '+c.text).toLowerCase().includes(q)):index.chunks;
 $('sourceList').replaceChildren();
 const result=element('div','small muted',hits.length+' passages'+(q?' matching your search':''));$('sourceList').append(result);
 for(const c of hits){const item=element('div','source-item');append(item,element('h3','',c.section),element('div','small muted','Printed p. '+c.page+' · PDF p. '+c.pdfPage+' · '+c.id),element('p','',c.text.slice(0,230)+(c.text.length>230?'…':'')),citation(c));$('sourceList').append(item)}
}
$('sourceSearch').oninput=e=>showSources(e.target.value);
function setupTests(){
 $('testList').replaceChildren();
 official.forEach((t,i)=>{const card=element('article','test-item');card.append(element('div','test-number',String(i+1).padStart(2,'0')));const content=element('div','test-content');card.append(content);content.append(element('h3','',t.q));const btn=element('button','secondary','Ask this question');btn.onclick=()=>ask(t.q);content.append(btn);const result=element('div','test-result');result.id='testResult'+i;content.append(result);$('testList').append(card)});
}
$('runTests').onclick=async()=>{
 if(!retriever)return;
 if(testsRunning){stopTests=true;$('runTests').textContent='Stopping…';return;}
 testsRunning=true;stopTests=false;$('runTests').textContent='Stop after current';const cfg={...modelConfig};let count=0,passed=0,generated=0;
 for(let i=0;i<official.length;i++){
  if(stopTests)break;
  const t=official[i],container=$('testResult'+i);container.replaceChildren(element('div','loading','Running retrieval…'));
  const sol=await solve(t.q,cfg),pages=new Set(sol.result.hits.map(h=>h.chunk.page));const pass=t.pages.every(p=>pages.has(p));count++;passed+=Number(pass);generated+=Number(sol.kind==='generated');
  container.replaceChildren(element('p',pass?'pass':'fail',(pass?'Source coverage passed':'Required source page missing')+' · printed p. '+t.pages.join(', ')));
  renderSolution(container,sol);$('testProgress').textContent=`${passed}/${count} retrieval checks passed · ${generated} generated`;
 }
 testsRunning=false;$('runTests').textContent='Run all 10';
};
async function init(){
 try{const [a,b]=await Promise.all([fetch('index.json').then(r=>r.json()),fetch('questions.json').then(r=>r.json())]);index=a;official=b;byId=new Map(index.chunks.map(c=>[c.id,c]));retriever=new Retriever(index.chunks);$('indexStats').textContent=`${index.pdfPages} pages · ${index.chunks.length} passages`;showSources();setupTests();updateMode();}
 catch(e){$('indexStats').textContent='Index failed to load';toast('Could not load the document index. Serve the project over HTTP.');}
}
init();
