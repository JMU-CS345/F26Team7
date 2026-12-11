// ============================================================
// barry.js  -  the boss of MageQuest
// ============================================================
// Barry floats around the room shooting fireballs at the player. Every so
// often he does one of two bigger attacks:
//   * RUSH : runs to a corner, then dashes across the room dropping a curtain
//            of fireballs with a gap in it. The curtain falls once he is done.
//   * RING : summons a ring of fireballs around the player, one by one. The
//            ring closes in, but one side is always open (facing the room's
//            middle) so there is always a way out.
// He also talks: see BARRY_ATTACK_LINES and BARRY_HEALTH_LINES below.
//
// Everything you might want to tune is in BARRY_AI.
// Load order in index.html: enemy.js, then barry.js.
// ============================================================

// ---------- speech ----------
const BARRY_SPEECH_START = "Your MageQuest";
const BARRY_SPEECH_TM = "TM";               // drawn small and raised, like a real trademark
const BARRY_SPEECH_END = " ends here...";
const BARRY_SPEECH_FRAMES = 300;            // the intro line stays up ~5 seconds at 60 fps
const BARRY_LINE_FRAMES = 150;              // every other line stays up ~2.5 seconds
const BARRY_SPEECH_FADE_FRAMES = 40;        // fades out over the last bit

// one of these is said at the start of each RUSH or RING
const BARRY_ATTACK_LINES = [
  "TIME FOR A BARRY BLAST!",
  "Say goodnight little mage.",
  "Your power means nothing."
];
// said once each as his health drops below `below` (1 = full health)
const BARRY_HEALTH_LINES = [
  { below: 0.66, text: "You're a little tougher than I thought." },
  { below: 0.33, text: "Maybe I misjudged you.." }
];

// ---------- tuning (speeds are pixels per frame, times are frames; 60 frames = 1 second) ----------
const BARRY_BLAST_ROTATES = true;   // turn the fireball picture to face the way it flies
const BARRY_PLAYER_RADIUS = 14;     // how big the player is for fireball hits

const BARRY_AI = {
  floatSpeed: 1.1,                  // slow drifting
  retargetFrames: 180,              // pick a new spot to drift to at least this often
  firstBlastDelay: 90,              // quiet time after he appears
  blastInterval: [75, 115],         // frames between aimed fireballs (random in this range)
  blast: { speed: 5, damage: 10, radius: 13, size: 36, armFrames: 6 },
  attackInterval: [330, 450],       // frames between RUSH / RING attacks
  rageSpeedUp: 0.4,                 // at 0 health everything happens this much sooner
  fanBelowHealth: 0.5,              // below this much health the aimed shot becomes a 3-fireball fan
  hitCooldown: 40,                  // after a fireball hurts the player, no more fireball damage for this long

  rush: {
    runSpeed: 6,                    // speed running to the corner
    speed: 10,                      // speed of the dash
    windup: 45,                     // shakes at the corner before dashing
    recover: 45,                    // pause after the dash
    columnSpacing: 40,              // distance between fireballs in the curtain
    gapColumns: 4,                  // how many fireballs are missing (4 x 40px = a 160px gap)
    hold: 30,                       // extra wait after the dash before the curtain falls
    fallSpeed: 3.2,                 // how fast the curtain falls
    damage: 12, radius: 14, size: 40, armFrames: 8
  },

  ring: {
    count: 40,                      // fireball slots around the circle
    gapSlots: 4,                    // slots left empty (4 slots is about 100px of open space)
    distance: 170,                  // starting distance from the player
    spawnGap: 1,                    // frames between each fireball appearing
    hold: 30,                       // wait after the last one appears before the ring closes
    closeSpeed: 1.5,                // how fast the ring shrinks
    damage: 12, fireballRadius: 13, size: 34, armFrames: 8
  }
};

// ============================================================
// BarryFireball - one fireball. Used for the aimed shots, the curtain and the ring.
//   delay : invisible and harmless for this many frames (so a ring can appear one by one)
//   wait  : sits still for this many frames after appearing, then starts moving
//   ring  : { cx, cy, angle, distance, closeSpeed } -> closes in on a point instead of flying straight
// A fireball fades in and is harmless for its first `armFrames` frames.
// ============================================================
class BarryFireball {
  constructor(x, y, settings = {}) {
    this.x = x;                       // center
    this.y = y;
    this.vx = settings.vx ?? 0;
    this.vy = settings.vy ?? 0;
    this.radius = settings.radius ?? 13;
    this.size = settings.size ?? 36;
    this.damage = settings.damage ?? 10;
    this.armFrames = settings.armFrames ?? 6;
    this.delay = settings.delay ?? 0;
    this.wait = settings.wait ?? 0;
    this.ring = settings.ring ?? null;
    this.age = 0;
    this.done = false;
  }

  isVisible() {
    return this.delay <= 0;
  }

  isArmed() {
    return this.delay <= 0 && this.age >= this.armFrames;
  }

  update(walls) {
    if (this.delay > 0) {
      this.delay -= 1;
      return;
    }
    this.age += 1;
    if (this.wait > 0) {
      this.wait -= 1;
      return;
    }

    if (this.ring) {
      this.ring.distance -= this.ring.closeSpeed;
      if (this.ring.distance <= 10) {
        this.done = true;
        return;
      }
      this.x = this.ring.cx + Math.cos(this.ring.angle) * this.ring.distance;
      this.y = this.ring.cy + Math.sin(this.ring.angle) * this.ring.distance;
      return;
    }

    this.x += this.vx;
    this.y += this.vy;
    if (this.x < -20 || this.x > 1020 || this.y < -20 || this.y > 620) {
      this.done = true;
      return;
    }
    const solids = Array.isArray(walls) ? walls : [];   // never crash if the wall list is missing
    for (const w of solids) {
      if (this.x > w.x && this.x < w.x + w.width && this.y > w.y && this.y < w.y + w.height) {
        this.done = true;
        return;
      }
    }
  }

  hitsPlayer(player) {
    const dx = this.x - (player.getXPos() + 25);
    const dy = this.y - (player.getYPos() + 25);
    return Math.hypot(dx, dy) < this.radius + BARRY_PLAYER_RADIUS;
  }

  // the direction the picture should face
  getAngle() {
    if (this.ring) return this.ring.angle + Math.PI;   // flying in toward the center
    return Math.atan2(this.vy, this.vx);
  }

  draw() {
    if (!this.isVisible()) return;
    const fade = Math.min(1, this.age / this.armFrames);   // faint while it can't hurt yet
    const previousAlpha = drawingContext.globalAlpha;
    drawingContext.globalAlpha = previousAlpha * (0.35 + 0.65 * fade);

    const img = Barry.blastImage;
    push();
    translate(this.x, this.y);
    if (BARRY_BLAST_ROTATES) rotate(this.getAngle());
    if (img && img.width > 1) {
      imageMode(CENTER);
      image(img, 0, 0, this.size, this.size);
    } else {
      // placeholder fireball if the art is missing
      noStroke();
      fill(255, 120, 30);
      circle(0, 0, this.size * 0.8);
      fill(255, 220, 90);
      circle(0, 0, this.size * 0.4);
    }
    pop();

    drawingContext.globalAlpha = previousAlpha;
  }
}

// ============================================================
// Barry
// ============================================================
class Barry extends Enemy {
  // Call once in setup(), next to Jerry.loadAssets() and Spider.loadAssets().
  static loadAssets() {
    Barry.images = {
      right: loadImage("assets/enemies/Barry_Right.png"),
      left: loadImage("assets/enemies/Barry_Left.png"),
      up: loadImage("assets/enemies/Barry_UP.png"),
    };
    Barry.blastImage = loadImage("assets/enemies/Barry_Blast.png");
  }

  constructor(x, y) {
    const imgs = Barry.images || {};
    super([imgs.right, imgs.left, imgs.up], x, y, {
      size: 100,           // bigger than the normal 50px enemies
      speed: 0,            // he moves with his own code below, not the base wandering
      damage: 20,          // touching him hurts
      health: 300,
      hitboxInset: 12,
      deathFrames: 60,
    });
    this.facing = "left";            // "left" | "right" | "up" (the images Barry has)
    this.tick = 0;

    // speech: a list of {text, small} pieces drawn one after another
    this.speechParts = [
      { text: BARRY_SPEECH_START },
      { text: BARRY_SPEECH_TM, small: true },
      { text: BARRY_SPEECH_END }
    ];
    this.speechTimer = BARRY_SPEECH_FRAMES;
    this.lastLine = "";
    this.healthLinesSaid = [];

    // behaviour
    this.state = "float";            // float | ring | toCorner | windup | rush | recover
    this.stateTimer = 0;
    this.lastAttack = "";
    this.fireballs = [];
    this.blastsFired = 0;
    this.fireHitCooldown = 0;
    this.rush = null;
    this.targetX = x;
    this.targetY = y;
    this.retargetTimer = 0;
    this.blastTimer = BARRY_AI.firstBlastDelay;
    this.attackTimer = this.rand(...BARRY_AI.attackInterval);
    this.pickFloatTarget();
  }

  // ---------- small helpers ----------
  rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // the floor area his top-left corner can be in (the outer ring of tiles is wall)
  bounds() {
    return { minX: 50, maxX: 950 - this.size, minY: 50, maxY: 550 - this.size };
  }

  // 1 normally, less while he is slowed by a spell
  speedScale() {
    return this.getSpeedMultiplier();
  }

  // 0 at full health, 1 at no health
  getRage() {
    return 1 - this.health / this.maxHealth;
  }

  // how many frames to wait, shortened as his health drops
  scaledFrames(frames) {
    return Math.max(1, Math.round(frames * (1 - BARRY_AI.rageSpeedUp * this.getRage())));
  }

  // moves toward (tx, ty); returns true once he has arrived
  moveToward(tx, ty, speed) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const distance = Math.hypot(dx, dy);
    const step = speed * this.speedScale();
    if (distance <= step) {
      this.x = tx;
      this.y = ty;
      return true;
    }
    this.x += (dx / distance) * step;
    this.y += (dy / distance) * step;
    return false;
  }

  // ---------- speech ----------
  say(text, frames = BARRY_LINE_FRAMES) {
    this.speechParts = [{ text: text }];
    this.speechTimer = frames;
    this.lastLine = text;
  }

  // a random attack line, never the same one twice in a row
  sayAttackLine() {
    const options = BARRY_ATTACK_LINES.filter(line => line !== this.lastLine);
    this.say(options[Math.floor(Math.random() * options.length)]);
  }

  // says each health line once, the first time his health drops below its threshold
  checkHealthLines() {
    const ratio = this.health / this.maxHealth;
    for (const line of BARRY_HEALTH_LINES) {
      if (ratio < line.below && !this.healthLinesSaid.includes(line.text)) {
        this.healthLinesSaid.push(line.text);
        this.say(line.text);
        return;
      }
    }
  }

  // 1 while he is talking, fading to 0 at the end, 0 once finished
  getSpeechAlpha() {
    if (this.speechTimer <= 0) return 0;
    return Math.min(1, this.speechTimer / BARRY_SPEECH_FADE_FRAMES);
  }

  // ---------- behaviour ----------
  update(walls, player) {
    this.tick += 1;
    if (this.speechTimer > 0) this.speechTimer -= 1;
    if (this.fireHitCooldown > 0) this.fireHitCooldown -= 1;

    this.faceTowards(player);
    this.checkHealthLines();

    switch (this.state) {
      case "float": this.updateFloat(player); break;
      case "ring": this.updateRing(); break;
      case "toCorner": this.updateToCorner(); break;
      case "windup": this.updateWindup(player); break;
      case "rush": this.updateRush(); break;
      case "recover": this.updateRecover(); break;
    }

    this.updateFireballs(walls, player);
  }

  // look at the player: up if they are mostly above him, otherwise left or right
  faceTowards(player) {
    const dx = player.getXPos() + 25 - (this.x + this.size / 2);
    const dy = player.getYPos() + 25 - (this.y + this.size / 2);
    if (dy < 0 && Math.abs(dy) > Math.abs(dx)) {
      this.facing = "up";
    } else {
      this.facing = dx < 0 ? "left" : "right";
    }
  }

  currentImage() {
    const imgs = Barry.images || {};
    return imgs[this.facing];
  }

  // ----- floating + aimed fireballs -----
  startFloat() {
    this.state = "float";
    this.rush = null;
    this.pickFloatTarget();
    this.attackTimer = this.scaledFrames(this.rand(...BARRY_AI.attackInterval));
    this.blastTimer = Math.max(this.blastTimer, 45);
  }

  pickFloatTarget() {
    const b = this.bounds();
    for (let attempt = 0; attempt < 6; attempt++) {
      this.targetX = this.rand(b.minX, b.maxX);
      this.targetY = this.rand(b.minY, b.maxY);
      if (Math.hypot(this.targetX - this.x, this.targetY - this.y) > 150) break;   // not right next to where he is
    }
    this.retargetTimer = BARRY_AI.retargetFrames;
  }

  updateFloat(player) {
    const arrived = this.moveToward(this.targetX, this.targetY, BARRY_AI.floatSpeed);
    this.retargetTimer -= 1;
    if (arrived || this.retargetTimer <= 0) this.pickFloatTarget();

    this.blastTimer -= 1;
    if (this.blastTimer <= 0) {
      this.fireBlast(player);
      this.blastTimer = this.scaledFrames(this.rand(...BARRY_AI.blastInterval));
    }

    this.attackTimer -= 1;
    if (this.attackTimer <= 0) this.startSpecialAttack(player);
  }

  // an aimed fireball (a fan of three once he is hurt badly)
  fireBlast(player) {
    const cfg = BARRY_AI.blast;
    const cx = this.x + this.size / 2;
    const cy = this.y + this.size / 2;
    const aim = Math.atan2(player.getYPos() + 25 - cy, player.getXPos() + 25 - cx);
    const offsets = this.health / this.maxHealth < BARRY_AI.fanBelowHealth ? [-0.28, 0, 0.28] : [0];
    for (const offset of offsets) {
      this.fireballs.push(new BarryFireball(cx, cy, {
        vx: Math.cos(aim + offset) * cfg.speed,
        vy: Math.sin(aim + offset) * cfg.speed,
        radius: cfg.radius, size: cfg.size, damage: cfg.damage, armFrames: cfg.armFrames
      }));
    }
    this.blastsFired += 1;
  }

  startSpecialAttack(player) {
    const attack = this.lastAttack === "ring" ? "rush" :
      this.lastAttack === "rush" ? "ring" : (Math.random() < 0.5 ? "ring" : "rush");
    this.lastAttack = attack;
    if (attack === "ring") this.startRing(player);
    else this.startRush(player);
  }

  // ----- RING: fireballs appear one by one around the player, then close in -----
  startRing(player) {
    const cfg = BARRY_AI.ring;
    const cx = player.getXPos() + 25;
    const cy = player.getYPos() + 25;

    // the gap faces the middle of the room, so the player always has open floor to run into
    let gapAngle = Math.atan2(300 - cy, 500 - cx);
    if (Math.hypot(500 - cx, 300 - cy) < 40) gapAngle = Math.random() * Math.PI * 2;
    gapAngle += this.rand(-0.3, 0.3);

    const step = (Math.PI * 2) / cfg.count;
    const slots = [];
    for (let k = cfg.gapSlots; k < cfg.count; k++) {        // slots 0..gapSlots-1 are the gap
      const angle = gapAngle + (k - (cfg.gapSlots - 1) / 2) * step;
      const x = cx + Math.cos(angle) * cfg.distance;
      const y = cy + Math.sin(angle) * cfg.distance;
      const r = cfg.fireballRadius;
      if (x < 50 + r || x > 950 - r || y < 50 + r || y > 550 - r) continue;   // would be inside a wall
      slots.push({ angle, x, y });
    }

    const lastDelay = Math.max(0, (slots.length - 1) * cfg.spawnGap);
    slots.forEach((slot, n) => {
      const delay = n * cfg.spawnGap;
      this.fireballs.push(new BarryFireball(slot.x, slot.y, {
        radius: cfg.fireballRadius, size: cfg.size, damage: cfg.damage, armFrames: cfg.armFrames,
        delay: delay,
        wait: (lastDelay - delay) + cfg.hold,     // they all start closing in at the same moment
        ring: { cx, cy, angle: slot.angle, distance: cfg.distance, closeSpeed: cfg.closeSpeed }
      }));
    });

    this.state = "ring";
    this.stateTimer = lastDelay + cfg.hold + Math.ceil(cfg.distance / cfg.closeSpeed) + 20;
    this.sayAttackLine();
  }

  updateRing() {
    this.stateTimer -= 1;                         // he hovers while the ring does its work
    if (this.stateTimer <= 0) this.startFloat();
  }

  // ----- RUSH: run to a corner, dash across leaving a curtain of fireballs with a gap -----
  startRush(player) {
    const b = this.bounds();
    const left = Math.random() < 0.5;
    const top = Math.random() < 0.5;
    this.rush = {
      cornerX: left ? b.minX : b.maxX,
      cornerY: top ? b.minY : b.maxY,
      dir: left ? 1 : -1,                         // dash to the opposite side
      endX: left ? b.maxX : b.minX,
      fallDir: top ? 1 : -1,                      // the curtain falls away from the wall he ran along
      gapStart: 0,
      columns: 0,
      nextColumn: 0,
      startCenterX: 0
    };
    this.state = "toCorner";
    this.sayAttackLine();
  }

  updateToCorner() {
    if (this.moveToward(this.rush.cornerX, this.rush.cornerY, BARRY_AI.rush.runSpeed)) {
      this.state = "windup";
      this.stateTimer = BARRY_AI.rush.windup;
    }
  }

  updateWindup(player) {
    this.stateTimer -= 1;
    if (this.stateTimer > 0) return;

    // dash begins: work out where the curtain's gap is, close to where the player is standing
    const cfg = BARRY_AI.rush;
    const r = this.rush;
    r.startCenterX = this.x + this.size / 2;
    r.columns = Math.floor(Math.abs(r.endX - this.x) / cfg.columnSpacing) + 1;
    const playerColumn = Math.round(((player.getXPos() + 25 - r.startCenterX) * r.dir) / cfg.columnSpacing);
    const wanted = playerColumn - 1 + Math.floor(this.rand(-2, 3));
    r.gapStart = Math.max(0, Math.min(r.columns - cfg.gapColumns, wanted));
    r.nextColumn = 0;
    this.state = "rush";
  }

  updateRush() {
    const cfg = BARRY_AI.rush;
    const r = this.rush;
    const speed = cfg.speed * this.speedScale();
    if (Math.abs(r.endX - this.x) <= speed) {
      this.x = r.endX;                          // arrived exactly (no rounding drift)
    } else {
      this.x += r.dir * speed;
    }
    this.facing = r.dir > 0 ? "right" : "left";

    // drop a fireball each time he passes a column (except in the gap)
    const centerX = this.x + this.size / 2;
    const centerY = this.y + this.size / 2;
    const endCenterX = r.endX + this.size / 2;
    while (r.nextColumn < r.columns) {
      const columnX = r.startCenterX + r.dir * cfg.columnSpacing * r.nextColumn;
      if ((centerX - columnX) * r.dir < 0) break;               // hasn't reached it yet
      const inGap = r.nextColumn >= r.gapStart && r.nextColumn < r.gapStart + cfg.gapColumns;
      if (!inGap) {
        const framesLeft = Math.ceil(Math.abs(endCenterX - columnX) / speed);
        this.fireballs.push(new BarryFireball(columnX, centerY, {
          vx: 0, vy: r.fallDir * cfg.fallSpeed,
          radius: cfg.radius, size: cfg.size, damage: cfg.damage, armFrames: cfg.armFrames,
          wait: framesLeft + cfg.hold                           // the whole curtain falls together
        }));
      }
      r.nextColumn += 1;
    }

    if (this.x === r.endX) {
      this.state = "recover";
      this.stateTimer = cfg.recover;
    }
  }

  updateRecover() {
    this.stateTimer -= 1;
    if (this.stateTimer <= 0) this.startFloat();
  }

  // ----- fireballs -----
  updateFireballs(walls, player) {
    const playerAlive = !(player.isDead && player.isDead());
    for (const fireball of this.fireballs) {
      fireball.update(walls);
      if (playerAlive && !fireball.done && this.fireHitCooldown === 0 &&
          fireball.isArmed() && fireball.hitsPlayer(player)) {
        player.takeDamage(fireball.damage);
        this.fireHitCooldown = BARRY_AI.hitCooldown;
        fireball.done = true;
      }
    }
    this.fireballs = this.fireballs.filter(f => !f.done);
  }

  // dead bosses don't throw fire: clear it as soon as the death animation starts
  updateDeath() {
    this.fireballs = [];
    super.updateDeath();
  }

  // ---------- drawing ----------
  draw() {
    // floating bob, and a shake while he winds up for the dash
    let drawX = this.x;
    let drawY = this.y;
    if (!this.isDead()) {
      drawY += Math.sin(this.tick * 0.06) * 5;
      if (this.state === "windup") drawX += Math.sin(this.tick * 2) * 3;
    }

    const img = this.getStatusImage(this.currentImage());
    // p5 leaves a 1x1 blank image behind when a file fails to load, so width 1 means "missing"
    if (img && img.width > 1) {
      image(img, drawX, drawY, this.size, this.size);
    } else {
      // placeholder box so the boss is visible even if the art is missing
      push();
      noStroke();
      fill(140, 30, 30);
      rect(drawX, drawY, this.size, this.size);
      pop();
    }

    if (!this.isDead()) {
      for (const fireball of this.fireballs) fireball.draw();
      this.drawSpeech();
    }
  }

  // his line in a bubble above his head; "TM" pieces are drawn small and raised
  drawSpeech() {
    const alpha = this.getSpeechAlpha();
    if (alpha <= 0) return;

    push();
    textAlign(LEFT, CENTER);
    textStyle(BOLD);
    const widths = this.speechParts.map(part => {
      textSize(part.small ? 10 : 20);
      return textWidth(part.text);
    });

    const padding = 14;
    const boxW = widths.reduce((a, b) => a + b, 0) + padding * 2;
    const boxH = 38;
    const boxX = constrain(this.x + this.size / 2 - boxW / 2, 4, 1000 - boxW - 4);
    const boxY = Math.max(4, this.y - boxH - 8);
    const textY = boxY + boxH / 2;

    rectMode(CORNER);
    stroke(255, 220, 120, 255 * alpha);
    strokeWeight(2);
    fill(20, 16, 40, 235 * alpha);
    rect(boxX, boxY, boxW, boxH, 8);

    noStroke();
    fill(255, 255, 255, 255 * alpha);
    let cursorX = boxX + padding;
    this.speechParts.forEach((part, i) => {
      textSize(part.small ? 10 : 20);
      text(part.text, cursorX, part.small ? textY - 9 : textY);   // small pieces sit raised
      cursorX += widths[i];
    });
    pop();
  }
}