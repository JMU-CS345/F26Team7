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
  update(walls, player) {
    this.turnTimer -= 1;
    if (this.turnTimer <= 0) {
      this.pickNewDirection();
    }

    if (this.dx !== 0 || this.dy !== 0) {
      const newX = this.x + this.dx * this.speed * this.getSpeedMultiplier();
      const newY = this.y + this.dy * this.speed * this.getSpeedMultiplier();
      if (this.isBlocked(newX, newY, walls)) {
        this.pickNewDirection();          // hit a wall -> turn somewhere else
      } else {
        this.x = newX;
        this.y = newY;
      }

      // only animate while actually walking
      this.frameTick += 1;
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
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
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
  updateStatus() {
    if (this.burnTimer > 0) {
      this.burnTimer -= 1;
      this.burnTick -= 1;
      if (this.burnTick <= 0) {
        this.takeDamage(this.burnDamage);
        this.burnTick = this.burnTickFrames;
      }
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= 1;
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
  updateDeath() {
    if (this.deathTimer > 0) {
      this.deathTimer -= 1;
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