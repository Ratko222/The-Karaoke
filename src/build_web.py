# Builds an installable website from the online edition: drop the output folder on any static web host.
#   python3 build_web.py <output folder>
import sys,os,json,subprocess,shutil
src=os.path.dirname(os.path.abspath(__file__));out=os.path.abspath(sys.argv[1]);os.makedirs(out,exist_ok=True)
page=os.path.join(out,'index.html')
subprocess.run([sys.executable,os.path.join(src,'build_online.py'),page]+sys.argv[2:],check=True)
h=open(page,encoding='utf-8').read()
h=h.replace('<title>Karaoke Maker (online edition)</title>','<title>Karaoke Maker</title>\n<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png"><meta name="theme-color" content="#12062a"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Karaoke Maker">',1)
import re
h=re.sub(r' <span style="font-size:\.45em;font-weight:600;color:var\(--pink\);vertical-align:middle">online edition</span>','',h)
h=re.sub(r'<script type="text/plain" id="pac64">.*?</script>\n?','',h,flags=re.S) # the website loads pacifica.mp4 next to the page instead
open(page,'w',encoding='utf-8').write(h)
json.dump({"name":"Karaoke Maker","short_name":"Karaoke","description":"Make lyric videos and karaoke videos from your songs.","start_url":"./","scope":"./","display":"standalone","background_color":"#12062a","theme_color":"#12062a",
  "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon-maskable-512.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]},open(os.path.join(out,'manifest.webmanifest'),'w',encoding='utf-8'),indent=1)
shutil.copy(os.path.join(src,'sw.js'),out);shutil.copy(os.path.join(src,'pacifica.mp4'),out)
icons=os.path.join(src,'icons')
for f in os.listdir(icons):shutil.copy(os.path.join(icons,f),out)
print('website in',out)
