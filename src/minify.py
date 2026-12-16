# Shrinks the shipped files: JavaScript through terser, the page's CSS by dropping comments and spare spaces.
import subprocess,re,os,tempfile
import shutil
TERSER=shutil.which('terser') or next((p for p in [os.path.join(os.path.dirname(os.path.abspath(__file__)),'node_modules/.bin/terser')] if os.path.exists(p)),None)
def js(code,module=False):
    if not TERSER:return code # no terser installed (npm i terser): ship the readable code
    with tempfile.NamedTemporaryFile('w',suffix='.js',delete=False,encoding='utf-8') as f:f.write(code);p=f.name
    args=[TERSER,p,'-c','passes=2','-m','--comments','false','--ecma','2020']+(['--module'] if module else [])
    out=subprocess.run(args,capture_output=True,text=True,encoding='utf-8',check=True).stdout
    os.unlink(p);return out
def css(text):
    text=re.sub(r'/\*.*?\*/','',text,flags=re.S)
    text=re.sub(r'\s+',' ',text)
    text=re.sub(r'\s*([{};])\s*',r'\1',text)
    text=re.sub(r'([:,])\s+',r'\1',text)
    return text.replace(';}','}').strip()
def page(h):
    h=re.sub(r'<style>(.*?)</style>',lambda m:'<style>'+css(m.group(1))+'</style>',h,flags=re.S)
    h=re.sub(r'<!--(?!\[).*?-->','',h,flags=re.S)
    h=re.sub(r'\n\s*\n+','\n',h)
    return h
