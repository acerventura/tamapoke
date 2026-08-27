/* Tamagotchi (Charflame) — mecânica core: decaimento de stats, ações do jogador,
 * evolução por idade e troca de expressões visuais. Sem dependências externas. */
(() => {
  'use strict';

  // ---------- Configuração ----------
  const TICK_MS = 2000; // intervalo de decaimento dos stats

  const DECAY = { hunger: 1.2, energy: 0.8, mood: 1.0 };
  const SLEEP_REGEN_ENERGY = 9;
  const SLEEP_DECAY = { hunger: 0.4, mood: 0.3 };

  const FEED_GAIN = { hunger: 28, mood: 4 };
  const PLAY_EFFECT = { mood: 22, energy: -16, hunger: -6 };
  const PLAY_MIN_ENERGY = 15;

  const SICK_THRESHOLD = 15; // qualquer stat abaixo disso conta como crítico
  const SICK_TICKS_NEEDED = 6; // ~12s de estado crítico contínuo para adoecer
  const CURE_THRESHOLD = 40; // todos os stats precisam estar acima disso
  const CURE_TICKS_NEEDED = 3; // por N ticks seguidos para curar

  const STAGE_THRESHOLDS = [
    { key: 'baby', label: 'Bebê', maxAge: 30 },
    { key: 'young', label: 'Jovem', maxAge: 90 },
    { key: 'adult', label: 'Adulto', maxAge: Infinity },
  ];

  // ---------- Estado ----------
  const state = {
    hunger: 100,
    energy: 100,
    mood: 100,
    age: 0, // em ticks
    sleeping: false,
    sick: false,
    criticalStreak: 0,
    recoveryStreak: 0,
  };

  // ---------- Referências DOM ----------
  const el = {
    petSvg: document.getElementById('petSvg'),
    stageLabel: document.getElementById('stageLabel'),
    moodCaption: document.getElementById('moodCaption'),
    hungerBar: document.getElementById('hungerBar'),
    energyBar: document.getElementById('energyBar'),
    moodBar: document.getElementById('moodBar'),
    ageBar: document.getElementById('ageBar'),
    hungerValue: document.getElementById('hungerValue'),
    energyValue: document.getElementById('energyValue'),
    moodValue: document.getElementById('moodValue'),
    ageValue: document.getElementById('ageValue'),
    feedBtn: document.getElementById('feedBtn'),
    playBtn: document.getElementById('playBtn'),
    sleepBtn: document.getElementById('sleepBtn'),
    logMessage: document.getElementById('logMessage'),
  };

  // ---------- Utilidades ----------
  function clamp(value, min = 0, max = 100) {
    return Math.max(min, Math.min(max, value));
  }

  function currentStage() {
    return STAGE_THRESHOLDS.find((s) => state.age < s.maxAge) || STAGE_THRESHOLDS[STAGE_THRESHOLDS.length - 1];
  }

  function formatAge(ageTicks) {
    const totalSeconds = ageTicks * (TICK_MS / 1000);
    const m = Math.floor(totalSeconds / 60);
    const s = Math.floor(totalSeconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function log(message) {
    el.logMessage.textContent = message;
  }

  // ---------- Lógica de doença ----------
  function updateSickness() {
    const isCritical = state.hunger < SICK_THRESHOLD || state.energy < SICK_THRESHOLD || state.mood < SICK_THRESHOLD;

    if (!state.sick) {
      if (isCritical) {
        state.criticalStreak += 1;
        if (state.criticalStreak >= SICK_TICKS_NEEDED) {
          state.sick = true;
          state.recoveryStreak = 0;
          log('Seu Charflame ficou doente de tanto descuido! Cuide bem dele.');
        }
      } else {
        state.criticalStreak = 0;
      }
    } else {
      const isHealthy = state.hunger >= CURE_THRESHOLD && state.energy >= CURE_THRESHOLD && state.mood >= CURE_THRESHOLD;
      if (isHealthy) {
        state.recoveryStreak += 1;
        if (state.recoveryStreak >= CURE_TICKS_NEEDED) {
          state.sick = false;
          state.criticalStreak = 0;
          log('Seu Charflame se recuperou! Ele está saudável de novo.');
        }
      } else {
        state.recoveryStreak = 0;
      }
    }
  }

  // ---------- Determina expressão visual ----------
  function computeVisualState() {
    if (state.sick) return 'sick';
    if (state.sleeping) return 'sleeping';
    if (state.hunger < 30) return 'hungry';
    if (state.energy < 25) return 'sleeping'; // "cansado" reaproveita o visual de sono
    return 'happy';
  }

  function captionFor(visual) {
    if (visual === 'sick') return 'Ele não está se sentindo bem...';
    if (visual === 'sleeping') return state.sleeping ? 'Zzz... dormindo tranquilo.' : 'Ele está cansado e precisa descansar.';
    if (visual === 'hungry') return 'Está com fome! Que tal alimentá-lo?';
    return 'Ele parece feliz!';
  }

  // ---------- Tick de decaimento ----------
  function tick() {
    state.age += 1;

    if (state.sleeping) {
      state.energy = clamp(state.energy + SLEEP_REGEN_ENERGY);
      state.hunger = clamp(state.hunger - SLEEP_DECAY.hunger);
      state.mood = clamp(state.mood - SLEEP_DECAY.mood);
      if (state.energy >= 100) {
        state.sleeping = false;
        log('Seu Charflame acordou revigorado!');
      }
    } else {
      state.hunger = clamp(state.hunger - DECAY.hunger);
      state.energy = clamp(state.energy - DECAY.energy);
      state.mood = clamp(state.mood - DECAY.mood);
    }

    updateSickness();
    render();
  }

  // ---------- Ações do jogador ----------
  function feed() {
    if (state.sleeping) return;
    state.hunger = clamp(state.hunger + FEED_GAIN.hunger);
    state.mood = clamp(state.mood + FEED_GAIN.mood);
    log('Nham nham! Ele adorou a comida.');
    render();
  }

  function play() {
    if (state.sleeping) return;
    if (state.energy < PLAY_MIN_ENERGY) {
      log('Ele está cansado demais para brincar agora.');
      return;
    }
    state.mood = clamp(state.mood + PLAY_EFFECT.mood);
    state.energy = clamp(state.energy + PLAY_EFFECT.energy);
    state.hunger = clamp(state.hunger + PLAY_EFFECT.hunger);
    log('Que divertido! Ele brincou bastante.');
    render();
  }

  function toggleSleep() {
    state.sleeping = !state.sleeping;
    log(state.sleeping ? 'Seu Charflame foi dormir. Zzz...' : 'Seu Charflame acordou!');
    render();
  }

  // ---------- Renderização ----------
  function render() {
    // Barras
    el.hungerBar.style.width = `${state.hunger}%`;
    el.energyBar.style.width = `${state.energy}%`;
    el.moodBar.style.width = `${state.mood}%`;

    el.hungerValue.textContent = Math.round(state.hunger);
    el.energyValue.textContent = Math.round(state.energy);
    el.moodValue.textContent = Math.round(state.mood);

    el.hungerBar.classList.toggle('low', state.hunger < 25);
    el.energyBar.classList.toggle('low', state.energy < 25);
    el.moodBar.classList.toggle('low', state.mood < 25);

    // Idade / estágio
    const stage = currentStage();
    const stageIndex = STAGE_THRESHOLDS.findIndex((s) => s.key === stage.key);
    const prevMax = stageIndex > 0 ? STAGE_THRESHOLDS[stageIndex - 1].maxAge : 0;
    const span = stage.maxAge === Infinity ? 60 : stage.maxAge - prevMax;
    const progressInStage = stage.maxAge === Infinity ? span : state.age - prevMax;
    el.ageBar.style.width = `${clamp((progressInStage / span) * 100)}%`;
    el.ageValue.textContent = formatAge(state.age);
    el.stageLabel.textContent = `Estágio: ${stage.label}`;

    // Expressão visual
    const visual = computeVisualState();
    el.petSvg.classList.remove('state-happy', 'state-hungry', 'state-sleeping', 'state-sick');
    el.petSvg.classList.add(`state-${visual}`);
    el.moodCaption.textContent = captionFor(visual);

    // Botões
    el.feedBtn.disabled = state.sleeping || state.hunger >= 99;
    el.playBtn.disabled = state.sleeping || state.energy < PLAY_MIN_ENERGY;
    el.sleepBtn.textContent = state.sleeping ? '☀️ Acordar' : '💤 Dormir';
  }

  // ---------- Eventos ----------
  el.feedBtn.addEventListener('click', feed);
  el.playBtn.addEventListener('click', play);
  el.sleepBtn.addEventListener('click', toggleSleep);

  // ---------- Início ----------
  render();
  setInterval(tick, TICK_MS);
})();
