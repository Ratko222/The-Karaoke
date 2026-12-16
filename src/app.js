{
const $=s=>document.querySelector(s);
const cv=$('#stage'),cx=cv.getContext('2d'),auEl=$('#au'),bgv=$('#bgv');
let au=auEl,spk=null; // spk: speaker volume only, so recordings stay at full level // the clock everything follows: the audio file, or a YouTube video
const W=1280,H=720;
let lines=[],bgImg=null,bgVid=false,syncing=false,syncIdx=0,lastActive=-2,recording=null,ac=null,dest=null,an=null,anBuf=null,videoBlob=null,videoExt='webm';
let origUrl=null,origBytes=null,stems=null,instUrl=null,guideUrl=null,vmode='orig',sepBusy=false;
let animT=0,lastNow=performance.now();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const segs=t=>{const out=[],re=/\{([^}]*)\}/g;let last=0,m;while((m=re.exec(t))){if(m.index>last)out.push({t:t.slice(last,m.index),h:false});if(m[1])out.push({t:m[1],h:true});last=re.lastIndex}if(last<t.length)out.push({t:t.slice(last),h:false});return out};
const plain=t=>t.replace(/[{}]/g,'');
const hasHidden=t=>/\{[^}]*\S[^}]*\}/.test(t);
let quizUrl=null,quizT=null;
const fmt=t=>{if(t==null||!isFinite(t))return'–:––';const m=Math.floor(t/60),s=t-m*60;return m+':'+s.toFixed(1).padStart(4,'0')};
const fmtS=t=>{if(!isFinite(t))t=0;const m=Math.floor(t/60);return m+':'+String(Math.floor(t%60)).padStart(2,'0')};
const lrcT=t=>{const m=Math.floor(t/60),s=t-m*60;return String(m).padStart(2,'0')+':'+s.toFixed(2).padStart(5,'0')};
const say=(t,el='#msg')=>{$(el).textContent=t};

/* ---------- look: fonts and backgrounds ---------- */
const FONTS=[['Baloo 2',800,0],['Rubik',800,1],['Montserrat',800,1],['Unbounded',700,1],['Oswald',700,1],['Russo One',400,1],['Rubik Mono One',400,1],['Comfortaa',700,1],['Lobster',400,1],['Pacifico',400,1],['Caveat',700,1],['Marck Script',400,1],['Amatic SC',700,1],['Playfair Display',800,1],['Yeseva One',400,1],['Press Start 2P',400,1],['Ruslan Display',400,1],['Neucha',400,1],['Bebas Neue',400,0],['Bungee',400,0],['Permanent Marker',400,0],['Monoton',400,0],['Righteous',400,0],['Fredoka',700,0]];
const PAC_THUMB='data:image/jpeg;base64,/9j//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgMDA4MDhAQEBAQEBMSExQUFBMTExMUFBQVFRUZGRkVFRUUFBUVGBgZGRscGxoaGRocHB4eHiQkIiIqKiszMz7/xACeAAACAwEBAQAAAAAAAAAAAAAGBQQHAwIBAAEBAAMBAQEAAAAAAAAAAAAABAIGBQMBABAAAgECBAIHBQcEAwEBAAAAAgERAwASITEEBUGBMlEiYRNxwXKRgrGh0UIjFDNSBuFiNMLw8WNDEQACAQMDAQUFCAIDAQAAAAACAREhAwAxEkEEYVETcSJCkYEFMrHR4aHBFDNS8fBDJJJy/8AAEQgASACAAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8AoxK5NLJq/hBu9xB3tisWItQ8fDmla+pReLJau2VDvCrJdpQBEFSrGFFpDcx4JPJZfS27ZU5uGCuBLpHOcIP0VGikOBmCJnCzbbyl55KMtL4OkG5A2QjiACLEKSmFoSWXo+h3YH6ij5j29WiDkyEhrAk3A5ZvvhpiWUuxfilKltKSGklT81wZyTyTTyTbaSb+yxdN8wG5/wBc7O269xCSWgpz6nNXHdmfctEnuT9NPjK4XdlYkMF0X6hl3Kq02FUxeo5fc+lZ3vRFYlN6ojODaxvtuHh5aOriU5ilEkunRdjz9Le0qW2dA9vhdKWmJssSlRkXcTUxrne9QCqVBp00yZRhSWqjL7Lb7nglSlt6dSmTrEWRgoUeIaNx43J3bFrYiubSPTuX/wBfjmn+3sCIoie4knKdFP8AvOCm72Z06XdgheWIWmvirF/KeJDzbizqiO6pElTp1cUaYSjDP4vD1vPeUQp1xJik2KnBLBk9WM8rYjVy5t3CTj2Xou1cZi3hEIY3AuCWjFzp5UxPhQD4CvpY7rZHvO5Tj+Ti0EW67VpLjBPPhWq7VeXE1+Rtfm+Ft9rS81x4RPJdpPwFZu1HFKg1TWDqD3A90Vk+nWx9R/CS7P1Wc19SxnwUtqLLzsOJ5DiQtQ9et3Z015TFklfhtLcP8sUOEZxUxkCz0jFkXPKcrrUG1brZ72ttpdMoxKHzTV1fwjZbxuENI2uGD/KVloAltjR9/HxWPKA7UP8A9WXiga+GJjZdsRx1KW4ap+WFRYKZF+5g0UrRIs9Hic5RY5salKs3jo0ISWtPJZpS4hwk5cRkralQ4cFSmX5BoSkhqEyDJpyobQdmqyeth+YdZdsIbQnsI/8AkQboCsqIhN6TLpinv2eraQxont1p54Q8f34bqttWImGASMkQw0eIdGsihLJqwPiiqea8bbWeGW3lPj9LMi2QV67ryKROm/LpjALDE5kTLC4mEs27W8Wq0SZ41ibNwxaWaEEUdP2p3P5f8xC6VmwEXH4RlcIRYwW6iSfZhPC8MdGlMVie/VZXtSomKZuCpjCcN4h/Csua0Xhe2ypDumREapocMTDzJxEX35YmbQpw1+KPZfi4XvdviMRaWFqZUoXzhOU/HldguSO3+pP6XRzgio8Lharp0xeOrt+73VmWFxiFp8tH9bkMt7VqrEZNC0dQZQwhyzgV26WNcM4dWNjU7zn17Yz7buHANCnTpsEVQoxwlja5C3r4tWa6aQCLACMp2TDYLlvszqV/dZMCXssRLlTSPuyCsdMxqUiYGl0NdhLmrlkNDiApVAVOoT6w5gy7GtRfj9tx20mQPusNU8mlylOGr8GoO1TqOfNqp+WH8RS67XIi5WO8l6TBtXG4Fi4b/BZQ/lhX7N2509ytm3V7vZfEdpcLK247QqUKqHC8OcPk3z+FiYt/+2+4jVOvVJnMzznK0V2YUdNxSUKY0mMsC0ycVbCHl08k+uXM/DwHw587T7jqr19ly3cWv1V6+y/bv8ZeWQWqzgKXmDiFpZvuwT59qn7VeohBRcemCSTw422WXpm9M7cbWh51QRHJOClucI54m/SHN4APScsoDMYQ7Km6VNnzNNLwDNE/m6q+bsvemfkmiTYjKxCJMRJTLAo0As0WUTnc3CvdFRP+IrJL1+pO+2qVQEYAIpymlpK+9PPtabvU8ICFWyXqPn+j9lff55h3L164Z9WCRWbD8NA5i4LoX+eHjDyxw/kecI/xpG0h8MLE8L9IT1Vj+7E2sKHChSgXOST5TnLebb1zm2R+SFOl3TXcScEokWxfWEnqpiYvUSRpYMVUdHTJ94fFPl7yhciVis2xsSa6cB3fUYRLryst+23etiQNLcKamlHWJnbPuWDe3W2EsVSqwajPC8KjtbeefZZuG+rV6ZA9smOlOs0NM9NULgo96x+ns6Zb2dQpAJsJTXmk3EtZPDE5ZTZPaStDe+qWlpMp1+zMchmU+HkMa57PCXm/p3GGTpiwnsHAJIS8cnckd29zhwjTLC28YVGLKdW8cl037XVLyiGqmWNZAPWfjLyGP5dulptpuR2RC1Q83D1lUNZxpDSz7XKXpZP2qTMrfiMo1VZfc21mZeu27b2kYrsecP8AqFVdxi3lTamFPugNJH5jw6KqeREp1UQ7sLa8T4UYIqlLFUOsNBkdESIqhL8OpIFpyi6xL9KVfzlw/aLv44mozmZmXUwuHnhjC7O9tveGFQEt4W2dSnVdcEFOpQJH2lTTzP4p3kXOnu24ZC1OnK8qaZyG9auTtY974ntrrgt/VG0p0NyTppLtXZz+l1tzuweM7h76a6UIiJtc0+SfyxYCSad2zp93g292sV+Hf24dNOY0nPEpeeVxa7GFGfe0+Ppeha56IWWsf9nS4JEmslGenK4XjdVoslmlKGo72rhipfjlK+tmfDKUAVSOwB7YTxF8XHxsW2u3Kt3RUtlp4f253YFJIQCmLiIU+sSfS5folebYFMk3oK3PyXGbXVG7PTuPruwALlt0/LFe/rMACmnr3i/4+19N87CsymnObhj7y5dKbXq1aDd1lVqkSyT0XYlkl0K/Noa80ZxRm+6WF5aZw7RuZOeW/wA5/TEAA27aseyh2Pt73764c4fMpkPPrj8O8ulQ/VPtscMmLecQm/hy6bKMc4agZT3tZh/in5s/QlarfBQGKipE8X/0fdLmkkvh/i1bG6Jqm6vkS+pfqsz+kukG/pTfqtP0doce77M84fvBp12BtJVBSxTkjTcJ+9OvpZslLi6rRUlpSfTUJ2U8Prn/AJiCiF5tR58hUv8AsriyaluuMItW/N493pNmxGG0kPq9bQ1jW2qYHBE8PfKGHe/gOYpdrcvLW2mNM2TziSfi1n9bCq9YSLMG4mPzDyl+t/bWkh7lWtNxV+MZXrKV87l5pOSgfJZNfEqreZJrsaTXwai2G33A1u7FMT8BQYvDupKexuxWafKnHzlfYGIvqN/OV9dvYk1o1qn7sQdtEmow1hC3lKLIk+cdvY122sr7Aakulr/B9bo5F0Z+FxKHE4gajxqIn8S6XM+jt8LCoCIXiT9nxhr/AMv1FXgSf/gn28p5isLlnRyK45Xl34AVqTpnDTzFp9uvK1ZQoSmJ58+i7J3G3HdC086kNAXN/wCJdr7H0O68rUipFhajP77Ncq3SHjLV1XFlncJ4Zs6e2CvU3BMyiREcUi1mk8SjJ58/FXpxN7SgPmbeqTTEpp1IRI3ksME3ghsocxhWed8bD/So+ljnFPb7Lr1si3v1FWjU0a7stLtDduJn6vDciuFGChLE71ppg5X23xe43qislzOGfDG66dLGAvrJkm1DyLJOZ0a923u+2NOjtTQ7gKxZFKTwqFGrwtPwiNLGuEfvfKXssl3P+vV9P+SvhcM11FsUT2tpxxLphrgD4wnHqhKeYwACkZlCh+if33ZXDeFGdNhnjmeq409Z59bq+thGz/eD3l9bvPhf+x8l9utuFZEdjiXrrpnl5LbHDmcr/iWwrcOBuow74sRhspzU6pcrrM0TfL4f3u8v6v8A2qHqV0iWtt6QndsoyckTcvTSnHlgrdsbYJDRVyJBeHwf33xJrs+H973d5O2Me1+/PnkbDFkfDNy6dRB+E2k17fVWgdztl/sUvfH63wYpYW4qZbocL2e2FVjrnXqt4ip4GK9ERaYddWp5XVHHfK8/8o05zKNE5fPTTWMruTcdX43Q+/8A3C9X9br/AE7I95ERN6a9uQJCJCkKXOf/2Q==';
const BGS=[
 ['spot','Spotlight','radial-gradient(circle at 50% 55%,#7a2a6e,#1a0c30 70%)'],
 ['pacifica','Pacifica',`center/cover url(${PAC_THUMB})`],
 ['synth','Synthwave','linear-gradient(#2a0845 0 45%,#ff6f61 55%,#12002a 56%)'],
 ['stars','Starfield','radial-gradient(circle at 30% 40%,#fff 1px,transparent 2px) 0 0/22px 22px,#05060f'],
 ['aurora','Aurora','linear-gradient(160deg,#031424,#0d6e5a 45%,#5b2a86 75%,#031424)'],
 ['disco','Disco','conic-gradient(from 0deg at 50% 0,#ff3d8b33,#3de0ff33,#ffd23f33,#7c4dff33,#ff3d8b33),#0d0718'],
 ['bokeh','Bokeh','radial-gradient(circle at 25% 40%,#ffb34766 0 10px,transparent 14px),radial-gradient(circle at 70% 60%,#ff3d8b55 0 14px,transparent 18px),#1b1440'],
 ['ocean','Night ocean','linear-gradient(#0b1d3a 0 50%,#123d6a 50% 70%,#0a2a4f 70%)'],
 ['sunset','Sunset','linear-gradient(#ff9a8b,#ff6a88 45%,#6a3093)'],
 ['eq','Equalizer','repeating-linear-gradient(90deg,#ff3d8b 0 6px,transparent 6px 10px) bottom/100% 45% no-repeat,#120a22'],
 ['lava','Lava lamp','radial-gradient(circle at 30% 60%,#ff7b00 0 18%,transparent 30%),radial-gradient(circle at 70% 35%,#ff2e63 0 16%,transparent 28%),#2b0b16'],
 ['confetti','Party','repeating-linear-gradient(45deg,#ffd23f 0 4px,transparent 4px 14px),repeating-linear-gradient(-45deg,#3de0ff 0 3px,transparent 3px 17px),#2a1150'],
 ['city','Night city','linear-gradient(transparent 55%,#0a0a18 55%),linear-gradient(#1b2350,#3b1d5e)'],
 ['wash','Colour wash','linear-gradient(120deg,#ff3d8b,#7c4dff,#3de0ff)'],
 ['solid','Solid colour','#2a1150'],
 ['custom','Your file','repeating-conic-gradient(#8884 0 25%,transparent 0 50%) 0 0/16px 16px']
];
const look={font:'Baloo 2',size:78,fx:'outline',pos:'mid',caps:'first',guide:0,bg:'spot',fill:'#ff3d8b',ink:'#ffffff',bgc:'#2a1150',dim:25,speed:100,reveal:'after',style:'lyrics',mode:'lyrics',v:3,accurate:false,vol:1};
const fontW=()=>(FONTS.find(f=>f[0]===look.font)||FONTS[0])[1];
const fontStr=s=>`${fontW()} ${s}px "${look.font}", system-ui, sans-serif`;
function renderLook(){
  $('#fonts').innerHTML=FONTS.map(([n,w,c])=>`<button class="fontb" data-f="${esc(n)}" aria-pressed="${n===look.font}" style="font-family:'${n}',system-ui;font-weight:${w}">${esc(n.length>14?n.split(' ')[0]:n)}${c?'<small>Кир</small>':''}</button>`).join('');
  $('#bgs').innerHTML=BGS.map(([id,n,css])=>`<button class="bgb" data-b="${id}" aria-pressed="${id===look.bg}"><i style="background:${id==='solid'?look.bgc:css}"></i>${esc(n)}</button>`).join('');
  $('#size').value=look.size;$('#fx').value=look.fx;$('#pos').value=look.pos;$('#case').value=look.caps;$('#singerRow').hidden=look.mode!=='karaoke';$('#singerVol').value=look.guide||0;singerLabel();$('#cFill').value=look.fill;$('#cInk').value=look.ink;$('#cBg').value=look.bgc;$('#dim').value=look.dim;$('#speed').value=look.speed;$('#reveal').value=look.reveal;$('#vol').value=Math.round((look.vol??1)*100);$('#accurate').checked=!!look.accurate;$('#useGpu').checked=look.gpu!==false;$('#beatPulse').checked=look.beat!==false;$('#pitchLine').checked=!!look.pitch;$('#beatBg').checked=look.beatBg!==false;$('#titleCard').checked=look.card!==false;$('#checkLyrAuto').checked=look.checkLyr!==false;$('#cFill2').value=look.fill2||'#3de0ff';$('#cFill3').value=look.fill3||'#ffd23d';$('#s1Name').value=look.s1||'';$('#s2Name').value=look.s2||'';$('#showNames').checked=look.names!==false;document.querySelectorAll('#modeSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===look.mode));document.querySelectorAll('#styleSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===look.style));
}
$('#fonts').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;look.font=b.dataset.f;try{document.fonts.load(fontStr(60))}catch(_){}renderLook();save()});
$('#bgs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.b==='custom'&&!bgImg&&!bgVid){$('#fBg').click();return}look.bg=b.dataset.b;renderLook();save()});
[['#cFill2','fill2',String],['#cFill3','fill3',String],['#s1Name','s1',String],['#s2Name','s2',String],['#size','size',Number],['#fx','fx',String],['#pos','pos',String],['#case','caps',String],['#cFill','fill',String],['#cInk','ink',String],['#cBg','bgc',String],['#dim','dim',Number],['#speed','speed',Number],['#reveal','reveal',String]].forEach(([s,k,f])=>$(s).addEventListener('input',e=>{look[k]=f(e.target.value);if(k==='bgc')renderLook();save()}));
$('#fBg').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;const url=URL.createObjectURL(f);
  if(f.type.startsWith('video')){bgImg=null;bgVid=true;bgv.src=url;bgv.play().catch(()=>{})}
  else{const img=new Image();img.onload=()=>{bgImg=img;bgVid=false;bgv.removeAttribute('src')};img.src=url}
  look.bg='custom';renderLook();save();e.target.value='';
});

function setVol(v){look.vol=v;if(spk)spk.gain.value=v;else auEl.volume=v;try{if(ytMedia.player&&ytMedia.ready)ytMedia.player.setVolume(Math.round(v*100))}catch(e){}$('#volIcon').textContent=v===0?'🔇':v<0.5?'🔈':'🔊'}
$('#vol').addEventListener('input',e=>{setVol(+e.target.value/100);save()});
$('#volIcon').addEventListener('click',()=>{const v=look.vol>0?0:1;$('#vol').value=v*100;setVol(v);save()});
$('#accurate').addEventListener('change',e=>{look.accurate=e.target.checked;save()});
$('#beatPulse').addEventListener('change',e=>{look.beat=e.target.checked;save()});
$('#beatBg').addEventListener('change',e=>{look.beatBg=e.target.checked;save()});
$('#titleCard').addEventListener('change',e=>{look.card=e.target.checked;save()});
$('#checkLyrAuto').addEventListener('change',e=>{look.checkLyr=e.target.checked;save()});
$('#checkLyr').addEventListener('click',()=>checkHeard(true));
$('#pitchLine').addEventListener('change',e=>{look.pitch=e.target.checked;save();if(look.pitch)computePitch()});
$('#micBtn').addEventListener('click',toggleMic);
$('#useGpu').addEventListener('change',e=>{look.gpu=e.target.checked;save();if(asrWorker){asrWorker.terminate();asrWorker=null;Object.keys(asrSent).forEach(k=>delete asrSent[k])}});
$('#modeSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;setMode(b.dataset.m)});
async function setMode(m){
  look.mode=m;look.style=m==='karaoke'?'karaoke':'lyrics';renderLook();save();
  if(!origUrl){say(m==='karaoke'?'Karaoke mode: the vocals will be removed when you load a song.':'Lyric video mode: the song keeps its vocals.');return}
  if(m==='karaoke'){if(!stems){if(sepBusy)return;const ok=await runSeparation();if(!ok)return}setSeg(look.guide>0?'guide':'inst');applyMode();timeWords()}
  else{setSeg('orig');applyMode()}
}
$('#styleSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;look.style=b.dataset.s;renderLook();save();if(look.style==='karaoke')timeWords()});
/* seeded particles */
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const STARS=Array.from({length:420},()=>({x:rnd()*2-1,y:rnd()*2-1,z:rnd()}));
const BOKEH=Array.from({length:34},()=>({x:rnd()*W,y:rnd()*H,r:20+rnd()*70,h:[330,30,190,270,45][Math.floor(rnd()*5)],s:.2+rnd()*.6}));
const CONF=Array.from({length:140},()=>({x:rnd()*W,y:rnd()*H,w:6+rnd()*8,h:10+rnd()*12,r:rnd()*6,vr:rnd()*2-1,vy:40+rnd()*90,c:['#ff3d8b','#3de0ff','#ffd23f','#7c4dff','#5cff9d','#ffffff'][Math.floor(rnd()*6)]}));
const CITY=[0,1,2].map(l=>{const b=[];let x=-20;while(x<W){const w=50+rnd()*90;b.push({x,w,h:(.18+rnd()*.3)*H*(1-l*.22),seed:Math.floor(rnd()*1e6)});x+=w+rnd()*6}return b});
const BLOBS=Array.from({length:7},(_,i)=>({a:rnd()*6,b:rnd()*6,sx:.15+rnd()*.25,sy:.1+rnd()*.2,r:110+rnd()*120,c:['#ff7b00','#ff2e63','#ffb000','#ff4d00'][i%4]}));
function grad(stops,y0=0,y1=H){const g=cx.createLinearGradient(0,y0,0,y1);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));return g}
function rrect(x,y,w,h,r){cx.beginPath();if(cx.roundRect)cx.roundRect(x,y,w,h,r);else cx.rect(x,y,w,h)}
function cover(src,sw,sh){const r=Math.max(W/sw,H/sh),w=sw*r,h=sh*r;cx.drawImage(src,(W-w)/2,(H-h)/2,w,h)}
function level(){if(!an)return 0;an.getByteTimeDomainData(anBuf);let s=0;for(let i=0;i<anBuf.length;i++){const v=(anBuf[i]-128)/128;s+=v*v}return Math.min(1,Math.sqrt(s/anBuf.length)*3)}
/* ---------- backgrounds move with the song's beat ---------- */
// beats since the first one, as a fraction between beats (before the first and after the last, the nearest gap continues)
function beatClock(t){
  const b=beatInfo.beats,n=b.length,k=lastBeatBefore(b,t);
  if(k<0)return (t-b[0])/(b[1]-b[0]);
  if(k>=n-1)return n-1+(t-b[n-1])/(b[n-1]-b[n-2]);
  return k+(t-b[k])/(b[k+1]-b[k]);
}
const beatsOn=()=>!!(beatInfo&&beatInfo.beats.length>8&&look.beatBg!==false&&(!au.paused||recording));
// a looping dance video: one of its moves (period seconds apart, the first at phase) lands on every 1, 2 or 4 beats of the song
function syncVideo(v,period,phase){
  if(!v.duration||v.readyState<2)return;
  const playing=!au.paused||!!recording;
  if(!beatsOn()){v.playbackRate=1;if(playing||au.paused&&v.paused)v.play().catch(()=>{});return}
  const t=au.currentTime,b=beatInfo.beats,k=Math.max(1,Math.min(b.length-1,lastBeatBefore(b,t)+1)),iv=b[k]-b[k-1];
  let m=1;for(const c of [1,2,4])if(Math.abs(Math.log(period/(c*iv)))<Math.abs(Math.log(period/(m*iv))))m=c; // closest to the video's own speed
  const rate=Math.min(3,Math.max(.33,period/(m*iv)));
  const want=(((beatClock(t)/m)*period+phase)%v.duration+v.duration)%v.duration;
  let err=want-v.currentTime;if(err>v.duration/2)err-=v.duration;if(err<-v.duration/2)err+=v.duration;
  if(Math.abs(err)>.25){v.currentTime=want;v.playbackRate=rate}else v.playbackRate=Math.min(4,Math.max(.25,rate*(1+err*1.5)));
  if(v.paused)v.play().catch(()=>{});
}
// Pacifica: the band animation, loaded the first time it's picked
const pacV=document.createElement('video');pacV.muted=true;pacV.loop=true;pacV.playsInline=true;pacV.preload='auto';
let pacSrc=null;const pacSmall=document.createElement('canvas');pacSmall.width=64;pacSmall.height=36;
function pacUrl(){return window.KM_PACIFICA||(window.KM_ONLINE?'pacifica.mp4':HOST.pacifica)}
const BG={
 spot(t,lv){cx.fillStyle=grad(['#24103f','#0c0618']);cx.fillRect(0,0,W,H);const r=cx.createRadialGradient(W/2,H*.48,20,W/2,H*.48,W*(.5+lv*.15));r.addColorStop(0,`rgba(255,61,139,${.2+lv*.25})`);r.addColorStop(1,'rgba(255,61,139,0)');cx.fillStyle=r;cx.fillRect(0,0,W,H)},
 synth(t,lv){const hz=H*.58;cx.fillStyle=grad(['#16023a','#5b1386','#ff6f61'],0,hz);cx.fillRect(0,0,W,hz);
  cx.save();cx.beginPath();cx.rect(0,0,W,hz);cx.clip();const sg=cx.createLinearGradient(0,hz-340,0,hz);sg.addColorStop(0,'#ffe36e');sg.addColorStop(1,'#ff2e88');cx.fillStyle=sg;cx.beginPath();cx.arc(W/2,hz,200+lv*20,0,7);cx.fill();
  cx.fillStyle='#ff6f61';for(let i=0;i<7;i++){const y=hz-120+i*19+((t*12)%19);cx.fillRect(W/2-230,y,460,3+i*1.3)}cx.restore();
  cx.fillStyle='#12002a';cx.fillRect(0,hz,W,H-hz);cx.strokeStyle='#ff3df5';cx.lineWidth=2;cx.shadowColor='#ff3df5';cx.shadowBlur=10;
  for(let i=-14;i<=14;i++){cx.beginPath();cx.moveTo(W/2+i*10,hz);cx.lineTo(W/2+i*150,H);cx.stroke()}
  const fr=(t*.6)%1;for(let i=0;i<12;i++){const p=(i+fr)/12,y=hz+(H-hz)*p*p;cx.beginPath();cx.moveTo(0,y);cx.lineTo(W,y);cx.stroke()}cx.shadowBlur=0},
 stars(t,lv,dt){cx.fillStyle='#04050d';cx.fillRect(0,0,W,H);for(const s of STARS){s.z-=0.15*dt*(1+lv*3);if(s.z<=0.02){s.z=1;s.x=rnd()*2-1;s.y=rnd()*2-1}const x=W/2+s.x/s.z*W*.35,y=H/2+s.y/s.z*H*.45,r=Math.max(.5,(1-s.z)*3);cx.globalAlpha=Math.min(1,1.2-s.z);cx.fillStyle='#fff';cx.fillRect(x,y,r,r)}cx.globalAlpha=1},
 aurora(t,lv){cx.fillStyle=grad(['#020b16','#06243a','#031018']);cx.fillRect(0,0,W,H);cx.globalCompositeOperation='lighter';
  ['rgba(61,255,160,.35)','rgba(61,224,255,.28)','rgba(160,90,255,.28)'].forEach((c,k)=>{const g=cx.createLinearGradient(0,H*.15,0,H*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.5,c);g.addColorStop(1,'rgba(0,0,0,0)');cx.fillStyle=g;cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W;x+=20){const y=H*(.32+k*.07)+Math.sin(x*.004+t*.35*(k+1))*70+Math.sin(x*.011-t*.5)*25;cx.lineTo(x,y)}cx.lineTo(W,H);cx.closePath();cx.fill()});
  cx.globalCompositeOperation='source-over'},
 disco(t,lv){cx.fillStyle='#0b0616';cx.fillRect(0,0,W,H);cx.globalCompositeOperation='lighter';for(let i=0;i<9;i++){const a=Math.PI/2+Math.sin(t*.7+i*1.7)*1.1,sp=.09;cx.fillStyle=`hsla(${i*40+t*20},95%,60%,${.13+lv*.15})`;cx.beginPath();cx.moveTo(W/2,-30);cx.lineTo(W/2+Math.cos(a-sp)*1600,-30+Math.sin(a-sp)*1600);cx.lineTo(W/2+Math.cos(a+sp)*1600,-30+Math.sin(a+sp)*1600);cx.fill()}
  for(let i=0;i<60;i++){const x=(i*197.3)%W,y=(i*331.7)%H,f=Math.sin(t*3+i);if(f>.6){cx.fillStyle=`rgba(255,255,255,${(f-.6)*2})`;cx.beginPath();cx.arc(x,y,2.5,0,7);cx.fill()}}cx.globalCompositeOperation='source-over';
  const g=cx.createRadialGradient(W/2,-10,5,W/2,-10,60);g.addColorStop(0,'#fff');g.addColorStop(1,'#8890');cx.fillStyle=g;cx.beginPath();cx.arc(W/2,-10,60,0,7);cx.fill()},
 bokeh(t,lv){cx.fillStyle=grad(['#1d1448','#0e2a3f']);cx.fillRect(0,0,W,H);cx.globalCompositeOperation='lighter';for(const b of BOKEH){const y=((b.y-t*b.s*30)%(H+200)+H+200)%(H+200)-100,x=b.x+Math.sin(t*.3+b.r)*30,r=b.r*(1+lv*.2);const g=cx.createRadialGradient(x,y,r*.2,x,y,r);g.addColorStop(0,`hsla(${b.h},90%,65%,.32)`);g.addColorStop(.85,`hsla(${b.h},90%,60%,.18)`);g.addColorStop(1,`hsla(${b.h},90%,60%,0)`);cx.fillStyle=g;cx.beginPath();cx.arc(x,y,r,0,7);cx.fill()}cx.globalCompositeOperation='source-over'},
 ocean(t,lv){cx.fillStyle=grad(['#061229','#163a63','#2d6a8f'],0,H*.55);cx.fillRect(0,0,W,H);const mg=cx.createRadialGradient(W*.75,H*.2,10,W*.75,H*.2,140);mg.addColorStop(0,'rgba(255,250,220,.9)');mg.addColorStop(.35,'rgba(255,250,220,.25)');mg.addColorStop(1,'rgba(255,250,220,0)');cx.fillStyle=mg;cx.fillRect(0,0,W,H);
  ['#0f3b66','#0b2f55','#082544','#051a33'].forEach((c,k)=>{cx.fillStyle=c;cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W;x+=16)cx.lineTo(x,H*(.55+k*.1)+Math.sin(x*(.008-k*.001)+t*(.8+k*.3))*(10+k*6)+Math.sin(x*.02+t*1.7)*4);cx.lineTo(W,H);cx.fill()})},
 sunset(t,lv){cx.fillStyle=grad(['#3a1c71','#d76d77','#ffaf7b','#ffd89b']);cx.fillRect(0,0,W,H);cx.fillStyle='rgba(255,240,200,.95)';cx.beginPath();cx.arc(W/2,H*.83,150,0,7);cx.fill();cx.fillStyle='rgba(255,255,255,.18)';for(let i=0;i<5;i++){const x=((i*330+t*15)%(W+400))-200,y=90+i*55;cx.beginPath();cx.ellipse(x,y,170,22,0,0,7);cx.ellipse(x+80,y-14,110,20,0,0,7);cx.fill()}cx.fillStyle='#3a1c4f';cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W;x+=40)cx.lineTo(x,H*.86+Math.sin(x*.01)*25+Math.sin(x*.023)*12);cx.lineTo(W,H);cx.fill()},
 eq(t,lv){cx.fillStyle=grad(['#140a26','#0a0614']);cx.fillRect(0,0,W,H);const n=64,bw=W/n;let d=null;if(an){d=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(d)}
  for(let i=0;i<n;i++){const k=Math.abs(i-n/2+.5)/(n/2);const v=d?d[Math.floor(k*k*d.length*.6)]/255:(.3+.25*Math.sin(t*3+i*.5)*Math.sin(t*1.3+i*.21));const h=Math.max(6,v*H*.55);const g=cx.createLinearGradient(0,H,0,H-h);g.addColorStop(0,look.fill);g.addColorStop(1,'#3de0ff');cx.fillStyle=g;cx.globalAlpha=.85;cx.fillRect(i*bw+2,H-h,bw-4,h);cx.globalAlpha=.25;cx.fillRect(i*bw+2,0,bw-4,h*.35)}cx.globalAlpha=1},
 lava(t,lv){cx.fillStyle=grad(['#2b0b16','#14040a']);cx.fillRect(0,0,W,H);cx.globalCompositeOperation='lighter';for(const b of BLOBS){const x=W/2+Math.sin(t*b.sx+b.a)*W*.38,y=H/2+Math.sin(t*b.sy+b.b)*H*.38,r=b.r*(1+lv*.25);const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,b.c+'cc');g.addColorStop(.6,b.c+'55');g.addColorStop(1,b.c+'00');cx.fillStyle=g;cx.beginPath();cx.arc(x,y,r,0,7);cx.fill()}cx.globalCompositeOperation='source-over'},
 confetti(t,lv,dt){cx.fillStyle=look.bgc;cx.fillRect(0,0,W,H);for(const c of CONF){c.y+=c.vy*dt;c.r+=c.vr*dt*3;if(c.y>H+20){c.y=-20;c.x=rnd()*W}cx.save();cx.translate(c.x+Math.sin(t+c.r)*12,c.y);cx.rotate(c.r);cx.scale(1,Math.cos(c.r*2));cx.fillStyle=c.c;cx.fillRect(-c.w/2,-c.h/2,c.w,c.h);cx.restore()}},
 city(t,lv){cx.fillStyle=grad(['#0d1033','#2b1f5e','#6b2d6e']);cx.fillRect(0,0,W,H);cx.fillStyle='rgba(255,245,220,.9)';cx.beginPath();cx.arc(W*.18,H*.18,38,0,7);cx.fill();
  CITY.forEach((layer,l)=>{const shade=['#2a2450','#1a1638','#0b0a1c'][l];const off=(t*(4+l*6))%W;for(const b of layer){const x=((b.x-off)%W+W)%W-20;cx.fillStyle=shade;cx.fillRect(x,H-b.h,b.w,b.h);if(l===2){for(let wy=H-b.h+14;wy<H-10;wy+=22)for(let wx=x+8;wx<x+b.w-10;wx+=16){const h=(b.seed+wx*7+wy*13+Math.floor(t*.5)*((wx+wy)%5===0?1:0))%10;if(h<4){cx.fillStyle=h<1?'#ffd46b':'#ffb84d99';cx.fillRect(wx,wy,8,11)}}cx.fillStyle=shade}}})},
 wash(t,lv){const a=t*.2,g=cx.createLinearGradient(W/2+Math.cos(a)*W,H/2+Math.sin(a)*H,W/2-Math.cos(a)*W,H/2-Math.sin(a)*H);g.addColorStop(0,`hsl(${(t*12)%360},80%,55%)`);g.addColorStop(.5,look.bgc);g.addColorStop(1,`hsl(${(t*12+150)%360},80%,50%)`);cx.fillStyle=g;cx.fillRect(0,0,W,H)},
 pacifica(t,lv){
  if(!pacSrc){pacSrc=pacUrl();pacV.src=pacSrc;pacV.play().catch(()=>{})}
  if(pacV.readyState<2){BG.spot(t,lv);return}
  syncVideo(pacV,1,0);
  // the whole band in view: a soft, dark copy fills the sides
  const sw=pacV.videoWidth,sh=pacV.videoHeight;pacSmall.getContext('2d').drawImage(pacV,0,0,64,36);cx.imageSmoothingQuality='high';cx.drawImage(pacSmall,0,0,W,H);
  cx.fillStyle='rgba(8,4,20,.45)';cx.fillRect(0,0,W,H);const r=Math.min(W/sw,H/sh),w=sw*r,h=sh*r;cx.drawImage(pacV,(W-w)/2,(H-h)/2,w,h)},
 solid(){cx.fillStyle=look.bgc;cx.fillRect(0,0,W,H)},
 custom(){if(bgVid&&bgv.readyState>=2)cover(bgv,bgv.videoWidth,bgv.videoHeight);else if(bgImg)cover(bgImg,bgImg.width,bgImg.height);else{cx.fillStyle=look.bgc;cx.fillRect(0,0,W,H)}}
};

/* ---------- lyrics state ---------- */
function save(){try{localStorage.setItem('kmaker',JSON.stringify({lines,title:$('#title').value,look}))}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem('kmaker')||'null');if(!d)return;lines=d.lines||[];$('#title').value=d.title||'';if(d.look){if(!d.look.v){d.look.style='lyrics';d.look.mode='lyrics';d.look.v=2}Object.assign(look,d.look)}if(look.bg==='custom')look.bg='spot';if(look.caps==='as'&&(look.v||2)<3){look.caps='first'}look.v=3;$('#lyr').value=lines.map(l=>l.text).join('\n')}catch(e){}}
function fromText(txt){const arr=txt.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);lines=arr.map((t,i)=>({text:t,start:lines[i]?.start??null,end:lines[i]?.end??null,lock:!!lines[i]?.lock,who:lines[i]?.who,wo:lines[i]&&plain(lines[i].text)===plain(t)?lines[i].wo:undefined}));refresh()}
const tagRe=/\[(\d+):(\d+(?:\.\d+)?)\]/g;
/* Take out lines that aren't sung (headings like [Verse 1: Inés], notes, credits, website leftovers).
   Headings that name two singers mark the duet. Shown in the Lyrics tab with an Undo. */
let tidyUndo=null;
function tidyLines(){
  if(!lines.length)return 0;
  const r=KAlign.lyricNotes(lines.map(l=>l.text).join('\n'));
  const changed=r.per.some((p,i)=>!p.drop&&p.text.trim()!==lines[i].text);
  if(!r.removed.length&&!changed)return 0;
  tidyUndo={text:$('#lyr').value,lines:JSON.parse(JSON.stringify(lines)),s1:look.s1,s2:look.s2};
  const duet=r.names.length>=2,out=[];
  r.per.forEach((p,i)=>{if(p.drop)return;const l=lines[i],t=p.text.trim();if(!t)return;if(t!==l.text){l.text=t;delete l.wo}
    if(duet&&p.who!=null&&p.who<3&&l.who==null)l.who=p.who;out.push(l)});
  if(duet){look.s1=look.s1||r.names[0];look.s2=look.s2||r.names[1];$('#s1Name').value=look.s1;$('#s2Name').value=look.s2}
  lines=out;$('#lyr').value=lines.map(l=>l.text).join('\n');TL=null;refresh();save();
  const shown=r.removed.slice(0,4).map(x=>'“'+esc(x.line.length>40?x.line.slice(0,38)+'…':x.line)+'”').join(', ')+(r.removed.length>4?' and '+(r.removed.length-4)+' more':'');
  lyrNote((r.removed.length?`Took out ${r.removed.length} line${r.removed.length>1?'s':''} that ${r.removed.length>1?'aren\'t':'isn\'t'} sung: ${shown}. `:'Took out notes like “(x2)” from the ends of lines. ')+
    (duet?`Singers found: ${esc(r.names[0])} and ${esc(r.names[1])}, marked in their duet colours (Look tab). `:'')+'<a href="#" id="tidyUndoBtn">Undo</a>',true);
  const u=$('#tidyUndoBtn');if(u)u.onclick=e=>{e.preventDefault();if(!tidyUndo)return;lines=tidyUndo.lines;look.s1=tidyUndo.s1;look.s2=tidyUndo.s2;$('#s1Name').value=look.s1||'';$('#s2Name').value=look.s2||'';$('#lyr').value=tidyUndo.text;tidyUndo=null;TL=null;refresh();save();lyrNote('Lyrics put back as they were.')};
  return r.removed.length;
}
function importLRC(txt){
  // timed lines; an empty timed line marks where the previous one ends; <mm:ss> word tags give word timing
  const out=[];
  for(const raw of txt.split(/\r?\n/)){const times=[...raw.matchAll(tagRe)].map(m=>+m[1]*60+ +m[2]);if(!times.length)continue;
    const p=KAlign.parseLRC(raw)[0],text=p?p.text:'';
    for(const t of times){const l={text,start:t,end:null};if(p&&p.words){const w=p.words.map(x=>x.t);let last=t;for(let k=0;k<w.length;k++){if(w[k]==null)w[k]=last+0.25;last=w[k]}l.wo=w.map(x=>+Math.max(0,x-w[0]).toFixed(2))}out.push(l)}}
  out.sort((a,b)=>a.start-b.start);lines=[];
  for(const l of out){if(l.text)lines.push(l);else if(lines.length&&lines[lines.length-1].end==null)lines[lines.length-1].end=l.start}
  $('#lyr').value=lines.map(l=>l.text).join('\n');refresh();say('Imported '+lines.length+' timed lines from LRC'+(lines.some(l=>l.wo)?', with word timing.':'.'));
  tidyLines();
}
/* timeline: sorted line starts, rebuilt only when the lines change (not every frame) */
let TL=null;
function getTL(){
  if(TL)return TL;
  const idx=[],next=new Array(lines.length).fill(null),hid=lines.map(l=>hasHidden(l.text));
  lines.forEach((l,i)=>{if(l.start!=null)idx.push(i)});idx.sort((x,y)=>lines[x].start-lines[y].start);
  let nx=null;for(let i=lines.length-1;i>=0;i--){next[i]=nx;if(lines[i].start!=null)nx=lines[i].start}
  return TL={idx,starts:idx.map(i=>lines[i].start),next,hid};
}
function endOf(i){const l=lines[i];if(!l||l.start==null)return null;let e=l.end;if(e==null){const n=getTL().next[i];e=n!=null?n:(isFinite(au.duration)?au.duration:l.start+5)}return Math.max(e,l.start+0.2)}
function posAt(t){const s=getTL().starts;let lo=0,hi=s.length;while(lo<hi){const m=(lo+hi)>>1;if(s[m]<=t)lo=m+1;else hi=m}return lo-1} // last sorted position starting at or before t
function refresh(){
  TL=null;fitCache.clear();
  $('#lineCount').textContent=lines.length+(lines.length===1?' line':' lines')+' · '+lines.filter(l=>l.start!=null).length+' synced';
  const el=$('#list');
  if(!lines.length){el.innerHTML='<div class="empty">Your lyrics show up here with their times, once you press “Get lyrics & timing” or paste them in the Lyrics box.</div>';save();return}
  el.innerHTML=lines.map((l,i)=>`<div class="li" data-i="${i}"><span class="n">${i+1}</span><button class="t${l.lock?' lock':''}" data-a="seek">${fmt(l.start)}</button><span class="tx">${l.unheard?'<em class="unheard" title="This line couldn\'t be heard in the song">not heard?</em> ':''}${segs(l.text).map(s=>s.h?`<mark>${esc(s.t)}</mark>`:esc(s.t)).join('')}</span><span class="nud"><button class="who" data-a="who" title="Who sings this line (press to change)" style="${whoStyle(l.who)}">${whoLabel(l.who)}</button><button data-a="hide" aria-pressed="${fullHidden(l.text)}">Hide</button><button data-a="m" aria-label="Earlier">−0.1</button><button data-a="p" aria-label="Later">+0.1</button><button data-a="now">Now</button></span></div>`).join('');
  lastActive=-2;save();quizChanged();
}
function fullHidden(t){const s=segs(t);return s.length>0&&s.every(x=>x.h||!x.t.trim())&&s.some(x=>x.h)}
function quizChanged(){if(vmode!=='quiz'||!stems||syncing)return;clearTimeout(quizT);quizT=setTimeout(applyMode,400)}
$('#list').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const i=+b.closest('.li').dataset.i,l=lines[i],a=b.dataset.a;
  if(a==='who'){l.who=l.who==null?0:l.who===2?undefined:l.who+1;delete l.whoG;if(l.who===undefined)delete l.who;refresh();return}
  if(a==='hide'){l.text=fullHidden(l.text)?plain(l.text):'{'+plain(l.text)+'}';$('#lyr').value=lines.map(x=>x.text).join('\n');refresh();return}
  if(a==='seek'){if(l.start!=null&&au.src)au.currentTime=Math.max(0,l.start-1)}
  else if(a==='now'){if(!au.src)return say('Load a song first.');l.start=+au.currentTime.toFixed(2);l.lock=true;refresh()}
  else if(l.start!=null){l.start=Math.max(0,+(l.start+(a==='p'?.1:-.1)).toFixed(2));l.lock=true;refresh()}});
let inputT;
let pasted=false;$('#lyr').addEventListener('paste',()=>{pasted=true});
$('#lyr').addEventListener('input',()=>{const v=$('#lyr').value;if(/^\s*\[\d+:\d+/m.test(v)){importLRC(v);return}clearTimeout(inputT);inputT=setTimeout(()=>{fromText(v);if(pasted){pasted=false;tidyLines()}},250)});
$('#fLyr').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;const t=await f.text();if(/\[\d+:\d+/.test(t))importLRC(t);else{$('#lyr').value=t;fromText(t)}e.target.value=''});
$('#title').addEventListener('input',save);

/* ---------- audio + vocal removal ---------- */
/* the chosen audio is kept in this browser so a reload (or a new version of the page) doesn't lose it */
function idb(){return new Promise((ok,no)=>{try{const r=indexedDB.open('karaoke-maker',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}catch(e){no(e)}})}
async function idbSet(k,v){try{const d=await idb();await new Promise((ok,no)=>{const t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error)})}catch(e){}}
async function idbGet(k){try{const d=await idb();return await new Promise((ok,no)=>{const r=d.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}catch(e){return null}}
$('#fAudio').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;
  e.target.value=''; // so choosing the same file again (e.g. after YouTube) still loads it
  await loadAudio(f,false);
  idbSet('audio',{name:f.name,type:f.type,blob:f,title:$('#title').value});
});
let fileSilent=false;
async function checkHasSound(name){
  fileSilent=false;
  // a video file can come without an audio track (or with silence): say so instead of playing nothing
  let ok=true;
  try{const tmp=new (window.AudioContext||window.webkitAudioContext)(),buf=await tmp.decodeAudioData(origBytes.slice(0));tmp.close&&tmp.close();
    const d=buf.getChannelData(0);let peak=0;for(let i=0;i<d.length;i+=97)peak=Math.max(peak,Math.abs(d[i]));ok=peak>0.001}catch(e){ok=false}
  if(!ok){fileSilent=true;const m='“'+name+'” has no sound in it: it may be a video saved without its audio. Choose the song\'s audio file (an MP3, M4A or WAV) instead.';quickUI(null,m);say(m);$('#audioName').textContent=name+' (no sound)'}
}
async function loadAudio(f,restored){
  if(au===ytMedia){try{ytMedia.pause()}catch(_){}au=auEl;$('#ytBox').hidden=true}
  [origUrl,instUrl,guideUrl,quizUrl].forEach(u=>u&&URL.revokeObjectURL(u));instUrl=guideUrl=quizUrl=null;stems=null;$('#instRow').hidden=true;$('#instText').textContent='';asrWords=null;forced=null;forcedWords=null;forcedBreaks=null;$('#fixBox').hidden=true;
  // word times belong to one recording: keep them for the same file (or a reload), drop them when a different song comes in
  const sig=f.name+'|'+f.size;let prevSig=null;try{prevSig=localStorage.getItem('kmaker_sig');localStorage.setItem('kmaker_sig',sig)}catch(_){}
  if(!restored&&prevSig&&prevSig!==sig){lines.forEach(l=>delete l.wo);save()}
  origUrl=URL.createObjectURL(f);origBytes=await f.arrayBuffer();au.src=origUrl;setSeg('orig');
  $('#audioName').textContent=f.name;$('#saveInst').hidden=true;$('#sepBox').hidden=true;
  if(restored&&restored.title)$('#title').value=restored.title;else if(!titleTyped||!$('#title').value.trim())fillSongInfo(f.name); // a name you typed wins over the file's
  const n=splitName();$('#lrcArtist').value=n.artist;$('#lrcTitle').value=n.title;
  $('#songBox').classList.add('has');save();updateGo();$('#ytResults').innerHTML='';setTimeout(findBeats,1500);pitchNotes=null;pitchRange=null;$('#pitchInfo').textContent='';if(look.pitch)setTimeout(computePitch,3000);
  checkHasSound(f.name);
  if(restored){say('Your last song is loaded again.');return}
  if(look.mode==='karaoke'){say('Song loaded. Removing the vocals for karaoke…');setMode('karaoke')}else say('Song loaded.');
  quickUI(null,'');$('#quickResults').innerHTML='';
  au.addEventListener('loadedmetadata',()=>setTimeout(()=>{if(canLookup()&&!lines.length&&!fileSilent)goLookup(true)},400),{once:true});
}
$('#title').addEventListener('change',async()=>{const a=await idbGet('audio');if(a&&a.name===$('#audioName').textContent){a.title=$('#title').value;idbSet('audio',a)}});
(async()=>{ // bring back the last song after a reload
  const a=await idbGet('audio');
  if(a&&a.blob&&!origUrl){try{await loadAudio(new File([a.blob],a.name,{type:a.type||a.blob.type}),{title:a.title})}catch(e){}}
  else if(!origUrl){$('#title').value='';save()}
})();
function readID3(u8){
  // artist and title from an MP3's ID3v2 tag, if it has one
  try{
    if(u8[0]!==73||u8[1]!==68||u8[2]!==51)return {};
    const ver=u8[3],ss=(o)=>(u8[o]&127)<<21|(u8[o+1]&127)<<14|(u8[o+2]&127)<<7|(u8[o+3]&127),end=10+ss(6),out={};
    let p=10;if(u8[5]&64)p+=ver===4?ss(10):(u8[10]<<24|u8[11]<<16|u8[12]<<8|u8[13])+4;
    while(p+10<end&&u8[p]){
      const id=String.fromCharCode(u8[p],u8[p+1],u8[p+2],u8[p+3]),size=ver===4?ss(p+4):(u8[p+4]<<24|u8[p+5]<<16|u8[p+6]<<8|u8[p+7]);
      if(size<=0||p+10+size>u8.length)break;
      if(id==='TIT2'||id==='TPE1'){const enc=u8[p+10],d=u8.subarray(p+11,p+10+size);
        const txt=enc===1?new TextDecoder('utf-16').decode(d):enc===2?new TextDecoder('utf-16be').decode(d):enc===3?new TextDecoder('utf-8').decode(d):new TextDecoder('latin1').decode(d);
        out[id==='TIT2'?'title':'artist']=txt.replace(/\0/g,'').trim()}
      p+=10+size;
    }
    return out;
  }catch(e){return {}}
}
let titleTyped=false;$('#title').addEventListener('input',()=>{titleTyped=true});
function fillSongInfo(fileName){
  const tag=readID3(new Uint8Array(origBytes,0,Math.min(origBytes.byteLength,512*1024)));
  let artist=tag.artist||'',title=tag.title||'';
  if(!title){
    const base=fileName.replace(/\.[^.]+$/,'').replace(/_/g,' ').replace(/\s*[\(\[](official|lyrics?|audio|video|hd|hq)[^\)\]]*[\)\]]/ig,'').trim();
    const m=base.split(/\s+[-–—]\s+|\s*[-–—]\s*(?=[^-–—]+$)/);
    if(m.length>=2){artist=artist||m[0].trim();title=m.slice(1).join(' - ').trim()}else title=base;
  }
  $('#lrcArtist').value=artist;$('#lrcTitle').value=title;
  $('#title').value=artist?artist+' – '+title:title;
}
function setSeg(m){vmode=m;document.querySelectorAll('#vocSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===m));$('#guideRow').hidden=m!=='guide'}
function wavUrl(L,R,sr){
  const n=L.length,buf=new ArrayBuffer(44+n*4),v=new DataView(buf);
  const w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+n*4,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);v.setUint32(28,sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*4,true);
  const pcm=new Int16Array(buf,44);for(let i=0;i<n;i++){pcm[2*i]=Math.max(-1,Math.min(1,L[i]))*32767;pcm[2*i+1]=Math.max(-1,Math.min(1,R[i]))*32767}
  return URL.createObjectURL(new Blob([buf],{type:'audio/wav'}));
}
function swapSrc(url){
  if(au.src===url)return;const t=au.currentTime,playing=!au.paused;au.src=url;
  au.addEventListener('loadedmetadata',()=>{au.currentTime=Math.min(t,au.duration||t);if(playing)au.play().catch(()=>{})},{once:true});
}
function applyMode(){
  if(!origUrl)return;
  if(vmode==='orig')return swapSrc(origUrl);
  if(vmode==='inst'){if(!instUrl)instUrl=wavUrl(stems.acc[0],stems.acc[1],44100);return swapSrc(instUrl)}
  if(vmode==='quiz'){
    const n=stems.acc[0].length,sr=44100,on=new Uint8Array(n);let any=false;
    lines.forEach((l,i)=>{if(l.start==null||!hasHidden(l.text))return;any=true;const a0=Math.max(0,Math.floor((l.start-0.25)*sr)),b0=Math.min(n,Math.ceil((endOf(i)+0.15)*sr));on.fill(1,a0,b0)});
    if(!any)say('Hide some lyrics first (curly braces or the Hide button), and sync them. Until then the quiz track is the original song.');
    const r=Math.round(.08*sr),s=new Float32Array(n);let lastOn=-1e9;
    for(let k=0;k<n;k++){if(on[k])lastOn=k;s[k]=Math.max(0,1-(k-lastOn)/r)}
    lastOn=1e12;for(let k=n-1;k>=0;k--){if(on[k])lastOn=k;s[k]=Math.max(s[k],1-(lastOn-k)/r)}
    const L=new Float32Array(n),R=new Float32Array(n);
    for(let k=0;k<n;k++){const v=1-s[k];L[k]=stems.acc[0][k]+v*stems.voc[0][k];R[k]=stems.acc[1][k]+v*stems.voc[1][k]}
    if(quizUrl)URL.revokeObjectURL(quizUrl);quizUrl=wavUrl(L,R,sr);return swapSrc(quizUrl);
  }
  const g=(look.mode==='karaoke'&&look.guide>0?look.guide:+$('#guide').value)/100,L=new Float32Array(stems.acc[0].length),R=new Float32Array(L.length);
  for(let i=0;i<L.length;i++){L[i]=stems.acc[0][i]+g*stems.voc[0][i];R[i]=stems.acc[1][i]+g*stems.voc[1][i]}
  if(guideUrl)URL.revokeObjectURL(guideUrl);guideUrl=wavUrl(L,R,44100);swapSrc(guideUrl);
}
document.querySelector('#vocSeg').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const m=b.dataset.v;
  if(au===ytMedia&&m!=='orig')return say('Removing vocals needs your own audio file; YouTube doesn\'t share its audio.');
  if(!origUrl)return say('Choose a song first.');
  if(m!=='orig'&&!stems){if(sepBusy)return;const ok=await runSeparation();if(!ok)return}
  setSeg(m);applyMode();
});
$('#guide').addEventListener('change',()=>{look.guide=+$('#guide').value;$('#singerVol').value=look.guide;singerLabel();save();if(vmode==='guide')applyMode()});
// karaoke with the singer kept quietly: 0 = vocals removed
function singerLabel(){const v=+$('#singerVol').value;$('#singerVal').textContent=v?v+'%':'off'}
$('#singerVol').addEventListener('input',singerLabel);
$('#singerVol').addEventListener('change',async()=>{
  look.guide=+$('#singerVol').value;$('#guide').value=look.guide||25;singerLabel();save();
  if(look.mode!=='karaoke'||!origUrl||au===ytMedia)return;
  if(!stems){if(sepBusy)return;const ok=await runSeparation();if(!ok)return}
  setSeg(look.guide>0?'guide':'inst');applyMode();
});
let sepMirror=null,lastSepError='';
function whyFailed(err){
  // turn the browser's message into what the person can do about it
  const m=String(err&&err.message||err);
  if(inPreview()&&window.KM_ONLINE)return 'this copy is open inside a preview, which blocks downloading the model files. Save the file to your computer and open it in Chrome or Edge.';
  if(/Failed to fetch|NetworkError|Could not load|40[34]|ERR_/i.test(m))return 'the model files could not be downloaded ('+m+'). Check your internet connection, or that nothing (an ad blocker, a work network) blocks huggingface.co and cdn.jsdelivr.net.';
  if(/memory|allocation|RangeError/i.test(m))return 'the browser ran out of memory ('+m+'). Close other tabs, or try a shorter song.';
  if(/WebAssembly|wasm|CompileError/i.test(m))return 'this browser blocked the audio engine ('+m+'). Try Chrome or Edge.';
  return m+'. Try Chrome or Edge, or load an instrumental instead.';
}
function sepUI(p,text){if(sepMirror)sepMirror(p,text);$('#sepBox').hidden=false;$('#sepBar').style.width=Math.round(p*100)+'%';$('#sepText').textContent=text}
async function decode44k(){
  const tmp=new (window.AudioContext||window.webkitAudioContext)();
  const buf=await tmp.decodeAudioData(origBytes.slice(0));tmp.close&&tmp.close();
  const off=new OfflineAudioContext(2,Math.ceil(buf.duration*44100),44100),src=off.createBufferSource();
  src.buffer=buf;src.connect(off.destination);src.start();const r=await off.startRendering();
  return [r.getChannelData(0).slice(),r.getChannelData(1).slice()];
}
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Could not load '+src));document.head.appendChild(s)})}
async function separateMainThread(L,R,base){
  // fallback when a Worker is not allowed: same code on the page itself
  if(!window.separate)await loadScript('sep.js');
  if(!window.ort)await loadScript('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.wasm.min.js');
  sepUI(.05,'Loading the separation model…');
  const pack=await getSepPack(p=>sepUI(.05+.2*p,'Downloading the separation model… '+Math.round(p*100)+'%'));
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths={mjs:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort-wasm-simd-threaded.mjs',wasm:base+'ort/ort-wasm-simd-threaded.wasm'};
  if(pack&&pack.wasm)ort.env.wasm.wasmBinary=pack.wasm;
  const S={};
  for(const n of ['vocals','accompaniment'])S[n]=await ort.InferenceSession.create(pack[n]);
  return window.separate(L,R,async(n,X)=>(await S[n].run({x:new ort.Tensor('float32',X,[2,1,512,1024])})).y.data,p=>sepUI(.3+.7*p,'Removing vocals… '+Math.round(p*100)+'%'));
}
let sepModel='spleeter';
async function runSeparation(){
  sepBusy=true;document.querySelectorAll('#vocSeg button').forEach(b=>b.disabled=true);
  try{
    sepUI(.02,'Decoding the song…');
    const [L,R]=await decode44k();
    const base=new URL('./',location.href).href;
    let res=null;
    // the better vocal remover needs a graphics card; the processor model is then only fetched if the graphics card fails
    let mdxOk=false,gpuPack=null;if(look.gpu!==false&&navigator.gpu){try{mdxOk=!!(await navigator.gpu.requestAdapter())}catch(e){}}
    if(mdxOk&&!window.KM_ONLINE){try{gpuPack=await getGpuPack('kim',(a,b)=>sepUI(.3*a/b,'Downloading the better vocal remover… '+a+' of '+b+' MB (first time only)'))}catch(e){mdxOk=false}}
    const packUI=p=>sepUI(.02+.28*p,'Downloading the separation model… '+Math.round(p*48)+' of 48 MB (first time only)');
    const pack=gpuPack?null:await getSepPack(packUI);
    try{
      res=await new Promise((ok,no)=>{
        let wk;try{wk=new Worker(window.KM_SEP_URL||'sep.js')}catch(e){return no(Object.assign(new Error('worker blocked'),{fallback:true}))}let heard=false;
        wk.onmessage=e=>{heard=true;const d=e.data;
          if(d.type==='load')sepUI(.3*d.p,'Downloading the separation model… '+Math.round(d.p*(d.mb||36))+' of '+(d.mb||36)+' MB');
          else if(d.type==='stage'){if(d.model)sepModel=d.model;sepUI(.3,d.model==='mdx'?'Removing vocals (best quality, on the graphics card)…':'Removing vocals…')}
          else if(d.type==='progress')sepUI(.3+.7*d.p,'Removing vocals… '+Math.round(d.p*100)+'%');
          else if(d.type==='needpack')getSepPack(packUI).then(p=>wk.postMessage({type:'pack',pack:p}),e=>{wk.terminate();no(e)});
          else if(d.type==='done'){wk.terminate();ok(d)}
          else if(d.type==='error'){wk.terminate();no(Object.assign(new Error(d.text),{worker:true}))}};
        wk.onerror=ev=>{ev.preventDefault&&ev.preventDefault();wk.terminate();no(Object.assign(new Error('worker blocked'),{fallback:!heard}))};
        wk.postMessage({base,L:L.slice(),R:R.slice(),pack,mdx:mdxOk,gpu:gpuPack},gpuPack?[gpuPack.jsep,gpuPack.model.buffer]:[]);
      });
    }catch(err){
      if(!window.KM_ONLINE&&(err.fallback||err.worker&&/importScripts|NetworkError|Failed to execute/i.test(err.message))){res=await separateMainThread(L,R,base)}
      else throw err;
    }
    stems={acc:res.acc,voc:res.voc};
    sepUI(1,'Vocals removed. Switch between the three settings any time.');
    $('#saveInst').hidden=false;return true;
  }catch(err){
    lastSepError=whyFailed(err);
    sepUI(0,'Vocal removal failed: '+lastSepError);return false;
  }finally{sepBusy=false;document.querySelectorAll('#vocSeg button').forEach(b=>b.disabled=false)}
}
/* instruments (online edition, graphics card): Demucs splits the backing track into drums, bass and the rest */
let instBusy=false;
async function splitInstruments(){
  const say2=t=>{$('#instText').textContent=t};
  if(instBusy)return;if(!origUrl)return say2('Choose a song first.');
  let gpu=false;if(look.gpu!==false&&navigator.gpu){try{gpu=!!(await navigator.gpu.requestAdapter())}catch(e){}}
  if(!gpu)return say2('This needs a graphics card the browser can use (Chrome or Edge, with "Use the graphics card" on in Timing → Settings).');
  instBusy=true;$('#splitInst').disabled=true;
  try{
    if(!stems){const ok=await runSeparation();if(!ok)throw new Error(lastSepError||'vocal removal failed')}
    const gpuPack=await getGpuPack('dm',(a,b)=>say2('Downloading the instrument model… '+a+' of '+b+' MB (first time only)'));
    say2('Decoding the song…');const [L,R]=await decode44k();
    const inst=await new Promise((ok,no)=>{
      const wk=new Worker(window.KM_SEP_URL||'sep.js');
      wk.onmessage=e=>{const d=e.data;
        if(d.type==='load')say2('Downloading the instrument model… '+Math.round(d.p*(d.mb||181))+' of '+(d.mb||181)+' MB (first time only)');
        else if(d.type==='progress')say2('Splitting instruments… '+Math.round(d.p*100)+'%');
        else if(d.type==='demucs'){wk.terminate();ok(d.stems)}
        else if(d.type==='error'){wk.terminate();no(new Error(d.text))}};
      wk.onerror=ev=>{ev.preventDefault&&ev.preventDefault();wk.terminate();no(new Error('worker blocked'))};
      wk.postMessage({type:'demucs',L,R,gpu:gpuPack},[L.buffer,R.buffer].concat(gpuPack?[gpuPack.jsep,gpuPack.model.buffer]:[]));
    });
    stems.acc0=stems.acc0||[stems.acc[0].slice(),stems.acc[1].slice()];stems.inst=inst;
    $('#instRow').hidden=false;$('#instRow').querySelectorAll('input').forEach(c=>c.checked=true);mixInstruments();
    say2('Done. Untick an instrument to leave it out of “No vocals”, the guide and the quiz.');
  }catch(err){say2('Splitting failed: '+whyFailed(err))}
  finally{instBusy=false;$('#splitInst').disabled=false}
}
function mixInstruments(){
  if(!stems||!stems.inst)return;
  const off=[...$('#instRow').querySelectorAll('input')].filter(c=>!c.checked).map(c=>+c.dataset.i);
  const n=stems.acc0[0].length,L=new Float32Array(n),R=new Float32Array(n);
  for(let k=0;k<n;k++){let l=stems.acc0[0][k],r=stems.acc0[1][k];for(const i of off){l-=stems.inst[i][0][k];r-=stems.inst[i][1][k]}L[k]=l;R[k]=r}
  stems.acc=[L,R];if(instUrl){URL.revokeObjectURL(instUrl);instUrl=null}
  if(vmode!=='orig')applyMode();
}
$('#splitInst').addEventListener('click',splitInstruments);
$('#instRow').addEventListener('change',mixInstruments);
async function saveBlob(blob,name,el){
  let dl=null;
  if(dl){try{await dl.save({filename:name,data:blob});say('Saved '+name,el);return}catch(e){say('Save was declined or failed.',el);return}}
  try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();say('If nothing downloaded, right-click the player and choose Save as.',el)}catch(e){say('Saving files is blocked here.',el)}
}
$('#saveInst').onclick=async()=>{if(!stems)return;if(!instUrl)instUrl=wavUrl(stems.acc[0],stems.acc[1],44100);const b=await (await fetch(instUrl)).blob();saveBlob(b,($('#title').value.trim()||'song').replace(/[\\/:*?"<>|]+/g,'')+' (instrumental).wav','#msg')};

/* ---------- YouTube sing-along ---------- */
const ytMedia=new EventTarget();
Object.assign(ytMedia,{player:null,ready:false,playing:false,manual:false,base:0,at:0,_p:0,_at:0,src:'youtube'});
Object.defineProperties(ytMedia,{
  currentTime:{get(){
      const now=performance.now();
      if(this.player&&this.ready){const t=this.player.getCurrentTime()||0;if(!this.playing){this._p=t;this._at=now;return t}
        let pred=this._p+(now-this._at)/1000;if(t>pred||pred-t>0.35)pred=t;this._p=pred;this._at=now;return pred}
      return this.manual&&this.playing?this.base+(now-this.at)/1000:this.base},
    set(v){if(this.player&&this.ready){this.player.seekTo(v,true);this._p=v;this._at=performance.now()}else{this.base=v;this.at=performance.now()}}},
  duration:{get(){return this.player&&this.ready?(this.player.getDuration()||NaN):NaN}},
  paused:{get(){return !this.playing}}
});
ytMedia.play=function(){if(this.player&&this.ready)this.player.playVideo();else if(!this.playing){this.at=performance.now();this.playing=true;this.dispatchEvent(new Event('play'))}return Promise.resolve()};
ytMedia.pause=function(){if(this.player&&this.ready)this.player.pauseVideo();else if(this.playing){this.base=this.currentTime;this.playing=false;this.dispatchEvent(new Event('pause'))}};
function ytId(u){const m=String(u).trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/);return m?m[1]:(/^[\w-]{11}$/.test(String(u).trim())?String(u).trim():null)}
function canEmbed(){return location.protocol!=='file:'&&!inPreview()}
function loadYTApi(){return new Promise((ok,no)=>{if(window.YT&&YT.Player)return ok();window.onYouTubeIframeAPIReady=()=>ok();const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>no(new Error('YouTube player could not load'));document.head.appendChild(s);setTimeout(()=>no(new Error('YouTube player did not answer')),15000)})}
function fillFromVideoTitle(title,author){
  let t=String(title||'').replace(/\s*[\(\[][^\)\]]*(official|lyric|audio|video|visuali[sz]er|hd|4k|remaster)[^\)\]]*[\)\]]/ig,'').replace(/\s*\|.*$/,'').trim(),artist='';
  const m=t.split(/\s+[-–—]\s+/);
  if(m.length>=2){artist=m[0];t=m.slice(1).join(' - ')}else artist=String(author||'').replace(/\s*-\s*Topic$/,'').replace(/VEVO$/,'').trim();
  $('#lrcArtist').value=artist;$('#lrcTitle').value=t;$('#title').value=artist?artist+' – '+t:t;save();
}
async function useYouTube(keepTitle){
  keepTitle=keepTitle===true;ytMedia.keepTitle=keepTitle;
  const id=ytId($('#ytUrl').value);
  if(!id)return say('That doesn\'t look like a YouTube link.');
  if(syncing)stopSync();try{auEl.pause()}catch(e){}
  au=ytMedia;ytMedia.playing=false;ytMedia.base=0;setSeg('orig');
  $('#ytBox').hidden=false;$('#audioName').textContent='YouTube video '+id;
  const link='https://www.youtube.com/watch?v='+id;$('#ytOpen').href=link;$('#ytLinkText').textContent=link;
  if(canEmbed()){
    $('#ytManual').hidden=true;$('#ytPlayer').hidden=false;
    try{
      await loadYTApi();
      if(ytMedia.player){ytMedia.player.loadVideoById(id);ytMedia.player.pauseVideo()}
      else ytMedia.player=new YT.Player('ytPlayer',{videoId:id,width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,modestbranding:1},events:{
        onReady:()=>{ytMedia.ready=true;const d=ytMedia.player.getVideoData()||{};if(!ytMedia.keepTitle){fillFromVideoTitle(d.title,d.author);say('YouTube video ready. Press “Get lyrics & timing”.')}},
        onStateChange:e=>{const s=e.data;if(s===1&&!ytMedia.playing){ytMedia.playing=true;ytMedia.dispatchEvent(new Event('play'))}else if((s===2||s===0||s===3||s===5)&&ytMedia.playing){ytMedia.playing=false;ytMedia.dispatchEvent(new Event('pause'))}if(s===0)ytMedia.dispatchEvent(new Event('ended'));if(s===1||s===2){const d=ytMedia.player.getVideoData()||{};if(!$('#lrcTitle').value)fillFromVideoTitle(d.title,d.author)}},
        onError:e=>say('YouTube refused to play this video here (error '+e.data+'). Some videos can only be watched on YouTube.')}});
    }catch(e){say(e.message+'. Switching to the open-in-another-tab mode.');manualYT()}
  }else manualYT();
}
function manualYT(){
  // embeds are blocked here (a file opened from disk, or a preview): play it on YouTube and start our clock together
  ytMedia.player=null;ytMedia.ready=false;ytMedia.manual=true;$('#ytPlayer').hidden=true;$('#ytManual').hidden=false;
  say('YouTube can\'t play inside this copy of the page, so open the video in another tab, then use Start below together with YouTube\'s play button.');
  if(!ytMedia.keepTitle)titleFromOEmbed($('#ytOpen').href);
}
async function titleFromOEmbed(link){
  // the video's title, for the online lookup; fine if this fails
  for(const u of ['https://www.youtube.com/oembed?format=json&url=','https://noembed.com/embed?url=']){
    try{const r=await fetch(u+encodeURIComponent(link));if(!r.ok)continue;const d=await r.json();if(d&&d.title){fillFromVideoTitle(d.title,d.author_name);return}}catch(e){}
  }
  if(ONLINE&&!ytMedia.keepTitle)say('Type the song name and singer on the Song tab so the timings can be looked up.');
}
$('#ytBtn').onclick=()=>{useYouTube(false);updateGo()};
$('#ytUrl').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();useYouTube(false);updateGo()}});
$('#ytStart').onclick=()=>{ytMedia.base=0;ytMedia.at=performance.now();ytMedia.playing=true;ytMedia.dispatchEvent(new Event('play'));$('#ytStart').textContent='Restart from 0:00'};
$('#ytNudgeM').onclick=()=>{ytMedia.base=ytMedia.currentTime-0.25;ytMedia.at=performance.now()};
$('#ytNudgeP').onclick=()=>{ytMedia.base=ytMedia.currentTime+0.25;ytMedia.at=performance.now()};
async function ytAutoSync(){
  if(!lines.length)return say('Paste the lyrics in the Lyrics box first, or press “Get lyrics & timing”.');
  autoUI(.2,ONLINE?'Looking the song up online…':'Checking for pasted timings…');
  const ready=await findTimings();
  if(ready&&ready.anchors){
    const texts=lines.map(l=>plain(l.text)),fixed=lines.map(l=>l.lock&&l.start!=null?l.start:null);
    forced=ready.anchors.map(a=>a?a.t:null);forcedKey=textsKey();forcedWords=ready.anchors.map(a=>a&&a.words?a.words:null);forcedBreaks=ready.breaks||null;lines.forEach(l=>delete l.wo);retime();
    autoUI(1,'Done.');$('#fixBox').hidden=false;
    $('#autoInfo').textContent=`Used ${ready.source} for ${ready.matched} of ${texts.length} lines. With a YouTube video the app can't hear the audio, so it can't double-check them; if they're a bit early or late, press F as a line starts.`;
    say('Lyrics synced from ready-made timings. Press Play to sing along.');
  }else{
    autoUI(0,(ready&&ready.note?ready.note+' ':'')+(ONLINE?'No ready-made timings found. ':'')+'Auto-sync needs to hear the song, and YouTube doesn\'t share its audio. Paste timings, tap along below, or load the song as a file.');
  }
  setTimeout(()=>{busyMsg=null},1500);
}

/* ---------- transport ---------- */
function ensureGraph(){
  if(au!==auEl)return;
  if(!ac)auEl.volume=1;
  if(ac)return;
  try{ac=new (window.AudioContext||window.webkitAudioContext)();const src=ac.createMediaElementSource(auEl);an=ac.createAnalyser();an.fftSize=1024;anBuf=new Uint8Array(an.fftSize);dest=ac.createMediaStreamDestination();src.connect(an);spk=ac.createGain();spk.gain.value=look.vol;an.connect(spk);spk.connect(ac.destination);src.connect(dest)}catch(e){ac=null;an=null}
}
async function togglePlay(){
  if(!au.src){showTab('song');return say(canLookup()&&ytKey()?'Type the song name and singer, then press “Find song & lyrics”.':'Choose your audio file on the Song tab first'+(canLookup()?', or add a YouTube key there to find the song by name.':'.'))}
  ensureGraph();
  try{if(ac&&ac.state==='suspended')await ac.resume();if(au.paused)await au.play();else au.pause()}catch(e){say('The browser blocked playback. Click Play again.')}
}
$('#play').onclick=togglePlay;
[auEl,ytMedia].forEach(m=>{m.addEventListener('play',()=>{$('#play').textContent='❚❚ Pause'});m.addEventListener('pause',()=>{$('#play').textContent='▶ Play'});m.addEventListener('ended',()=>{if(syncing)stopSync('Song finished. Your timings are saved.')})});
$('#seek').addEventListener('input',e=>{if(isFinite(au.duration))au.currentTime=au.duration*e.target.value/1000});

/* ---------- sync ---------- */
function showNext(){const n=lines[syncIdx];$('#tap').textContent=n?'TAP · line '+(syncIdx+1):'All lines tapped';$('#tap').disabled=!n;$('#tapNext').textContent=n?'Next: '+plain(n.text):'Press Line ended for the last line, or Stop.'}
async function startSync(){
  if(!au.src)return say('Choose a song on the Song tab first.');
  if(!lines.length)return say('Paste the lyrics in the Lyrics box first, or press “Get lyrics & timing”.');
  lines.forEach(l=>{l.start=null;l.end=null;l.lock=false});refresh();
  syncing=true;syncIdx=0;$('#tapArea').hidden=false;$('#stopSync').hidden=false;$('#syncBtn').textContent='Restart';
  ensureGraph();try{if(ac)await ac.resume()}catch(e){}
  au.currentTime=0;try{await au.play()}catch(e){}
  showNext();say('Tap as each line starts.');$('#tap').focus();
}
function stopSync(m){syncing=false;$('#tapArea').hidden=true;$('#stopSync').hidden=true;$('#syncBtn').textContent='Start tapping';au.pause();refresh();say(m||'Syncing stopped. Play it back to check.')}
function tap(){if(!syncing||syncIdx>=lines.length)return;const t=+Math.max(0,au.currentTime-0.08).toFixed(2),prev=lines[syncIdx-1];
  if(prev&&prev.start!=null&&t<prev.start+0.25)return say('That was a double tap, so it was ignored. Tap once when line '+(syncIdx+1)+' starts.');
  lines[syncIdx].start=t;lines[syncIdx].lock=true;syncIdx++;showNext();refresh()}
function endTap(){if(!syncing||!syncIdx)return;lines[syncIdx-1].end=+au.currentTime.toFixed(2);refresh();if(syncIdx>=lines.length)stopSync('Done. Play it back to check, then record the video.')}
function undo(){if(!syncing||!syncIdx)return;syncIdx--;const l=lines[syncIdx];l.start=null;l.end=null;const p=lines[syncIdx-1];au.currentTime=Math.max(0,p?p.start-0.5:0);showNext();refresh()}
$('#syncBtn').onclick=startSync;$('#stopSync').onclick=()=>stopSync();
$('#tap').onclick=tap;$('#endTap').onclick=endTap;$('#undo').onclick=undo;
document.addEventListener('keydown',e=>{
  const typing=(/^(TEXTAREA|SELECT)$/.test(e.target.tagName))||(e.target.tagName==='INPUT'&&!/range|color|file/.test(e.target.type));
  if(typing)return;
  if(syncing){if(e.code==='Space'){e.preventDefault();tap()}else if(e.key==='Enter'){e.preventDefault();endTap()}else if(e.key==='Backspace'){e.preventDefault();undo()}else if(e.key==='Escape')stopSync()}
  else if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePlay()}
  else if((e.key==='f'||e.key==='F')&&!$('#fixBox').hidden){e.preventDefault();fixNow()}
});


/* ---------- model files: in the hosted version the page downloads them itself and hands them to the workers ---------- */
const HOST={pacifica:'/_blob/00e751188678f401b3305eb7d5bf554a',
  beat:'/_blob/facca5bcd7dd4184baee4c9412cbfc7a',spk:'/_blob/9fef4781d9b110c44968dada8cff6860',
  // weights stored as 16-bit numbers (results identical on the test songs, half the size)
  kim:{mb:31,parts:['/_blob/d6cecc4fd24557cfdfb40f131cc736f9','/_blob/d1c1d5db4e39a04fe70104c14541add5']},
  dm:{mb:79,parts:['/_blob/92111898bb6569f956ee26a288692ff9','/_blob/4ccaa45e071d50715da7a50516775e66','/_blob/4b92b085c6942d7a6941d959705c330b']},
  ctc:{cfg:['/_blob/006db726baf289380223e55141df8c18'],model:['/_blob/2c569499aad98f6a116d46612ab580d3','/_blob/af4220c8512a7125a251594d33aca32b','/_blob/39cb0d1b371a77f03d5202005c86efd2','/_blob/c96a7b11beca8ece90b09e2489b2218a']},
  sepWasm:'ort/ort-wasm-simd-threaded.wasm',asrWasm:'ort/ort-wasm-simd-threaded.jsep.wasm',
  vocals:'/_blob/c0c7992d87d8599ee87a0127c1bddaac',accompaniment:'/_blob/8b2733347f5b1e740c0a37020c6574d7',
  asr:{base:{cfg:['/_blob/c132f9e5a1e8f6c53586f2f8eb0c5985'],enc:['/_blob/ee851294c5c9050cd49d21ec604ca575'],dec:['/_blob/e8825574e8ff19b4f56fe007bbd3a280','/_blob/e5d0b735c6a860e361afadd04313ac62']},
       small:{cfg:['/_blob/8cbe9cb304bd526d6889ad72b380622a'],enc:['/_blob/17aa778a79a3af2c3b49d73122bf5cf7','/_blob/90d0713b896427012c9882afdd8268f4','/_blob/128d6fe87c1b67339f87c257652270ea'],dec:['/_blob/29e5b3b8eef762e80f8c105201e341f2','/_blob/3a189cc3b6345884494a0294816af932','/_blob/9b6cfd1c17e2a5c3b9ad0e1f004d2e70','/_blob/ec861259ba83ad6369d44f7eb2f2638c','/_blob/14024d2a77eec208d42bd34976389e92']}}
};
async function pageFetch(url,onBytes){
  const r=await fetch(new URL(url,location.href).href);
  if(!r.ok)throw new Error('Could not download '+url.split('/').pop()+' ('+r.status+')');
  const rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const s=await rd.read();if(s.done)break;parts.push(s.value);n+=s.value.length;onBytes&&onBytes(s.value.length)}
  const o=new Uint8Array(n);let k=0;for(const x of parts){o.set(x,k);k+=x.length}return o;
}
async function unzipEntries(u8){
  const out={},v=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);let p=0;
  while(p+30<=u8.length&&v.getUint32(p,true)===0x04034b50){
    const method=v.getUint16(p+8,true),csize=v.getUint32(p+18,true),nl=v.getUint16(p+26,true),xl=v.getUint16(p+28,true);
    const name=new TextDecoder().decode(u8.subarray(p+30,p+30+nl)),start=p+30+nl+xl,data=u8.subarray(start,start+csize);
    out[name]=method===0?data.slice():new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    p=start+csize;
  }
  return out;
}
const joinU8=a=>{let n=0;for(const x of a)n+=x.length;const o=new Uint8Array(n);let k=0;for(const x of a){o.set(x,k);k+=x.length}return o};
// graphics-card models (better vocal remover, instrument split) and their runtime, stored with the hosted version
async function getGpuPack(name,onMB){
  if(window.KM_ONLINE)return null;
  const spec=HOST[name],total=(spec.mb+22)*1e6;let got=0;const tick=n=>{got+=n;onMB&&onMB(Math.min(spec.mb+22,Math.round(got/1e6)),spec.mb+22)};
  const jsep=(await pageFetch(HOST.asrWasm,tick)).buffer,o=[];
  for(const u of spec.parts)o.push(Object.values(await unzipEntries(await pageFetch(u,tick)))[0]);
  return {jsep,model:joinU8(o)};
}
let sepPack=null;
let sepWasm=null;
async function getSepWasm(tick){ // the 11 MB processor runtime on its own: the beat finder needs only this, not the 37 MB separation model
  if(!sepWasm)sepWasm=pageFetch(HOST.sepWasm,tick).catch(e=>{sepWasm=null;throw e});
  return sepWasm;
}
async function getSepPack(onP){
  if(window.KM_ONLINE)return null;
  if(sepPack)return sepPack;
  const total=11.2e6+36.5e6;let got=0;const tick=n=>{got+=n;onP&&onP(Math.min(1,got/total))};
  const wasm=await getSepWasm(tick);
  const v=Object.values(await unzipEntries(await pageFetch(HOST.vocals,tick)))[0],a=Object.values(await unzipEntries(await pageFetch(HOST.accompaniment,tick)))[0];
  return sepPack={wasm:wasm.buffer.slice(0),vocals:v,accompaniment:a};
}
const asrSent={};
const asrSending={};
function sendAsrFiles(model,ui){ // downloads once, even when two jobs ask at the same time
  if(window.KM_ONLINE||asrSent[model])return Promise.resolve();
  return asrSending[model]||(asrSending[model]=sendAsrFilesNow(model,ui).finally(()=>{delete asrSending[model]}));
}
async function sendAsrFilesNow(model,ui){
  const spec=HOST.asr[model],mb=model==='small'?160:50;let got=0;const total=mb*1e6+(asrSent.wasm?0:21.6e6);
  const tick=n=>{got+=n;(ui||autoUI)(.45+.12*Math.min(1,got/total),'Downloading the speech model… '+Math.round(Math.min(1,got/total)*(mb+(asrSent.wasm?0:22)))+' of '+(mb+(asrSent.wasm?0:22))+' MB (first time only)')};
  const wasm=asrSent.wasm?null:(await pageFetch(HOST.asrWasm,tick)).buffer;
  const files=Object.assign({},await unzipEntries(await pageFetch(spec.cfg[0],tick)));
  const part=async list=>{const o=[];for(const u of list)o.push(Object.values(await unzipEntries(await pageFetch(u,tick)))[0]);return joinU8(o)};
  files['onnx/encoder_model_quantized.onnx']=await part(spec.enc);
  files['onnx/decoder_model_merged_quantized.onnx']=await part(spec.dec);
  const hand=()=>new Promise((ok,no)=>{
    if(!asrWorker){try{asrWorker=window.KM_ASR_URL?new Worker(window.KM_ASR_URL):new Worker('asr.js',{type:'module'})}catch(e){return no(new Error('This browser cannot run the speech model.'))}}
    const wk0=asrWorker,tmo=setTimeout(()=>{try{wk0.terminate()}catch(e){}if(asrWorker===wk0)asrWorker=null;no(new Error('the speech model stopped responding'))},90000);asrWorker.onmessage=e=>{if(e.data.type==='filesok'){clearTimeout(tmo);ok()}};asrWorker.onerror=()=>no(new Error('The speech model could not start in this browser.'));
    asrWorker.postMessage({type:'files',model,files,wasm});
  });
  const q=asrQueue.then(hand,hand);asrQueue=q.catch(()=>{});await q;
  asrSent[model]=true;if(wasm)asrSent.wasm=true;
}

async function sendCtcFiles(){ // the word aligner, stored with the hosted version as zip parts
  if(window.KM_ONLINE||asrSent.ctc)return;
  let got=0;const total=96e6+(asrSent.wasm?0:21.6e6),tick=n=>{got+=n;autoUI(.45+.1*Math.min(1,got/total),'Downloading the word aligner… '+Math.round(Math.min(1,got/total)*total/1e6)+' of '+Math.round(total/1e6)+' MB (first time only)')};
  const wasm=asrSent.wasm?null:(await pageFetch(HOST.asrWasm,tick)).buffer;
  const files=Object.assign({},await unzipEntries(await pageFetch(HOST.ctc.cfg[0],tick)));
  const o=[];for(const u of HOST.ctc.model)o.push(Object.values(await unzipEntries(await pageFetch(u,tick)))[0]);
  files['onnx/model_quantized.onnx']=joinU8(o);
  const hand=()=>new Promise((ok,no)=>{
    if(!asrWorker){try{asrWorker=window.KM_ASR_URL?new Worker(window.KM_ASR_URL):new Worker('asr.js',{type:'module'})}catch(e){return no(new Error('This browser cannot run the speech model.'))}}
    const wk0=asrWorker,tmo=setTimeout(()=>{try{wk0.terminate()}catch(e){}if(asrWorker===wk0)asrWorker=null;no(new Error('the speech model stopped responding'))},90000);asrWorker.onmessage=e=>{if(e.data.type==='filesok'){clearTimeout(tmo);ok()}};asrWorker.onerror=()=>no(new Error('The speech model could not start in this browser.'));
    asrWorker.postMessage({type:'files',model:'ctc',files,wasm});
  });
  const q=asrQueue.then(hand,hand);asrQueue=q.catch(()=>{});await q;
  asrSent.ctc=true;if(wasm)asrSent.wasm=true;
}
async function sendSpkFiles(ui){ // the voice model for duets (7 MB), stored with the hosted version
  if(window.KM_ONLINE||asrSent.spk)return;
  let got=0;const total=4.6e6+(asrSent.wasm?0:21.6e6),tick=n=>{got+=n;ui('Downloading the voice model… '+Math.round(Math.min(1,got/total)*total/1e6)+' of '+Math.round(total/1e6)+' MB (first time only)')};
  const wasm=asrSent.wasm?null:(await pageFetch(HOST.asrWasm,tick)).buffer;
  const files=await unzipEntries(await pageFetch(HOST.spk,tick));
  const hand=()=>new Promise((ok,no)=>{
    if(!asrWorker){try{asrWorker=window.KM_ASR_URL?new Worker(window.KM_ASR_URL):new Worker('asr.js',{type:'module'})}catch(e){return no(new Error('This browser cannot run the voice model.'))}}
    const wk0=asrWorker,tmo=setTimeout(()=>{try{wk0.terminate()}catch(e){}if(asrWorker===wk0)asrWorker=null;no(new Error('the speech model stopped responding'))},90000);asrWorker.onmessage=e=>{if(e.data.type==='filesok'){clearTimeout(tmo);ok()}};asrWorker.onerror=()=>no(new Error('The voice model could not start in this browser.'));
    asrWorker.postMessage({type:'files',model:'spk',files,wasm});
  });
  const q=asrQueue.then(hand,hand);asrQueue=q.catch(()=>{});await q;
  asrSent.spk=true;if(wasm)asrSent.wasm=true;
}
// the letter aligner knows the English alphabet; on the test songs it also beat the speech model for German, Spanish and
// French (accents are dropped first), so it is used whenever the lyrics are written in Latin letters
function useCtc(lang,texts){
  if(window.KM_NOCTC)return false;
  const t=(texts||lines.map(l=>plain(l.text))).join(' ').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
  const letters=t.match(/\p{L}/gu)||[],latin=t.match(/[A-Za-z]/g)||[];
  return letters.length>0&&latin.length>=letters.length*0.8;
}
/* Time lines and words by lining up every letter with the separated vocals. fixed: line starts to keep. */
async function ctcTime(texts,voc,fixed,p0,p1){
  await sendCtcFiles();
  const r=await asrCall({type:'ctc',audio:voc},[],d=>autoUI(p0+(p1-p0)*d.p,'Lining up every word with the singing… '+Math.round(d.p*100)+'%'));
  return KAlign.ctcLines(texts,r.E,r.T,r.V,r.vocab,fixed);
}

/* ---------- Start here: one button for lyrics and timing ---------- */
function canLookup(){return ONLINE||!!(desk&&desk.childProcess)}
function splitName(){const t=$('#title').value.trim(),m=t.split(/\s+[-–—]\s+/);return m.length>=2?{artist:m[0].trim(),title:m.slice(1).join(' - ').trim()}:{artist:'',title:t}}
$('#title').addEventListener('input',()=>{const n=splitName();$('#lrcArtist').value=n.artist;$('#lrcTitle').value=n.title});
function quickUI(p,text){$('#quickBox').hidden=p==null;if(p!=null)$('#quickBar').style.width=Math.round(p*100)+'%';$('#quickMsg').textContent=text||''}
function openLyrics(){showTab('lyrics')}
function noteLookup(){
  updateGo();$('#lookupNote').textContent=canLookup()?'Lyrics and timing come from LRCLIB, a free database of timed lyrics. If a song isn\'t there, Auto-sync times it from your audio file.'
    :'This page can\'t reach other websites, so it can\'t look songs up. The online edition can. Here: choose your audio file, paste the lyrics on the Lyrics tab, and press the button: Auto-sync times them.';
}
function useLRCLIB(item,others){
  {const seen=new Set([item.syncedLyrics||item.id]);others=(others||[]).filter(x=>{const k=x.syncedLyrics||x.id;if(seen.has(k))return false;seen.add(k);return true})} // the same timings listed twice are no choice
  // lyrics and timing straight from LRCLIB; no Auto-sync. Keeps the person's own lyrics if they pasted some.
  const own=lines.length>0&&!lines.every(l=>l.fromLRCLIB);let added=0,relocked=0;
  if(own){
    tidyLines();
    const lrc=KAlign.parseLRC(item.syncedLyrics);
    let texts=lines.map(l=>plain(l.text)),r=KAlign.matchLines(texts,lrc);
    if(!r.matched)return quickUI(null,'LRCLIB\'s timings don\'t match the lyrics you pasted. Clear the Lyrics box to use LRCLIB\'s lyrics instead, or press Auto-sync.');
    if(r.matched>=texts.length*0.6&&r.extra.length>=2){
      // your lyrics skip lines that are sung (often a repeated intro or chorus): put LRCLIB's in, so nothing is matched to the wrong repeat
      const nl=[];let e=0;
      for(let i=0;i<=lines.length;i++){while(e<r.extra.length&&r.extra[e].before===i){nl.push({text:r.extra[e].text,start:null,end:null,lock:false});e++}if(i<lines.length)nl.push(lines[i])}
      added=r.extra.length;lines=nl;$('#lyr').value=lines.map(l=>l.text).join('\n');
      texts=lines.map(l=>plain(l.text));r=KAlign.matchLines(texts,lrc);
    }
    relocked=lines.filter(l=>l.lock).length;lines.forEach(l=>{l.lock=false;l.end=null}); // this button re-times every line, including ones set by hand earlier
    forced=r.anchors.map(a=>a?a.t:null);forcedWords=r.anchors.map(a=>a&&a.words?a.words:null);forcedBreaks=KAlign.lrcBreaks(item.syncedLyrics);forcedKey=textsKey();lines.forEach(l=>{if(!l.lock){delete l.wo}});retime();
  }else{importLRC(item.syncedLyrics);lines.forEach(l=>l.fromLRCLIB=true);save()}
  const dd=isFinite(au.duration)&&au!==ytMedia?item.duration-au.duration:0;
  quickUI(1,'Done: lyrics and timing from LRCLIB ('+item.artistName+' – '+item.trackName+', '+fmtS(item.duration)+'). '+(added?'Your lyrics skipped '+added+' sung line'+(added>1?'s':'')+', so they were added from LRCLIB. ':'')+(relocked?(relocked>1?relocked+' lines you had timed by hand now use':'The line you had timed by hand now uses')+' LRCLIB\'s timing too. ':'')+(au.src?'Press Play.':'Now choose the audio file to play it.')+(Math.abs(dd)>3?' That version is '+Math.abs(dd).toFixed(0)+' s '+(dd>0?'longer':'shorter')+' than your file, so lines may drift: press "Check timing against my file".':''));
  $('#fixBox').hidden=false;
  setTimeout(()=>checkHeard(),800);
  if(look.style==='karaoke'&&au!==ytMedia&&au.src)setTimeout(timeWords,50); // karaoke needs every word timed, LRCLIB usually only has lines
  const box=$('#quickResults');
  box.innerHTML=(au===ytMedia?'':'<div class="row"><button id="checkBtn">Check timing against my file</button></div>')+(others.length?'<div class="small" style="margin-top:8px">Other versions:</div>'+others.map((x,i)=>`<div class="li" style="grid-template-columns:minmax(0,1fr) auto"><span class="tx">${esc(x.artistName)} – ${esc(x.trackName)} <span class="small">${fmtS(x.duration)}</span></span><span class="nud"><button data-k="${i}">Use</button></span></div>`).join(''):'');
  const cb=$('#checkBtn');if(cb)cb.onclick=()=>{openLyrics();autoSync()};
  box.querySelectorAll('button[data-k]').forEach(btn=>btn.onclick=()=>useLRCLIB(others[+btn.dataset.k],others.filter((_,j)=>j!==+btn.dataset.k).concat([item])));
  au.currentTime=0;
}
/* ---------- song suggestions while typing the name (LRCLIB) ---------- */
let pickedSong=null;const suggCache=new Map();let suggSeq=0,suggTimer=0,suggItems=[],suggAt=-1;
const songLabel=x=>x.artistName+' – '+x.trackName;
function suggClose(){$('#sugg').hidden=true;$('#title').setAttribute('aria-expanded','false');suggAt=-1}
function suggShow(items,note){
  const ul=$('#sugg');suggItems=items;suggAt=-1;
  if(!items.length&&!note)return suggClose();
  ul.innerHTML=items.map((x,i)=>`<li role="option" id="sg${i}" data-i="${i}" aria-selected="false"><span class="s"><b>${esc(x.trackName)}</b> · ${esc(x.artistName)}</span><span class="m">${x.duration?fmtS(x.duration):''}${x.syncedLyrics?' · timed':''}</span></li>`).join('')+(note?`<li class="note" role="presentation">${esc(note)}</li>`:'');
  ul.hidden=false;$('#title').setAttribute('aria-expanded','true');
}
function suggMark(i){
  const li=[...$('#sugg').querySelectorAll('li[role=option]')];if(!li.length)return;
  suggAt=(i+li.length)%li.length;li.forEach((x,k)=>x.setAttribute('aria-selected',k===suggAt));
  li[suggAt].scrollIntoView({block:'nearest'});$('#title').setAttribute('aria-activedescendant','sg'+suggAt);
}
function suggPick(i){
  const x=suggItems[i];if(!x)return;pickedSong=x;suggClose();
  const t=$('#title');t.value=songLabel(x);titleTyped=true;
  const n=splitName();$('#lrcArtist').value=n.artist;$('#lrcTitle').value=n.title;save();updateGo();
  t.dispatchEvent(new Event('change'));t.focus();
}

async function suggFetch(q){
  if(suggCache.has(q))return suggCache.get(q);
  
  const url='https://lrclib.net/api/search?'+new URLSearchParams({q});
  let res;
  if(!ONLINE&&desk&&desk.childProcess)res=JSON.parse(await deskGet(url));
  else{const r=await fetch(url);if(!r.ok)throw new Error(r.status);res=await r.json()}
  // one entry per song: LRCLIB often has the same song many times; keep the one with timing
  const seen=new Map();
  for(const x of res){if(x.instrumental)continue;const k=(x.artistName+'|'+x.trackName).toLowerCase().replace(/[^\p{L}\p{N}|]+/gu,'');const o=seen.get(k);if(!o||(!o.syncedLyrics&&x.syncedLyrics))seen.set(k,x)}
  const out=[...seen.values()].slice(0,8);suggCache.set(q,out);return out;
}
$('#title').addEventListener('input',()=>{
  pickedSong=null;clearTimeout(suggTimer);
  const q=$('#title').value.trim().replace(/\s+[-–—]\s+/g,' ');
  if(q.length<3)return suggClose();
  const hostedAsk=!canLookup();
  const my=++suggSeq;
  suggTimer=setTimeout(async()=>{ // wait for a pause in typing, then ask once
    try{const r=await suggFetch(q);if(my===suggSeq&&document.activeElement===$('#title'))suggShow(r,r.length?'':hostedAsk?'':'No match on LRCLIB yet. Keep typing, or press the button to search anyway.')}
    catch(e){if(my===suggSeq&&e&&e.name!=='AbortError')suggClose()}
  },hostedAsk?550:280);
});
$('#title').addEventListener('keydown',e=>{
  if($('#sugg').hidden){if(e.key==='ArrowDown'&&suggItems.length){suggShow(suggItems);suggMark(0);e.preventDefault()}return}
  if(e.key==='ArrowDown'){suggMark(suggAt+1);e.preventDefault()}
  else if(e.key==='ArrowUp'){suggMark(suggAt-1);e.preventDefault()}
  else if(e.key==='Enter'){if(suggAt>=0){suggPick(suggAt);e.preventDefault()}else suggClose()}
  else if(e.key==='Escape'){suggClose();e.preventDefault()}
});
$('#sugg').addEventListener('mousedown',e=>{const li=e.target.closest('li[data-i]');if(li){e.preventDefault();suggPick(+li.dataset.i)}});
$('#title').addEventListener('blur',()=>setTimeout(suggClose,120));

/* ---------- tabs ---------- */
function showTab(name){
  document.querySelectorAll('.tabs [role=tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name));
  document.querySelectorAll('.tabp').forEach(p=>p.hidden=p.dataset.tab!==name);
}
document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('[role=tab]');if(b)showTab(b.dataset.tab)});
document.querySelector('.tabs').addEventListener('keydown',e=>{if(!/Arrow(Left|Right)/.test(e.key))return;const t=[...document.querySelectorAll('.tabs [role=tab]')],i=t.findIndex(b=>b.getAttribute('aria-selected')==='true'),n=t[(i+(e.key==='ArrowRight'?1:t.length-1))%t.length];showTab(n.dataset.tab);n.focus()});

/* ---------- find the song on YouTube by name (needs the person's own free YouTube key) ---------- */
function ytKey(){try{return localStorage.getItem('kmaker_ytkey')||''}catch(e){return ''}}
function hasOwnAudio(){return au===auEl&&!!auEl.src}
function updateGo(){
  const b=$('#goBtn');if(!b)return;
  b.textContent=!hasOwnAudio()&&au!==ytMedia&&canLookup()&&ytKey()?'Find song & lyrics':'Get lyrics & timing';
  const k=$('#ytKey');if(k&&document.activeElement!==k)k.value=ytKey()?'••••••••'+ytKey().slice(-4):'';
  const n=$('#ytKeyNote');if(n)n.textContent=ytKey()?'Key saved. Type a song and press “Find song & lyrics”.':'Without a key, paste a YouTube link above or choose your own file.';
}
$('#ytKey').addEventListener('focus',e=>{if(e.target.value.startsWith('••'))e.target.value=''});
$('#ytKeySave').onclick=()=>{const v=$('#ytKey').value.trim();if(v.startsWith('••'))return;try{v?localStorage.setItem('kmaker_ytkey',v):localStorage.removeItem('kmaker_ytkey')}catch(e){}$('#ytKey').blur();updateGo();say(v?'YouTube key saved in this browser.':'YouTube key removed.')};
$('#title').addEventListener('input',updateGo);
const isoDur=d=>{const m=String(d).match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);return m?((+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0)):0};
async function ytApi(path,params){
  const u='https://www.googleapis.com/youtube/v3/'+path+'?'+new URLSearchParams(Object.assign({key:ytKey()},params));
  let d;
  if(!ONLINE&&desk&&desk.childProcess)d=JSON.parse(await deskGet(u));
  else{const r=await fetch(u);d=await r.json().catch(()=>({}))}
  if(d&&d.error){const why=(d.error.errors&&d.error.errors[0]&&d.error.errors[0].reason)||'';
    throw new Error(/quota/i.test(why)?'today\'s YouTube searches are used up (about 100 a day); they reset at midnight Pacific time':/keyInvalid|badRequest/i.test(why)||/API key not valid/i.test(d.error.message)?'the YouTube key isn\'t valid: check it was copied whole':/accessNotConfigured|forbidden|disabled/i.test(why)?'YouTube Data API v3 isn\'t enabled for this key\'s project (step 2 of the key guide)':(d.error.message||'YouTube said no'))}
  return d;
}
async function ytSearch(name,want){
  const q=(name.artist?name.artist+' ':'')+name.title;
  const s=await ytApi('search',{part:'snippet',type:'video',videoEmbeddable:'true',maxResults:'8',q});
  const items=(s.items||[]).filter(x=>x.id&&x.id.videoId);if(!items.length)return [];
  const v=await ytApi('videos',{part:'contentDetails',id:items.map(x=>x.id.videoId).join(',')});
  const dur={};(v.items||[]).forEach(x=>dur[x.id]=isoDur(x.contentDetails&&x.contentDetails.duration));
  const asked=q.toLowerCase(),bad=/\b(live|cover|karaoke|instrumental|remix|slowed|sped ?up|8d|reverb|nightcore|reaction|1 hour|loop|lesson|tutorial|piano|acoustic)\b/i;
  const dec=t=>{const e=document.createElement('textarea');e.innerHTML=t;return e.value};
  return items.map((x,i)=>{const t=dec(x.snippet.title),c=dec(x.snippet.channelTitle),d=dur[x.id.videoId]||0;let sc=(8-i)*0.15;
    const m=t.match(bad);if(m&&!asked.includes(m[1].toLowerCase()))sc-=2;
    if(/official (audio|music video|video|lyric)|\(audio\)|lyrics?/i.test(t)||/ - Topic$|VEVO$/i.test(c))sc+=0.6;
    if(want&&d){const dd=Math.abs(d-want);sc+=dd<=3?2:dd<=8?1:dd>30?-2:0}
    if(nameSim(name.title,t)>0.3||t.toLowerCase().includes(name.title.toLowerCase()))sc+=0.5;
    return {id:x.id.videoId,title:t,channel:c,dur:d,thumb:x.snippet.thumbnails&&(x.snippet.thumbnails.medium||x.snippet.thumbnails.default||{}).url,sc}}).sort((a,b)=>b.sc-a.sc);
}
function showVideos(vids,cur){
  const box=$('#ytResults');if(vids.length<2){box.innerHTML='';return}
  box.innerHTML='<div class="small" style="margin:6px 0 2px">Wrong video? Pick another:</div>'+vids.slice(0,5).map((v,i)=>`<div class="ytv${v.id===cur?' on':''}"><img alt="" src="${esc(v.thumb||'')}" loading="lazy"><span><span>${esc(v.title)}</span><br><span class="small">${esc(v.channel)}${v.dur?' · '+fmtS(v.dur):''}</span></span>${v.id===cur?'<span class="small">playing</span>':`<button data-k="${i}">Use</button>`}</div>`).join('');
  box.querySelectorAll('button[data-k]').forEach(b=>b.onclick=async()=>{const v=vids[+b.dataset.k];$('#ytUrl').value='https://www.youtube.com/watch?v='+v.id;await useYouTube(true);showVideos(vids,v.id)});
}
async function findSong(){
  const name=splitName();
  $('#goBtn').disabled=true;$('#ytResults').innerHTML='';
  try{
    quickUI(.2,'Looking up “'+(name.artist?name.artist+' – ':'')+name.title+'”…');
    let res=[];try{res=await searchLRCLIB(name.artist,name.title,true)}catch(e){}
    const synced=res.filter(x=>x.syncedLyrics&&nameSim(name.title,x.trackName)>0.55);
    quickUI(.5,'Finding the song on YouTube…');
    let vids=[];
    try{vids=await ytSearch(name,synced[0]?synced[0].duration:null)}catch(e){quickUI(null,'Could not search YouTube: '+(e.message||e)+'.');if(synced.length&&!lines.length){lines=[];useLRCLIB(synced[0],synced.slice(1,5))}return}
    if(!vids.length)return quickUI(null,'Nothing found on YouTube for “'+name.title+'”. Check the spelling, or choose your own audio file.');
    $('#ytUrl').value='https://www.youtube.com/watch?v='+vids[0].id;
    await useYouTube(true);showVideos(vids,vids[0].id);
    if(synced.length){useLRCLIB(synced[0],synced.slice(1,5));
      if(look.mode==='karaoke')quickUI(1,$('#quickMsg').textContent+' The video plays with its singing: to remove the vocals, choose your own audio file.')}
    else{const plainOne=res.find(x=>x.plainLyrics);
      if(plainOne&&!lines.length){$('#lyr').value=plainOne.plainLyrics;fromText(plainOne.plainLyrics)}
      quickUI(null,'Found the video, but no ready-made timing for it'+(plainOne?' (the lyrics are on the Lyrics tab)':'')+'. With YouTube the app can\'t hear the song to time it: tap along on the Timing tab, or choose your own audio file and press the button.')}
  }finally{$('#goBtn').disabled=false;updateGo()}
}
async function goLookup(fromLoad){
  if(fromLoad&&fileSilent)return;
  const name=splitName();
  if(!fromLoad&&!hasOwnAudio()&&au!==ytMedia&&name.title&&canLookup()&&ytKey())return findSong();
  if(!au.src&&!name.title)return quickUI(null,'Type the song name and singer first.');
  if(!au.src&&!canLookup())return quickUI(null,'Choose the audio file first.');
  if(!canLookup()||!name.title){
    if(lines.length){quickUI(null,'Timing your lyrics with Auto-sync…');openLyrics();return autoSync()}
    if(fromLoad)return quickUI(null,'');
    quickUI(null,!name.title?'Type the song name and singer, or paste the lyrics on the Lyrics tab.':'Paste the lyrics on the Lyrics tab, then press the button again.');return offerWrite();
  }
  $('#goBtn').disabled=true;quickUI(.3,'Looking up “'+(name.artist?name.artist+' – ':'')+name.title+'” on LRCLIB…');
  try{
    let res=[];
    try{res=await searchLRCLIB(name.artist,name.title,true)}catch(e){
      const n=/^EPERM|ENOSYS/.test(String(e&&e.message))?'Looking songs up needs the app\'s permission to make web requests.':'Could not reach LRCLIB ('+(e.message||e)+').';
      quickUI(null,n+(lines.length?' Using Auto-sync instead…':' Paste the lyrics below and press the button again.'));if(lines.length){openLyrics();autoSync()}else openLyrics();return;
    }
    const d=isFinite(au.duration)&&au!==ytMedia?au.duration:null;
    const synced=res.filter(x=>x.syncedLyrics&&nameSim(name.title,x.trackName)>0.55); // already ranked by name and length
    if(synced.length)return useLRCLIB(synced[0],synced.slice(1,5));
    const plainOne=res.find(x=>x.plainLyrics);
    if(plainOne&&!lines.length){$('#lyr').value=plainOne.plainLyrics;fromText(plainOne.plainLyrics);quickUI(.5,'LRCLIB has the lyrics but no timing for this song, so Auto-sync is timing them…');openLyrics();return autoSync()}
    if(lines.length&&au.src){quickUI(null,'Not on LRCLIB with timing, so Auto-sync is timing your lyrics…');openLyrics();return autoSync()}
    if(lines.length){openLyrics();return quickUI(null,'“'+name.title+'” isn\'t on LRCLIB with timing. Choose your audio file and press the button again: Auto-sync will time your lyrics.')}
    quickUI(null,'“'+name.title+'” isn\'t on LRCLIB. Check the spelling of the song name, or paste the lyrics on the Lyrics tab and press the button again'+(hasOwnAudio()?', or let the app write them from the singing.':'.'));offerWrite();
  }finally{$('#goBtn').disabled=false}
}
$('#goBtn').onclick=()=>goLookup(false);

/* ---------- find the lyrics online and put them in the Lyrics box ---------- */
const lrcPlain=t=>t.split(/\r?\n/).map(x=>x.replace(/\[[^\]]*\]/g,'').replace(/<[^>]*>/g,'').trim()).filter(Boolean).join('\n');
let lyrUndo=null,findSeq=0;
function lyrNote(t,html){const n=$('#lyrNote');if(html)n.innerHTML=t;else n.textContent=t||''}
function fillLyrics(item,others){
  const had=$('#lyr').value.trim();lyrUndo=had?{text:had,lines:JSON.parse(JSON.stringify(lines))}:null;
  forced=null;forcedWords=null;forcedBreaks=null;
  if(item.syncedLyrics&&au.src&&au!==ytMedia){lines=[];useLRCLIB(item,others||[]);} // the song is loaded: lyrics and timing in one go
  else{const t=item.syncedLyrics?lrcPlain(item.syncedLyrics):item.plainLyrics;lines=[];$('#lyr').value=t;fromText(t)}
  lyrNote(`Lyrics from LRCLIB: ${esc(item.artistName)} – ${esc(item.trackName)}${item.syncedLyrics?'':' (no timing)'}. `+
    (au.src?(item.syncedLyrics?'':'Press “Get lyrics & timing” to time them.'):'Choose the audio file, then press “Get lyrics & timing”.')+
    (lyrUndo?' <a href="#" id="lyrUndoBtn">Undo</a>':''),true);
  const u=$('#lyrUndoBtn');if(u)u.onclick=e=>{e.preventDefault();if(!lyrUndo)return;lines=lyrUndo.lines;$('#lyr').value=lyrUndo.text;lyrUndo=null;refresh();save();lyrNote('Your lyrics are back.')};
  refresh();save();tidyLines();
}
async function findLyrics(auto){
  const name=splitName(),box=$('#lyrResults');
  if(!name.title){if(!auto)lyrNote('Type the song name and singer on the Song tab first.');return}
  if(!canLookup()){
    if(auto)return;
    const q=encodeURIComponent((name.artist?name.artist+' ':'')+name.title+' lyrics');
    // this page can't reach other sites itself: give a search in a new tab, to copy the lyrics from
    return lyrNote(`This page can't reach other websites, so it can't fetch lyrics itself. The online edition and the installed app can. Here: <a href="https://www.google.com/search?q=${q}" target="_blank" rel="noopener">search the web for the lyrics</a> and paste them below.`,true);
  }
  const my=++findSeq;lyrNote('Looking up “'+(name.artist?name.artist+' – ':'')+name.title+'” on LRCLIB…');box.innerHTML='';
  try{
    let res=[];try{res=await searchLRCLIB(name.artist,name.title,true)}catch(e){if(!auto)lyrNote('Could not reach LRCLIB ('+(e.message||e)+').');else lyrNote('');return}
    if(my!==findSeq)return;
    res=res.filter(x=>(x.syncedLyrics||x.plainLyrics)&&!x.instrumental).slice(0,6);
    if(!res.length){lyrNote(auto?'':'“'+name.title+'” isn\'t on LRCLIB. Check the spelling, or paste the lyrics below.');return}
    const best=res[0],good=nameSim(name.title,best.trackName)>0.55;
    // fill by itself only when the box is empty and the match is clear; otherwise let the person pick
    if(auto&&(!good||$('#lyr').value.trim())){lyrNote('');return}
    if(good)fillLyrics(best,res.slice(1).filter(x=>x.syncedLyrics))
    else lyrNote('Pick the right song:');
    const rest=good?res.slice(1):res;
    box.innerHTML=rest.length?'<div class="small">'+(good?'Not the right one? Other versions:':'')+'</div>'+rest.map((x,i)=>`<div class="li" style="grid-template-columns:minmax(0,1fr) auto"><span class="tx">${esc(x.artistName)} – ${esc(x.trackName)} <span class="small">${fmtS(x.duration)}${x.syncedLyrics?' · timed':''}</span></span><button data-k="${i}">Use these</button></div>`).join(''):'';
    box.querySelectorAll('button[data-k]').forEach(b=>b.onclick=()=>{const x=rest[+b.dataset.k];box.innerHTML='';fillLyrics(x,res.filter(y=>y!==x&&y.syncedLyrics))});
  }finally{}
}
$('#findLyr').onclick=()=>findLyrics(false);
// a song name typed with an empty Lyrics box: fetch the lyrics straight away (the audio file isn't needed for that)
$('#title').addEventListener('change',()=>{if(!$('#lyr').value.trim()&&!au.src)findLyrics(true)});


/* ---------- auto-sync ---------- */
let asrWords=null,busyMsg=null;
function autoUI(p,text){quickUI(p,text);$('#autoBox').hidden=false;$('#autoBar').style.width=Math.round(p*100)+'%';$('#autoText').textContent=text;busyMsg={p,text}}
let mixAll=null;
async function mixdown16k(){
  // the whole song at 16 kHz mono
  if(mixAll&&mixAll.bytes===origBytes)return mixAll.data.slice();
  const tmp=new (window.AudioContext||window.webkitAudioContext)(),buf=await tmp.decodeAudioData(origBytes.slice(0));tmp.close&&tmp.close();
  const ctx=new OfflineAudioContext(1,Math.ceil(buf.duration*16000),16000),src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);src.start();
  const d=(await ctx.startRendering()).getChannelData(0).slice();mixAll={bytes:origBytes,data:d};return d.slice();
}
let mix16=null;
function downmix16k(){
  if(mix16&&mix16.stems===stems)return Promise.resolve(mix16.data.slice());
  const n=stems.voc[0].length,ctx=new OfflineAudioContext(1,Math.ceil(n*16000/44100),16000),buf=ctx.createBuffer(2,n,44100);
  buf.copyToChannel(stems.voc[0],0);buf.copyToChannel(stems.voc[1],1);
  const src=ctx.createBufferSource();src.buffer=buf;src.connect(ctx.destination);src.start();
  return ctx.startRendering().then(r=>{const d=r.getChannelData(0).slice();mix16={stems,data:d};return d.slice()});
}
let asrWorker=null,forced=null,forcedKey='',forcedWords=null,forcedBreaks=null; // forcedBreaks: where ready-made timings say the singing pauses
let asrQueue=Promise.resolve();
function asrCall(msg,transfer,onMsg,ui){ // one request at a time: the worker answers them in order, and each needs its own replies
  const again=e=>{ // the graphics card disappeared: a fresh worker on the processor, once
    if(asrNoGpu||(transfer&&transfer.length)||!/webgpu|gpu adapter|no available backend|device (was )?lost/i.test(e&&e.message||''))throw e;
    asrNoGpu=true;try{asrWorker&&asrWorker.terminate()}catch(_){}asrWorker=null;for(const k in asrSent)delete asrSent[k];
    (ui||autoUI)(.05,'The graphics card isn\'t available, so this runs on the processor (slower)…');
    return (window.KM_ONLINE?Promise.resolve():msg.type==='ctc'?sendCtcFiles():msg.type==='spk'?sendSpkFiles(t=>(ui||autoUI)(.05,t)):sendAsrFiles(msg.model||(look.accurate?'small':'base'))).then(()=>asrCallNow(msg,transfer,onMsg,ui));
  };
  const run=()=>asrCallNow(msg,transfer,onMsg,ui).catch(again);const p=asrQueue.then(run,run);asrQueue=p.catch(()=>{});return p;
}
let gpuUsed=false;
// if the speech worker goes quiet for this long (a stuck graphics card, or the worker ran out of memory and died
// without a word), it is restarted on the processor and the job fails, so nothing waits behind it for ever
let asrNoGpu=false,asrCancel=null;const ASR_QUIET_MS=150000;
function asrCallNow(msg,transfer,onMsg,ui){
  return new Promise((ok0,no0)=>{
    let dog=0;const settle=f=>v=>{clearInterval(dog);if(asrCancel===cancel)asrCancel=null;f(v)},ok=settle(ok0),no=settle(no0);let heard=Date.now();
    const cancel=()=>no(new Error('cancelled'));asrCancel=cancel;
    if(!asrWorker){try{asrWorker=window.KM_ASR_URL?new Worker(window.KM_ASR_URL):new Worker('asr.js',{type:'module'})}catch(e){return no(new Error('This browser cannot run the speech model.'))}}
    const wk=asrWorker;
    dog=setInterval(()=>{if(Date.now()-heard<ASR_QUIET_MS)return;
      try{wk.terminate()}catch(e){}if(asrWorker===wk)asrWorker=null;for(const k in asrSent)delete asrSent[k];
      if(gpuUsed||!asrNoGpu){asrNoGpu=true} // next time: the processor
      no(new Error('the speech model stopped responding'))},5000);
    (ui||autoUI)(.03,msg.type==='ctc'?'Starting the word aligner…':'Starting the speech model…');
    asrWorker.onmessage=e=>{const d=e.data;heard=Date.now();
      if(d.type==='load'){const mb=d.mb||50;(ui||autoUI)(.45+.12*d.p,'Downloading the '+(d.what==='voice'?'voice':'speech')+' model… '+Math.round(d.p*mb)+' of '+mb+' MB (first time only)')}
      else if(d.type==='stage')(ui||autoUI)(.57,d.text);
      else if(d.type==='spk')ok(d.prints);
      else if(d.type==='progress')onMsg(d);
      else if(d.type==='done')ok(d.words);
      else if(d.type==='forced')ok(d.results);
      else if(d.type==='ctc')ok(d);
      else if(d.type==='device')gpuUsed=d.device==='gpu';
      else if(d.type==='error')no(new Error(d.text))};
    asrWorker.onerror=ev=>{ev.preventDefault&&ev.preventDefault();asrWorker.terminate();asrWorker=null;no(new Error('The speech model could not start in this browser.'))};
    asrWorker.postMessage(Object.assign({base:new URL('./',location.href).href,model:look.accurate?'small':'base',nogpu:look.gpu===false||asrNoGpu},msg),transfer||[]);
  });
}
/* Check the lyrics against the singing: transcribe the song (the full mix, which the speech model hears best)
   and flag lines that can't be heard in it — probably not sung, or sung quite differently. Runs after the timing. */
let heardJob=0,heardFor=null,heardBusy=false;
function stopHeardCheck(){ // timing and writing come first: a lyrics check still listening is stopped and runs again later
  if(!heardBusy)return;heardJob++;heardFor=null;heardBusy=false;
  try{asrWorker&&asrWorker.terminate()}catch(e){}asrWorker=null;for(const k in asrSent)delete asrSent[k];
  if(asrCancel)asrCancel();lyrNote('');$('#checkLyr').disabled=false;
}
async function checkHeard(manual){
  if(!manual&&look.checkLyr===false)return;
  if(!hasOwnAudio()||au===ytMedia||lines.length<3){if(manual)lyrNote('Checking the lyrics needs your own audio file and the lyrics.');return}
  const key=origUrl+'|'+textsKey();if(heardFor===key&&!manual)return;heardFor=key;
  const my=++heardJob,url0=origUrl,stale=()=>my!==heardJob||origUrl!==url0;
  $('#checkLyr').disabled=true;
  try{
    while(sepBusy||wordsBusy||writeBusy||$('#autoBtn').disabled){await new Promise(r=>setTimeout(r,1000));if(stale())return}
    lyrNote('Checking the lyrics against the singing…');heardBusy=true;
    const audio=await mixdown16k(),model='small'; // small is enough to tell sung lines from the rest, and quick to load
    const noteUI=(p,t)=>{if(!stale())lyrNote(t)}; // the check reports under the Lyrics box, not over the timing
    if(!window.KM_ONLINE)await sendAsrFiles(model,noteUI);
    const lang=$('#lang').value==='auto'?undefined:$('#lang').value;
    const words=await asrCall({type:'transcribe',model,audio,language:lang,win:28},[],d=>{if(!stale())lyrNote('Checking the lyrics against the singing… '+Math.round(d.p*100)+'%')},(p,t)=>{if(!stale())lyrNote(t)});
    if(stale())return;
    if(!words||words.length<10){lyrNote('The lyrics check couldn\'t make out enough words in the song to compare.');return}
    // measured on 16 test songs: flags about 4 in 100 sung lines by mistake, catches about 4 in 5 lines that aren't sung
    const tx=lines.map(l=>plain(l.text)),all=KAlign.lyricsHeard(tx,words,true),key=KAlign.lyricsHeard(tx,words,false);
    lines.forEach((l,i)=>{l.unheard=all[i]!=null&&all[i]<0.4&&key[i]<0.25&&tx[i].split(/\s+/).filter(Boolean).length>=2;if(!l.unheard)delete l.unheard});
    refresh();save();
    const bad=lines.filter(l=>l.unheard);
    if(!bad.length){lyrNote('Checked: every line can be heard in the song.');return}
    lyrNote(`${bad.length} line${bad.length>1?'s':''} couldn't be heard in the song (marked “not heard?” in the list): `+bad.slice(0,3).map(l=>'“'+esc(l.text.length>40?l.text.slice(0,38)+'…':l.text)+'”').join(', ')+(bad.length>3?' …':'')+
      `. They may not be sung, or be sung differently. <a href="#" id="dropUnheard">Remove ${bad.length>1?'them':'it'}</a> · <a href="#" id="keepUnheard">Keep</a>`,true);
    $('#dropUnheard').onclick=e=>{e.preventDefault();tidyUndo={text:$('#lyr').value,lines:JSON.parse(JSON.stringify(lines)),s1:look.s1,s2:look.s2};
      lines=lines.filter(l=>!l.unheard);$('#lyr').value=lines.map(l=>l.text).join('\n');TL=null;refresh();save();
      lyrNote(`Removed ${bad.length} line${bad.length>1?'s':''}. <a href="#" id="tidyUndoBtn">Undo</a>`,true);
      $('#tidyUndoBtn').onclick=e2=>{e2.preventDefault();if(!tidyUndo)return;lines=tidyUndo.lines;$('#lyr').value=tidyUndo.text;tidyUndo=null;TL=null;refresh();save();lyrNote('Lines put back.')}};
    $('#keepUnheard').onclick=e=>{e.preventDefault();lines.forEach(l=>delete l.unheard);refresh();save();lyrNote('Kept all lines.')};
  }catch(e){if(!stale())lyrNote('The lyrics check couldn\'t run: '+whyFailed(e))}
  finally{if(!stale()){heardBusy=false;$('#checkLyr').disabled=false}}
}
function textsKey(){return lines.map(l=>plain(l.text)).join('\n')}
/* ---------- word-by-word timing for karaoke: line times are known, so the speech model only places the words ---------- */
let wordsBusy=false;
const needsWords=()=>lines.some(l=>l.start!=null&&!l.wo&&plain(l.text).trim().split(/\s+/).length>1);
async function timeWords(){
  if(wordsBusy||au===ytMedia||!origUrl||!needsWords())return;
  stopHeardCheck();
  wordsBusy=true;const done=(p,t)=>{autoUI(p,t);$('#autoBox').hidden=p==null};
  try{
    while(sepBusy||$('#autoBtn').disabled)await new Promise(r=>setTimeout(r,500)); // one heavy job at a time
    const idx=lines.map((l,i)=>i).filter(i=>lines[i].start!=null).sort((a,b)=>lines[a].start-lines[b].start);
    if(!idx.length)return;
    const url0=origUrl,key0=textsKey(),texts=lines.map(l=>plain(l.text)),lang=$('#lang').value==='auto'?KAlign.guessLanguage(texts):$('#lang').value;
    autoUI(.02,'Timing every word for karaoke…');
    if(useCtc(lang,texts)&&stems){ // line every letter up with the vocals, each line starting where it already does
      try{
        const voc=await downmix16k();let r;
        try{r=await ctcTime(texts,voc,lines.map(l=>l.start),.05,.98)}
        catch(e){if(!/stopped responding/.test(e.message))throw e;autoUI(.05,'The graphics card got stuck; timing the words on the processor instead (slower)…');r=await ctcTime(texts,await downmix16k(),lines.map(l=>l.start),.05,.98)}
        if(origUrl!==url0||textsKey()!==key0){done(null);return}
        let n=0;
        r.forEach((x,i)=>{const l=lines[i];if(!x||l.wo||l.start==null||x.words.length<2)return;
          const o=x.words.map(t=>+Math.max(0,t-l.start).toFixed(2));for(let k=1;k<o.length;k++)if(o[k]<o[k-1])o[k]=o[k-1];
          l.wo=o;if(forcedWords&&forcedWords.length===lines.length)forcedWords[i]=o.map(v=>l.start+v);n++});
        refresh();done(1,'Done: word-by-word timing for '+n+' of '+idx.length+' lines. Press Play.');setTimeout(()=>checkHeard(),1500);return;
      }catch(e){console.error(e)} // fall through to the speech model
    }
    const audio=await mixdown16k(),T=audio.length/16000;
    if(!window.KM_ONLINE)await sendAsrFiles(look.accurate?'small':'base');
    // lines that are sung close together share one listening window (up to 25 s): faster, and the words come out better than line by line
    const st=i=>lines[i].start,groups=[];
    for(let k=0;k<idx.length;){let j=k;while(j+1<idx.length&&st(idx[j+1])+4-st(idx[k])<25)j++;
      const a=Math.max(0,st(idx[k])-0.5),b=Math.min(T,j+1<idx.length?Math.min(st(idx[j+1])+0.3,a+29):Math.min(st(idx[j])+12,a+29));
      groups.push({k,j,a,b});k=j+1}
    const res=await asrCall({type:'force',audio,language:lang,groups:groups.map(g=>({a:Math.floor(g.a*16000),b:Math.floor(g.b*16000),lines:idx.slice(g.k,g.j+1).map(i=>texts[i])}))},[],d=>autoUI(.6+.38*d.p,'Timing every word for karaoke… '+Math.round(d.p*100)+'%'));
    // the song or the lyrics changed while it was listening: these word times belong to something else
    if(origUrl!==url0||textsKey()!==key0){done(null);return}
    let n=0;
    groups.forEach((g,gi)=>res[gi].forEach((r,q)=>{
      const pos=g.k+q,i=idx[pos],l=lines[i];if(l.wo||!r||!r.words||r.words.length<2)return;
      const nx=pos+1<idx.length?st(idx[pos+1]):l.start+8,end=l.end!=null?Math.min(l.end,nx):nx;
      // keep the words in order and inside the line: the first word starts with the line
      const o=[0];let last=l.start;
      for(let w=1;w<r.words.length;w++){let x=r.words[w];x=x==null?last+0.15:Math.min(Math.max(x,last+0.08),end-0.1);o.push(+Math.max(0,x-l.start).toFixed(2));last=Math.max(last,x)}
      if(o[o.length-1]<0.1*(o.length-1))return; // nothing usable: the line fills evenly instead
      l.wo=o;if(forcedWords&&forcedWords.length===lines.length)forcedWords[i]=o.map(x=>l.start+x);n++}));
    refresh();
    done(1,'Done: word-by-word timing for '+n+' of '+idx.length+' lines. Press Play.');setTimeout(()=>checkHeard(),1500);
  }catch(e){done(null);say('Word timing failed ('+(e.message||e)+'). Lines fill evenly instead.')}
  finally{wordsBusy=false;setTimeout(()=>{busyMsg=null},1500)}
}
function retime(){
  const texts=lines.map(l=>plain(l.text)),fixed=lines.map(l=>l.lock&&l.start!=null?l.start:null);
  const useForced=forced&&forcedKey===textsKey();
  const anc=useForced?forced.map(t=>t!=null?{t,sure:true}:null):KAlign.lineAnchors(texts,asrWords||[]);
  const t=KAlign.fill(texts,anc,fixed,useForced?0:0.5);
  if(!t)return false;
  lines.forEach((l,i)=>{if(fixed[i]==null){l.start=t[i];l.end=null}});
  // word timing from the alignment, kept as offsets from the line start so later fixes move the words too
  // word times that pile up on one moment (the speech model found no real singing there) would make the whole line light up at once: skip them
  const wordsOk=w=>{if(!w||w.length<2||w[0]==null)return false;const v=w.filter(x=>x!=null);let steps=0;for(let k=1;k<v.length;k++)if(v[k]-v[k-1]>=0.05)steps++;return v[v.length-1]-v[0]>=0.1*(w.length-1)&&steps>=(v.length-1)*0.5};
  if(useForced&&forcedWords)lines.forEach((l,i)=>{const w=forcedWords[i];if(!wordsOk(w)){if(!l.lock)delete l.wo;return}
    const o=[];let last=0;for(const x of w){const v=x==null?last:Math.max(last,Math.min(30,x-w[0]));o.push(+v.toFixed(2));last=v}l.wo=o});
  // a line followed by a long gap gets an end, so the countdown shows before the next one
  // Ready-made timings mark pauses with empty lines, so use those. Otherwise only a long gap counts as a break,
  // and the line stays up for a good while: slow parts hold one line for several seconds.
  const brk=useForced&&forcedBreaks?forcedBreaks:null;
  lines.forEach((l,i)=>{const nx=lines[i+1];if(!nx||l.end!=null||l.start==null||nx.start==null)return;const gap=nx.start-l.start;
    if(brk){const b=brk.find(x=>x>l.start+1&&x<nx.start-0.5);if(b!=null)l.end=+b.toFixed(2);return}
    if(gap<=10)return;const est=l.start+KAlign.syllables(texts[i])*0.32+0.8;l.end=+Math.min(nx.start-4,Math.max(est+2,l.start+gap*0.45)).toFixed(2)});
  refresh();return true;
}
async function forceAlign(audio,lang,est,p0,p1){
  // place each line using the real lyric text, in windows around the estimated times
  const texts=lines.map(l=>plain(l.text)),total=audio.length/16000;
  const groups=KAlign.forceGroups(texts,est,total);
  const res=await asrCall({type:'force',audio,language:lang,groups:groups.map(g=>({a:Math.floor(g.a*16000),b:Math.floor(g.b*16000),lines:texts.slice(g.from,g.to+1)}))},[],d=>autoUI(p0+(p1-p0)*d.p,'Matching your lyrics to the singing… '+Math.round(d.p*100)+'%'));
  const nx=est.slice();forcedWords=lines.map(()=>null);
  groups.forEach((g,gi)=>res[gi].forEach((r,k)=>{if(r&&r.t!=null){nx[g.from+k]=r.t;forcedWords[g.from+k]=r.words}}));
  for(let i=1;i<nx.length;i++)if(nx[i]<=nx[i-1]+0.15)nx[i]=Math.max(est[i],nx[i-1]+0.3);
  return nx;
}

/* ---------- ready-made timings (LRCLIB online, or pasted .lrc) ---------- */
const ONLINE=!!window.KM_ONLINE;if(ONLINE)document.documentElement.classList.add('km-online');
/* ---------- desktop app: install button here, online lookup inside the installed app ---------- */
let desk=null;
function deskGet(url){
  // the page itself can't reach other sites, so the installed app asks the computer's curl (args, no shell)
  return new Promise((ok,no)=>{let out='',err='';const cp=desk.childProcess.spawn('curl',['-sS','-L','--max-time','20','-A','KaraokeMaker/1.0',url]);
    cp.stdout.on('data',d=>out+=d);cp.stderr.on('data',d=>err+=d);cp.on('error',e=>no(e));cp.on('exit',c=>c===0?ok(out):no(new Error((err||'curl exited '+c).trim())))});
}
async function logoPng(n){ // the logo as a PNG, for app icons
  if(!(logoImg.complete&&logoImg.naturalWidth))await new Promise(r=>{logoImg.onload=r;setTimeout(r,2000)});
  const c=document.createElement('canvas');c.width=c.height=n;c.getContext('2d').drawImage(logoImg,0,0,n,n);return c.toDataURL('image/png');
}

// connection badge in the corner: green when online, red when offline
const netEl=$('#net');let netOk=navigator.onLine;
function setNet(ok){netOk=ok;netEl.classList.toggle('off',!ok);netEl.querySelector('b').textContent=ok?'Online':'Offline';
  netEl.title=ok?(ONLINE||desk?'Connected: song search, lyrics and model downloads work.':'Connected (this page itself can\'t look songs up).'):'No internet: song search, lyrics and new model downloads wait until you are back online.'}
setNet(navigator.onLine);addEventListener('online',()=>setNet(true));addEventListener('offline',()=>setNet(false));
// the browser's own flag can be wrong (connected to Wi-Fi without internet): a failed request also flips the badge
{const f0=window.fetch.bind(window);window.fetch=(...a)=>f0(...a).then(r=>{if(!netOk)setNet(true);return r},e=>{if(e&&e.name==='TypeError'&&!navigator.onLine)setNet(false);throw e})}
/* ---------- first launch: download every model up front (online edition, website and apps) ---------- */
// The files each part loads, so they can be fetched ahead of time into the same storage the parts read from.
const MODEL_MB={'vocals.fp16.onnx':19,'accompaniment.fp16.onnx':19,'Kim_Vocal_2.onnx':67,'beat_this_small0.onnx':10,'mel-filterbank.bin':1,'htdemucs_embedded.onnx':181,
  'wav2vec:model_quantized':95,'wav2vec:model_fp16':189,'wav2vec:model':378,'spk:model_quantized':7,
  'base:encoder_model_quantized':23,'base:decoder_model_merged_quantized':54,'base:encoder_model_fp16':41,'base:encoder_model':83,'base:decoder_model_merged_q4f16':69,'base:decoder_model_merged_q4':124,
  'small:encoder_model_quantized':92,'small:decoder_model_merged_quantized':157,'small:encoder_model_fp16':177,'small:encoder_model':353,'small:decoder_model_merged_q4f16':146,'small:decoder_model_merged_q4':233,
  'turbo:encoder_model_q4f16':370,'turbo:decoder_model_merged_q4f16':194,'turbo:encoder_model_q4':425,'turbo:decoder_model_merged_q4':334};
async function modelPlan(){
  let gpu=null;if(look.gpu!==false&&navigator.gpu){try{const a=await navigator.gpu.requestAdapter();if(a)gpu={f16:a.features.has('shader-f16')}}catch(e){}}
  const T='transformers-cache',M='km-models',cfg=['config.json','generation_config.json','preprocessor_config.json','tokenizer.json','tokenizer_config.json'];
  const tf=(id,short,names,conf)=>(conf||cfg).map(f=>({c:T,p:id+'/resolve/main/'+f,mb:0})).concat(names.map(n=>({c:T,p:id+'/resolve/main/onnx/'+n+'.onnx',mb:MODEL_MB[short+':'+n]||0})));
  const mf=(p)=>({c:M,p,mb:MODEL_MB[p.split('/').pop()]||0});
  // the speech model runs on the graphics card in the same formats asr.js picks
  const wh=(id,short)=>gpu?tf(id,short,[gpu.f16?'encoder_model_fp16':'encoder_model',gpu.f16?'decoder_model_merged_q4f16':'decoder_model_merged_q4']):tf(id,short,['encoder_model_quantized','decoder_model_merged_quantized']);
  const items=[
    {k:'sep',name:'Vocal removal',why:'karaoke',files:[mf('csukuangfj/sherpa-onnx-spleeter-2stems-fp16/resolve/main/vocals.fp16.onnx'),mf('csukuangfj/sherpa-onnx-spleeter-2stems-fp16/resolve/main/accompaniment.fp16.onnx')].concat(gpu?[mf('Acapellas/Kim_Vocal_2.onnx/resolve/main/Kim_Vocal_2.onnx')]:[]),on:true},
    {k:'ctc',name:'Word timing',why:'times every word for karaoke',files:tf('Xenova/wav2vec2-base-960h','wav2vec',[gpu?(gpu.f16?'model_fp16':'model'):'model_quantized'],['config.json','preprocessor_config.json']),on:true},
    {k:'asr',name:'Speech recognition',why:'Auto-sync and the lyrics check',files:wh('onnx-community/whisper-base_timestamped','base').concat(wh('onnx-community/whisper-small_timestamped','small')),on:true},
    {k:'beat',name:'Beat finder',why:'backgrounds that move with the beat',files:[mf('jenila-ai/beat-this-small0-onnx/resolve/main/beat_this_small0.onnx'),mf('musetric/beat-this-onnx/resolve/main/mel-filterbank.bin')],on:true},
    {k:'spk',name:'Duet voices',why:'telling two singers apart',files:tf('onnx-community/wespeaker-voxceleb-resnet34-LM','spk',['model_quantized'],['config.json','preprocessor_config.json']),on:true}];
  if(gpu)items.push({k:'turbo',name:'Writing lyrics from the song',why:'the large speech model, graphics card only',files:tf('onnx-community/whisper-large-v3-turbo_timestamped','turbo',[gpu.f16?'encoder_model_q4f16':'encoder_model_q4',gpu.f16?'decoder_model_merged_q4f16':'decoder_model_merged_q4']),on:false},
    {k:'dm',name:'Instrument split',why:'drums, bass and the rest',files:[mf('timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx')],on:false});
  const base=window.KM_HF||'https://huggingface.co/';
  items.forEach(it=>{it.files.forEach(f=>f.url=base+f.p);it.mb=it.files.reduce((a,f)=>a+f.mb,0)});
  return {gpu,items};
}
async function cachedAlready(f){try{return !!(await (await caches.open(f.c)).match(f.url))}catch(e){return false}}
let setupBusy=false;
async function openSetup(first){
  const box=$('#setup');if(!box||!ONLINE||typeof caches==='undefined')return;
  const plan=await modelPlan();box.hidden=false;
  for(const it of plan.items){it.have=(await Promise.all(it.files.map(cachedAlready))).every(Boolean)}
  const list=$('#setupList');
  list.innerHTML=plan.items.map((it,i)=>`<label class="c"><input type="checkbox" data-i="${i}" ${it.have||it.on?'checked':''} ${it.have?'disabled':''}><span><b>${esc(it.name)}</b> <span class="small">${esc(it.why)} · ${it.have?'already here':'about '+it.mb+' MB'}</span></span></label>`).join('');
  const total=()=>plan.items.filter((it,i)=>!it.have&&list.querySelector(`input[data-i="${i}"]`).checked).reduce((a,it)=>a+it.mb,0);
  const showTotal=()=>{const t=total();$('#setupTotal').textContent=t?`To download: about ${t>=1000?(t/1000).toFixed(1)+' GB':t+' MB'}${plan.gpu?' (versions for your graphics card)':''}.`:'Everything you picked is already here.';$('#setupGo').disabled=!t};
  list.onchange=showTotal;showTotal();$('#setupFirst').hidden=!first;$('#setupMsg').textContent='';$('#setupBar').style.width='0%';
  $('#setupLater').onclick=()=>{box.hidden=true;try{localStorage.setItem('km_setup','1')}catch(e){}};
  $('#setupGo').onclick=async()=>{
    if(setupBusy)return;setupBusy=true;$('#setupGo').disabled=true;list.querySelectorAll('input').forEach(c=>c.disabled=true);
    try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){} // ask the browser not to clear them when space runs low
    const todo=plan.items.filter((it,i)=>!it.have&&list.querySelector(`input[data-i="${i}"]`).checked);
    const totalB=todo.reduce((a,it)=>a+it.mb,0)*1e6||1;let got=0,failed=[];
    for(const it of todo){
      for(const f of it.files){
        if(await cachedAlready(f)){got+=f.mb*1e6;continue}
        $('#setupMsg').textContent=`Downloading: ${it.name}…`;
        try{
          const r=await fetch(f.url);if(!r.ok)throw new Error(r.status);
          const rd=r.body.getReader(),parts=[];let n=0;
          for(;;){const x=await rd.read();if(x.done)break;parts.push(x.value);n+=x.value.length;
            $('#setupBar').style.width=Math.min(100,Math.round((got+Math.min(n,f.mb*1e6||n))/totalB*100))+'%';
            $('#setupMsg').textContent=`Downloading: ${it.name}… ${Math.round((got+n)/1e6)} of ${Math.round(totalB/1e6)} MB`}
          await (await caches.open(f.c)).put(f.url,new Response(new Blob(parts),{headers:{'content-length':String(n),'content-type':r.headers.get('content-type')||'application/octet-stream'}}));
          got+=f.mb?f.mb*1e6:0;
        }catch(e){failed.push(it.name);break}
      }
    }
    setupBusy=false;$('#setupBar').style.width='100%';
    try{localStorage.setItem('km_setup','1')}catch(e){}
    $('#setupMsg').textContent=failed.length?`Done, except: ${[...new Set(failed)].join(', ')} (no connection?). Those download when first used.`:'All set: everything is saved on this device, and works without internet from now on (song search and lyrics still need it).';
    $('#setupGo').hidden=true;$('#setupLater').textContent='Close';
  };
}
if(ONLINE&&typeof caches!=='undefined'&&/^https?:$/.test(location.protocol)){
  $('#setupOpen')&&$('#setupOpen').addEventListener('click',()=>openSetup(false));
  let seen=null;try{seen=localStorage.getItem('km_setup')}catch(e){}
  if(!seen&&!inPreview())setTimeout(()=>openSetup(true),600);
}
// installing the online edition when it's on a website (needs manifest.webmanifest and sw.js next to the page)
if(ONLINE&&/^https?:$/.test(location.protocol)&&!inPreview()&&document.querySelector('link[rel=manifest]')){
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  const btn=$('#installBtn');let ask=null;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;btn.hidden=false;btn.textContent='Install app';
    btn.onclick=async()=>{if(!ask)return;ask.prompt();const r=await ask.userChoice.catch(()=>null);if(r&&r.outcome==='accepted'){btn.hidden=true;ask=null}}});
  addEventListener('appinstalled',()=>{btn.hidden=true;ask=null});
}
if(ONLINE&&(inPreview()||location.protocol==='blob:'||location.protocol==='data:')){const b=document.createElement('div');b.className='warnbar';b.textContent='You are viewing this inside a preview, which blocks the downloads the app needs (model files, LRCLIB, YouTube). Save the file to your computer and open it in Chrome or Edge.';document.body.prepend(b)}
function inPreview(){try{return window.top!==window}catch(e){return true}}
function nameSim(a,b){
  // how alike two names are, 0 to 1, ignoring case, accents, punctuation and "(Remastered)"-style extras
  const n=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)|\[.*?\]/g,'').replace(/[^\p{L}\p{N} ]+/gu,' ').replace(/\s+/g,' ').trim();
  a=n(a);b=n(b);if(!a||!b)return 0;if(a===b||b.startsWith(a)||a.startsWith(b))return 1;
  const m=a.length,k=b.length,prev=Array.from({length:k+1},(_,j)=>j);
  for(let i=1;i<=m;i++){let diag=prev[0];prev[0]=i;for(let j=1;j<=k;j++){const t=prev[j];prev[j]=Math.min(prev[j]+1,prev[j-1]+1,diag+(a[i-1]===b[j-1]?0:1));diag=t}}
  return 1-prev[k]/Math.max(m,k);
}
async function searchLRCLIB(artist,title,all){
  const get=async q=>{
    const url='https://lrclib.net/api/search?'+q;
    if(!ONLINE&&desk&&desk.childProcess)return JSON.parse(await deskGet(url)); // installed app: ask the computer's own curl
    const r=await fetch(url);if(!r.ok)throw new Error('LRCLIB answered '+r.status);return r.json()};
  const q=new URLSearchParams({track_name:title});if(artist)q.set('artist_name',artist);
  let res=await get(q);
  if(!res.length)res=await get(new URLSearchParams({q:(artist?artist+' ':'')+title}));
  if(!res.length&&artist)res=await get(new URLSearchParams({q:title})); // a misspelt artist shouldn't sink the search
  if(!res.length){const short=title.split(/\s+/).slice(0,3).join(' ');if(short!==title)res=await get(new URLSearchParams({q:short}))}
  // best match first: artist and title as typed (spelling slips allowed), then the length of the file
  const d=isFinite(au.duration)&&au!==ytMedia?au.duration:null;
  const score=x=>2*nameSim(artist,x.artistName)+nameSim(title,x.trackName)-(d?Math.min(Math.abs(x.duration-d),30)/30:0)+(x.syncedLyrics?0.5:0);
  res.sort((a,b)=>score(b)-score(a));
  if(pickedSong&&$('#title').value===songLabel(pickedSong)){res=res.filter(x=>x.id!==pickedSong.id);res.unshift(pickedSong)} // the one picked from the list
  return all?res:res.filter(x=>x.syncedLyrics);
}
async function findTimings(){
  // returns {anchors, matched, source, dd} or null; never throws, notes problems in .note
  const texts=lines.map(l=>plain(l.text)),pasted=$('#lrcPaste').value.trim();
  if(pasted){const r=KAlign.matchLines(texts,KAlign.parseLRC(pasted));return r.matched?Object.assign(r,{source:'the timings you pasted',breaks:KAlign.lrcBreaks(pasted)}):{note:'The pasted timings did not match your lyrics.'}}
  if(!ONLINE&&!(desk&&desk.childProcess))return null;
  const artist=$('#lrcArtist').value.trim(),title=$('#lrcTitle').value.trim();
  if(!title)return {note:'No song title, so nothing was looked up online.'};
  try{
    const res=await searchLRCLIB(artist,title);
    let best=null;
    for(const x of res){const m=KAlign.matchLines(texts,KAlign.parseLRC(x.syncedLyrics)),dd=isFinite(au.duration)?Math.abs(x.duration-au.duration):0,score=m.matched/texts.length-Math.min(dd,30)/100;
      if(!best||score>best.score)best=Object.assign(m,{score,dd,breaks:KAlign.lrcBreaks(x.syncedLyrics),source:'LRCLIB ('+x.artistName+' – '+x.trackName+')'})}
    if(!best||best.matched<texts.length*0.4)return {note:'LRCLIB had no timings that match your lyrics.'};
    return best;
  }catch(e){
    if(/^EPERM|ENOSYS/.test(String(e&&e.message)))return {note:'Online lookup needs the app\'s permission to make web requests; it was not given, so Auto-sync timed the song itself.'};
    return {note:inPreview()?'This copy is open inside a preview that blocks other websites, so LRCLIB could not be reached. Save the file, then open it from your computer in Chrome or Edge.':'Could not reach LRCLIB ('+(e.message||e)+').'};
  }
}
function localMedianShift(anc,fx){
  // per line: median of (audio-checked time − ready-made time) over nearby lines, ignoring big disagreements
  const d=anc.map((a,i)=>a&&fx[i]!=null&&Math.abs(fx[i]-a.t)<4?fx[i]-a.t:null);
  return anc.map((a,i)=>{const w=[];for(let k=Math.max(0,i-4);k<=Math.min(anc.length-1,i+4);k++)if(d[k]!=null)w.push(d[k]);if(w.length<2)return null;w.sort((x,y)=>x-y);return w[w.length>>1]});
}

function offerWrite(){ // no lyrics anywhere: offer to write them from the song
  if(!hasOwnAudio()||lines.length)return;
  $('#quickResults').innerHTML='<div class="row"><button id="offerWrite">Write lyrics from the singing (a draft)</button></div>';$('#offerWrite').onclick=()=>{$('#quickResults').innerHTML='';writeLyrics()};
}
/* ---------- write the lyrics from the singing (speech recognition), then time them with Auto-sync ---------- */
let writeBusy=false;
async function writeLyrics(){
  if(writeBusy)return;
  if(!hasOwnAudio()){showTab('song');return say('Writing lyrics needs your own audio file: the app has to hear the song. Choose it on the Song tab.')}
  const had=$('#lyr').value.trim();
  stopHeardCheck();writeBusy=true;$('#writeLyr').disabled=true;$('#goBtn').disabled=true;
  try{
    while(sepBusy||wordsBusy||$('#autoBtn').disabled)await new Promise(r=>setTimeout(r,500));
    autoUI(.01,'Separating the vocals so the words are clearer…');
    if(!stems){sepMirror=(p,text)=>autoUI(.25*p,text);const ok=await runSeparation();sepMirror=null;if(!ok)throw new Error('the vocals could not be separated')}
    autoUI(.26,'Listening for the words…');
    const voc=await downmix16k(),audio=await mixdown16k();
    // the bigger speech models get far more words right: 'turbo' (large-v3-turbo) when there's a graphics card, otherwise 'small'
    const model=window.KM_ONLINE&&look.gpu!==false?'turbo':'small';
    if(!window.KM_ONLINE)await sendAsrFiles(model);
    const lang=$('#lang').value==='auto'?undefined:$('#lang').value;
    const words=await asrCall({type:'transcribe',model,audio:TR_SOURCE==='voc'?voc:audio,language:lang,win:28},[],d=>autoUI(.26+.7*d.p,'Listening for the words… '+Math.round(d.p*100)+'%'));
    const L=KAlign.wordsToLines(words||[],KAlign.vocalEnvelope16(voc));
    if(!L.length)throw new Error('no singing could be made out');
    // a chorus is misheard differently each time: where most repeats agree on a word, use it everywhere
    const voted=KAlign.chorusVote(L.map(l=>l.text),0.6);L.forEach((l,i)=>{l.text=voted.texts[i]});
    lyrUndo=had?{text:had,lines:JSON.parse(JSON.stringify(lines))}:null;
    // the listening already timed every word (about as closely as Auto-sync would), so use those times as they are
    lines=L.map((l,i)=>{const nx=L[i+1],o={text:l.text,start:+l.t.toFixed(2),end:null};
      if(l.words.length>1)o.wo=l.words.map(t=>+Math.max(0,t-l.t).toFixed(2));
      if(nx&&nx.t-l.end>3)o.end=+(l.end+0.4).toFixed(2); // a long pause after it: the countdown shows
      return o});
    forced=null;forcedWords=null;forcedBreaks=null;asrWords=null;
    $('#lyr').value=lines.map(l=>l.text).join('\n');refresh();save();
    autoUI(1,'Done.');setTimeout(()=>{$('#autoBox').hidden=true},1500);$('#fixBox').hidden=false;
    quickUI(1,'Done: '+lines.length+' lines written from the singing, timed word by word. It\'s a draft: check the words on the Lyrics tab (a line keeps its timing when you fix a word).');
    lyrNote('Written from the singing: check the words.'+(lyrUndo?' <a href="#" id="lyrUndoBtn">Undo</a>':''),true);
    const u=$('#lyrUndoBtn');if(u)u.onclick=e=>{e.preventDefault();if(!lyrUndo)return;lines=lyrUndo.lines;$('#lyr').value=lyrUndo.text;lyrUndo=null;refresh();save();lyrNote('Your lyrics are back.')};
  }catch(e){autoUI(0,'');$('#autoBox').hidden=true;quickUI(null,'Could not write the lyrics: '+whyFailed(e));}
  finally{writeBusy=false;$('#writeLyr').disabled=false;$('#goBtn').disabled=false;setTimeout(()=>{busyMsg=null},1500)}
}
const TR_SOURCE='mix'; // what the speech model listens to when writing lyrics: 'mix' or 'voc' (set from the accuracy tests)
$('#writeLyr').onclick=writeLyrics;
async function autoSync(){
  stopHeardCheck();
  tidyLines(); // never time a heading as if it were sung
  if(au===ytMedia)return ytAutoSync();
  if(!origUrl)return say('Auto-sync needs your own audio file: choose it on the Song tab.');
  if(!lines.length)return say('Paste the lyrics in the Lyrics box first, or press “Get lyrics & timing”.');
  if(syncing)stopSync();
  const btn=$('#autoBtn');btn.disabled=true;btn.textContent='Working…';
  try{
    // 1. look for ready-made timings while the vocals are separated
    autoUI(.01,ONLINE?'Looking the song up online and separating the vocals…':'Separating the vocals… this takes about a minute');
    const timingsP=findTimings();
    let noStems=false;
    if(!stems){
      sepMirror=(p,text)=>autoUI(.4*p,text);
      const ok=await runSeparation();sepMirror=null;
      if(!ok)noStems=true; // carry on with the full song: less precise, but it still works
    }
    const ready=await timingsP;
    const texts=lines.map(l=>plain(l.text)),fixed=lines.map(l=>l.lock&&l.start!=null?l.start:null);
    const lang=$('#lang').value==='auto'?KAlign.guessLanguage(texts):$('#lang').value;
    autoUI(.42,'Preparing the vocal track…');
    // the speech model listens to the full song (it times words better with the music than with separated vocals);
    // the separated vocals only show where the singing is
    const audio=await mixdown16k(),vocEnv=noStems?null:await downmix16k();
    let info='',usedReady=false;
    forced=null;
    if(ready&&ready.anchors){
      // 2a. found: check the ready-made times against this recording and correct any shift
      usedReady=true;
      if(!window.KM_ONLINE)await sendAsrFiles(look.accurate?'small':'base');
      const est=KAlign.fill(texts,ready.anchors,fixed,0);
      const fx=await forceAlign(audio,lang,est,.5,.97);
      const sh=localMedianShift(ready.anchors,fx);
      const final=ready.anchors.map((a,i)=>a?a.t+(sh[i]||0):fx[i]);
      const shifts=sh.filter(x=>x!=null),med=shifts.length?shifts.slice().sort((x,y)=>x-y)[shifts.length>>1]:0;
      // word timing: the ready-made one when it has it (moved with its line), otherwise the aligner's
      forcedWords=ready.anchors.map((a,i)=>a&&a.words?a.words.map(w=>w+(sh[i]||0)):(forcedWords?forcedWords[i]:null));
      const lrcWords=ready.anchors.filter(a=>a&&a.words).length;
      forced=final;forcedBreaks=ready.breaks?ready.breaks.map(b=>b+med):null;forcedKey=textsKey();retime();
      if(useCtc(lang,texts)&&vocEnv&&lrcWords<texts.length/2){ // sharper word timing, each line kept where it is
        try{const r=await ctcTime(texts,vocEnv,lines.map(l=>l.start),.6,.98);forcedWords=r.map((x,i)=>x&&!(ready.anchors[i]&&ready.anchors[i].words)?x.words:forcedWords[i]);retime()}catch(err){console.error(err)}
      }
      const applied=ready.anchors.filter((x,i)=>x&&fixed[i]==null).length;
      info=!applied?`All the lines covered by ${ready.source} are ones you timed by hand, so they were left alone. Press Clear timings first to re-sync them.`:`Used ${ready.source} for ${applied} of ${texts.length} lines`+(Math.abs(med)>=0.1?`, moved ${med>0?'later':'earlier'} by about ${Math.abs(med).toFixed(1)} s to fit your recording`:', and they already fit your recording')+(ready.matched<texts.length?`. Auto-sync timed the other ${texts.length-ready.matched}.`:'.');
      if(lrcWords)info+=` Word-by-word timing for ${lrcWords} line${lrcWords>1?'s':''} came from it too.`;
    }else{
      // 2b. not found: walk through the song window by window, matching your lyrics to the singing
      let out=null,how='';
      if(useCtc(lang,texts)&&vocEnv){ // the letter aligner is far more precise (tested on 20 English songs: words within 0.3 s 61% -> 82%)
        try{const r=await ctcTime(texts,vocEnv,fixed,.45,.98);if(r&&r.filter(Boolean).length>=texts.length*0.8){out=r;how='ctc'}}catch(err){console.error(err)}
      }
      if(!out){
        if(!window.KM_ONLINE)await sendAsrFiles(look.accurate?'small':'base');
        const force=async(s0,e0,ls)=>(await asrCall({type:'force',audio,language:lang,groups:[{a:Math.floor(s0*16000),b:Math.floor(e0*16000),lines:ls}]},[],()=>{}))[0];
        autoUI(.45,'Matching your lyrics to the singing…');
        try{out=await KAlign.chainAlign(texts,audio,force,p=>autoUI(.45+.53*p,'Matching your lyrics to the singing… '+Math.round(p*100)+'%'),fixed,vocEnv)}catch(err){console.error(err)}
      }
      if(out&&out.some(o=>o&&o.words)){
        forced=out.map(o=>o?o.t:null);forcedWords=out.map(o=>o?o.words:null);forcedBreaks=null;forcedKey=textsKey();retime();
        info=how==='ctc'?'Timed every line and word by lining up each letter of your lyrics with the singing.':'Timed every line, and every word for the karaoke fill, by matching your lyrics to the singing.';
        const sus=KAlign.suspiciousGaps(texts,lines.map(l=>l.start),vocEnv||audio);
        if(sus.length)info+=` Check line${sus.length>1?'s':''} ${sus.slice(0,6).map(i=>i+1).join(', ')}: there's singing just before ${sus.length>1?'them':'it'} that no line covers, so ${sus.length>1?'they':'it'} may be too late. Fix with F, then Auto-sync again.`;
      }else{ // the speech model could not run: fall back to timing from the singing alone
        if(noStems)throw new Error('the speech model could not run ('+lastSepError+')');
        const res=KAlign.align(stems.voc[0],stems.voc[1],44100,texts,lines.map(l=>l.lock?l.start:null));
        res.forEach((r,i)=>{if(!lines[i].lock){lines[i].start=r.start;lines[i].end=r.end}});refresh();
        info='The speech model could not run here, so lines were timed from the singing alone.';
      }
      if(ready&&ready.note)info=ready.note+' '+info;
    }
    if(noStems)info='Vocal removal didn\'t work here ('+lastSepError.replace(/\.$/,'')+'), so Auto-sync worked without it; timing can be a little less precise in quiet or busy parts. '+info;
    autoUI(1,'Done.');
    const nFixed=fixed.filter(x=>x!=null).length;
    $('#autoInfo').textContent=info+(nFixed?` ${nFixed} line${nFixed>1?'s':''} you fixed stayed put.`:'')+' Play it through and fix any line that is off.';
    quickUI(1,'Done. '+$('#autoInfo').textContent);
    setTimeout(()=>checkHeard(),800);
    $('#fixBox').hidden=false;
    say(usedReady?'Lyrics synced from ready-made timings. Press Play to check them.':'Lyrics synced. Press Play to check them.');
    au.currentTime=Math.max(0,(lines[0].start||0)-2);
  }catch(err){autoUI(0,'Auto-sync failed: '+(err.message||err)+'. You can still tap along below.');say('')}
  finally{btn.disabled=false;btn.textContent='Auto-sync';sepMirror=null;setTimeout(()=>{busyMsg=null},1500)}
}
function fixTarget(t){
  // the line on screen now, or the one coming up next, whichever starts closer to this moment
  const tl=getTL(),p=posAt(t),cur=p>=0?tl.idx[p]:-1,nxt=p+1<tl.idx.length?tl.idx[p+1]:-1;
  if(cur<0)return nxt;if(nxt<0)return cur;
  return Math.abs(lines[cur].start-t)<=Math.abs(lines[nxt].start-t)?cur:nxt;
}
function fixNow(){
  if(!au.src)return;const t=au.currentTime,best=fixTarget(t);
  if(best<0||Math.abs(lines[best].start-t)>10)return say('No line is close to this moment.');
  lines[best].start=+Math.max(0,t-0.1).toFixed(2);lines[best].lock=true;lines[best].end=null;
  if(forced||asrWords)retime();else refresh();
  say('Line '+(best+1)+' fixed at '+fmt(lines[best].start)+'.');
}
$('#fixBtn').onclick=fixNow;
$('#autoBtn').onclick=autoSync;
$('#clearT').onclick=()=>{if(syncing)stopSync();lines.forEach(l=>{l.start=null;l.end=null;l.lock=false;delete l.wo});refresh();$('#autoInfo').textContent='';say('Timings cleared.')};

/* ---------- stage drawing ---------- */
const fitCache=new Map();
/* The opening card: the song's name huge, the performer under it, until shortly before the first line. */
function songParts(title){
  if(pickedSong&&pickedSong.trackName&&title.includes(pickedSong.trackName))return {song:pickedSong.trackName,by:pickedSong.artistName||''};
  const m=title.split(/\s+[–—-]\s+/);
  return m.length>1?{by:m[0].trim(),song:m.slice(1).join(' – ').trim()}:{song:title,by:''};
}
function titleCard(title,t,first){
  // fully shown until 3 s before the first line, gone 2 s before it; with a short intro, only before you press Play
  let a=1;if(first!=null&&(!au.paused||t>0.05||recording)){a=first>=3?Math.max(0,Math.min(1,first-2-t)):(t<0.05?1:0)}
  if(a<=0)return;
  const {song,by}=songParts(title);cx.save();cx.globalAlpha=a;
  const g=cx.createRadialGradient(W/2,H*.46,40,W/2,H*.46,W*.62);g.addColorStop(0,'rgba(8,4,20,.82)');g.addColorStop(1,'rgba(8,4,20,.35)');cx.fillStyle=g;cx.fillRect(0,0,W,H);
  const big=(text,max,min,y,color,glow)=>{let s=max;do{cx.font=fontStr(s);if(cx.measureText(text).width<=W*.86)break;s-=4}while(s>min);
    const lines=[text];if(cx.measureText(text).width>W*.86){const ws=text.split(' '),h=Math.ceil(ws.length/2);lines.splice(0,1,ws.slice(0,h).join(' '),ws.slice(h).join(' '))}
    cx.textBaseline='middle';const lh=s*1.02,y0=y-(lines.length-1)*lh/2;
    lines.forEach((ln,i)=>{const w=cx.measureText(ln).width,x=(W-w)/2,yy=y0+i*lh;cx.shadowColor=glow;cx.shadowBlur=s*.35;cx.fillStyle=color;cx.fillText(ln,x,yy);cx.shadowBlur=0;
      cx.lineWidth=Math.max(2,s*.035);cx.strokeStyle='rgba(0,0,0,.35)';cx.strokeText(ln,x,yy);cx.fillText(ln,x,yy)});
    return lines.length*lh};
  const songCase=look.caps==='up'?song.toUpperCase():look.caps==='first'?song.replace(/\p{L}/u,c=>c.toLocaleUpperCase()):song;
  if(by){const h=big(songCase,170,60,H*.42,'#fff',look.fill);
    const b=by.toUpperCase();cx.font=`700 ${Math.round(Math.min(64,Math.max(30,1100/Math.max(8,b.length))))}px Rubik,system-ui,sans-serif`;
    const w=cx.measureText(b).width,y=H*.42+h/2+52;cx.fillStyle=look.fill;cx.shadowColor=look.fill;cx.shadowBlur=18;cx.fillText(b,(W-w)/2,y);cx.shadowBlur=0}
  else big(songCase,170,60,H*.47,'#fff',look.fill);
  cx.restore();
}
function fit(text,size){
  // shrink to fit the width; cached because the same lines are measured every frame
  const key=fontStr(size)+'|'+text,c=fitCache.get(key);
  if(c){cx.font=fontStr(c[1]);return c}
  let s=size;do{cx.font=fontStr(s);if(cx.measureText(text).width<=W-140)break;s-=2}while(s>24);
  const r=[cx.measureText(text).width,s];if(fitCache.size>400)fitCache.clear();fitCache.set(key,r);return r;
}
function textPass(parts,x,y,s,color,clipW){
  cx.save();if(clipW!=null){cx.beginPath();cx.rect(x-20,y-s*1.2,clipW+20,s*2.4);cx.clip()}
  cx.textBaseline='middle';cx.lineJoin='round';
  for(const pt of parts){
    if(pt.h){ // quiz blank, same width as the hidden word
      const bh=s*.78,bx=pt.x+s*.06,bw=Math.max(s*.6,pt.w-s*.12);
      cx.save();cx.shadowColor='transparent';
      rrect(bx,y-bh/2,bw,bh,s*.16);cx.fillStyle=clipW==null?'rgba(8,4,18,.55)':'rgba(255,255,255,.08)';cx.fill();
      cx.lineWidth=Math.max(3,s*.05);cx.strokeStyle=color;cx.setLineDash([s*.16,s*.1]);cx.stroke();cx.setLineDash([]);
      cx.font=`700 ${Math.round(s*.5)}px system-ui,sans-serif`;cx.fillStyle=color;cx.textAlign='center';cx.fillText('?',bx+bw/2,y+s*.02);
      cx.restore();continue;
    }
    if(look.fx==='outline'){cx.lineWidth=Math.max(6,s*.13);cx.strokeStyle='rgba(12,4,24,.88)';cx.strokeText(pt.t,pt.x,y)}
    if(look.fx==='glow'){cx.shadowColor=color;cx.shadowBlur=s*.35}
    if(look.fx==='shadow'){cx.shadowColor='rgba(0,0,0,.75)';cx.shadowBlur=s*.12;cx.shadowOffsetX=s*.05;cx.shadowOffsetY=s*.08}
    cx.fillStyle=pt.ans?'#ffe45c':color;cx.fillText(pt.t,pt.x,y);if(look.fx==='glow'){cx.shadowBlur=s*.12;cx.fillText(pt.t,pt.x,y)}
    cx.shadowColor='transparent';
  }
  cx.restore();
}
/* ---------- duets: who sings each line ---------- */
function whoColor(w){return w===1?(look.fill2||'#3de0ff'):w===2?(look.fill3||'#ffd23d'):look.fill}
function whoName(w){return w===2?'Both':w===1?(look.s2||'').trim():w===0?(look.s1||'').trim():''}
function whoLabel(w){if(w==null)return '·';const n=w===2?'Both':whoName(w);return esc(n?n.slice(0,w===2?4:2):String(w+1))}
function whoStyle(w){return w==null?'':`border-color:${whoColor(w)};color:${whoColor(w)}`}
let whoBusy=false;
async function guessWho(){
  const info=t=>{$('#whoInfo').textContent=t};
  if(whoBusy)return;if(!origUrl||au===ytMedia)return info('Choose a song file first.');
  const idx=lines.map((l,i)=>i).filter(i=>lines[i].start!=null);if(idx.length<4)return info('Time the lyrics first.');
  whoBusy=true;$('#guessWho').disabled=true;
  try{
    if(!stems){info('Separating the vocals first (about a minute)…');const ok=await runSeparation();if(!ok)throw new Error('the vocals could not be separated')}
    // voice fingerprints from the speaker-recognition model; if it can't run, the simpler pitch-and-colour guess is used
    const segs=idx.map(i=>[lines[i].start,Math.min(endOf(i),lines[i].start+12)]);
    let prints=null;
    try{
      await sendSpkFiles(info);
      const a16=await downmix16k();
      prints=await asrCall({type:'spk',audio:a16,segs},[a16.buffer],d=>info('Listening to the voices… '+Math.round(d.p*100)+'%'),(p,t)=>info(t));
    }catch(e){console.warn('voice model:',e);prints=null}
    info('Comparing the voices…');
    const L=stems.voc[0],R=stems.voc[1],x=new Float32Array(L.length);for(let i=0;i<x.length;i++)x[i]=(L[i]+R[i])*0.5;
    const seeds=idx.map(i=>!lines[i].whoG&&(lines[i].who===0||lines[i].who===1)?lines[i].who:null);
    const url0=origUrl,r=await new Promise((ok,no)=>{const wk=new Worker(window.KM_SEP_URL||'sep.js');
      wk.onmessage=e=>{if(e.data.type==='voices'){wk.terminate();ok(e.data)}else if(e.data.type==='error'){wk.terminate();no(new Error(e.data.text))}};
      wk.onerror=ev=>{ev.preventDefault&&ev.preventDefault();wk.terminate();no(new Error('worker blocked'))};
      wk.postMessage({type:'voices',x,segs,seeds,prints},[x.buffer])});
    if(origUrl!==url0)return;
    if(!r.guess)return info('Not enough clear singing to tell the voices apart.');
    let n=[0,0];idx.forEach((i,k)=>{const w=r.guess.who[k],l=lines[i];if(l.who!=null&&!l.whoG){if(l.who<2)n[l.who]++;return}if(w==null)return;l.who=w;l.whoG=true;n[w]++});
    refresh();info(`Done: ${n[0]} lines for ${whoName(0)||'singer 1'}, ${n[1]} for ${whoName(1)||'singer 2'}. Check a few and fix any that are wrong with the singer button.`+(r.prints?'':' (The voice model could not run here, so this used the simpler pitch-and-colour guess.)'));
  }catch(e){info('Could not tell the voices apart: '+(e.message||e))}
  finally{whoBusy=false;$('#guessWho').disabled=false}
}
$('#guessWho').addEventListener('click',guessWho);
$('#clearWho').addEventListener('click',()=>{lines.forEach(l=>delete l.who);refresh();$('#whoInfo').textContent='Singer marks cleared.'});
function updateWhoButtons(){document.querySelectorAll('#list .li button.who').forEach(b=>{const l=lines[+b.closest('.li').dataset.i];if(!l)return;b.innerHTML=whoLabel(l.who);b.style.cssText=whoStyle(l.who)})} // in place, so a click that blurs a name box still lands
['#s1Name','#s2Name','#cFill','#cFill2','#cFill3'].forEach(s=>$(s).addEventListener('input',updateWhoButtons));
$('#showNames').addEventListener('change',e=>{look.names=e.target.checked;save()});
const logoImg=new Image();{const el=document.querySelector('svg.logo');if(el)logoImg.src='data:image/svg+xml,'+encodeURIComponent(el.outerHTML.replace(' class="logo" aria-hidden="true"',''))}
const full0=sg=>sg.map(x=>x.t).join('');
function lyricLine(raw,y,size,p,dim,reveal,alpha=1,who){
  const cap=t=>look.caps==='up'?t.toLocaleUpperCase():t;
  const sg=segs(raw).map(x=>({t:cap(x.t),h:x.h&&!reveal,ans:x.h&&reveal}));
  // English lyrics typed in small letters: "i" on its own is "I" (only when the line looks English: in other languages "i" is often a word)
  if(look.caps==='first'&&/\b(you|the|my|and|it's|i'm|don't|can't|i'll|i've|your|what|when|know|never|love|how|could|would|want|feel)\b/i.test(full0(sg)))sg.forEach(p=>{p.t=p.t.replace(/(^|[^\p{L}'’])i(?=$|[^\p{L}'’]|['’](?:m|ll|ve|d)\b)/gu,'$1I')});
  if(look.caps==='first'){for(const p of sg){const m=/\p{L}/u.exec(p.t);if(m){p.t=p.t.slice(0,m.index)+p.t[m.index].toLocaleUpperCase()+p.t.slice(m.index+1);break}}}
  const full=sg.map(x=>x.t).join('');
  const [w,s]=fit(full,size),x=(W-w)/2;cx.font=fontStr(s);
  let pre='';const parts=sg.map(pt=>{const px=x+cx.measureText(pre).width;pre+=pt.t;return Object.assign(pt,{x:px,w:cx.measureText(pt.t).width})});
  cx.globalAlpha=alpha;if(look.fx==='box'&&!dim){cx.fillStyle='rgba(8,4,18,.62)';rrect(x-s*.4,y-s*.75,w+s*.8,s*1.5,s*.3);cx.fill()}
  cx.globalAlpha=(dim?.6:1)*alpha;textPass(parts,x,y,s,who!=null&&!dim&&look.style==='lyrics'?whoColor(who):look.ink,null);cx.globalAlpha=alpha;
  if(p&&typeof p==='object')p=sweep(p,full,w);
  if(p>0)textPass(parts,x,y,s,whoColor(who),w*p);
  if(who!=null&&!dim&&look.names!==false){const nm=whoName(who);if(nm){cx.save();cx.font=`700 ${Math.round(s*.42)}px Rubik,system-ui,sans-serif`;cx.textBaseline='middle';const tw=cx.measureText(nm).width,px=(W-tw)/2,py=y-s*1.02;
    cx.fillStyle='rgba(8,4,18,.55)';rrect(px-s*.25,py-s*.3,tw+s*.5,s*.6,s*.3);cx.fill();cx.fillStyle=whoColor(who);cx.fillText(nm,px,py);cx.restore()}}
  cx.globalAlpha=1;
}
/* ---------- beats (found in the background after a song loads) ---------- */
let beatInfo=null;
let beatJob=0;
async function findBeats(){ // quiet background job: a few seconds after the song is chosen
  const my=++beatJob,url0=origUrl;beatInfo=null;
  try{
    const [L,R]=await decode44k();if(my!==beatJob||origUrl!==url0)return;
    let pack=null;
    if(!window.KM_ONLINE){const z=await unzipEntries(await pageFetch(HOST.beat));const sw=await getSepWasm();pack={wasm:sw.buffer.slice(0),beatModel:z['beat_this_small0.onnx'],beatMel:z['mel-filterbank.bin']}}
    const r=await new Promise((ok,no)=>{const wk=new Worker(window.KM_SEP_URL||'sep.js');
      wk.onmessage=e=>{const d=e.data;if(d.type==='beats'){wk.terminate();ok(d)}else if(d.type==='error'){wk.terminate();no(new Error(d.text))}};
      wk.onerror=ev=>{ev.preventDefault&&ev.preventDefault();wk.terminate();no(new Error('beat worker blocked'))};
      wk.postMessage({type:'beats',base:new URL('./',location.href).href,L,R,pack},[L.buffer,R.buffer])});
    if(my!==beatJob||origUrl!==url0)return;
    if(r.beats.length>8){beatInfo={beats:r.beats,downbeats:r.downbeats};
      const ib=r.beats.slice(1).map((b,i)=>b-r.beats[i]).sort((a,b)=>a-b),bpm=Math.round(60/ib[ib.length>>1]);
      $('#beatInfo').textContent='Found the beat: about '+bpm+' BPM.'}
  }catch(e){console.warn('beats',e)}
}
function lastBeatBefore(list,t){let lo=0,hi=list.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(list[m]<=t){r=m;lo=m+1}else hi=m-1}return r}
function beatPulse(t){ // 1 right on a beat, fading over a quarter of a second; downbeats count double
  if(!beatInfo||!beatInfo.beats.length||look.beat===false||au.paused&&!recording)return 0;
  const i=lastBeatBefore(beatInfo.beats,t);if(i<0)return 0;
  const b=beatInfo.beats[i],d=t-b,isDown=beatInfo.downbeats.some(x=>Math.abs(x-b)<0.03);
  return Math.exp(-d*9)*(isDown?1:0.55);
}
function countdownDots(t,to,y){ // the last four beats before the next line, lighting up one by one
  if(!beatInfo||!beatInfo.beats.length)return false;
  const i=lastBeatBefore(beatInfo.beats,to-0.08);if(i<3)return false;
  const four=beatInfo.beats.slice(i-3,i+1);if(t<four[0]-0.05||to-four[0]>6)return false;
  const r=16,gap=58,x0=W/2-gap*1.5;
  cx.save();
  four.forEach((b,k)=>{const lit=t>=b,since=t-b,grow=lit?1+0.35*Math.exp(-since*8):1;
    cx.beginPath();cx.arc(x0+k*gap,y,r*grow,0,Math.PI*2);cx.fillStyle=lit?look.fill:'rgba(255,255,255,.22)';cx.fill()});
  cx.restore();return true;
}
function breakCountdown(t,from,to,y){
  // during an intro or instrumental break: a bar that fills up to the next line, and how long is left
  const wait=to-t,total=to-from;
  if(total>=3.5&&wait<=3.2&&countdownDots(t,to,y))return; // the count-in also comes before shorter breaks
  if(total<6||wait<=3)return;
  if(countdownDots(t,to,y))return; // with the beat known: count in like a band does
  const p=Math.max(0,Math.min(1,(t-from)/total)),bw=Math.min(560,W*.5),x=(W-bw)/2;
  cx.save();cx.textBaseline='middle';cx.font='600 26px Rubik,system-ui,sans-serif';cx.fillStyle='rgba(255,255,255,.85)';
  const s=(from===0&&t<to?'First line in ':'Next line in ')+Math.ceil(wait)+' s';cx.fillText(s,(W-cx.measureText(s).width)/2,y-26);
  cx.fillStyle='rgba(255,255,255,.18)';rrect(x,y,bw,12,6);cx.fill();cx.fillStyle=look.fill;rrect(x,y,Math.max(12,bw*p),12,6);cx.fill();cx.restore();
}
function sweep({l,t,e},full,w){
  // how much of the line is sung: word by word when the alignment gave word times, otherwise evenly over the line
  const words=[...full.matchAll(/\S+/g)],wo=l.wo;
  if(!wo||wo.length!==words.length)return Math.min(1,(t-l.start)/(e-l.start));
  let k=-1;for(let j=0;j<wo.length;j++){if(l.start+wo[j]<=t)k=j;else break}
  if(k<0)return 0;
  const ws=l.start+wo[k],nx=k+1<wo.length?l.start+wo[k+1]:e,m=words[k],dur=Math.max(0.05,Math.min(nx-ws-0.05,2.5)),fr=Math.min(1,(t-ws)/dur); // a held note fills for as long as it's held, up to the next word
  const x0=cx.measureText(full.slice(0,m.index)).width,x1=cx.measureText(full.slice(0,m.index+m[0].length)).width;
  return Math.min(1,(x0+(x1-x0)*fr)/w);
}
function answerBanner(t,Y,small){
  if(look.reveal==='never')return;
  const tl=getTL();let best=-1;for(let k=posAt(t),n=0;k>=0&&n<8;k--,n++){const i=tl.idx[k];if(!tl.hid[i])continue;const e=endOf(i);if(t>=e&&t-e<4&&(best<0||e>endOf(best)))best=i}
  if(best<0)return;
  const y=H*Y,a=Math.min(1,(4-(t-endOf(best)))/0.5);
  cx.globalAlpha=Math.max(0,a);
  cx.font='700 22px Rubik,system-ui,sans-serif';cx.textBaseline='middle';cx.fillStyle='#ffe45c';const lab='ANSWER';cx.fillText(lab,(W-cx.measureText(lab).width)/2,y-small*.85);
  lyricLine(lines[best].text,y,small,0,false,true,Math.max(0,a));cx.globalAlpha=1;
}
const ui={clock:'',seek:-1,rec:-1,clockEl:$('#clock'),seekEl:$('#seek'),fixBox:$('#fixBox'),title:$('#title')};
let beatLock=false,animOff=0;
function draw(now){
  const dt=Math.min(.1,(now-lastNow)/1000);lastNow=now;
  const t=au.currentTime||0,lv=level(),a0=animT;
  if(beatsOn()){const bc=beatClock(t)*.5*look.speed/100; // half a second per beat: the usual speed at 120 BPM
    if(!beatLock){animOff=animT-bc;beatLock=true}animT=animOff+bc}
  else{beatLock=false;animT+=dt*look.speed/100}
  (BG[look.bg]||BG.spot)(animT,lv,Math.max(0,Math.min(.1,animT-a0)));
  if(look.dim>0){cx.fillStyle=`rgba(10,5,22,${look.dim/100})`;cx.fillRect(0,0,W,H)}
  const bp=beatPulse(t);
  if(bp>0.01){const g=cx.createRadialGradient(W/2,H/2,0,W/2,H/2,W*.75);g.addColorStop(0,look.fill+'00');g.addColorStop(1,look.fill+Math.round(Math.min(1,bp)*70).toString(16).padStart(2,'0'));cx.fillStyle=g;cx.fillRect(0,0,W,H)}
  const Y={mid:[.46,.63,.2],low:[.72,.86,.2],top:[.2,.34,.8]}[look.pos],size=look.size,small=Math.round(size*.64);
  const title=ui.title.value.trim();
  const tl=getTL(),firstStart=tl.starts.length?tl.starts[0]:null;
  if(title&&look.card===false&&(!au.src||firstStart==null||t<firstStart-0.5)){const [w]=fit(title,Math.round(size*.7));cx.textBaseline='middle';cx.fillStyle=look.fill;cx.fillText(title,(W-w)/2,H*Y[2])}
  const pos=posAt(t),cur=pos>=0?tl.idx[pos]:-1;
  const active=cur>=0&&t<endOf(cur)?cur:-1,nxt=pos+1<tl.idx.length?[lines[tl.idx[pos+1]],tl.idx[pos+1]]:undefined;
  if(!tl.idx.length){
    const lg=H*.24;if(logoImg.complete&&logoImg.naturalWidth)cx.drawImage(logoImg,(W-lg)/2,H*.5-lg*.85,lg,lg);
    cx.font='600 34px "Baloo 2",system-ui';cx.textBaseline='middle';cx.fillStyle='rgba(255,255,255,.8)';
    const m=!au.src?'Type a song name to start':'Press “Get lyrics & timing”';
    cx.fillText(m,(W-cx.measureText(m).width)/2,H*.5+lg*.45);
  }else if(look.style==='lyrics'){
    if(active>=0){const l=lines[active],e=endOf(active),k=Math.min(1,(t-l.start)/0.35),o=Math.max(0,Math.min(1,(e-t)/0.3)),ease=1-(1-k)*(1-k);
      lyricLine(l.text,H*Y[0]+(1-ease)*26,size,0,false,false,Math.min(ease,o),l.who)}
  }else if(active>=0){
    const l=lines[active],e=endOf(active);lyricLine(l.text,H*Y[0],size,{l,t,e},false,undefined,1,l.who);
    if(nxt)lyricLine(nxt[0].text,H*Y[1],small,0,true);
  }else if(nxt){
    const wait=nxt[0].start-t;lyricLine(nxt[0].text,H*Y[0],size,0,true);
    const n2=pos+2<tl.idx.length?tl.idx[pos+2]:-1;if(n2>=0)lyricLine(lines[n2].text,H*Y[1],small,0,true);
    if(wait<=3.2&&wait>0){const n=Math.ceil(wait),cy=H*Y[0]-size*1.05;for(let k=0;k<3;k++){cx.beginPath();cx.arc(W/2-40+k*40,cy,11,0,7);cx.fillStyle=k<n?look.fill:'rgba(255,255,255,.25)';cx.fill()}}
  }
  if(active<0&&nxt)breakCountdown(t,cur>=0?endOf(cur):0,nxt[0].start,H*Y[0]-size*(look.style==='lyrics'?0:1.25));
  if(!ui.fixBox.hidden&&!au.paused&&!recording){const ft=fixTarget(t);if(ft>=0){const s='F fixes line '+(ft+1)+': '+plain(lines[ft].text);cx.font='500 20px Rubik,system-ui,sans-serif';cx.textBaseline='middle';const tw=Math.min(W-60,cx.measureText(s).width+28);cx.fillStyle='rgba(10,5,22,.6)';rrect(24,22,tw,38,10);cx.fill();cx.fillStyle='#ffe45c';cx.save();cx.beginPath();cx.rect(24,22,tw-14,38);cx.clip();cx.fillText(s,38,41);cx.restore()}}
  if(busyMsg){cx.fillStyle='rgba(10,5,22,.72)';cx.fillRect(0,H-96,W,90);cx.font='600 26px Rubik,system-ui,sans-serif';cx.textBaseline='middle';cx.fillStyle='#fff';cx.fillText(busyMsg.text,48,H-66);cx.fillStyle='rgba(255,255,255,.18)';cx.fillRect(48,H-36,W-96,10);cx.fillStyle=look.fill;cx.fillRect(48,H-36,(W-96)*busyMsg.p,10)}
  answerBanner(t,{mid:.84,low:.24,top:.6}[look.pos],small);
  if(look.card!==false&&title&&tl.idx.length)titleCard(title,t,firstStart);
  drawPitch(t);
  if(isFinite(au.duration)&&au.duration>0){cx.fillStyle='rgba(255,255,255,.14)';cx.fillRect(0,H-6,W,6);cx.fillStyle=look.fill;cx.fillRect(0,H-6,W*t/au.duration,6)}
  if(active!==lastActive){lastActive=active;document.querySelectorAll('.li.on').forEach(x=>x.classList.remove('on'));const r=document.querySelector(`.li[data-i="${active}"]`);if(r)r.classList.add('on')}
  const clk=isFinite(au.duration)?fmtS(t)+' / '+fmtS(au.duration):fmtS(t);
  if(clk!==ui.clock){ui.clock=clk;ui.clockEl.textContent=clk}
  if(isFinite(au.duration)&&document.activeElement!==ui.seekEl){const v=Math.round(1000*t/au.duration);if(v!==ui.seek){ui.seek=v;ui.seekEl.value=v}}
  if(recording){const w=Math.round(100*t/(au.duration||1));if(w!==ui.rec){ui.rec=w;$('#recBar i').style.width=w+'%'}}
}
/* ---------- the singer's melody as a pitch line, and an optional microphone score ---------- */
let pitchNotes=null,pitchRange=null,pitchBusy=false,mic=null,score={hit:0,all:0,lastT:-1};
const toMidi=f=>69+12*Math.log2(f/440);
function notesFromF0(f0,hop){ // steady stretches of pitch become notes (at least 0.1 s, on whole semitones)
  const m=Array.from(f0,f=>f>0?toMidi(f):null),notes=[];let st=-1,acc=[];
  const close=e=>{if(st>=0&&acc.length*hop>=0.1){const s=acc.slice().sort((a,b)=>a-b),md=Math.round(s[s.length>>1]);const prev=notes[notes.length-1];
      if(prev&&prev.midi===md&&st*hop-prev.t1<0.06)prev.t1=e*hop;else notes.push({t0:st*hop,t1:e*hop,midi:md})}st=-1;acc=[]};
  for(let i=0;i<m.length;i++){const v=m[i];
    if(v==null){close(i);continue}
    if(st<0){st=i;acc=[v];continue}
    const s=acc.slice(-6).sort((a,b)=>a-b),md=s[s.length>>1];
    if(Math.abs(v-md)>0.7){close(i);st=i;acc=[v]}else acc.push(v)}
  close(m.length);return notes;
}
async function computePitch(){
  if(pitchBusy||pitchNotes||au===ytMedia||!origUrl)return;
  pitchBusy=true;
  try{
    if(!stems){$('#pitchInfo').textContent='Separating the vocals first (about a minute)…';const ok=await runSeparation();if(!ok)throw new Error('the vocals could not be separated')}
    $('#pitchInfo').textContent='Finding the melody…';
    const L=stems.voc[0],R=stems.voc[1],x=new Float32Array(L.length);for(let i=0;i<x.length;i++)x[i]=(L[i]+R[i])*0.5;
    const url0=origUrl,r=await new Promise((ok,no)=>{const wk=new Worker(window.KM_SEP_URL||'sep.js');
      wk.onmessage=e=>{if(e.data.type==='pitch'){wk.terminate();ok(e.data)}else if(e.data.type==='error'){wk.terminate();no(new Error(e.data.text))}};
      wk.onerror=ev=>{ev.preventDefault&&ev.preventDefault();wk.terminate();no(new Error('pitch worker blocked'))};
      wk.postMessage({type:'pitch',x},[x.buffer])});
    if(origUrl!==url0)return;
    pitchNotes=notesFromF0(r.f0,r.hop);
    const ms=pitchNotes.map(n=>n.midi).sort((a,b)=>a-b);
    pitchRange=ms.length?[ms[Math.floor(ms.length*0.03)]-2,ms[Math.floor(ms.length*0.97)]+2]:null;
    $('#pitchInfo').textContent=pitchNotes.length?'Melody found: '+pitchNotes.length+' notes.':'No clear melody found in this song.';
  }catch(e){$('#pitchInfo').textContent='Could not find the melody: '+(e.message||e)}
  finally{pitchBusy=false}
}
function micPitch(){ // the pitch you're singing now, from the microphone (YIN on one short window)
  if(!mic)return null;
  const b=mic.buf;mic.an.getFloatTimeDomainData(b);
  let e=0;for(let i=0;i<b.length;i++)e+=b[i]*b[i];if(Math.sqrt(e/b.length)<0.01)return null;
  const sr=mic.ac.sampleRate,W=1024,tmin=Math.floor(sr/1000),tmax=Math.min(b.length-W-1,Math.ceil(sr/70)),d=mic.d;let run=0,best=-1;
  for(let tau=1;tau<=tmax;tau++){let s=0;for(let i=0;i<W;i++){const df=b[i]-b[i+tau];s+=df*df}run+=s;d[tau]=run>0?s*tau/run:1}
  for(let tau=tmin;tau<tmax;tau++)if(d[tau]<0.12){while(tau+1<tmax&&d[tau+1]<d[tau])tau++;best=tau;break}
  return best>0?toMidi(sr/best):null;
}
async function toggleMic(){
  if(mic){mic.stream.getTracks().forEach(t=>t.stop());mic.ac.close();mic=null;$('#micBtn').textContent='Sing along and score (microphone)';return}
  if(!pitchNotes){await computePitch();if(!pitchNotes)return}
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    const mac=new (window.AudioContext||window.webkitAudioContext)(),an2=mac.createAnalyser();an2.fftSize=4096;mac.createMediaStreamSource(stream).connect(an2);
    mic={stream,ac:mac,an:an2,buf:new Float32Array(an2.fftSize),d:new Float32Array(2048),trail:[]};score={hit:0,all:0,lastT:-1};
    $('#micBtn').textContent='Stop the microphone';look.pitch=true;$('#pitchLine').checked=true;save();
    say('Microphone on. Headphones help: otherwise the microphone also hears the song.');
  }catch(e){say('The microphone could not start ('+(e.message||e)+'). Allow it in the browser to sing along.')}
}
function drawPitch(t){
  if(!look.pitch||!pitchNotes||!pitchRange)return;
  const top={mid:H*0.72,low:H*0.06,top:H*0.5}[look.pos]||H*0.72,h=H*0.17,x0=W*0.2,pps=W/6,[lo,hi]=pitchRange,yOf=m=>top+h-(m-lo)/(hi-lo)*h;
  cx.save();cx.fillStyle='rgba(10,5,22,.35)';rrect(24,top-10,W-48,h+20,14);cx.fill();
  cx.beginPath();cx.rect(24,top-10,W-48,h+20);cx.clip();
  const from=t-x0/pps,to=t+(W-x0)/pps;
  for(const n of pitchNotes){if(n.t1<from||n.t0>to)continue;
    const xa=x0+(n.t0-t)*pps,xb=x0+(n.t1-t)*pps,y=yOf(n.midi);
    cx.fillStyle=n.t1<t?look.fill:n.t0<=t?'#ffffff':'rgba(255,255,255,.35)';rrect(xa,y-6,Math.max(6,xb-xa),12,6);cx.fill()}
  cx.fillStyle='rgba(255,255,255,.7)';cx.fillRect(x0-1,top-10,2,h+20);
  // your voice
  if(mic){
    const target=pitchNotes.find(n=>n.t0<=t&&t<n.t1),p=micPitch();
    if(!au.paused&&t>score.lastT){
      if(target){score.all++;if(p!=null){const d=((p-target.midi)%12+18)%12-6;if(Math.abs(d)<=1)score.hit++}} // an octave up or down still counts
      score.lastT=t}
    if(p!=null){let y=p;if(target){while(y-target.midi>6)y-=12;while(target.midi-y>6)y+=12}mic.trail.push({t,m:y})}
    mic.trail=mic.trail.filter(q=>t-q.t<2&&q.t<=t);
    cx.fillStyle='#3de0ff';for(const q of mic.trail){cx.beginPath();cx.arc(x0+(q.t-t)*pps,yOf(Math.max(lo,Math.min(hi,q.m))),4,0,Math.PI*2);cx.fill()}
    cx.restore();cx.save();
    const sc=score.all?Math.round(100*score.hit/score.all):0,lab='Score '+sc+'%';cx.font='700 30px Rubik,system-ui,sans-serif';cx.textBaseline='middle';
    cx.fillStyle='#fff';cx.fillText(lab,W-48-cx.measureText(lab).width,top-30);
  }
  cx.restore();
}
let drawErr=false;
function loop(now){try{draw(now)}catch(e){if(!drawErr){drawErr=true;console.error('Stage drawing failed:',e)}}requestAnimationFrame(loop)}

/* ---------- export ---------- */
function pickMime(){const c=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];return c.find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||''}
async function record(){
  if(au===ytMedia)return say('A YouTube video can only be sung along to live; recording needs your own audio file.','#msg2');
  if(!au.src)return say('Choose a song first.','#msg2');
  if(!lines.some(l=>l.start!=null))return say('Sync the lyrics first.','#msg2');
  if(!window.MediaRecorder||!cv.captureStream)return say('This browser cannot record video. Try Chrome, Edge or Firefox.','#msg2');
  if(syncing)stopSync();
  ensureGraph();if(!ac)return say('Could not capture the audio in this browser.','#msg2');
  await ac.resume();
  const mime=pickMime();videoExt=mime.includes('mp4')?'mp4':'webm';
  const stream=new MediaStream([...cv.captureStream(30).getVideoTracks(),...dest.stream.getAudioTracks()]);
  const chunks=[],rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:6e6}:{});
  recording=rec;let cancelled=false;
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  rec.onstop=()=>{
    recording=null;$('#rec').disabled=false;$('#cancelRec').hidden=true;$('#recBar').hidden=true;au.pause();
    if(cancelled)return say('Recording cancelled.','#msg2');
    videoBlob=new Blob(chunks,{type:mime||'video/webm'});
    $('#result').innerHTML=`<video controls src="${URL.createObjectURL(videoBlob)}"></video><div class="row"><button id="saveVid" class="go">Save video (.${videoExt})</button><span class="small">${(videoBlob.size/1048576).toFixed(1)} MB</span></div>`;
    $('#saveVid').onclick=()=>saveBlob(videoBlob,(($('#title').value.trim()||'karaoke').replace(/[\\/:*?"<>|]+/g,'').slice(0,80)||'karaoke')+' (karaoke).'+videoExt,'#msg2');
    say('Video ready.','#msg2');
  };
  $('#cancelRec').onclick=()=>{cancelled=true;rec.stop()};
  au.onended=()=>{if(rec.state==='recording')rec.stop()};
  $('#rec').disabled=true;$('#cancelRec').hidden=false;$('#recBar').hidden=false;
  au.currentTime=0;await new Promise(r=>setTimeout(r,150));
  rec.start(1000);try{await au.play()}catch(e){rec.stop()}
  say('Recording… keep this tab open and visible.','#msg2');
}
$('#rec').onclick=record;
$('#copyLrc').onclick=async()=>{
  if(!lines.some(l=>l.start!=null))return say('Nothing synced yet.','#msg2');
  const out=[],t=$('#title').value.trim();if(t)out.push('[ti:'+t+']');
  lines.forEach(l=>{if(l.start==null)return;const ws=l.text.split(/\s+/).filter(Boolean);
    // word timing goes out as enhanced LRC (<mm:ss.xx> before each word) when the line has it
    const body=l.wo&&l.wo.length===ws.length?ws.map((w,k)=>'<'+lrcT(l.start+l.wo[k])+'> '+w).join(' '):l.text;
    out.push('['+lrcT(l.start)+']'+body);if(l.end!=null)out.push('['+lrcT(l.end)+']')});
  try{await navigator.clipboard.writeText(out.join('\n'));say('Timings copied. Paste them into the Lyrics box later to restore this sync.','#msg2')}catch(e){say('Copy was blocked by the browser.','#msg2')}
};

load();renderLook();refresh();setVol(look.vol??1);noteLookup();setTimeout(noteLookup,1500);
try{document.fonts.load(fontStr(60))}catch(e){}
requestAnimationFrame(loop);
}
