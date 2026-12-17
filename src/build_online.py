# Builds the single-file online edition from the hosted app's sources.
import sys
sys.path.insert(0,__import__("os").path.dirname(__import__("os").path.abspath(__file__)))
import os
src=os.path.dirname(os.path.abspath(__file__))+'/'
h=open(src+'index.html',encoding='utf-8').read()
sep=open(src+'sep.js',encoding='utf-8').read(); asr=open(src+'asr.js',encoding='utf-8').read(); al=open(src+'align.js',encoding='utf-8').read(); app=open(src+'app.js',encoding='utf-8').read()
import re as _re, minify
strip=lambda c:_re.sub(r'/\*hosted\*/.*?/\*/hosted\*/','',c,flags=_re.S) # hosted-only code (saving and installing through the host)
sep=minify.js(strip(sep));asr=minify.js(strip(asr),module=True);al=minify.js(strip(al));app=minify.js(strip(app))
for name,code in [('sep',sep),('asr',asr),('align',al),('app',app)]:
    assert '</script' not in code.lower(), name
test = len(sys.argv)>2 and sys.argv[2]=='test'
pre = "self.KM_ONLINE=true;" + ("self.KM_HF='http://127.0.0.1:8769/';" if test else "") + "\n"
boot = """<script>
window.KM_ONLINE=true;
(function(){var mk=function(id){return URL.createObjectURL(new Blob([document.getElementById(id).textContent],{type:'text/javascript'}))};
window.KM_SEP_URL=mk('w-sep');window.KM_ASR_URL=mk('w-asr');\nwindow.KM_PACIFICA_GET=function(){var pv=document.getElementById('pac64');if(!pv)return null;var bin=atob(pv.textContent.trim()),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);pv.remove();return window.KM_PACIFICA=URL.createObjectURL(new Blob([u],{type:'video/mp4'}))};})();
</script>"""
import base64 as _b64
pac = '<script type="text/plain" id="pac64">'+_b64.b64encode(open(src+'pacifica.mp4','rb').read()).decode()+'</script>\n' # the Pacifica background, inside the file
body = pac+('<script type="text/plain" id="w-sep">'+pre+sep+'</script>\n'
        '<script type="text/plain" id="w-asr">'+pre+asr+'</script>\n'+boot+'\n<script>\n'+al+'\n</script>\n<script>\n'+app+'\n</script>')
old='<script src="align.js"></script>\n<script src="app.js"></script>'
assert old in h
h=h.replace(old,body)
h=h.replace('<title>Karaoke Maker</title>','<title>Karaoke Maker (online edition)</title>')
h=h.replace('Karaoke maker</h1>','Karaoke maker <span style="font-size:.45em;font-weight:600;color:var(--pink);vertical-align:middle">online edition</span></h1>')
h=h.replace('Your song and lyrics stay in your browser.','Your song and lyrics stay in your browser. This edition downloads its model files from Hugging Face and looks up ready-made timings on LRCLIB.')
if test:
    h=h.replace('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/','http://127.0.0.1:8766/').replace('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/','http://127.0.0.1:8768/')
h=_re.sub(r'<script type="application/json" id="[^"]*manifest">.*?</script>\n?','',h) # only the hosted version needs it
h=minify.page(h)
open(sys.argv[1],'w',encoding='utf-8').write(h)
print('wrote',sys.argv[1],len(h))
