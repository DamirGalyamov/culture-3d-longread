'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
function updateProgress() {
  const range = document.documentElement.scrollHeight - innerHeight;
  $('#progress').style.width = (range > 0 ? scrollY / range * 100 : 0) + '%';
}
addEventListener('scroll', updateProgress, {passive: true});
updateProgress();

function switchNotes(group, target, notes) {
  const buttons = $$(group);
  buttons.forEach((button, index) => button.addEventListener('click', () => {
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    $(target).textContent = notes[index];
  }));
}
switchNotes('[data-web]', '#web-note', [
  $('#web-note').textContent,
  'Посетители оставляют комментарии и собирают собственные подборки. Музей может увидеть, какие экспонаты вызвали вопросы.',
  'В семантической паутине записи об авторе связывают предметы из разных коллекций. В методичке Web 3.0 трактуется шире и охватывает также пространственные интерфейсы. Блокчейн-ориентированный Web3 — отдельное значение термина.'
]);
switchNotes('[data-step]', '#step-note', [
  $('#step-note').textContent,
  'Программа находит совпадающие детали на снимках и оценивает их положение. Множество таких положений образует облако точек.',
  'По точкам строят поверхность из многоугольников. Затем сверяют мелкие детали с фотографиями и наносят текстуру.',
  'Для сайта готовят облегчённую копию. Её проверяют на экране телефона: быстро ли она загружается и всё ли ещё видно клеймо на донышке?'
]);
$('#loadSketch').addEventListener('click', () => {
  const frame = document.createElement('iframe');
  frame.src = 'https://sketchfab.com/models/fc6e731a0131471ba8e45511c7ea9996/embed?autostart=1';
  frame.title = 'Виртуальные музеи Малопольши. Бюст Ружи Левенфельд';
  frame.allow = 'autoplay; fullscreen; xr-spatial-tracking';
  frame.allowFullscreen = true;
  $('#sketchcontainer').replaceChildren(frame);
});

// Профиль вазы: высота и радиус каждого кольца, снизу вверх.
const profile = [
  [-1.13,.36],[-1.04,.38],[-.96,.30],[-.90,.40],[-.80,.48],[-.68,.56],
  [-.46,.66],[-.22,.76],[.07,.81],[.35,.75],[.58,.60],[.73,.50],
  [.88,.52],[1.01,.62],[1.07,.61],[1.09,.43],[1.13,.43]
];
const sectors = 48;
const rings = profile.map(([y, radius]) =>
  Array.from({length:sectors}, (_, i) => {
    const angle = 2 * Math.PI * i / sectors;
    return {x:radius*Math.cos(angle), y, z:radius*Math.sin(angle)};
  })
);
function makeViewer(canvas, turntable) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let angle = .48, tilt = -.19, scale = 1, mode = 'solid';
  let drag = null, frame = 0, last = 0, visible = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function draw(time){
    frame = 0;
    if (!visible) return;
    const auto = turntable && !drag && !motion.matches && document.activeElement !== canvas;
    if (auto && last) angle += Math.min(time-last, 50)*.00018;
    last = time;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const density = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(w*density) || canvas.height !== Math.round(h*density)) {
      canvas.width = Math.round(w*density);
      canvas.height = Math.round(h*density);
    }
    ctx.setTransform(density,0,0,density,0,0);
    ctx.clearRect(0,0,w,h);
    const unit = Math.min(w*.42,h*.38)*scale;
    const projected = rings.map(row => row.map(p=>{
      const x = p.x*Math.cos(angle)-p.z*Math.sin(angle);
      const z = p.x*Math.sin(angle)+p.z*Math.cos(angle);
      const y = p.y*Math.cos(tilt)-z*Math.sin(tilt);
      const depth = p.y*Math.sin(tilt)+z*Math.cos(tilt);
      const size = unit/(1+.07*depth);
      return {x:w/2+x*size, y:h/2-y*size, depth};
    }));
    const faces = [];
    for (let row=0; row<rings.length-1; row++){
      for (let i=0; i<sectors; i++) {
        const k = (i+1)%sectors;
        const points = [projected[row][i],projected[row][k],projected[row+1][k],projected[row+1][i]];
        faces.push({row, i, points, depth:points.reduce((s,p)=>s+p.depth,0)/4});
      }
    }
    faces.sort((a,b)=>b.depth-a.depth);
    if(mode === 'points'){
      ctx.fillStyle = '#674835';
      for(const row of projected) for(const p of row){
        ctx.beginPath(); ctx.arc(p.x,p.y,1.5,0,2*Math.PI); ctx.fill();
      }
    } else {
      for(const face of faces){
        const [start,...rest] = face.points;
        ctx.beginPath(); ctx.moveTo(start.x,start.y);
        for(const p of rest) ctx.lineTo(p.x,p.y);
        ctx.closePath();
        if(mode === 'wire'){
          ctx.strokeStyle = 'rgba(82,60,47,.50)';
          ctx.lineWidth = .75;
          ctx.stroke();
        } else {
          const direction = 2*Math.PI*(face.i+.5)/sectors + angle;
          const light = .76+.22*Math.cos(direction+1.95);
          const painted = face.row===3 || face.row===11 || (face.row===8 && face.i%8<4);
          const clay = painted ? [129,76,52] : [206,146,109];
          ctx.fillStyle = 'rgb('+clay.map(n=>Math.round(n*light)).join(',')+')';
          ctx.fill(); ctx.strokeStyle=ctx.fillStyle; ctx.lineWidth=.5; ctx.stroke();
        }
      }
    }
    if(auto) refresh();
  }
  function refresh(){ if(!frame && visible) frame=requestAnimationFrame(draw); }
  function zoom(delta){ scale=Math.min(1.55,Math.max(.65,scale+delta)); }
  new ResizeObserver(refresh).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    last=0; refresh();
  }).observe(canvas);
  canvas.addEventListener('pointerdown',e=>{
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    angle+=(e.clientX-drag.x)*.012;
    tilt=Math.max(-.65,Math.min(.65,tilt+(e.clientY-drag.y)*.006));
    drag.x=e.clientX; drag.y=e.clientY; refresh();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null; refresh()});
  canvas.addEventListener('blur',refresh);
  canvas.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowLeft': angle-=.18; break;
      case 'ArrowRight': angle+=.18; break;
      case 'ArrowUp': tilt=Math.min(.65,tilt+.1); break;
      case 'ArrowDown': tilt=Math.max(-.65,tilt-.1); break;
      case '+': case '=': zoom(.1); break;
      case '-': zoom(-.1); break;
      default:return;
    }
    e.preventDefault(); refresh();
  });
  if(!turntable) canvas.addEventListener('wheel',e=>{
    e.preventDefault(); zoom(-e.deltaY*.001); refresh();
  },{passive:false});
  motion.addEventListener('change',refresh);
  return next=>{mode=next; refresh()};
}
makeViewer($('#vase'),true);
const changeMode=makeViewer($('#vaseStudy'),false);
for(const button of $$('[data-mode]')) button.addEventListener('click',()=>{
  changeMode(button.dataset.mode);
  for(const item of $$('[data-mode]')) item.setAttribute('aria-pressed',String(item===button));
});

const slider=$('#shapeSlider'), toneButton=$('#playTone'), statusLine=$('#audioState');
let context, oscillator, volume;
function frequency(){
  const x=Number(slider.value)/100;
  return Math.round(220+190*x+65*Math.sin(x*3*Math.PI));
}
function readSlider(){
  $('#pitch').textContent=frequency()+' Гц';
  if(oscillator) oscillator.frequency.setTargetAtTime(frequency(),context.currentTime,.03);
}
function stopTone(){
  if(!oscillator) return;
  volume.gain.setTargetAtTime(0,context.currentTime,.015);
  oscillator.stop(context.currentTime+.08); oscillator=null;
  toneButton.textContent='Включить звук'; toneButton.setAttribute('aria-pressed','false');
  statusLine.textContent='Звук выключен.';
}
toneButton.addEventListener('click',async()=>{
  if(oscillator){stopTone();return}
  toneButton.disabled=true;
  try{
    context=context || new AudioContext();
    await context.resume();
    oscillator=context.createOscillator(); volume=context.createGain();
    oscillator.connect(volume); volume.connect(context.destination);
    volume.gain.value=.08; oscillator.frequency.value=frequency(); oscillator.start();
    toneButton.textContent='Остановить звук'; toneButton.setAttribute('aria-pressed','true');
    statusLine.textContent='Передвигай ползунок и слушай, где тон поднимается и где опускается.';
  }catch{statusLine.textContent='Браузер не смог включить звук. Частота указана рядом с ползунком.'}
  finally{toneButton.disabled=false}
});
slider.addEventListener('input',readSlider); readSlider();
$('#playVoice').addEventListener('click',()=>{
  if(!('speechSynthesis' in window)){statusLine.textContent='Озвучивание в этом браузере недоступно.';return}
  stopTone(); speechSynthesis.cancel();
  const phrase=new SpeechSynthesisUtterance('Ползунок движется по условному рельефу. Чем выше поверхность, тем выше тон. По изменению звука можно услышать подъём и спуск.');
  phrase.lang='ru-RU';
  phrase.onerror=()=>{statusLine.textContent='Голос недоступен. Принцип описан в тексте над ползунком.'};
  speechSynthesis.speak(phrase);
});
addEventListener('pagehide',()=>{stopTone();if('speechSynthesis' in window)speechSynthesis.cancel()});
for(const image of document.querySelectorAll('figure img')){
  function unavailable(){
    image.style.display='none';
    image.nextElementSibling.prepend('Фотографию можно открыть по ссылке. ');
  }
  if(image.complete && !image.naturalWidth) unavailable();
  else image.addEventListener('error',unavailable,{once:true});
}
