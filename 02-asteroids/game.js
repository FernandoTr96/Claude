'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.save();
    ctx.fillStyle   = '#fff35e';
    ctx.shadowColor = '#ffe14d';
    ctx.shadowBlur  = 8;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

// Silueta fija de asteroide grande con muesca (puntos relativos al centro, radio máx = 1)
const NOTCHED_SHAPE = [
  [-0.11, -0.97], [ 0.44, -0.81], [ 0.33, -0.22], [ 0.89, -0.05], [ 0.73,  0.56],
  [ 0.24,  0.54], [ 0.01,  0.94], [-0.68,  0.60], [-1.00,  0.03], [-0.85, -0.58],
];

class Asteroid {
  constructor(x, y, size = 3, notched = false) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    this.verts = [];
    if (notched && size === 3) {
      // Tipo especial: asteroide grande con muesca
      this.verts = NOTCHED_SHAPE.map(([vx, vy]) => [vx * this.radius, vy * this.radius]);
    } else {
      // Polígono irregular
      const n = randInt(8, 13);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = this.radius * rand(0.6, 1.0);
        this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    // Roca cálida (ámbar) con relleno y brillo: destaca sobre el fondo azul/púrpura
    ctx.strokeStyle = '#ffb347';
    ctx.fillStyle   = 'rgba(120, 70, 40, 0.55)';
    ctx.shadowColor = '#ff9d3c';
    ctx.shadowBlur  = 8;
    ctx.lineWidth   = 2;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Power-ups: abanico y escudo ───────────────────────────────────────────────
const SPREAD_ANGLE    = 0.26;  // rad (~15°) entre balas
const SPREAD_DURATION = 10;    // segundos de efecto
const SHIELD_DURATION = 5;     // segundos de escudo (o hasta absorber un golpe)
const SLOW_DURATION   = 6;     // segundos de asteroides en cámara lenta
const SLOW_FACTOR     = 0.5;   // multiplicador de velocidad de los asteroides
const BOOST_DURATION  = 8;     // segundos de turbo
const BOOST_FACTOR    = 2;     // multiplicador de aceleración (y por tanto de velocidad máxima)
const DROP_CHANCE     = 0.25;  // probabilidad de soltar un power-up al destruir un asteroide
const BOMB_DROP_CHANCE = 0.03; // parte de DROP_CHANCE que es la bomba (ítem escaso)

const POWERUP_TYPES  = ['spread', 'shield', 'slow', 'boost'];   // 'bomb' aparece aparte (escaso)
const POWERUP_COLORS = { spread: '#0ff', shield: '#4f4', slow: '#fa0', boost: '#ff0', bomb: '#f4f' };

class PowerUp {
  constructor(x, y, type) {
    this.type = type;   // 'spread' | 'shield' | 'slow' | 'boost' | 'bomb'
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    this.vx = Math.cos(angle) * 25;
    this.vy = Math.sin(angle) * 25;
    this.radius = 12;
    this.ttl  = 10;   // desaparece si no se recoge
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    // Parpadea cuando está por desaparecer
    if (this.ttl < 3 && Math.floor(this.ttl * 6) % 2 === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = POWERUP_COLORS[this.type];
    ctx.lineWidth   = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    if (this.type === 'shield') {
      // Icono: anillo interior
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.type === 'boost') {
      // Icono: dos chevrones hacia la derecha
      ctx.beginPath();
      ctx.moveTo(-6, -5); ctx.lineTo(-1, 0); ctx.lineTo(-6, 5);
      ctx.moveTo( 0, -5); ctx.lineTo( 5, 0); ctx.lineTo( 0, 5);
      ctx.stroke();
    } else if (this.type === 'bomb') {
      // Icono: bola con mecha
      ctx.beginPath();
      ctx.arc(0, 2, 5, 0, Math.PI * 2);
      ctx.moveTo(3, -2);
      ctx.lineTo(6, -7);
      ctx.stroke();
    } else if (this.type === 'slow') {
      // Icono: manecillas de reloj
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 0);
      ctx.lineTo(5, 3);
      ctx.stroke();
    } else {
      // Icono: tres rayos en abanico
      for (const d of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.lineTo(Math.sin(d) * 12, 6 - Math.cos(d) * 12);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.spreadTimer   = 0;   // segundos restantes de disparo en abanico
    this.shieldTimer   = 0;   // segundos restantes de escudo
    this.slowTimer     = 0;   // segundos restantes de asteroides lentos
    this.boostTimer    = 0;   // segundos restantes de turbo
    this.hasBomb       = false; // bomba guardada (un solo uso)
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.spreadTimer   > 0) this.spreadTimer   -= dt;
    if (this.shieldTimer   > 0) this.shieldTimer   -= dt;
    if (this.slowTimer     > 0) this.slowTimer     -= dt;
    if (this.boostTimer    > 0) this.boostTimer    -= dt;

    // El turbo multiplica la aceleración; con el mismo rozamiento sube la velocidad máxima
    const THRUST = 260 * (this.boostTimer > 0 ? BOOST_FACTOR : 1);  // px/s²
    const DRAG   = 0.987;

    // Movimiento libre: cada flecha empuja la nave en su dirección
    const dx = (keys['ArrowRight'] ? 1 : 0) - (keys['ArrowLeft'] ? 1 : 0);
    const dy = (keys['ArrowDown']  ? 1 : 0) - (keys['ArrowUp']   ? 1 : 0);

    this.thrusting = dx !== 0 || dy !== 0;
    if (this.thrusting) {
      // La nave apunta hacia donde se mueve (y dispara hacia ahí)
      this.angle = Math.atan2(dy, dx);
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.spreadTimer > 0) {
      // Abanico: 3 balas simultáneas
      return [-SPREAD_ANGLE, 0, SPREAD_ANGLE].map(d => new Bullet(ox, oy, this.angle + d));
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw() {
    if (this.dead) return;

    // Círculo de energía del escudo (parpadea en el último segundo y medio)
    if (this.shieldTimer > 0 && (this.shieldTimer > 1.5 || Math.floor(this.shieldTimer * 8) % 2 === 1)) {
      ctx.save();
      ctx.strokeStyle = '#4f4';
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    // Nave cian con relleno y brillo, distinta de los asteroides ámbar
    ctx.strokeStyle = '#5ef2ff';
    ctx.fillStyle   = 'rgba(30, 140, 170, 0.5)';
    ctx.shadowColor = '#3de0ff';
    ctx.shadowBlur  = 10;
    ctx.lineWidth   = 2;
    ctx.lineJoin    = 'round';

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo( 20,  0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo( -7,  0);   // muesca trasera
    ctx.lineTo(-12,  9);   // ala derecha
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = 'rgba(255, 130, 0, 0.85)';
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerUps;
let bombFlash = 0;   // segundos restantes del destello de la bomba
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3, Math.random() < 0.35));
  }
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  powerUps  = [];
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  powerUps  = [];
  const { spreadTimer, shieldTimer, slowTimer, boostTimer, hasBomb } = ship;   // conservar los efectos entre niveles
  ship.reset();
  ship.boostTimer  = boostTimer;
  ship.hasBomb     = hasBomb;
  ship.spreadTimer = spreadTimer;
  ship.shieldTimer = shieldTimer;
  ship.slowTimer   = slowTimer;
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (bombFlash > 0) bombFlash -= dt;

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    powerUps.forEach(p => p.update(dt));
    powerUps = powerUps.filter(p => !p.dead);
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }

  // Bomba: destruye todos los asteroides en pantalla (sin dividirlos)
  if (pressed('KeyB') && ship.hasBomb) {
    ship.hasBomb = false;
    bombFlash = 0.35;
    for (const a of asteroids) {
      score += POINTS[a.size];
      explode(a.x, a.y, a.size * 5);
    }
    asteroids = [];
  }

  ship.update(dt);
  const asteroidDt = ship.slowTimer > 0 ? dt * SLOW_FACTOR : dt;   // la nave y las balas no se ralentizan
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(asteroidDt));
  particles.forEach(p => p.update(dt));
  powerUps.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);

  // Recoger power-up
  for (const p of powerUps) {
    if (dist(ship, p) < ship.radius + p.radius) {
      p.dead = true;
      if (p.type === 'bomb')      ship.hasBomb     = true;
      else if (p.type === 'shield') ship.shieldTimer = SHIELD_DURATION;
      else if (p.type === 'slow') ship.slowTimer   = SLOW_DURATION;
      else if (p.type === 'boost') ship.boostTimer = BOOST_DURATION;
      else                        ship.spreadTimer = SPREAD_DURATION;
    }
  }
  powerUps = powerUps.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
        const roll = Math.random();
        if (roll < BOMB_DROP_CHANCE)
          powerUps.push(new PowerUp(a.x, a.y, 'bomb'));
        else if (roll < DROP_CHANCE)
          powerUps.push(new PowerUp(a.x, a.y, POWERUP_TYPES[randInt(0, POWERUP_TYPES.length - 1)]));
        newAsteroids.push(...a.split());
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Nave vs asteroide
  if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (dist(ship, a) < ship.radius + a.radius * 0.82) {
        if (ship.shieldTimer > 0) {
          // El escudo absorbe el golpe: se rompe y destruye el asteroide
          ship.shieldTimer = 0;
          ship.invincible  = 1;   // breve gracia para no chocar con los fragmentos
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          asteroids.push(...a.split());
          asteroids = asteroids.filter(x => !x.dead);
        } else {
          killShip();
        }
        break;
      }
    }
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  // Efectos activos, apilados bajo el puntaje
  const effects = [
    ['ABANICO', ship.spreadTimer, POWERUP_COLORS.spread],
    ['ESCUDO',  ship.shieldTimer, POWERUP_COLORS.shield],
    ['LENTO',   ship.slowTimer,   POWERUP_COLORS.slow],
    ['TURBO',   ship.boostTimer,  POWERUP_COLORS.boost],
  ].filter(e => e[1] > 0);
  ctx.textAlign = 'left';
  effects.forEach(([name, t, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(`${name} ${t.toFixed(1)}s`, 14, 46 + i * 20);
  });
  if (ship.hasBomb) {
    ctx.fillStyle = POWERUP_COLORS.bomb;
    ctx.fillText('BOMBA [B]', 14, 46 + effects.length * 20);
  }

}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

// ── Fondo cósmico ─────────────────────────────────────────────────────────────
// Degradado + nebulosas pre-renderizados una sola vez en un canvas offscreen.
const bgCanvas = document.createElement('canvas');
bgCanvas.width = W;
bgCanvas.height = H;
(function buildBackground() {
  const b = bgCanvas.getContext('2d');
  const base = b.createLinearGradient(0, 0, W, H);
  base.addColorStop(0,   '#05061a');
  base.addColorStop(0.5, '#120a2e');
  base.addColorStop(1,   '#071a33');
  b.fillStyle = base;
  b.fillRect(0, 0, W, H);

  const nebulas = [
    [180, 150, 320, '150,60,220'],
    [640, 420, 360, '40,100,230'],
    [420, 320, 260, '220,60,150'],
  ];
  nebulas.forEach(([x, y, r, rgb]) => {
    const g = b.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},0.28)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);
  });
})();

// Estrellas con posición, tamaño y fase de titileo aleatorios
const bgStars = Array.from({ length: 140 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: Math.random() * 1.2 + 0.3,
  base: Math.random() * 0.5 + 0.35,
  speed: Math.random() * 2 + 0.5,
  phase: Math.random() * Math.PI * 2,
}));

function drawBackground(t) {
  ctx.drawImage(bgCanvas, 0, 0);
  bgStars.forEach(s => {
    const a = s.base + Math.sin(t * s.speed + s.phase) * 0.3;
    ctx.fillStyle = `rgba(255,255,255,${Math.max(a, 0.05)})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  });
}

function draw() {
  drawBackground(performance.now() / 1000);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  powerUps.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();

  // Destello de la bomba
  if (bombFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(bombFlash / 0.35, 1) * 0.6})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
