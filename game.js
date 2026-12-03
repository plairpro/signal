(function () {
  'use strict';
  const { levels, make, step, MAX_STEPS } = Physics;
  const $ = id => document.getElementById(id);
  const canvas = $('game');
  const angleInput = $('angle');
  const powerInput = $('power');
  const music = $('music');
  music.volume = .43;
  let soundWanted;
  try { soundWanted = localStorage.getItem('signal:music') !== 'off'; } catch { soundWanted = true; }
  let index, level, state, mode, burns, phase, angle, speed, route, forecast, trail;
  let lastTime, accumulator = 0, pointerId = null, pendingPrediction = false;
  const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
  const heading = (degrees) => degrees*Math.PI/180;
  const progressKey = 'signal:completed-missions';
  const previousMissionIds = ['first-signal', 'two-bodies', 'intercept', 'triple', 'launch-window'];
  const completed = new Set();
  try {
    const saved = localStorage.getItem(progressKey);
    if (saved !== null) {
      for (const id of JSON.parse(saved)) completed.add(id);
    } else {
      const previous = JSON.parse(localStorage.getItem('signal:missions') || '[]');
      previousMissionIds.forEach((id, i) => { if (previous[i]) completed.add(id); });
    }
  } catch {}
  const nav = levels.map((_,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.onclick=()=>load(i);
    $('nav').append(button);
    return button;
  });
  function navState() {
    nav.forEach((button,i)=>{
      const cleared = completed.has(levels[i].id);
      button.textContent = String(i+1);
      button.classList.toggle('cleared', cleared);
      button.setAttribute('aria-label', 'Миссия '+(i+1)+'. '+levels[i].name+(cleared?' — пройдена':''));
      button.classList.toggle('active',i===index);
      if (i===index) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
  }
  function load(i) {
    index=i;
    level=levels[i];
    state=make(level);
    mode='aim';
    phase=0;
    angle=level.initialAngle??0;
    speed=level.initialSpeed??4.55;
    burns=3;
    trail=[];
    pointerId=null;
    $('overlay').hidden=true;
    $('levelno').textContent='Миссия '+(index+1)+' / '+levels.length;
    $('name').textContent=level.name;
    $('goal').textContent=level.goal;
    $('topic').textContent=level.topic;
    $('science').textContent=level.text;
    $('formula').textContent=level.formula;
    $('source').href=level.source;
    navState();
    refresh();
    predict();
  }
  function refresh() {
    const aim=mode==='aim', correction=mode==='correct', flight=mode==='fly', paused=mode==='paused';
    const editing=aim||correction;
    $('status').textContent={aim:'Планирование',fly:'Полёт',paused:'Пауза',correct:'Коррекция курса',done:state.win?'Сигнал принят':'Связь потеряна'}[mode];
    $('telemetry').textContent=editing ? 'Коррекций: '+burns : 'Скорость '+Math.hypot(state.vx,state.vy).toFixed(1);
    $('forecast').hidden=!editing;
    $('aimControls').hidden=!editing;
    $('launch').hidden=!editing;
    $('launch').textContent=correction?'Применить':'Запуск';
    $('time').hidden=!aim||!level.phases;
    if(level.phases) $('time').textContent='Окно '+(phase+1)+' / '+level.phases.length;
    $('pause').hidden=!(flight||paused||correction);
    $('pause').textContent=paused?'Продолжить':correction?'Отмена':'Пауза';
    $('burn').hidden=!(flight||paused);
    $('burn').disabled=!burns;
    $('burn').textContent='Коррекция · '+burns;
    $('help').textContent=correction?'Выберите направление и силу корректирующего импульса.':aim?'Потяните от спутника или настройте угол и скорость ползунками.':'Кольцо вокруг станции — зона приёма сигнала.';
    if(editing) {
      angleInput.min=correction?-180:-level.range;
      angleInput.max=correction?180:level.range;
      powerInput.min=correction?0:3;
      powerInput.max=correction?.6:6;
      setInputs();
    }
  }
  function setInputs() {
    angleInput.value=angle;
    powerInput.value=speed;
    $('angleOut').value=(angle>0?'+':'')+String(Math.round(angle*2)/2)+'°';
    $('powerOut').value=(mode==='correct'?'+':'')+speed.toFixed(mode==='correct'?2:1);
  }
  function velocity() {
    const a=heading(angle);
    const vx=speed*Math.cos(a),vy=speed*Math.sin(a);
    return mode==='correct'?{vx:state.vx+vx,vy:state.vy+vy}:{vx,vy};
  }
  function predict() {
    pendingPrediction=false;
    const projected={...state,...velocity(),hit:'',win:false};
    route=[{x:state.x,y:state.y}];
    while(!projected.win&&!projected.hit&&projected.steps<MAX_STEPS) {
      step(projected,level);
      if(projected.steps%3===0 || projected.hit || projected.win) route.push({x:projected.x,y:projected.y});
    }
    forecast=projected;
    const badge=$('forecast');
    const message=projected.win?'Прогноз: сигнал принят':projected.hit.includes('Столкновение')?'Прогноз: столкновение':'Прогноз: мимо станции';
    if(badge.textContent!==message) badge.textContent=message;
    badge.classList.toggle('success',projected.win);
  }
  function resume() {
    if(mode!=='aim'&&mode!=='correct') return;
    if(soundWanted) playMusic();
    Object.assign(state,velocity());
    if(mode==='correct') burns--;
    mode='fly';
    pointerId=null;
    refresh();
  }
  function finish() {
    mode='done';
    if(state.win) {
      completed.add(level.id);
      try { localStorage.setItem(progressKey,JSON.stringify([...completed])); } catch {}
      navState();
    }
    $('overlayTitle').textContent=state.win?'Сигнал принят':state.hit;
    $('overlayText').textContent = state.win
      ? completed.size === levels.length ? 'Все десять миссий пройдены.' : 'Спутник в зоне связи со станцией.'
      : 'Уточните курс по пунктиру и попробуйте снова.';
    const next=state.win&&index<levels.length-1;
    $('overlayNext').textContent=next?'Следующая миссия':'Заново';
    $('overlayNext').onclick=()=>load(next?index+1:index);
    $('overlay').hidden=false;
    refresh();
  }
  function soundUI() {
    const playing=!music.paused;
    $('sound').setAttribute('aria-pressed',String(playing));
    $('sound').textContent=playing?'Звук включён':'Звук выключен';
  }
  function playMusic() { music.play().catch(soundUI); }
  music.addEventListener('play',soundUI);
  music.addEventListener('pause',soundUI);
  $('sound').onclick=()=>{
    soundWanted=music.paused;
    try { localStorage.setItem('signal:music',soundWanted?'on':'off'); } catch {}
    if(soundWanted) playMusic(); else music.pause();
  };
  $('launch').onclick=resume;
  $('reset').onclick=()=>load(index);
  $('time').onclick=()=>{
    if(mode!=='aim'||!level.phases) return;
    phase=(phase+1)%level.phases.length;
    state.t=level.phases[phase];
    refresh();
    predict();
  };
  $('pause').onclick=()=>{
    if(mode==='fly') mode='paused';
    else if(mode==='paused'||mode==='correct') mode='fly';
    refresh();
  };
  $('burn').onclick=()=>{
    if(!burns) return;
    mode='correct';
    angle=0;
    speed=0;
    refresh();
    predict();
  };
  function edit(event) {
    const p=SignalScene.pointer(event);
    const x=p.x-state.x,y=p.y-state.y;
    const length=Math.hypot(x,y);
    if(length<8&&mode==='aim') return;
    const correction=mode==='correct';
    const limit=correction?180:level.range;
    angle=clamp(Math.atan2(y,x)*180/Math.PI,-limit,limit);
    speed=correction?clamp(length/150,0,.6):clamp(length/25,3,6);
    setInputs();
    pendingPrediction=true;
  }
  for(const input of [angleInput,powerInput]) input.oninput=()=>{
    angle=Number(angleInput.value);
    speed=Number(powerInput.value);
    setInputs();
    pendingPrediction=true;
  };
  canvas.addEventListener('pointerdown',event=>{
    if((mode!=='aim'&&mode!=='correct')||pointerId!==null||event.button!==0) return;
    pointerId=event.pointerId;
    canvas.setPointerCapture(pointerId);
    edit(event);
  });
  canvas.addEventListener('pointermove',event=>{ if(event.pointerId===pointerId) edit(event); });
  canvas.addEventListener('pointerup',event=>{ if(event.pointerId===pointerId) pointerId=null; });
  canvas.addEventListener('lostpointercapture',event=>{ if(event.pointerId===pointerId) pointerId=null; });
  function loop(now) {
    const dt=Math.min(.09,(now-(lastTime??now))/1000);
    lastTime=now;
    if(mode==='fly') {
      accumulator+=dt*47;
      while(accumulator>=1) {
        step(state,level);
        accumulator--;
        if(state.steps%2===0||state.win||state.hit) trail.push({x:state.x,y:state.y});
        if(state.win||state.hit) { finish(); break; }
      }
      $('telemetry').textContent='Скорость '+Math.hypot(state.vx,state.vy).toFixed(1);
    } else accumulator=0;
    const editing=mode==='aim'||mode==='correct';
    if(editing&&pendingPrediction) predict();
    const length=mode==='correct'?speed*150:speed*25;
    const a=heading(angle);
    SignalScene.render(level,state,{
      index, now:now/1000, trail, mode, route:editing?route:null,forecast:editing?forecast:null,
      aim:editing?{x:state.x+Math.cos(a)*length,y:state.y+Math.sin(a)*length}:null
    });
    requestAnimationFrame(loop);
  }
  load(0);
  requestAnimationFrame(loop);
})();

