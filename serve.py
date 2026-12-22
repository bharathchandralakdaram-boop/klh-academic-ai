"""Serve the complete portal and an optional server-side LLM connection.
No API key is shipped or logged. Bind only to loopback by default.
"""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json, os, urllib.request, urllib.error

ROOT=Path(__file__).resolve().parent
def generate(system,content):
    provider=os.environ.get('LLM_PROVIDER','ollama').lower()
    if provider=='ollama':
        endpoint=os.environ.get('OLLAMA_URL','http://127.0.0.1:11434')+'/api/chat'
        body={'model':os.environ.get('LLM_MODEL','qwen2.5:7b'),'messages':[{'role':'system','content':system},{'role':'user','content':content}],'stream':False,'format':'json','options':{'temperature':0.1}}
        headers={'Content-Type':'application/json'}
    elif provider=='openai':
        endpoint='https://api.openai.com/v1/chat/completions'
        body={'model':os.environ.get('LLM_MODEL','gpt-4o-mini'),'messages':[{'role':'system','content':system},{'role':'user','content':content}],'response_format':{'type':'json_object'}}
        headers={'Content-Type':'application/json','Authorization':'Bearer '+os.environ['OPENAI_API_KEY']}
    elif provider=='gemini':
        from urllib.parse import quote
        endpoint='https://generativelanguage.googleapis.com/v1beta/models/'+quote(os.environ.get('LLM_MODEL','gemini-2.5-flash'),safe='')+':generateContent'
        body={'systemInstruction':{'parts':[{'text':system}]},'contents':[{'role':'user','parts':[{'text':content}]}],'generationConfig':{'responseMimeType':'application/json','temperature':0.1}}
        headers={'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']}
    else: raise ValueError('Unknown LLM_PROVIDER')
    request=urllib.request.Request(endpoint,data=json.dumps(body).encode(),headers=headers,method='POST')
    with urllib.request.urlopen(request,timeout=90) as response: data=json.load(response)
    if provider=='ollama': return data['message']['content']
    if provider=='openai': return data['choices'][0]['message']['content']
    return ''.join(p.get('text','') for p in data['candidates'][0]['content']['parts'] if not p.get('thought'))
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
    def send_json(self,status,data):
        raw=json.dumps(data).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    def do_POST(self):
        if self.path!='/api/generate': self.send_json(404,{'error':'Not found'});return
        # Reject cross-site requests; the local-only server is not a public API proxy.
        origin=self.headers.get('Origin')
        if origin and origin not in ('http://localhost:'+str(self.server.server_port),'http://127.0.0.1:'+str(self.server.server_port)):
            self.send_json(403,{'error':'Origin not allowed'});return
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=250000: self.send_json(413,{'error':'Invalid request size'});return
            data=json.loads(self.rfile.read(size));system=data['system'];content=data['content']
            if not isinstance(system,str) or not isinstance(content,str): raise ValueError('Invalid input')
            self.send_json(200,{'answer':generate(system,content)})
        except (ValueError,KeyError,TypeError,json.JSONDecodeError): self.send_json(400,{'error':'Invalid request or missing provider configuration'})
        except (urllib.error.URLError,TimeoutError,OSError): self.send_json(502,{'error':'Model endpoint unavailable'})
if __name__=='__main__':
    port=int(os.environ.get('PORT','8000'))
    server=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    print(f'KLH Academic AI: http://localhost:{port}',flush=True)
    server.serve_forever()
