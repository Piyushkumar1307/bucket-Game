const scenes = {
  splash: document.getElementById('scene-splash'),
  register: document.getElementById('scene-register'),
  game: document.getElementById('scene-game'),
  score: document.getElementById('scene-score'),
  leaderboard: document.getElementById('scene-leaderboard'),
};

let currentScene = 'splash';
let player = null;
let game = null;

function showScene(name) {
  Object.values(scenes).forEach((el) => {
    el.classList.remove('active', 'exit');
  });
  if (scenes[currentScene]) {
    scenes[currentScene].classList.add('exit');
  }
  setTimeout(() => {
    Object.values(scenes).forEach((el) => el.classList.remove('exit'));
    scenes[name].classList.add('active');
    currentScene = name;
  }, 300);
}

function initFruitRain() {
  const container = document.querySelector('.fruit-rain');
  const emojis = ['🍎', '🍊', '🍋', '🍇', '🍓', '🍑'];
  for (let i = 0; i < 12; i++) {
    const span = document.createElement('span');
    span.textContent = emojis[i % emojis.length];
    span.style.left = `${Math.random() * 100}%`;
    span.style.animationDuration = `${4 + Math.random() * 6}s`;
    span.style.animationDelay = `${Math.random() * 5}s`;
    container.appendChild(span);
  }
}

function updateHUD(score, lives) {
  document.getElementById('hud-score').textContent = score;
  const hearts = '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(Math.max(0, 3 - lives));
  document.getElementById('hud-lives').textContent = hearts;
}

function showCombo(combo) {
  const popup = document.getElementById('combo-popup');
  popup.textContent = `${combo}x COMBO! 🔥`;
  popup.classList.remove('hidden');
  popup.style.animation = 'none';
  popup.offsetHeight;
  popup.style.animation = '';
  setTimeout(() => popup.classList.add('hidden'), 800);
}

function initGame() {
  const canvas = document.getElementById('game-canvas');
  game = new Game(canvas, {
    onScoreChange: (score) => updateHUD(score, game.lives),
    onLivesChange: (lives) => updateHUD(game.score, lives),
    onCatchFruit: (combo) => {
      if (combo >= 3) {
        Sound.playCombo(combo);
      } else {
        Sound.playCatch();
      }
    },
    onCatchBomb: () => Sound.playBomb(),
    onCombo: showCombo,
    onBombHit: () => {
      scenes.game.classList.add('shake');
      setTimeout(() => scenes.game.classList.remove('shake'), 400);
    },
    onGameOver: async (score) => {
      Sound.stopBgMusic();
      Sound.playGameOver();
      document.getElementById('final-score').textContent = score;
      document.getElementById('score-player-name').textContent = player ? `Great job, ${player.name}!` : '';
      showScene('score');
      if (player) {
        try {
          await API.saveScore(player.id, score);
        } catch (err) {
          console.error('Failed to save score:', err);
        }
      }
    },
  });

  function handleMove(clientX) {
    const rect = canvas.getBoundingClientRect();
    game.moveBucket(clientX - rect.left);
  }

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    handleMove(e.touches[0].clientX);
  }, { passive: false });

  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handleMove(e.touches[0].clientX);
  }, { passive: false });

  canvas.addEventListener('mousemove', (e) => {
    if (currentScene === 'game') handleMove(e.clientX);
  });

  window.addEventListener('resize', () => {
    if (game && currentScene === 'game') game.resize();
  });
}

async function loadLeaderboard() {
  const list = document.getElementById('leaderboard-list');
  list.innerHTML = '<p class="loading">Loading...</p>';
  try {
    const entries = await API.getLeaderboard();
    if (entries.length === 0) {
      list.innerHTML = '<p class="empty-msg">No scores yet. Be the first!</p>';
      return;
    }
    list.innerHTML = entries
      .map((entry, i) => {
        const rankClass = i < 3 ? `rank-${i + 1}` : '';
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        return `
          <div class="leaderboard-item" style="animation-delay:${i * 0.08}s">
            <span class="rank ${rankClass}">${medal}</span>
            <div class="lb-info">
              <div class="lb-name">${escapeHtml(entry.name)}</div>
              <div class="lb-city">${escapeHtml(entry.city)}</div>
            </div>
            <span class="lb-score">${entry.score}</span>
          </div>`;
      })
      .join('');
  } catch (err) {
    list.innerHTML = '<p class="empty-msg">Could not load leaderboard</p>';
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

document.getElementById('btn-start').addEventListener('click', () => {
  Sound.unlock();
  Sound.playClick();
  showScene('register');
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorEl = document.getElementById('register-error');
  errorEl.textContent = '';
  const name = document.getElementById('name').value.trim();
  const city = document.getElementById('city').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const btn = document.getElementById('btn-register');
  btn.disabled = true;
  btn.textContent = 'Loading...';
  try {
    player = await API.register(name, city, phone);
    Sound.playGameStart();
    showScene('game');
    setTimeout(() => {
      game.start();
      Sound.startBgMusic();
    }, 400);
  } catch (err) {
    errorEl.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Start Game';
  }
});

document.getElementById('btn-leaderboard').addEventListener('click', () => {
  Sound.playClick();
  showScene('leaderboard');
  loadLeaderboard();
});

document.getElementById('btn-play-again').addEventListener('click', () => {
  Sound.playClick();
  showScene('register');
});

document.getElementById('btn-home').addEventListener('click', () => {
  Sound.playClick();
  player = null;
  document.getElementById('register-form').reset();
  showScene('splash');
});

initFruitRain();
initGame();
