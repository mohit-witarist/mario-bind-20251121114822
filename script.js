/**
 * Simple Mario-like platformer using canvas.
 * No external assets, purely drawn shapes for a clean, retro look.
 */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const overlayEl = document.getElementById("overlay");
const startBtn = document.getElementById("start-btn");
const scoreEl = document.getElementById("score");
const timeEl = document.getElementById("time");

const WORLD_WIDTH = 3000;
const GRAVITY = 0.9;
const FRICTION = 0.8;
const MAX_FALL_SPEED = 20;

const keys = {
  left: false,
  right: false,
  jump: false
};

let cameraX = 0;
let lastTime = 0;
let accumulator = 0;
const STEP = 1000 / 60; // fixed timestep

let gameState = "ready"; // "ready" | "running" | "won" | "dead"
let timeLeft = 400; // seconds (approx)
let score = 0;

/* Entities */

class Rect {
  constructor(x, y, w, h) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }

  intersects(other) {
    return !(
      this.x + this.w <= other.x ||
      this.x >= other.x + other.w ||
      this.y + this.h <= other.y ||
      this.y >= other.y + other.h
    );
  }
}

class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 120;
    this.y = 0;
    this.w = 28;
    this.h = 36;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.facing = 1;
  }

  get rect() {
    return new Rect(this.x, this.y, this.w, this.h);
  }
}

class Enemy {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 26;
    this.h = 30;
    this.vx = -0.8;
    this.alive = true;
  }

  get rect() {
    return new Rect(this.x, this.y, this.w, this.h);
  }
}

class Coin {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.w = 18;
    this.h = 18;
    this.collected = false;
    this.bobPhase = Math.random() * Math.PI * 2;
  }

  get rect() {
    return new Rect(this.x, this.y, this.w, this.h);
  }
}

/* Level definition */

const groundY = 420;

const platforms = [
  // Ground segments
  new Rect(0, groundY, 1400, 80),
  new Rect(1500, groundY, 800, 80),
  new Rect(2400, groundY, 600, 80),

  // Floating platforms / blocks
  new Rect(260, 320, 120, 20),
  new Rect(480, 290, 80, 20),
  new Rect(820, 280, 140, 20),
  new Rect(1320, 320, 160, 20),
  new Rect(1750, 280, 120, 20),
  new Rect(2050, 260, 80, 20),
  new Rect(2250, 300, 140, 20)
];

const pipes = [
  new Rect(640, groundY - 60, 60, 60),
  new Rect(1060, groundY - 80, 70, 80),
  new Rect(1880, groundY - 70, 70, 70)
];

const coins = [
  new Coin(220, 260),
  new Coin(280, 260),
  new Coin(340, 260),
  new Coin(520, 230),
  new Coin(560, 210),
  new Coin(600, 230),
  new Coin(860, 220),
  new Coin(910, 200),
  new Coin(960, 220),
  new Coin(1380, 260),
  new Coin(1420, 240),
  new Coin(1460, 260),
  new Coin(1760, 220),
  new Coin(1800, 200),
  new Coin(1840, 220),
  new Coin(2100, 210),
  new Coin(2140, 190),
  new Coin(2180, 210),
  new Coin(2500, 260),
  new Coin(2540, 240),
  new Coin(2580, 260)
];

const enemies = [
  new Enemy(540, groundY - 30),
  new Enemy(920, groundY - 30),
  new Enemy(1620, groundY - 30),
  new Enemy(2140, groundY - 30)
];

const flag = {
  x: 2800,
  y: groundY - 160,
  w: 12,
  h: 160
};

const player = new Player();

/* Input handling */

window.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") {
    keys.left = true;
  }
  if (e.code === "ArrowRight" || e.code === "KeyD") {
    keys.right = true;
  }
  if (e.code === "Space" || e.code === "KeyZ" || e.code === "ArrowUp") {
    keys.jump = true;
    if (gameState === "running" && player.onGround) {
      player.vy = -16;
      player.onGround = false;
    }
  }

  if (e.code === "Enter") {
    if (gameState === "ready" || gameState === "dead" || gameState === "won") {
      startGame();
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") {
    keys.left = false;
  }
  if (e.code === "ArrowRight" || e.code === "KeyD") {
    keys.right = false;
  }
  if (e.code === "Space" || e.code === "KeyZ" || e.code === "ArrowUp") {
    keys.jump = false;
  }
});

/* Game control */

startBtn.addEventListener("click", () => {
  startGame();
});

function startGame() {
  gameState = "running";
  overlayEl.classList.remove("overlay--visible");
  resetWorld();
}

function resetWorld() {
  player.reset();
  cameraX = 0;
  timeLeft = 400;
  score = 0;
  updateScore(0);

  enemies.forEach((e, i) => {
    e.alive = true;
    e.x = [540, 920, 1620, 2140][i];
    e.y = groundY - 30;
    e.vx = -0.8;
  });

  coins.forEach((c) => {
    c.collected = false;
  });
}

/* HUD helpers */

function updateScore(delta) {
  score += delta;
  const padded = String(score).padStart(6, "0");
  scoreEl.textContent = padded;
}

function updateTime(dt) {
  if (gameState !== "running") return;
  timeLeft -= dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    killPlayer();
  }
  timeEl.textContent = Math.max(0, Math.floor(timeLeft)).toString();
}

/* Physics and collisions */

function worldSolids() {
  return [...platforms, ...pipes, new Rect(0, groundY, WORLD_WIDTH, 200)];
}

function integratePlayer() {
  // Horizontal movement
  const speed = 4;
  if (keys.left) {
    player.vx -= 0.8;
    player.facing = -1;
  }
  if (keys.right) {
    player.vx += 0.8;
    player.facing = 1;
  }

  player.vx *= FRICTION;
  player.vx = clamp(player.vx, -speed, speed);

  // Gravity
  player.vy += GRAVITY;
  if (player.vy > MAX_FALL_SPEED) {
    player.vy = MAX_FALL_SPEED;
  }

  // Move horizontally and collide
  player.x += player.vx;
  resolveCollisions(player, "x");

  // Move vertically and collide
  player.y += player.vy;
  player.onGround = false;
  resolveCollisions(player, "y");

  // Kill if below world
  if (player.y > canvas.height + 100) {
    killPlayer();
  }

  // Clamp to world
  if (player.x < 0) player.x = 0;
  if (player.x + player.w > WORLD_WIDTH) player.x = WORLD_WIDTH - player.w;
}

function resolveCollisions(entity, axis) {
  const rect = entity.rect;
  const solids = worldSolids();

  for (const solid of solids) {
    if (!rect.intersects(solid)) continue;

    if (axis === "x") {
      if (entity.vx > 0) {
        entity.x = solid.x - entity.w;
      } else if (entity.vx < 0) {
        entity.x = solid.x + solid.w;
      }
      entity.vx = 0;
    } else if (axis === "y") {
      if (entity.vy > 0) {
        entity.y = solid.y - entity.h;
        entity.vy = 0;
        entity.onGround = true;
      } else if (entity.vy < 0) {
        entity.y = solid.y + solid.h;
        entity.vy = 0;
      }
    }
  }
}

function updateEnemies(dt) {
  for (const enemy of enemies) {
    if (!enemy.alive) continue;

    enemy.x += enemy.vx;

    // Edge detection on ground
    const under = new Rect(enemy.x, enemy.y + enemy.h, enemy.w, 4);
    const solids = worldSolids();
    let hasGround = false;
    for (const solid of solids) {
      if (under.intersects(solid)) {
        hasGround = true;
        break;
      }
    }
    if (!hasGround) {
      enemy.vx *= -1;
    }

    // Collide with pipes / platforms to turn around
    for (const solid of [...pipes, ...platforms]) {
      if (enemy.rect.intersects(solid)) {
        if (enemy.vx > 0) {
          enemy.x = solid.x - enemy.w;
        } else {
          enemy.x = solid.x + solid.w;
        }
        enemy.vx *= -1;
      }
    }

    // Player collision
    if (enemy.alive && enemy.rect.intersects(player.rect)) {
      // Stomp from above
      if (player.vy > 2 && player.y + player.h - enemy.y < 12) {
        enemy.alive = false;
        player.vy = -12;
        updateScore(200);
      } else {
        killPlayer();
      }
    }
  }
}

function updateCoins(dt, time) {
  for (const coin of coins) {
    if (coin.collected) continue;

    // Simple bobbing animation
    const offset = Math.sin(time / 240 + coin.bobPhase) * 5;
    coin._drawY = coin.y + offset;

    if (coin.rect.intersects(player.rect)) {
      coin.collected = true;
      updateScore(100);
    }
  }
}

function checkFlag() {
  const flagRect = new Rect(flag.x - 10, flag.y, 60, flag.h);
  if (flagRect.intersects(player.rect)) {
    winGame();
  }
}

function killPlayer() {
  if (gameState !== "running") return;
  gameState = "dead";
  showOverlay("Game Over", "Press Enter or click to try again");
}

function winGame() {
  if (gameState !== "running") return;
  gameState = "won";
  updateScore(1000);
  showOverlay("Level Complete!", "Press Enter or click to play again");
}

/* Rendering */

function drawBackground() {
  // Sky gradient base is from CSS, but we add parallax hills / clouds
  const parallax1 = cameraX * 0.3;
  const parallax2 = cameraX * 0.6;

  // Distant mountains
  ctx.save();
  ctx.translate(-parallax1, 0);
  ctx.fillStyle = "#1e3a8a";
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.lineTo(260, 220);
  ctx.lineTo(520, 340);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(420, 360);
  ctx.lineTo(780, 230);
  ctx.lineTo(1130, 360);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Mid hills
  ctx.save();
  ctx.translate(-parallax2, 0);
  ctx.fillStyle = "#14532d";
  ctx.beginPath();
  ctx.arc(120, 360, 90, Math.PI, 0);
  ctx.arc(360, 360, 110, Math.PI, 0);
  ctx.arc(640, 360, 80, Math.PI, 0);
  ctx.fill();
  ctx.restore();

  // Clouds
  ctx.save();
  ctx.translate(-parallax1, 0);
  drawCloud(140, 120);
  drawCloud(480, 110);
  drawCloud(820, 130);
  drawCloud(1180, 115);
  ctx.restore();
}

function drawCloud(x, y) {
  ctx.fillStyle = "#e5f4ff";
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, Math.PI * 2);
  ctx.arc(x + 20, y + 4, 16, 0, Math.PI * 2);
  ctx.arc(x - 18, y + 6, 16, 0, Math.PI * 2);
  ctx.arc(x + 6, y + 12, 16, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround() {
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, groundY + 40, canvas.width, canvas.height - (groundY + 40));

  ctx.save();
  ctx.translate(-cameraX, 0);
  for (const segment of platforms) {
    if (segment.y >= groundY - 1) {
      // Main ground top
      ctx.fillStyle = "#15803d";
      ctx.fillRect(segment.x, segment.y, segment.w, 8);
      // Dirt body
      ctx.fillStyle = "#4b2c20";
      ctx.fillRect(segment.x, segment.y + 8, segment.w, 80);
    } else {
      // Floating platforms
      ctx.fillStyle = "#4b5563";
      ctx.fillRect(segment.x, segment.y, segment.w, segment.h);
      ctx.fillStyle = "#9ca3af";
      ctx.fillRect(segment.x, segment.y, segment.w, 6);
    }
  }
  ctx.restore();
}

function drawPipes() {
  ctx.save();
  ctx.translate(-cameraX, 0);
  for (const pipe of pipes) {
    const radius = 4;
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    roundRect(ctx, pipe.x, pipe.y, pipe.w, pipe.h, radius);
    ctx.fill();

    ctx.fillStyle = "#22c55e";
    ctx.fillRect(pipe.x - 4, pipe.y - 14, pipe.w + 8, 16);
  }
  ctx.restore();
}

function drawCoins(time) {
  ctx.save();
  ctx.translate(-cameraX, 0);
  for (const coin of coins) {
    if (coin.collected) continue;
    const drawY = coin._drawY ?? coin.y;
    const gradient = ctx.createLinearGradient(
      coin.x,
      drawY,
      coin.x + coin.w,
      drawY + coin.h
    );
    gradient.addColorStop(0, "#facc15");
    gradient.addColorStop(0.5, "#fde68a");
    gradient.addColorStop(1, "#fbbf24");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(
      coin.x + coin.w / 2,
      drawY + coin.h / 2,
      coin.w / 2,
      coin.h / 2,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(coin.x + coin.w / 2, drawY + 5);
    ctx.lineTo(coin.x + coin.w / 2, drawY + coin.h - 5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemies() {
  ctx.save();
  ctx.translate(-cameraX, 0);
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const { x, y, w, h } = enemy;

    // Body
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    roundRect(ctx, x, y + 8, w, h - 8, 6);
    ctx.fill();

    // Head
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    roundRect(ctx, x, y, w, 18, 6);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x + 6, y + 5, 6, 6);
    ctx.fillRect(x + w - 12, y + 5, 6, 6);
  }
  ctx.restore();
}

function drawFlag() {
  ctx.save();
  ctx.translate(-cameraX, 0);
  ctx.fillStyle = "#e5e7eb";
  ctx.fillRect(flag.x, flag.y, flag.w, flag.h);

  // Flag cloth
  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.moveTo(flag.x + flag.w, flag.y + 10);
  ctx.lineTo(flag.x + flag.w + 46, flag.y + 24);
  ctx.lineTo(flag.x + flag.w, flag.y + 38);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  const { x, y, w, h } = player;
  ctx.save();
  ctx.translate(-cameraX, 0);

  // Shadow
  ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
  const shadowScale = player.onGround ? 1 : 0.7;
  ctx.beginPath();
  ctx.ellipse(
    x + w / 2,
    y + h + 4,
    (w / 2) * shadowScale,
    6 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Body
  ctx.save();
  if (player.facing === -1) {
    ctx.translate(x + w / 2, 0);
    ctx.scale(-1, 1);
    ctx.translate(-(x + w / 2), 0);
  }

  // Overalls / torso
  ctx.fillStyle = "#1d4ed8";
  ctx.fillRect(x + 8, y + 14, 14, 18);

  // Head
  ctx.fillStyle = "#fbbf77";
  ctx.fillRect(x + 8, y, 14, 12);

  // Hat
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(x + 6, y - 4, 18, 6);

  // Shoes
  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(x + 6, y + h - 6, 8, 6);
  ctx.fillRect(x + 14, y + h - 6, 8, 6);

  // Face detail
  ctx.fillStyle = "#111827";
  ctx.fillRect(x + 16, y + 4, 3, 3);

  ctx.restore();
  ctx.restore();
}

/* Utility */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/* Overlay messaging */

function showOverlay(title, subtitle) {
  overlayEl.classList.add("overlay--visible");
  const panel = overlayEl.querySelector(".overlay-panel");
  panel.querySelector(".title").textContent = title;
  panel.querySelector(".subtitle").textContent = subtitle;
}

/* Camera */

function updateCamera() {
  const center = player.x + player.w / 2;
  const target = center - canvas.width / 2;
  const margin = 60;

  let desired = target;
  if (desired < -margin) desired = -margin;
  if (desired > WORLD_WIDTH - canvas.width + margin) {
    desired = WORLD_WIDTH - canvas.width + margin;
  }

  cameraX += (desired - cameraX) * 0.12;
}

/* Main loop */

function loop(timestamp) {
  if (!lastTime) lastTime = timestamp;
  let delta = timestamp - lastTime;
  if (delta > 100) delta = 100;
  lastTime = timestamp;

  accumulator += delta;

  while (accumulator >= STEP) {
    const dtSeconds = STEP / 1000;
    if (gameState === "running") {
      integratePlayer();
      updateEnemies(dtSeconds);
      updateCoins(dtSeconds, timestamp);
      checkFlag();
      updateTime(dtSeconds);
      updateCamera();
    }
    accumulator -= STEP;
  }

  render(timestamp);

  requestAnimationFrame(loop);
}

function render(time) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  drawGround();
  drawPipes();
  drawCoins(time);
  drawEnemies();
  drawFlag();
  drawPlayer();
}

/* Kick off */

resetWorld();
render(0);
requestAnimationFrame(loop);
