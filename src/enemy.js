// ============================================================
// enemy.js  -  BASE CLASS for every enemy in MageQuest
// ============================================================
// Handles everything shared by all enemies:
//   * aimless wandering (random direction, random duration, random pauses)
//   * bumping into dungeon walls and picking a new direction
//   * switching between walk frames
//   * touch-damage hitbox check against the player
//
// To make a NEW enemy, don't edit this file. Copy jerry.js, rename
// the class, and change the images / speed / damage in its constructor.
// ============================================================
// How enemies look while burning / slowed: the sprite is blended `amount` (0-1) of the way
// toward `color`. Raise amount for a stronger tint, lower it for a subtler one.
const STATUS_TINTS = {
  burn: { color: [255, 120, 30], amount: 0.35 },
  slow: { color: [70, 150, 255], amount: 0.4 }
};

const PERFORMANCE_METRICS = {
  enabled: false,
  collisionChecks: 0,
  pathCalculations: 0,
  pathfindingMs: 0,
  pathfindingMsPerSecond: 0,
  enemyAiMs: 0,
  sampleStart: 0,
  frames: 0,
  frameTimeTotal: 0,
  fps: 0,
  averageFrameTime: 0,
  collisionChecksPerSecond: 0,
  pathCalculationsPerSecond: 0,
  enemyAiMsPerSecond: 0,
  activeEnemyCount: 0
};

class WallSpatialIndex {
  constructor() {
    this.cellSize = ROOM_TILE;
    this.cols = ROOM_COLS;
    this.rows = ROOM_ROWS;
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
  }

  rebuild(walls, additionalWalls = []) {
    for (const cell of this.cells) cell.length = 0;
    this.addWalls(walls);
    this.addWalls(additionalWalls);
    return this;
  }

  addWalls(walls) {
    for (const wall of walls) {
      if (!wall || wall.width <= 0 || wall.height <= 0) continue;
      const minCol = Math.max(0, Math.floor(wall.x / this.cellSize));
      const maxCol = Math.min(this.cols - 1,
        Math.floor((wall.x + wall.width - 0.001) / this.cellSize));
      const minRow = Math.max(0, Math.floor(wall.y / this.cellSize));
      const maxRow = Math.min(this.rows - 1,
        Math.floor((wall.y + wall.height - 0.001) / this.cellSize));
      for (let row = minRow; row <= maxRow; row++) {
        for (let col = minCol; col <= maxCol; col++) {
          this.cells[row * this.cols + col].push(wall);
        }
      }
    }
  }

  overlaps(x, y, width, height) {
    if (width <= 0 || height <= 0) return false;
    const minCol = Math.max(0, Math.floor(x / this.cellSize));
    const maxCol = Math.min(this.cols - 1,
      Math.floor((x + width - 0.001) / this.cellSize));
    const minRow = Math.max(0, Math.floor(y / this.cellSize));
    const maxRow = Math.min(this.rows - 1,
      Math.floor((y + height - 0.001) / this.cellSize));
    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const cell = this.cells[row * this.cols + col];
        for (const wall of cell) {
          if (PERFORMANCE_METRICS.enabled) PERFORMANCE_METRICS.collisionChecks += 1;
          if (x < wall.x + wall.width && x + width > wall.x &&
              y < wall.y + wall.height && y + height > wall.y) {
            return true;
          }
        }
      }
    }
    return false;
  }
}

class Enemy {
  // frames   : array of p5 images used for the walk animation
  // x, y     : top-left position (room coordinates, same as the player)
  // settings : optional overrides, e.g. { speed: 2, damage: 20 }
  constructor(frames, x, y, settings = {}) {
    this.frames = frames;
    this.x = x;
    this.y = y;

    this.size = settings.size ?? 50;                    // drawn size in pixels
    this.speed = settings.speed ?? 1.5;                 // pixels per frame
    this.damage = settings.damage ?? 10;                // health taken from player on touch
    this.goldReward = settings.goldReward ?? 15;
    this.goldRewarded = false;
    this.frameInterval = settings.frameInterval ?? 15;  // frames between walk-image swaps
    this.hitboxInset = settings.hitboxInset ?? 8;       // shrinks hitbox so touches feel fair

    this.maxHealth = settings.health ?? 30;             // hit points
    this.health = this.maxHealth;
    this.deathFrames = settings.deathFrames ?? 30;      // how long the red death animation lasts
    this.deathTimer = this.deathFrames;

    this.frameIndex = 0;
    this.frameTick = 0;

    // status effects from spells (see applyEffect)
    this.burnTimer = 0;       // frames of burning left
    this.burnTick = 0;        // frames until the next burn damage
    this.burnDamage = 0;
    this.burnTickFrames = 30;
    this.slowTimer = 0;       // frames of slow left
    this.slowFactor = 1;      // 1 = normal speed, 0.5 = half speed

    // movement direction: dx/dy are each -1, 0, or 1 (only one is non-zero at a time,
    // so enemies move in 4 directions like the player)
    this.dx = 0;
    this.dy = 0;
    this.turnTimer = 0;
    this.aiElapsedMs = 0;
    this.pickNewDirection();
  }

  // ---------- wandering ----------
  pickNewDirection() {
    const options = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [0, 0]                              // standing still for a moment
    ];
    const choice = options[Math.floor(Math.random() * options.length)];
    this.dx = choice[0];
    this.dy = choice[1];
    this.turnTimer = 40 + Math.floor(Math.random() * 80); // walk 40-120 frames
  }

  // walls  = dungeon.getFilledSquares() (array of Rectangle)
  // player = the Player (wanderers like Jerry ignore it, chasers like Spider use it)
  update(walls, player, dt = 1000 / 60) {
    const frameScale = Math.min(dt, 50) / (1000 / 60);
    this.turnTimer -= frameScale;
    if (this.turnTimer <= 0) {
      this.pickNewDirection();
    }

    if (this.dx !== 0 || this.dy !== 0) {
      const movement = this.speed * this.getSpeedMultiplier() * frameScale;
      const newX = this.x + this.dx * movement;
      const newY = this.y + this.dy * movement;
      if (this.isBlocked(newX, newY, walls)) {
        this.pickNewDirection();          // hit a wall -> turn somewhere else
      } else {
        this.x = newX;
        this.y = newY;
      }

      // only animate while actually walking
      this.frameTick += frameScale;
      if (this.frameTick >= this.frameInterval) {
        this.frameTick = 0;
        this.frameIndex = (this.frameIndex + 1) % this.frames.length;
      }
    }
  }

  // true if standing at (px, py) would hit a wall or leave the room's floor area
  isBlocked(px, py, walls) {
    // floor area of a room: columns 1-18, rows 1-10 (the outer ring is wall)
    if (px < 50 || py < 50 || px + this.size > 950 || py + this.size > 550) {
      return true;
    }
    const inset = this.hitboxInset;
    const hx = px + inset;
    const hy = py + inset;
    const hs = this.size - inset * 2;
    if (walls instanceof WallSpatialIndex) {
      return walls.overlaps(hx, hy, hs, hs);
    }
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (PERFORMANCE_METRICS.enabled) PERFORMANCE_METRICS.collisionChecks += 1;
      if (hx < w.x + w.width && hx + hs > w.x &&
          hy < w.y + w.height && hy + hs > w.y) {
        return true;
      }
    }
    return false;
  }

  // ---------- status effects ----------
  // effect = { type: "burn", duration, damage, tickFrames } or { type: "slow", duration, factor }
  applyEffect(effect) {
    if (!effect || this.isDead()) return;
    if (effect.type === "burn") {
      this.applyBurn(effect.duration, effect.damage, effect.tickFrames);
    } else if (effect.type === "slow") {
      this.applySlow(effect.duration, effect.factor);
    }
  }

  // burning does `damage` every `tickFrames` frames for `duration` frames (re-applying refreshes it, it doesn't stack)
  applyBurn(duration, damage, tickFrames = 30) {
    if (this.burnTimer <= 0) this.burnTick = tickFrames;
    this.burnTimer = duration;
    this.burnDamage = damage;
    this.burnTickFrames = tickFrames;
  }

  // slowed enemies move at `factor` of their normal speed for `duration` frames
  applySlow(duration, factor) {
    this.slowTimer = duration;
    this.slowFactor = factor;
  }

  isBurning() {
    return this.burnTimer > 0;
  }

  isSlowed() {
    return this.slowTimer > 0;
  }

  getSpeedMultiplier() {
    return this.isSlowed() ? this.slowFactor : 1;
  }

  // EnemyManager calls this every frame for living enemies
  updateStatus(frameScale = 1) {
    if (this.burnTimer > 0) {
      this.burnTimer -= frameScale;
      this.burnTick -= frameScale;
      if (this.burnTick <= 0) {
        this.takeDamage(this.burnDamage);
        this.burnTick = this.burnTickFrames;
      }
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= frameScale;
    }
  }

  // Returns the image to draw: a slightly orange copy while burning, a slightly blue copy
  // while slowed, otherwise the image itself. The tinted copies are built ONCE per image
  // (see getTintedImage) and reused, because p5's tint() recolors every pixel every frame
  // and made the game lag.
  getStatusImage(img) {
    if (this.isBurning()) return Enemy.getTintedImage(img, "burn");
    if (this.isSlowed()) return Enemy.getTintedImage(img, "slow");
    return img;
  }

  // Builds (and caches) a copy of img blended toward the status color. Transparent pixels
  // stay transparent, so only the enemy itself changes color.
  static getTintedImage(img, kind) {
    if (!img || !img.width || img.width <= 1) return img;   // not loaded yet: draw it untinted
    if (!Enemy.tintCache) Enemy.tintCache = new Map();
    let perImage = Enemy.tintCache.get(img);
    if (!perImage) {
      perImage = {};
      Enemy.tintCache.set(img, perImage);
    }
    if (perImage[kind]) return perImage[kind];

    const target = STATUS_TINTS[kind];
    const copy = createImage(img.width, img.height);
    img.loadPixels();
    copy.loadPixels();
    for (let i = 0; i < img.pixels.length; i += 4) {
      copy.pixels[i]     = img.pixels[i]     + (target.color[0] - img.pixels[i])     * target.amount;
      copy.pixels[i + 1] = img.pixels[i + 1] + (target.color[1] - img.pixels[i + 1]) * target.amount;
      copy.pixels[i + 2] = img.pixels[i + 2] + (target.color[2] - img.pixels[i + 2]) * target.amount;
      copy.pixels[i + 3] = img.pixels[i + 3];
    }
    copy.updatePixels();
    perImage[kind] = copy;
    return copy;
  }

  // ---------- taking damage ----------
  takeDamage(amount) {
    this.health = Math.max(0, this.health - amount);
  }

  isDead() {
    return this.health <= 0;
  }

  // counts down the death animation (EnemyManager calls this every frame for dead enemies)
  updateDeath(frameScale = 1) {
    if (this.deathTimer > 0) {
      this.deathTimer -= frameScale;
    }
  }

  // true once the death animation is over and the enemy can be removed
  isGone() {
    return this.isDead() && this.deathTimer <= 0;
  }

  // 0-255: solid for most of the death animation, then fades out over the last 10 frames
  getDeathAlpha() {
    return 255 * Math.min(1, Math.max(0, this.deathTimer / 10));
  }

  // hitbox as a plain rectangle (used by spells)
  getHitbox() {
    const inset = this.hitboxInset;
    return { x: this.x + inset, y: this.y + inset, width: this.size - inset * 2, height: this.size - inset * 2 };
  }

  // ---------- touching the player ----------
  // Return false to make an enemy harmless for a while (e.g. a retreating spider).
  canDamage() {
    return true;
  }

  // Called by EnemyManager right after this enemy successfully damaged the player.
  // Does nothing by default; enemies override it to react to landing a hit.
  onHitPlayer(player) {}

  touchesPlayer(player) {
    const inset = this.hitboxInset;
    const ex = this.x + inset;
    const ey = this.y + inset;
    const es = this.size - inset * 2;
    const px = player.getXPos() + inset;
    const py = player.getYPos() + inset;
    const ps = 50 - inset * 2;
    return ex < px + ps && ex + es > px &&
           ey < py + ps && ey + es > py;
  }

  // ---------- drawing ----------
  draw() {
    image(this.getStatusImage(this.frames[this.frameIndex]), this.x, this.y, this.size, this.size);
  }
}