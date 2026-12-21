'use strict';
const find=(sel,el=document)=>el.querySelector(sel);
const all=(sel,el=document)=>[...el.querySelectorAll(sel)];
const head=find('.mast-inner'),menu=find('.toggle'),nav=find('#navigation');
const compact=matchMedia('(max-width: 740px)');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function setMenu(state){menu.setAttribute('aria-expanded',String(state))}
function sizeNav(){menu.hidden=!compact.matches; setMenu(false)}
head.classList.add('enabled');
sizeNav();
compact.addEventListener('change',sizeNav);
menu.addEventListener('click',()=>setMenu(menu.getAttribute('aria-expanded')!=='true'));
document.addEventListener('click',event=>{if(!menu.contains(event.target))setMenu(false)});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus()}});
document.addEventListener('focusin',event=>{if(!head.contains(event.target))setMenu(false)});

const scenes=all('.scene'),labels=all('.legend-text span');
let sceneIndex=0;
function slide(delta) {
  sceneIndex=(sceneIndex+delta+scenes.length)%scenes.length;
  scenes.forEach((el,i)=>{
    if(i===sceneIndex)el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden','true');
    labels[i].hidden=i!==sceneIndex;
  });
}
find('.switch').hidden=false;
all('.switch button').forEach((el,i)=>el.addEventListener('click',()=>slide(i?1:-1)));
function swipe(el,action) {
  let start=null;
  el.addEventListener('touchstart',event=>{start=event.touches.length===1?event.touches[0]:null},{passive:true});
  el.addEventListener('touchend',event=>{
    if(!start)return;
    const end=event.changedTouches[0],delta=end.clientX-start.clientX;
    if(Math.abs(delta)>55&&Math.abs(delta)>2*Math.abs(end.clientY-start.clientY)) action(delta<0?1:-1);
    start=null;
  },{passive:true});
}
swipe(find('.scenes'),slide);
for(const gallery of all('.gallery')){
  const panels=all('.panel',gallery), buttons=all('[role="tab"]',gallery);
  panels.forEach((panel,i)=>{
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',buttons[i].id);
  });
  let current=0;
  function select(i,focus=false){
    current=(i+buttons.length)%buttons.length;
    panels.forEach((panel,n)=>{
      const selected=n===current;
      // Keep the previous picture available for the fade, but remove its controls immediately.
      panel.inert=!selected;
      panel.setAttribute('aria-hidden',String(!selected));
      panel.tabIndex=selected?0:-1;
      buttons[n].setAttribute('aria-selected',String(selected));
      buttons[n].tabIndex=selected?0:-1;
    });
    if(focus)buttons[current].focus();
  }
  buttons.forEach((el,i)=>{
    el.addEventListener('click',()=>select(i));
    el.addEventListener('keydown',event=>{
      if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
      event.preventDefault();
      select(({ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:buttons.length-1})[event.key],true);
    });
  });
  gallery.classList.add('enabled');
  find('.slide-buttons',gallery).hidden=false;select(0);
  swipe(find('.slides',gallery),delta=>select(current+delta));
}
const viewer=find('dialog'),canvas=find('.canvas'),full=find('img',canvas),zoom=find('#magnify');
function scale(state){
  canvas.classList.toggle('actual',state);
  zoom.textContent=state?'全体を見る':'原寸で見る';
  canvas.scrollTop=canvas.scrollLeft=0;
}
if(viewer.showModal){
  for (const a of all('.zoom'))a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    full.alt=find('img',a).alt;
    full.src=a.href;
    viewer.showModal();
    scale(false);
    find('#close').focus();
  });
  find('#close').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
  [zoom,full].forEach(el=>el.addEventListener('click',()=>scale(!canvas.classList.contains('actual'))));
}
if('IntersectionObserver' in window && !motion.matches){
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting)return;
      target.classList.add('arrived');
      observer.unobserve(target);
    });
  },{rootMargin:'0px 0px -5% 0px'});
  all('.coltitle,.history li,.project-head,.story,.gallery,.pair,.notes>div').forEach(el=>observer.observe(el));
}
const progress=find('.progress'),links=all('a',nav),parts=links.map(l=>find(l.hash));
let pending=false,last=-2;
function paint(){
  const max=document.documentElement.scrollHeight-innerHeight;
  let current=parts.reduce((n,el,i)=>el.getBoundingClientRect().top<=innerHeight*.33?i:n,-1);
  if(max-scrollY<3)current=parts.length-1;
  if(!motion.matches)progress.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/(max||1)))+')';
  if(current!==last){
    links.forEach((l,i)=>{if(i===current)l.setAttribute('aria-current','location');else l.removeAttribute('aria-current')});
    last=current;
  }
  pending=false;
}
function update(){if(!pending){pending=true;requestAnimationFrame(paint)}}
addEventListener('scroll',update,{passive:true});
addEventListener('resize',update);
addEventListener('load',update);
paint();
