const FRUITS = ['🍎', '🍊', '🍋', '🍇', '🍓', '🍑', '🍌', '🍉'];
const BOMB = '💣';
const FRUIT_POINTS = 10;
const COMBO_BONUS = 5;

class Particle {
  constructor(x, y, color, emoji) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 8;
    this.vy = (Math.random() - 0.5) * 8 - 3;
    this.life = 1;
    this.decay = 0.02 + Math.random() * 0.02;
    this.color = color;
    this.emoji = emoji;
    this.size = 12 + Math.random() * 8;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.15;
    this.life -= this.decay;
  }

  draw(ctx) {
    ctx.globalAlpha = Math.max(0, this.life);
    if (this.emoji) {
      ctx.font = `${this.size}px serif`;
      ctx.textAlign = 'center';
      ctx.fillText(this.emoji, this.x, this.y);
    } else {
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

class FallingItem {
  constructor(canvas, isBomb = false, fallSpeed = 2.5) {
    this.canvas = canvas;
    this.radius = 28;
    this.x = this.radius + Math.random() * (canvas.width - this.radius * 2);
    this.y = -this.radius;
    this.isBomb = isBomb;
    this.emoji = isBomb ? BOMB : FRUITS[Math.floor(Math.random() * FRUITS.length)];
    this.speed = fallSpeed;
    this.rotation = 0;
    this.rotSpeed = (Math.random() - 0.5) * 0.06;
    this.wobble = Math.random() * Math.PI * 2;
  }

  update() {
    this.y += this.speed;
    this.rotation += this.rotSpeed;
    this.wobble += 0.05;
    this.x += Math.sin(this.wobble) * 0.5;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    if (this.isBomb) {
      ctx.shadowColor = '#ff4444';
      ctx.shadowBlur = 15;
    } else {
      ctx.shadowColor = 'rgba(255, 217, 61, 0.5)';
      ctx.shadowBlur = 10;
    }
    ctx.font = `${this.radius * 1.6}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.emoji, 0, 0);
    ctx.restore();
  }

  hitsBucket(bucket) {
    return (
      this.y + this.radius > bucket.y &&
      this.y - this.radius < bucket.y + bucket.height &&
      this.x > bucket.x &&
      this.x < bucket.x + bucket.width
    );
  }

  isOffScreen() {
    return this.y - this.radius > this.canvas.height;
  }
}

class Bucket {
  constructor(canvas) {
    this.canvas = canvas;
    this.width = 90;
    this.height = 60;
    this.x = canvas.width / 2 - this.width / 2;
    this.y = canvas.height - this.height - 20;
    this.targetX = this.x;
    this.emoji = '🪣';
  }

  resize(canvas) {
    this.canvas = canvas;
    this.y = canvas.height - this.height - 20;
    this.x = Math.min(this.x, canvas.width - this.width);
    this.targetX = this.x;
  }

  moveTo(x) {
    this.targetX = Math.max(0, Math.min(x - this.width / 2, this.canvas.width - this.width));
  }

  update() {
    this.x += (this.targetX - this.x) * 0.25;
  }

  draw(ctx) {
    ctx.save();
    ctx.shadowColor = 'rgba(124, 92, 255, 0.6)';
    ctx.shadowBlur = 20;
    ctx.font = `${this.height}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(this.emoji, this.x + this.width / 2, this.y + this.height);
    ctx.restore();
  }
}

class Game {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;
    this.running = false;
    this.score = 0;
    this.lives = 3;
    this.combo = 0;
    this.items = [];
    this.particles = [];
    this.bucket = new Bucket(canvas);
    this.spawnTimer = 0;
    this.elapsedTime = 0;
    this.shakeTimer = 0;
    this.flashTimer = 0;
    this.animationId = null;
    this.lastTime = 0;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height - 60;
    this.bucket.resize(this.canvas);
  }

  start() {
    this.running = true;
    this.score = 0;
    this.lives = 3;
    this.combo = 0;
    this.items = [];
    this.particles = [];
    this.elapsedTime = 0;
    this.spawnTimer = 0;
    this.lastTime = performance.now();
    this.resize();
    this.callbacks.onScoreChange(this.score);
    this.callbacks.onLivesChange(this.lives);
    this.loop(this.lastTime);
  }

  stop() {
    this.running = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  moveBucket(x) {
    this.bucket.moveTo(x);
  }

  getDifficultyTier() {
    const seconds = this.elapsedTime / 1000;
    return Math.min(8, Math.floor(seconds / 15));
  }

  getSpawnInterval() {
    const tier = this.getDifficultyTier();
    const intervals = [2800, 2400, 2100, 1800, 1600, 1400, 1200, 1000, 900];
    return intervals[tier];
  }

  getFallSpeed() {
    const tier = this.getDifficultyTier();
    return 2.2 + tier * 0.35;
  }

  getBombChance() {
    const tier = this.getDifficultyTier();
    return Math.min(0.22, 0.06 + tier * 0.02);
  }

  spawnItem() {
    const isBomb = Math.random() < this.getBombChance();
    this.items.push(new FallingItem(this.canvas, isBomb, this.getFallSpeed()));
  }

  addParticles(x, y, color, emoji, count = 12) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(x, y, color, Math.random() > 0.5 ? emoji : null));
    }
  }

  catchFruit(item) {
    this.combo++;
    const bonus = this.combo > 1 ? (this.combo - 1) * COMBO_BONUS : 0;
    this.score += FRUIT_POINTS + bonus;
    this.callbacks.onScoreChange(this.score);
    this.callbacks.onCatchFruit(this.combo);
    this.addParticles(item.x, item.y, '#ffd93d', item.emoji);
    if (this.combo >= 3) {
      this.callbacks.onCombo(this.combo);
    }
  }

  catchBomb() {
    this.combo = 0;
    this.lives--;
    this.shakeTimer = 20;
    this.flashTimer = 15;
    this.callbacks.onLivesChange(this.lives);
    this.callbacks.onBombHit();
    this.callbacks.onCatchBomb();
    this.addParticles(this.bucket.x + this.bucket.width / 2, this.bucket.y, '#ff4444', '💥', 20);

    if (this.lives <= 0) {
      this.endGame();
    }
  }

  missFruit() {
    this.combo = 0;
  }

  endGame() {
    this.running = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
    this.callbacks.onGameOver(this.score);
  }

  update(dt) {
    if (!this.running) return;

    this.elapsedTime += dt;
    this.spawnTimer += dt;
    const interval = this.getSpawnInterval();
    if (this.spawnTimer >= interval) {
      this.spawnItem();
      this.spawnTimer = 0;
    }

    this.bucket.update();

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.update();

      if (item.hitsBucket(this.bucket)) {
        if (item.isBomb) {
          this.catchBomb();
        } else {
          this.catchFruit(item);
        }
        this.items.splice(i, 1);
      } else if (item.isOffScreen()) {
        if (!item.isBomb) {
          this.missFruit();
        }
        this.items.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update();
      if (this.particles[i].life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    if (this.shakeTimer > 0) this.shakeTimer--;
    if (this.flashTimer > 0) this.flashTimer--;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10
      );
    }

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1a1040');
    grad.addColorStop(0.6, '#0a1628');
    grad.addColorStop(1, '#0d2818');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 30; i++) {
      const sx = (i * 137.5) % w;
      const sy = (i * 97.3 + performance.now() * 0.01) % h;
      ctx.fillStyle = `rgba(255,255,255,${0.03 + (i % 3) * 0.02})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(107, 203, 119, 0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, h - 5);
    ctx.lineTo(w, h - 5);
    ctx.stroke();

    for (const item of this.items) item.draw(ctx);
    this.bucket.draw(ctx);
    for (const p of this.particles) p.draw(ctx);

    if (this.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 50, 50, ${this.flashTimer / 30})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  loop(timestamp) {
    if (!this.running) return;
    const dt = Math.min(timestamp - this.lastTime, 50);
    this.lastTime = timestamp;
    this.update(dt);
    this.draw();
    this.animationId = requestAnimationFrame((t) => this.loop(t));
  }
}

window.Game = Game;
