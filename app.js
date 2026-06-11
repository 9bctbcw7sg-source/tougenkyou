const canvas = document.getElementById('paintCanvas');
const fx = document.getElementById('fxCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: false });
const fctx = fx.getContext('2d');
const stage = document.getElementById('stage');
const dragon = document.getElementById('dragon');
const colors = [
  ['墨','#151515'], ['薄墨','#8d8d86'], ['藍','#1d6698'], ['青緑','#24a7a0'], ['若草','#63b96b'],
  ['山吹','#e7bd43'], ['橙','#ed9141'], ['桃','#e67c9a'], ['紫','#9158ad'], ['虹','rainbow']
];
let state = { color:'#151515', brush:'ink', water:62, bleed:74, density:72, paper:45, auto:true, theme:'tougen' };
let strokes = [], currentStroke = null, painting = false;
let particles = [];
let paperDots = [];
function rebuildPaperDots(){
  const w = stage.clientWidth || 900, h = stage.clientHeight || 560;
  paperDots = Array.from({length:260},()=>({x:Math.random()*w,y:Math.random()*h,s:Math.random()*1.4+.35,a:Math.random()*.18+.03}));
}
let dragonDrag = false, dragonMoved = false, dragonPos = {x:50,y:53}, dragOffset = {x:0,y:0};

function resize(){
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // Safari/iOSとGPUにやさしく
  [canvas, fx].forEach(c=>{ c.width = Math.floor(rect.width*dpr); c.height = Math.floor(rect.height*dpr); c.style.width = rect.width+'px'; c.style.height = rect.height+'px'; });
  ctx.setTransform(dpr,0,0,dpr,0,0); fctx.setTransform(dpr,0,0,dpr,0,0);
  rebuildPaperDots();
  redraw();
}
window.addEventListener('resize', resize);

function initPalette(){
  const pal = document.getElementById('palette');
  colors.forEach(([name, val],i)=>{
    const b=document.createElement('button'); b.className='swatch'+(i===0?' active':''); b.title=name; b.dataset.color=val;
    b.style.background = val==='rainbow' ? 'conic-gradient(#f55,#fc3,#5c6,#29d,#95d,#f55)' : val;
    b.addEventListener('click',()=>{ document.querySelectorAll('.swatch').forEach(x=>x.classList.remove('active')); b.classList.add('active'); state.color=val; });
    pal.appendChild(b);
  });
}
initPalette();

['water','bleed','density','paper'].forEach(id=>{
  const el=document.getElementById(id), out=document.getElementById(id+'Out');
  el.addEventListener('input',()=>{ state[id]=+el.value; out.value=el.value; redraw(); });
});

document.getElementById('brushes').addEventListener('click', e=>{ const b=e.target.closest('.brush'); if(!b)return; document.querySelectorAll('.brush').forEach(x=>x.classList.remove('active')); b.classList.add('active'); state.brush=b.dataset.brush; });
document.getElementById('themes').addEventListener('click', e=>{ const b=e.target.closest('.theme'); if(!b)return; document.querySelectorAll('.theme').forEach(x=>x.classList.remove('active')); b.classList.add('active'); state.theme=b.dataset.theme; seedTheme(true); });
document.getElementById('autoBtn').onclick=()=>{ state.auto=!state.auto; document.getElementById('autoBtn').classList.toggle('active',state.auto); };
document.getElementById('clearBtn').onclick=()=>{ strokes=[]; particles=[]; seedTheme(false); };
document.getElementById('washBtn').onclick=()=>wash();
document.getElementById('undoBtn').onclick=()=>{ strokes.pop(); redraw(); };
document.getElementById('centerBtn').onclick=()=>setDragon(50,53);
document.getElementById('saveBtn').onclick=savePNG;

function rand(a,b){ return a+Math.random()*(b-a); }
function colorFor(){
  if(state.color !== 'rainbow') return state.color;
  return `hsl(${Math.floor(rand(0,360))} 72% 56%)`;
}
function hexToRgba(c,a){
  if(c.startsWith('hsl')) return c.replace(')',` / ${a})`).replace('hsl(','hsl(');
  const n=parseInt(c.slice(1),16), r=n>>16&255,g=n>>8&255,b=n&255; return `rgba(${r},${g},${b},${a})`;
}
function point(e){ const r=stage.getBoundingClientRect(); const t=e.touches?e.touches[0]:e; return {x:t.clientX-r.left,y:t.clientY-r.top,p: e.pressure||.7}; }

function start(e){
  if(e.target.closest('#dragon')) return;
  e.preventDefault(); painting=true; const p=point(e); currentStroke={brush:state.brush,color:colorFor(),water:state.water,bleed:state.bleed,density:state.density,pts:[p]}; strokes.push(currentStroke); splash(p, currentStroke, 12); redraw();
}
function move(e){ if(!painting)return; e.preventDefault(); const p=point(e); const pts=currentStroke.pts; const last=pts[pts.length-1]; const dx=p.x-last.x, dy=p.y-last.y; if(dx*dx+dy*dy<10)return; pts.push(p); splash(p,currentStroke, state.brush==='spark'?4:8); redraw(); }
function end(){ painting=false; currentStroke=null; }
stage.addEventListener('pointerdown', start); stage.addEventListener('pointermove', move); window.addEventListener('pointerup', end);

function splash(p, s, n){
  for(let i=0;i<n;i++) particles.push({x:p.x+rand(-8,8),y:p.y+rand(-8,8),vx:rand(-.6,.6),vy:rand(-.5,.5),r:rand(8,34)*(s.bleed/70),life:rand(80,260),age:0,color:s.color,brush:s.brush});
}
function bg(){
  const w=stage.clientWidth,h=stage.clientHeight;
  const grd=ctx.createLinearGradient(0,0,w,h);
  const themes={tougen:['#fbf3e5','#edf7ee','#fbe4eb'],mountain:['#f6f4ea','#e8eee8','#d8e1db'],night:['#171d2d','#293a5a','#ebe5d4'],sea:['#edf7f4','#cfe7e7','#e9f0dc'],rainbow:['#fff2df','#e6f8f4','#f8e2ef']};
  const t=themes[state.theme]; grd.addColorStop(0,t[0]); grd.addColorStop(.55,t[1]); grd.addColorStop(1,t[2]); ctx.fillStyle=grd; ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#876';
  paperDots.forEach(d=>{ctx.globalAlpha=state.paper/100*d.a; ctx.fillRect(d.x,d.y,d.s,d.s)});
  ctx.globalAlpha=1;
  drawMountains(w,h);
}
function drawMountains(w,h){
  ctx.save(); ctx.globalAlpha=.22; ctx.fillStyle='#2b3934';
  for(let layer=0; layer<3; layer++){
    ctx.beginPath(); ctx.moveTo(0,h*(.58+layer*.1));
    for(let x=0;x<=w;x+=60){ const y=h*(.5+layer*.09)+Math.sin(x*.009+layer)*45+rand(-18,18); ctx.lineTo(x,y); }
    ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath(); ctx.filter=`blur(${10+layer*8}px)`; ctx.fill();
  }
  ctx.restore(); ctx.filter='none';
}
function drawStroke(s){
  if(s.pts.length<1)return; const alpha=s.density/100; const base=12+s.water/2; const blur=4+s.bleed/9;
  ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round'; ctx.filter=`blur(${blur}px)`; ctx.globalCompositeOperation='multiply';
  if(s.brush==='spark'){
    s.pts.forEach(p=>{ ctx.fillStyle=hexToRgba(s.color,.28); ctx.font=`${18+s.water/3}px serif`; ctx.fillText('✦',p.x+rand(-3,3),p.y+rand(-3,3)); });
  } else if(s.brush==='petal'){
    s.pts.forEach((p,i)=>{ if(i%2) return; ctx.fillStyle=hexToRgba(s.color,.22); ctx.beginPath(); ctx.ellipse(p.x,p.y,base*.8,base*.35,rand(0,Math.PI),0,Math.PI*2); ctx.fill(); });
  } else {
    ctx.strokeStyle=hexToRgba(s.color, s.brush==='mist'?alpha*.18:alpha*.42); ctx.lineWidth=base*(s.brush==='mist'?1.6:1);
    ctx.beginPath(); ctx.moveTo(s.pts[0].x,s.pts[0].y); for(let i=1;i<s.pts.length;i++){ const p=s.pts[i], prev=s.pts[i-1]; ctx.quadraticCurveTo(prev.x,prev.y,(p.x+prev.x)/2,(p.y+prev.y)/2); } ctx.stroke();
    ctx.filter=`blur(${blur/2}px)`; ctx.strokeStyle=hexToRgba(s.color, alpha*.55); ctx.lineWidth=Math.max(1,base*.18); ctx.stroke();
  }
  ctx.restore(); ctx.filter='none';
}
function redraw(){ bg(); strokes.forEach(drawStroke); }
function animate(){
  fctx.clearRect(0,0,stage.clientWidth,stage.clientHeight);
  fctx.save(); fctx.globalCompositeOperation='multiply';
  particles.forEach(p=>{ p.age++; p.x+=p.vx*(1+state.water/80); p.y+=p.vy; p.r*=1.002; const a=Math.max(0,(1-p.age/p.life))*.12; fctx.fillStyle=hexToRgba(p.color,a); fctx.filter=`blur(${Math.min(28,p.r/2)}px)`; fctx.beginPath(); fctx.arc(p.x,p.y,p.r,0,Math.PI*2); fctx.fill(); });
  fctx.restore(); fctx.filter='none'; particles=particles.filter(p=>p.age<p.life);
  if(state.auto && document.visibilityState !== 'hidden' && Math.random()<.028){ const fake={color: themeAutoColor(),bleed:90,water:70,density:55,brush:Math.random()<.12?'petal':'mist'}; const p={x:rand(40,stage.clientWidth-40),y:rand(40,stage.clientHeight-40)}; splash(p,fake,3); }
  requestAnimationFrame(animate);
}
function themeAutoColor(){ const map={tougen:['#e77b9c','#2579ac','#151515','#24a7a0'],mountain:['#151515','#8d8d86','#2579ac'],night:['#1d6698','#9158ad','#e7bd43'],sea:['#1d6698','#24a7a0','#63b96b'],rainbow:['#e67c9a','#ed9141','#24a7a0','#9158ad']}; const arr=map[state.theme]; return arr[Math.floor(Math.random()*arr.length)]; }
function seedTheme(clear){ if(clear) strokes=[]; for(let i=0;i<9;i++){ const s={brush:i%4===0?'petal':'mist',color:themeAutoColor(),water:80,bleed:95,density:45,pts:[]}; const y=rand(stage.clientHeight*.25,stage.clientHeight*.78); for(let x=-40;x<stage.clientWidth+40;x+=80){ s.pts.push({x,y:y+Math.sin(x*.01+i)*rand(20,70)}); } strokes.push(s); } redraw(); }
function wash(){ const id=setInterval(()=>{ strokes.forEach(s=>s.pts.forEach(p=>{p.y+=2;p.x+=Math.sin(p.y*.02)})); particles.forEach(p=>p.y+=2); redraw(); if(Math.random()<.08){clearInterval(id)} },30); }
function setDragon(x,y){ dragonPos={x,y}; dragon.style.left=x+'%'; dragon.style.top=y+'%'; dragon.classList.add('happy'); setTimeout(()=>dragon.classList.remove('happy'),600); }

dragon.addEventListener('pointerdown',e=>{ e.preventDefault(); dragonDrag=true; dragonMoved=false; const r=stage.getBoundingClientRect(); const d=dragon.getBoundingClientRect(); dragOffset.x=e.clientX-(d.left+d.width/2); dragOffset.y=e.clientY-(d.top+d.height/2); dragon.setPointerCapture(e.pointerId); });
dragon.addEventListener('pointermove',e=>{ if(!dragonDrag)return; dragonMoved=true; const r=stage.getBoundingClientRect(); setDragon(((e.clientX-r.left-dragOffset.x)/r.width)*100, ((e.clientY-r.top-dragOffset.y)/r.height)*100); });
dragon.addEventListener('pointerup',()=>{ dragonDrag=false; if(!dragonMoved){ dragon.classList.add('happy'); setTimeout(()=>dragon.classList.remove('happy'),600); } });


async function savePNG(){
  const out=document.createElement('canvas'); out.width=canvas.width; out.height=canvas.height; const o=out.getContext('2d');
  o.drawImage(canvas,0,0); o.drawImage(fx,0,0);
  const img=new Image();
  img.onload=async ()=>{ 
    const w=out.width,h=out.height; const dw=Math.min(w*.34,360*(window.devicePixelRatio||1)); const dh=dw*img.height/img.width; 
    o.drawImage(img,w/2-dw/2,h*.53-dh/2,dw,dh); 
    await exportCanvas(out); 
  }; 
  img.onerror=async ()=>{ await exportCanvas(out); };
  img.src=dragon.src || 'dragon-mascot.svg';
}
function canvasToBlob(c){ return new Promise(res=> c.toBlob(res,'image/png',.95)); }
async function exportCanvas(out){
  const blob = await canvasToBlob(out);
  const file = blob ? new File([blob], 'jijiron-suminagashi.png', {type:'image/png'}) : null;
  try{
    if(file && navigator.canShare && navigator.canShare({files:[file]})){
      await navigator.share({files:[file], title:'ジジーロン墨流し桃源郷'}); return;
    }
  }catch(e){}
  const url = blob ? URL.createObjectURL(blob) : out.toDataURL('image/png');
  const a=document.createElement('a'); a.download='jijiron-suminagashi.png'; a.href=url; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>{ if(blob) URL.revokeObjectURL(url); }, 15000);
  const msg=document.getElementById('saveMsg'); if(msg){ msg.textContent='保存できない時は、開いた画像を長押しで保存してね'; msg.classList.add('show'); setTimeout(()=>msg.classList.remove('show'),2600); }
}


resize(); setDragon(50,53); seedTheme(false); animate();
if(location.protocol !== 'file:' && 'serviceWorker' in navigator){ window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{})); }
