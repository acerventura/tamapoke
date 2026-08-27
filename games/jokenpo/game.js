(function () {
  "use strict";

  // ---------- Config ----------
  var WINS_NEEDED = 3; // melhor de 5 (primeiro a 3 vitórias)
  var MOVES = ["pedra", "papel", "tesoura"];
  var MOVE_ICONS = { pedra: "🪨", papel: "📄", tesoura: "✂️" };
  var MOVE_LABELS = { pedra: "Pedra", papel: "Papel", tesoura: "Tesoura" };

  // pedra > tesoura, tesoura > papel, papel > pedra
  var BEATS = { pedra: "tesoura", tesoura: "papel", papel: "pedra" };

  // ---------- State ----------
  var state = {
    playerScore: 0,
    cpuScore: 0,
    round: 1,
    lastPlayerMove: null,
    locked: false, // true while animation/result is showing, blocks input
  };

  // ---------- DOM refs ----------
  var els = {
    playerBubble: document.getElementById("player-bubble"),
    cpuBubble: document.getElementById("cpu-bubble"),
    playerMonster: document.getElementById("player-monster"),
    cpuMonster: document.getElementById("cpu-monster"),
    playerFighter: document.getElementById("player-fighter"),
    cpuFighter: document.getElementById("cpu-fighter"),
    roundMessage: document.getElementById("round-message"),
    playerScoreEl: document.getElementById("player-score"),
    cpuScoreEl: document.getElementById("cpu-score"),
    roundNumberEl: document.getElementById("round-number"),
    controls: document.getElementById("controls"),
    moveButtons: Array.prototype.slice.call(document.querySelectorAll(".jk-move-btn")),
    resultOverlay: document.getElementById("result-overlay"),
    resultTitle: document.getElementById("result-title"),
    resultMessage: document.getElementById("result-message"),
    playAgainBtn: document.getElementById("play-again-btn"),
  };

  // ---------- CPU move selection ----------
  // Jogada majoritariamente aleatória, com uma leve tendência (30%) a jogar
  // a jogada que vence a última jogada do jogador, para dar uma sensação de desafio.
  function pickCpuMove() {
    if (state.lastPlayerMove && Math.random() < 0.3) {
      // encontra a jogada que vence a última jogada do jogador
      for (var i = 0; i < MOVES.length; i++) {
        if (BEATS[MOVES[i]] === state.lastPlayerMove) {
          return MOVES[i];
        }
      }
    }
    return MOVES[Math.floor(Math.random() * MOVES.length)];
  }

  // ---------- Round resolution ----------
  // Retorna "player", "cpu" ou "tie"
  function resolveRound(playerMove, cpuMove) {
    if (playerMove === cpuMove) return "tie";
    if (BEATS[playerMove] === cpuMove) return "player";
    return "cpu";
  }

  function setBubble(el, move) {
    el.textContent = MOVE_ICONS[move];
  }

  function resetBubbles() {
    els.playerBubble.textContent = "?";
    els.cpuBubble.textContent = "?";
  }

  function setControlsEnabled(enabled) {
    els.moveButtons.forEach(function (btn) {
      btn.disabled = !enabled;
    });
  }

  function clearAnimClasses() {
    [els.playerMonster, els.cpuMonster].forEach(function (m) {
      m.classList.remove("jk-attack", "jk-hit");
    });
    [els.playerFighter, els.cpuFighter].forEach(function (f) {
      f.classList.remove("jk-winner", "jk-loser");
    });
    els.roundMessage.classList.remove("jk-win", "jk-lose", "jk-tie");
  }

  function playRound(playerMove) {
    if (state.locked) return;
    state.locked = true;
    setControlsEnabled(false);
    clearAnimClasses();

    var cpuMove = pickCpuMove();
    state.lastPlayerMove = playerMove;

    setBubble(els.playerBubble, playerMove);
    setBubble(els.cpuBubble, cpuMove);

    var outcome = resolveRound(playerMove, cpuMove);

    // Animate attacker / defender
    window.requestAnimationFrame(function () {
      if (outcome === "player") {
        els.playerMonster.classList.add("jk-attack");
        els.cpuMonster.classList.add("jk-hit");
        els.playerFighter.classList.add("jk-winner");
        els.cpuFighter.classList.add("jk-loser");
      } else if (outcome === "cpu") {
        els.cpuMonster.classList.add("jk-attack");
        els.playerMonster.classList.add("jk-hit");
        els.cpuFighter.classList.add("jk-winner");
        els.playerFighter.classList.add("jk-loser");
      }
    });

    var message;
    if (outcome === "tie") {
      message = "Empate! Ambos jogaram " + MOVE_LABELS[playerMove] + ".";
      els.roundMessage.classList.add("jk-tie");
    } else if (outcome === "player") {
      state.playerScore++;
      message =
        MOVE_LABELS[playerMove] +
        " vence " +
        MOVE_LABELS[cpuMove] +
        "! Você venceu a rodada.";
      els.roundMessage.classList.add("jk-win");
    } else {
      state.cpuScore++;
      message =
        MOVE_LABELS[cpuMove] +
        " vence " +
        MOVE_LABELS[playerMove] +
        "! CPU venceu a rodada.";
      els.roundMessage.classList.add("jk-lose");
    }
    els.roundMessage.textContent = message;

    els.playerScoreEl.textContent = state.playerScore;
    els.cpuScoreEl.textContent = state.cpuScore;

    // Check for match end
    var matchOver =
      state.playerScore >= WINS_NEEDED || state.cpuScore >= WINS_NEEDED;

    if (matchOver) {
      window.setTimeout(showResult, 900);
    } else {
      state.round++;
      window.setTimeout(function () {
        els.roundNumberEl.textContent = state.round;
        state.locked = false;
        setControlsEnabled(true);
      }, 900);
    }
  }

  function showResult() {
    var playerWon = state.playerScore > state.cpuScore;
    els.resultTitle.textContent = playerWon
      ? "🔥 Você venceu a partida!"
      : "💧 A CPU venceu a partida!";
    els.resultMessage.textContent =
      "Placar final: Você " +
      state.playerScore +
      " x " +
      state.cpuScore +
      " CPU";
    els.resultOverlay.classList.add("jk-visible");
  }

  function resetGame() {
    state.playerScore = 0;
    state.cpuScore = 0;
    state.round = 1;
    state.lastPlayerMove = null;
    state.locked = false;

    els.playerScoreEl.textContent = "0";
    els.cpuScoreEl.textContent = "0";
    els.roundNumberEl.textContent = "1";
    els.roundMessage.textContent = "Escolha sua jogada!";
    clearAnimClasses();
    resetBubbles();
    setControlsEnabled(true);
    els.resultOverlay.classList.remove("jk-visible");
  }

  // ---------- Event wiring ----------
  els.moveButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var move = btn.getAttribute("data-move");
      if (MOVES.indexOf(move) !== -1) {
        playRound(move);
      }
    });
  });

  els.playAgainBtn.addEventListener("click", resetGame);

  // ---------- Init ----------
  resetGame();
})();
