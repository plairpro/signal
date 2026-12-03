(function (root) {
  'use strict';
  const DT = 0.6;
  const MAX_STEPS = 950;
  const originalMissions = [
    {
      id: 'first-signal', name: 'Первый сигнал', goal: 'Обогните планету и выйдите к станции.', capture: 36, start: [90, 300], station: [773, 295], range: 30,
      bodies: [{ x: 428, y: 300, r: 58, mu: 2100, type: 0 }],
      topic: 'Притяжение меняет курс', formula: 'F = G · M · m / r²',
      text: 'Чем ближе спутник к планете, тем сильнее её притяжение. Цельтесь немного в сторону: планета сама подтянет траекторию к себе.',
      source: 'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/weight-equation/'
    },
    {
      id: 'two-bodies', name: 'Два тела', goal: 'Проложите маршрут рядом с двумя планетами.', capture: 30, start: [84, 310], station: [817, 465], range: 25,
      bodies: [{ x: 320, y: 255, r: 47, mu: 1850, type: 1 }, { x: 570, y: 352, r: 48, mu: 2300, type: 2 }],
      topic: 'Силы складываются', formula: 'a⃗ = a⃗₁ + a⃗₂',
      text: 'Каждая планета тянет спутник к себе. После первого сближения его скорость уже изменилась, поэтому ко второй планете он подходит по новой траектории.',
      source: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter3-2/'
    },
    {
      id: 'intercept', name: 'Перехват', goal: 'Войдите в зону связи движущейся станции.', capture: 24, start: [85, 370], station: [781, 244], range: 30,
      bodies: [{ x: 309, y: 330, r: 53, mu: 2200, type: 3, orbit: 24, omega: .010, phase: 1.5 }, { x: 556, y: 265, r: 48, mu: 1850, type: 0 }],
      targetOrbit: { orbit: 27, omega: .018, phase: 2.4 },
      topic: 'Встреча в нужный момент', formula: 'r⃗ спутника(t) ≈ r⃗ станции(t)',
      text: 'Летите туда, где станция будет к моменту встречи. Два запуска с одинаковым углом, но разной скоростью приводят к станции в разное время.',
      source: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/'
    },
    {
      id: 'triple', name: 'Тройной манёвр', goal: 'Найдите путь среди трёх планет.', capture: 11, start: [82, 298], station: [780, 415], range: 19,
      bodies: [{ x: 260, y: 258, r: 40, mu: 1400, type: 0 }, { x: 449, y: 374, r: 49, mu: 2100, type: 2 }, { x: 645, y: 258, r: 42, mu: 1750, type: 1 }],
      topic: 'Цепочка пролётов', formula: 'Δv⃗ = ∫ a⃗ dt',
      text: 'Гравитация меняет скорость на протяжении всего полёта. Угол и скорость на старте определяют, с какой стороны спутник подойдёт к каждой из трёх планет.',
      source: 'https://science.nasa.gov/mission/cassini/gravity-assists/'
    },
    {
      id: 'launch-window', name: 'Окно запуска', goal: 'Подберите время старта и курс до станции.', capture: 18, start: [84, 310], station: [828, 270], range: 18, phases: [0, 40, 80, 120],
      bodies: [{ x: 250, y: 260, r: 45, mu: 1600, type: 1, orbit: 30, omega: .009, phase: 1.7 }, { x: 448, y: 355, r: 51, mu: 2200, type: 3, orbit: 41, omega: -.01, phase: 1.1 }, { x: 646, y: 265, r: 43, mu: 1800, type: 2, orbit: 23, omega: .012, phase: -.4 }],
      targetOrbit: { orbit: 25, omega: .010, phase: 1 },
      topic: 'Окно запуска', formula: 'угол орбиты = φ₀ + ωt',
      text: 'Если сдвинуть старт, планеты встретят спутник в других точках орбит. Переключайте окна и сравнивайте прогнозы до запуска.',
      source: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/'
    }
  ];
  const [firstSignal, twoBodies, intercept, triple, launchWindow] = originalMissions;
  const levels = [
    {
      id: 'radio-check', name: 'Проверка связи', goal: 'Запустите спутник в зону связи станции.',
      start: [92, 317], station: [765, 317], range: 30, capture: 65,
      bodies: [],
      topic: 'Полёт по прямой', formula: 's = v · t',
      text: 'Без притяжения планет спутник летит прямо с постоянной скоростью. Угол задаёт направление, скорость определяет время полёта.',
      source: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter3-2/'
    },
    firstSignal,
    {
      id: 'around-giant', name: 'За гигантом', goal: 'Используйте притяжение гиганта, чтобы свернуть к станции.',
      start: [82, 360], station: [782, 217], range: 24, capture: 31,
      bodies: [{ x: 439, y: 272, r: 63, mu: 3200, type: 2, orbit: 12, omega: .007, phase: .8 }],
      topic: 'Расстояние до планеты', formula: 'a = G · M / r²',
      text: 'Сближение усиливает притяжение. Сравните два запуска под одним углом, но с разной скоростью: изгибы траекторий будут разными.',
      source: 'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/weight-equation/'
    },
    twoBodies,
    {
      id: 'moving-gap', name: 'Живой коридор', goal: 'Пройдите между движущимися планетами.',
      start: [83, 295], station: [779, 320], range: 17, capture: 11,
      bodies: [
        { x: 405, y: 197, r: 46, mu: 2750, type: 0, orbit: 48, omega: .021, phase: -.22 },
        { x: 455, y: 396, r: 51, mu: 2900, type: 3, orbit: 49, omega: -.022, phase: 3.2 }
      ],
      topic: 'Движущийся проход', formula: 'r⃗ планеты = r⃗(t)',
      text: 'Просвет между планетами меняется в полёте. Посмотрите, где пунктир пройдёт при быстрой и при медленной попытке.',
      source: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/'
    },
    intercept,
    triple,
    {
      id: 'reverse-arc', name: 'Обратная дуга', goal: 'Догоните станцию на широкой орбите среди трёх планет.',
      start: [75, 284], station: [745, 391], range: 21, capture: 17,
      bodies: [
        { x: 282, y: 241, r: 47, mu: 2500, type: 2 },
        { x: 471, y: 383, r: 60, mu: 3700, type: 1, orbit: 18, omega: -.014, phase: .8 },
        { x: 674, y: 346, r: 43, mu: 2300, type: 3 }
      ],
      targetOrbit: { orbit: 69, omega: -.038, phase: 1.1 },
      topic: 'Смена направления', formula: 'v⃗ после ≠ v⃗ до',
      text: 'Близкий пролёт может заметно повернуть спутник. Подберите скорость, при которой траектория загнётся к станции.',
      source: 'https://science.nasa.gov/mission/cassini/gravity-assists/'
    },
    launchWindow,
    {
      id: 'last-link', name: 'Дальний сигнал', goal: 'Выберите окно запуска и перехватите дальнюю станцию.',
      start: [75, 322], station: [810, 245], range: 19, capture: 12, phases: [0, 12, 24, 36, 55],
      bodies: [
        { x: 239, y: 261, r: 45, mu: 2000, type: 3, orbit: 33, omega: .016, phase: .9 },
        { x: 433, y: 380, r: 56, mu: 2800, type: 1, orbit: 47, omega: -.011, phase: -.6 },
        { x: 626, y: 258, r: 48, mu: 2600, type: 0, orbit: 36, omega: .019, phase: .48 }
      ],
      targetOrbit: { orbit: 38, omega: -.022, phase: .75 },
      topic: 'Точный перехват', formula: 'd(t) = |r⃗ спутника(t) − r⃗ станции(t)|',
      text: 'Зона связи мала. Сначала найдите окно с безопасным пролётом, потом поправьте угол или скорость, чтобы пунктир встретился со станцией.',
      source: 'https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/'
    }
  ];
  // Circular motion is prescribed in this simplified model. Its exact position is shared by the forecast and flight.
  levels.forEach(level => level.bodies.forEach((body, i) => {
    if (!body.orbit) Object.assign(body, { orbit: level.id === 'first-signal' ? 14 : 7 + i*3, omega: .006 + (i%2)*.002, phase: 1 + i*2 });
  }));
  const CAPTURE = 23;
  function pos(body, t) {
    if (!body.orbit) return body;
    const angle = body.phase + t * body.omega;
    return { x: body.x + body.orbit * Math.cos(angle), y: body.y + body.orbit * Math.sin(angle) };
  }
  function target(level, t) {
    const [x,y] = level.station;
    return level.targetOrbit ? pos({ x,y,...level.targetOrbit }, t) : {x,y};
  }
  function make(level, vx = 0, vy = 0, t = 0) {
    return { x: level.start[0], y: level.start[1], vx, vy, t, steps: 0, hit: '', win: false };
  }
  function step(s, level) {
    let ax = 0, ay = 0;
    for (const body of level.bodies) {
      const p = pos(body, s.t);
      const dx = p.x - s.x, dy = p.y - s.y;
      const r2 = Math.max(64, dx*dx + dy*dy);
      const gravity = body.mu / (r2 * Math.sqrt(r2));
      ax += dx * gravity;
      ay += dy * gravity;
    }
    s.vx += ax * DT;
    s.vy += ay * DT;
    s.x += s.vx * DT;
    s.y += s.vy * DT;
    s.t += DT;
    s.steps++;
    for (const body of level.bodies) {
      const p = pos(body, s.t);
      if ((s.x-p.x)**2 + (s.y-p.y)**2 < body.r**2) {
        s.hit = 'Столкновение с планетой';
        return;
      }
    }
    const p = target(level, s.t);
    if ((s.x-p.x)**2 + (s.y-p.y)**2 <= (level.capture ?? CAPTURE)**2) {
      s.win = true;
      return;
    }
    if (s.x < -25 || s.x > 925 || s.y < -30 || s.y > 630 || s.steps >= MAX_STEPS) s.hit = 'Станция вне досягаемости';
  }
  root.Physics = { levels, pos, target, make, step, CAPTURE, MAX_STEPS };
  if (typeof module !== 'undefined') module.exports = root.Physics;
})(typeof window === 'undefined' ? globalThis : window);

