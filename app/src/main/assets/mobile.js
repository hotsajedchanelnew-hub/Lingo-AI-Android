/* Mobile adapter. No OAuth tokens, cookies or native translation bridge exposed. */
(() => {
 if (window.top !== window || window.LingoMobile) return;
 const host=location.hostname;
 const platform=host.endsWith('youtube.com')?'youtube':host==='www.coursera.org'?'coursera':host==='www.udemy.com'?'udemy':'';
 if (!platform) return;
 const english=t=>/^en(?:[-_]|$)/i.test(t.language||t.srclang||t.getAttribute?.('srclang')||'') || /^English\b/i.test(t.label||'');
 const video=()=>Array.from(document.querySelectorAll('video')).filter(v=>v.isConnected&&v.getBoundingClientRect().width>100).sort((a,b)=>b.getBoundingClientRect().width*b.getBoundingClientRect().height-a.getBoundingClientRect().width*a.getBoundingClientRect().height)[0];
 function key(v=video()) {
  if(!v) return '';
  if(platform==='youtube') return YouTubeCaptions.assetId(v)?'youtube:'+YouTubeCaptions.assetId(v):'';
  if(platform==='udemy') {const m=location.pathname.match(/\/learn\/lecture\/(\d+)/);return m?'udemy:'+m[1]+':'+(UdemyCaptions.assetId(v)||''):'';}
  return location.pathname.includes('/lecture/')?'coursera:'+location.pathname:'';
 }
 async function file(raw,check) {
  const u=new URL(raw,location.href); if(!check(u)||u.username||u.password)throw Error('رابط النص غير مدعوم');
  const r=await fetch(u.href,{credentials:u.origin===location.origin?'same-origin':'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('تعذر قراءة النص: '+r.status);
  const t=await r.text();if(t.length>4000000)throw Error('ملف النص كبير');return t;
 }
 async function coursera(v) {
  for(const t of Array.from(v.textTracks||[])) if(english(t)&&t.cues?.length) return Array.from(t.cues,c=>({start:c.startTime,end:c.endTime,text:c.getCueAsHTML?.().textContent||c.text||''}));
  const t=Array.from(v.querySelectorAll('track[src]')).find(english);if(!t)throw Error('اختر الإنجليزية من إعدادات الترجمة في كورسيرا');
  return LingoCore.parse(await file(t.src,u=>u.origin===location.origin&&u.pathname.startsWith('/api/subtitleAssetProxy.v1/')));
 }
 function normalize(cues){return cues.filter(c=>Number.isFinite(c.start)&&c.start>=0&&Number.isFinite(c.end)&&c.end>c.start&&typeof c.text==='string'&&c.text.trim()).sort((a,b)=>a.start-b.start).map((c,id)=>({id,start:c.start,end:c.end,text:c.text.trim()}));}
 let result=null, run=0, rendered=null, dual=true, overlay;
 async function begin() {
  const epoch=++run; result=null;const v=video(),id=key(v); if(!id){result={error:'افتح محاضرة أو فيديو أولًا، وانتظر انتهاء الإعلان'};return;}
  try {
   const raw=platform==='youtube'?await YouTubeCaptions.read(v):platform==='udemy'?await UdemyCaptions.read(v,async(type,p)=>{if(type!=='captionFile')throw Error('طلب غير مدعوم');return {text:await file(p.url,u=>u.origin==='https://vtt-c.udemycdn.com'&&/^\/\d+\/en(?:[-_][a-z0-9]+)*\/[^/]+\.vtt$/i.test(u.pathname))};}):await coursera(v);
   if(epoch!==run)return;if(key()!==id)throw Error('تغير الفيديو أثناء قراءة النص');
   const cues=normalize(raw);if(!cues.length)throw Error('لا يوجد نص إنجليزي موقّت'); if(cues.length>20000)throw Error('النص طويل جدًا'); result={key:id,cues};
  }catch(e){if(epoch===run)result={error:String(e.message||e)};}
 }
 function show(data){if(data.key===key())rendered=data;}
 function draw(){const v=video();if(!rendered||rendered.key!==key(v)||!v){if(overlay)overlay.hidden=true;return;}
  const a=LingoCore.active(rendered.cues,v.currentTime); const ar=a.map(c=>c.ar||'').filter(Boolean).join('\n'); const en=dual?a.map(c=>c.text).join('\n'):'';
  if(!overlay){overlay=document.createElement('div');overlay.dir='auto';overlay.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;text-align:center;color:white;font:bold 16px/1.5 sans-serif;white-space:pre-line;text-shadow:0 1px 3px #000,0 0 5px #000;background:#000b;border-radius:6px;padding:4px;box-sizing:border-box';}
  const target=document.fullscreenElement?.tagName!=='VIDEO'&&document.fullscreenElement||document.body;if(target&&overlay.parentNode!==target)target.append(overlay);
  const rect=v.getBoundingClientRect();overlay.style.left=rect.left+5+'px';overlay.style.width=Math.max(0,rect.width-10)+'px';overlay.style.top=Math.max(rect.top,rect.bottom-95)+'px';overlay.hidden=!ar&&!en||rect.bottom<0||rect.top>innerHeight;
  const text=[ar,en].filter(Boolean).join('\n');if(overlay.textContent!==text)overlay.textContent=text;
 }
 setInterval(draw,150);
 window.LingoMobile={begin,result:()=>result,key,show,dual:b=>dual=!!b,clear:()=>{rendered=null;result=null;run++;},normalize};
})();
