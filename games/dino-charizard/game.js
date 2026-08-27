// Charizard Dash — minigame estilo "Dino do Chrome", mas voador.
// Canvas + requestAnimationFrame, sem dependências externas.

(() => {
  'use strict';

  // ---------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const W = canvas.width;   // 800 — resolução interna fixa do jogo
  const H = canvas.height;  // 450

  const scoreEl = document.getElementById('score');
  const highscoreEl = document.getElementById('highscore');
  const finalScoreEl = document.getElementById('final-score');
  const finalHighscoreEl = document.getElementById('final-highscore');
  const startOverlay = document.getElementById('start-overlay');
  const gameoverOverlay = document.getElementById('gameover-overlay');
  const startBtn = document.getElementById('start-btn');
  const restartBtn = document.getElementById('restart-btn');

  const HIGHSCORE_KEY = 'pokegotchi.dinoCharizard.highscore';

  // ---------------------------------------------------------------------
  // Estado do jogo
  // ---------------------------------------------------------------------
  const STATE = { START: 'start', PLAYING: 'playing', GAMEOVER: 'gameover' };
  let state = STATE.START;

  let highscore = loadHighscore();
  highscoreEl.textContent = highscore;

  const player = {
    x: 130,
    y: H / 2,
    w: 62,
    h: 44,
    vy: 0,
    flapping: false,
    wingPhase: 0,
    tilt: 0,
  };

  const GRAVITY = 1500;        // px/s^2, sempre puxando para baixo
  const THRUST = -3100;        // px/s^2 aplicado enquanto bate asas
  const MAX_FALL_SPEED = 620;  // px/s
  const MAX_RISE_SPEED = -560; // px/s

  let obstacles = [];
  let particles = []; // partículas de fumaça/faíscas do fôlego do Charizard
  let bgOffset = 0;
  let score = 0;
  let elapsedTime = 0;
  let spawnTimer = 0;
  let nextSpawnIn = 1.1;
  let lastTimestamp = null;
  let rafId = null;

  // Velocidade base do mundo (obstáculos) e sua aceleração ao longo do tempo
  const BASE_SPEED = 260;
  const MAX_SPEED = 640;
  const SPEED_RAMP = 6.5; // px/s ganho por segundo decorrido

  function currentWorldSpeed() {
    return Math.min(MAX_SPEED, BASE_SPEED + elapsedTime * SPEED_RAMP);
  }

  // ---------------------------------------------------------------------
  // Utilitários
  // ---------------------------------------------------------------------
  function loadHighscore() {
    try {
      return parseInt(localStorage.getItem(HIGHSCORE_KEY), 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveHighscore(value) {
    try {
      localStorage.setItem(HIGHSCORE_KEY, String(value));
    } catch (e) {
      /* localStorage indisponível — ignora silenciosamente */
    }
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // ---------------------------------------------------------------------
  // Obstáculos ("pokémons-like" atacando)
  // ---------------------------------------------------------------------
  const OBSTACLE_TYPES = ['fireball', 'flyer', 'spike'];

  function spawnObstacle() {
    const type = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
    const margin = 40;
    let w, h;

    if (type === 'fireball') {
      w = h = rand(28, 40);
    } else if (type === 'flyer') {
      w = rand(50, 64);
      h = rand(34, 44);
    } else {
      w = rand(34, 46);
      h = rand(40, 56);
    }

    const y = rand(margin, H - margin - h);

    obstacles.push({
      type,
      x: W + w,
      y,
      w,
      h,
      wobblePhase: rand(0, Math.PI * 2),
      wobbleSpeed: rand(1.5, 3),
      wobbleAmount: rand(10, 28),
      baseY: y,
      passed: false,
    });
  }

  function updateObstacles(dt) {
    const speed = currentWorldSpeed();

    for (const o of obstacles) {
      o.x -= speed * dt;

      if (o.type === 'fireball' || o.type === 'flyer') {
        o.wobblePhase += o.wobbleSpeed * dt;
        o.y = clamp(o.baseY + Math.sin(o.wobblePhase) * o.wobbleAmount, 10, H - o.h - 10);
      }

      // Rastro de partículas para bolas de fogo
      if (o.type === 'fireball' && Math.random() < 0.6) {
        particles.push({
          x: o.x + o.w * 0.2,
          y: o.y + o.h / 2 + rand(-4, 4),
          vx: rand(20, 60),
          vy: rand(-20, 20),
          life: rand(0.25, 0.5),
          maxLife: 0.5,
          color: Math.random() < 0.5 ? '#ffcf4d' : '#ff5a3c',
          size: rand(2, 5),
        });
      }

      if (!o.passed && o.x + o.w < player.x) {
        o.passed = true;
        score += 5; // bônus por desviar de um obstáculo
      }
    }

    obstacles = obstacles.filter((o) => o.x + o.w > -20);
  }

  // ---------------------------------------------------------------------
  // Partículas (fumaça do bater de asas + faíscas)
  // ---------------------------------------------------------------------
  function updateParticles(dt) {
    for (const p of particles) {
      p.x -= (currentWorldSpeed() * 0.3) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);
  }

  function spawnFlapParticles() {
    for (let i = 0; i < 4; i++) {
      particles.push({
        x: player.x - player.w * 0.3,
        y: player.y + player.h * 0.6 + rand(-6, 6),
        vx: rand(-40, -10),
        vy: rand(10, 50),
        life: rand(0.3, 0.6),
        maxLife: 0.6,
        color: '#b8aed6',
        size: rand(2, 4),
      });
    }
  }

  // ---------------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------------
  function updatePlayer(dt) {
    let accel = GRAVITY;
    if (player.flapping) {
      accel += THRUST;
    }

    player.vy += accel * dt;
    player.vy = clamp(player.vy, MAX_RISE_SPEED, MAX_FALL_SPEED);
    player.y += player.vy * dt;
    player.y = clamp(player.y, player.h / 2, H - player.h / 2);

    // Inclinação visual conforme sobe/desce
    const targetTilt = clamp(player.vy / 700, -0.5, 0.6);
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 8);

    player.wingPhase += dt * (player.flapping ? 16 : 9);
  }

  // ---------------------------------------------------------------------
  // Colisão (bounding box com hitbox levemente reduzida p/ jogo justo)
  // ---------------------------------------------------------------------
  function checkCollisions() {
    const pad = 8;
    const px1 = player.x - player.w / 2 + pad;
    const py1 = player.y - player.h / 2 + pad;
    const px2 = player.x + player.w / 2 - pad;
    const py2 = player.y + player.h / 2 - pad;

    for (const o of obstacles) {
      const ox1 = o.x;
      const oy1 = o.y;
      const ox2 = o.x + o.w;
      const oy2 = o.y + o.h;

      if (px1 < ox2 && px2 > ox1 && py1 < oy2 && py2 > oy1) {
        return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------
  // Desenho
  // ---------------------------------------------------------------------
  function drawBackground() {
    // Céu em gradiente já vem do CSS do canvas; aqui desenhamos "montanhas" e nuvens parallax
    bgOffset -= currentWorldSpeed() * 0.15 * (1 / 60);

    ctx.save();

    // Nuvens simples (parallax lento)
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    const cloudSpacing = 220;
    const cloudOffset = ((bgOffset * 0.6) % cloudSpacing + cloudSpacing) % cloudSpacing;
    for (let i = -1; i < W / cloudSpacing + 2; i++) {
      const cx = i * cloudSpacing + cloudOffset;
      const cy = 60 + (i % 3) * 40;
      drawCloud(cx, cy);
    }

    // Silhueta de montanhas ao fundo
    ctx.fillStyle = 'rgba(20, 14, 36, 0.35)';
    const mSpacing = 180;
    const mOffset = ((bgOffset * 0.9) % mSpacing + mSpacing) % mSpacing;
    ctx.beginPath();
    ctx.moveTo(-50, H);
    for (let i = -1; i < W / mSpacing + 2; i++) {
      const mx = i * mSpacing + mOffset;
      ctx.lineTo(mx, H - 90);
      ctx.lineTo(mx + mSpacing / 2, H - 150);
    }
    ctx.lineTo(W + 50, H);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawCloud(x, y) {
    ctx.beginPath();
    ctx.ellipse(x, y, 30, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 22, y + 4, 22, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 20, y + 5, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer() {
    const { x, y, w, h, tilt, wingPhase } = player;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    // Cauda + chama
    ctx.fillStyle = '#c53d24';
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, h * 0.05);
    ctx.quadraticCurveTo(-w * 0.75, h * 0.15, -w * 0.68, -h * 0.1);
    ctx.quadraticCurveTo(-w * 0.6, -h * 0.02, -w * 0.4, -h * 0.15);
    ctx.closePath();
    ctx.fill();

    const flameFlicker = 0.7 + Math.sin(wingPhase * 2) * 0.3;
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.moveTo(-w * 0.68, -h * 0.1);
    ctx.quadraticCurveTo(-w * 0.85, -h * 0.28 * flameFlicker, -w * 0.7, -h * 0.42 * flameFlicker);
    ctx.quadraticCurveTo(-w * 0.6, -h * 0.2, -w * 0.55, -h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.ellipse(-w * 0.68, -h * 0.18 * flameFlicker, 4, 8 * flameFlicker, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Asa de trás (desenhada primeiro para ficar atrás do corpo)
    const wingFlap = Math.sin(wingPhase) * 0.6;
    ctx.fillStyle = '#e8532f';
    ctx.save();
    ctx.translate(-w * 0.05, -h * 0.05);
    ctx.rotate(-0.5 + wingFlap);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-w * 0.55, -h * 0.55);
    ctx.lineTo(-w * 0.15, -h * 0.1);
    ctx.lineTo(-w * 0.45, h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Corpo
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.42, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Barriga clara
    ctx.fillStyle = '#ffd8a8';
    ctx.beginPath();
    ctx.ellipse(-w * 0.02, h * 0.14, w * 0.26, h * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Asa da frente (por cima do corpo)
    ctx.fillStyle = '#ff7a4a';
    ctx.save();
    ctx.translate(w * 0.02, -h * 0.1);
    ctx.rotate(-0.35 - wingFlap);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-w * 0.5, -h * 0.6);
    ctx.lineTo(-w * 0.1, -h * 0.15);
    ctx.lineTo(-w * 0.4, h * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Pescoço + cabeça
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.ellipse(w * 0.38, -h * 0.12, w * 0.22, h * 0.26, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Focinho
    ctx.beginPath();
    ctx.ellipse(w * 0.56, -h * 0.06, w * 0.13, h * 0.14, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Chifres
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, -h * 0.32);
    ctx.lineTo(w * 0.24, -h * 0.5);
    ctx.lineTo(w * 0.36, -h * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.42, -h * 0.32);
    ctx.lineTo(w * 0.44, -h * 0.52);
    ctx.lineTo(w * 0.5, -h * 0.32);
    ctx.closePath();
    ctx.fill();

    // Olho
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.ellipse(w * 0.46, -h * 0.14, 3.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawObstacle(o) {
    ctx.save();
    if (o.type === 'fireball') {
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const grad = ctx.createRadialGradient(cx, cy, o.w * 0.05, cx, cy, o.w * 0.55);
      grad.addColorStop(0, '#fff2c2');
      grad.addColorStop(0.4, '#ffcf4d');
      grad.addColorStop(0.75, '#ff7a3d');
      grad.addColorStop(1, '#d9531a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, o.w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.type === 'flyer') {
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const flap = Math.sin(elapsedTime * 12 + o.wobblePhase) * 0.5;

      // asas
      ctx.fillStyle = '#7a5fb8';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.ellipse(0, -o.h * 0.1 * (1 + flap), o.w * 0.5, o.h * 0.28, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, o.h * 0.1 * (1 + flap), o.w * 0.5, o.h * 0.28, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // corpo
      ctx.fillStyle = '#4fb0e8';
      ctx.beginPath();
      ctx.ellipse(cx, cy, o.w * 0.28, o.h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      // olhos
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(cx + o.w * 0.12, cy - o.h * 0.05, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // "spike" — criatura pontiaguda tipo rocha/pedra viva
      const cx = o.x + o.w / 2;
      const top = o.y;
      const bottom = o.y + o.h;
      const grad = ctx.createLinearGradient(o.x, top, o.x, bottom);
      grad.addColorStop(0, '#8a7fb8');
      grad.addColorStop(1, '#4a3a6b');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(o.x + o.w, o.y + o.h * 0.4);
      ctx.lineTo(o.x + o.w * 0.72, bottom);
      ctx.lineTo(o.x + o.w * 0.28, bottom);
      ctx.lineTo(o.x, o.y + o.h * 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(cx, o.y + o.h * 0.42, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawParticles();
    for (const o of obstacles) drawObstacle(o);
    drawPlayer();
  }

  // ---------------------------------------------------------------------
  // Loop principal
  // ---------------------------------------------------------------------
  function update(dt) {
    elapsedTime += dt;
    score += dt * 12; // pontuação por distância percorrida

    updatePlayer(dt);

    if (player.flapping && Math.random() < 0.5) {
      spawnFlapParticles();
    }

    spawnTimer += dt;
    if (spawnTimer >= nextSpawnIn) {
      spawnTimer = 0;
      const speedFactor = currentWorldSpeed() / BASE_SPEED;
      nextSpawnIn = rand(0.9, 1.6) / Math.min(1.8, speedFactor);
      spawnObstacle();
    }

    updateObstacles(dt);
    updateParticles(dt);

    scoreEl.textContent = Math.floor(score);

    if (checkCollisions()) {
      endGame();
    }
  }

  function loop(timestamp) {
    if (lastTimestamp === null) lastTimestamp = timestamp;
    let dt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;
    dt = Math.min(dt, 1 / 20); // evita saltos grandes se a aba ficar em background

    if (state === STATE.PLAYING) {
      update(dt);
    } else {
      // mesmo fora do jogo, mantemos partículas/plano de fundo suaves parados
    }

    render();

    rafId = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------
  // Controle de estado do jogo
  // ---------------------------------------------------------------------
  function resetGame() {
    player.y = H / 2;
    player.vy = 0;
    player.tilt = 0;
    obstacles = [];
    particles = [];
    score = 0;
    elapsedTime = 0;
    spawnTimer = 0;
    nextSpawnIn = 1.1;
  }

  function startGame() {
    resetGame();
    state = STATE.PLAYING;
    startOverlay.classList.add('hidden');
    gameoverOverlay.classList.add('hidden');
  }

  function endGame() {
    state = STATE.GAMEOVER;
    const finalScore = Math.floor(score);

    if (finalScore > highscore) {
      highscore = finalScore;
      saveHighscore(highscore);
    }

    highscoreEl.textContent = highscore;
    finalScoreEl.textContent = finalScore;
    finalHighscoreEl.textContent = highscore;
    gameoverOverlay.classList.remove('hidden');
  }

  // ---------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------
  function setFlapping(on) {
    if (on && state === STATE.START) {
      startGame();
    }
    if (state === STATE.PLAYING) {
      player.flapping = on;
    } else if (!on) {
      player.flapping = false;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (e.repeat) return;
      setFlapping(true);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      setFlapping(false);
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    setFlapping(true);
  });
  window.addEventListener('mouseup', () => setFlapping(false));

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    setFlapping(true);
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    setFlapping(false);
  }, { passive: false });
  canvas.addEventListener('touchcancel', () => setFlapping(false));

  startBtn.addEventListener('click', () => startGame());
  restartBtn.addEventListener('click', () => startGame());

  // ---------------------------------------------------------------------
  // Início
  // ---------------------------------------------------------------------
  render();
  rafId = requestAnimationFrame(loop);
})();
