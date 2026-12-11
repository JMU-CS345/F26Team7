// ============================================================
// enemy_manager.js  -  keeps track of every enemy in the current room
// ============================================================
// sketch.js only talks to this class, so it never needs to know
// which enemies exist.
//
// ADDING A NEW ENEMY TYPE: add one line to SPAWN_TABLE below.
//   { type: Jerry, count: 2 }  ->  2 Jerrys in every new room
// ============================================================
const SPAWN_TABLE = [
  { type: Jerry, count: 2 },
  { type: Spider, count: 1 },
  // { type: Bob, count: 1 },    // <- example of a future enemy
];
const GOLD_PICKUP_RADIUS = 32;

class EnemyManager {
  constructor() {
    this.enemies = [];
    this.goldDrops = [];
    this.goldDropStates = new WeakMap();
    this.currentRoomState = null;
    this.hitCooldown = 0;          // frames of invulnerability left after a hit
    this.hitCooldownFrames = 45;   // ~0.75 sec at 60 fps, so one touch isn't 60 hits/sec
    this.minSpawnDistance = 200;   // never spawn right on top of the player
    this.wallIndex = new WallSpatialIndex();
  }

  clear() {
    this.enemies = [];
  }

  clearGoldDrops() {
    this.goldDrops = [];
    this.goldDropStates = new WeakMap();
    this.currentRoomState = null;
  }

  // Call whenever a new room is generated or entered.
  spawnForRoom(dungeon, player) {
    this.clear();
    this.hitCooldown = 0;
    this.currentRoomState = this.goldDropStates.get(dungeon.map);
    if (!this.currentRoomState) {
      this.currentRoomState = { goldDrops: [] };
      this.goldDropStates.set(dungeon.map, this.currentRoomState);
    }
    this.goldDrops = this.currentRoomState.goldDrops;
    if (dungeon.isCurrentRoomCleared()) {
      return;                      // already cleared: monsters never respawn
    }

    // nothing to fight in the corridor; the boss room holds only Barry
    if (dungeon.type === "corridor") {
      return;
    }
    if (dungeon.type === "boss") {
      this.enemies.push(new Barry(450, 120));
      return;
    }

    // collect every empty floor tile that is far enough from the player
    const px = player.getXPos() + 25;
    const py = player.getYPos() + 25;
    const spots = [];
    for (let i = 1; i < 11; i++) {
      for (let j = 1; j < 19; j++) {
        if (dungeon.map[i][j] === 0) {
          const x = j * 50;
          const y = i * 50;
          if (Math.hypot(x + 25 - px, y + 25 - py) > this.minSpawnDistance) {
            spots.push({ x: x, y: y });
          }
        }
      }
    }

    // shuffle the spots, then hand them out
    for (let i = spots.length - 1; i > 0; i--) {
      const r = Math.floor(Math.random() * (i + 1));
      [spots[i], spots[r]] = [spots[r], spots[i]];
    }
    for (const entry of SPAWN_TABLE) {
      for (let n = 0; n < entry.count && spots.length > 0; n++) {
        const spot = spots.pop();
        this.enemies.push(new entry.type(spot.x, spot.y));
      }
    }
  }

  // Call every frame while playing.
  update(walls, player, dt = 1000 / 60, additionalWalls = []) {
    const frameScale = Math.min(dt, 50) / (1000 / 60);
    const aiStart = PERFORMANCE_METRICS.enabled ? performance.now() : 0;
    this.wallIndex.rebuild(walls, additionalWalls);
    if (this.hitCooldown > 0) {
      this.hitCooldown = Math.max(0, this.hitCooldown - frameScale);
    }
    let activeEnemyCount = 0;
    for (const enemy of this.enemies) {
      if (enemy.isDead()) {
        enemy.updateDeath(frameScale); // dead enemies freeze and play the death animation
        continue;
      }
      enemy.updateStatus(frameScale);  // burn damage / slow timers
      if (enemy.isDead()) continue;    // burned to death this frame
      activeEnemyCount += 1;
      enemy.aiElapsedMs += Math.min(dt, 50);
      const dx = enemy.x - player.getXPos();
      const dy = enemy.y - player.getYPos();
      const farAway = dx * dx + dy * dy > 450 * 450;
      if (farAway && enemy.aiElapsedMs < 1000 / 30) continue;
      const enemyDt = Math.min(enemy.aiElapsedMs, 50);
      enemy.aiElapsedMs -= enemyDt;
      enemy.update(this.wallIndex, player, enemyDt);
      if (this.hitCooldown === 0 && enemy.canDamage() && enemy.touchesPlayer(player)) {
        player.takeDamage(enemy.damage);
        enemy.onHitPlayer(player);
        this.hitCooldown = this.hitCooldownFrames;
      }
    }
    if (PERFORMANCE_METRICS.enabled) {
      PERFORMANCE_METRICS.activeEnemyCount = activeEnemyCount;
      PERFORMANCE_METRICS.enemyAiMs += performance.now() - aiStart;
    }
  }

  // enemies that are still alive (dying ones don't count)
  getLivingEnemies() {
    return this.enemies.filter(e => !e.isDead());
  }

  hasLivingEnemies() {
    return this.enemies.some(e => !e.isDead());
  }

  // Remove enemies whose death animation has finished.
  removeDead() {
    let writeIndex = 0;
    for (const enemy of this.enemies) {
      if (enemy.isDead() && !enemy.goldRewarded) {
        enemy.goldRewarded = true;
        this.goldDrops.push({
          x: enemy.x,
          y: enemy.y,
          amount: enemy.goldReward
        });
      }
      if (!enemy.isGone()) {
        this.enemies[writeIndex] = enemy;
        writeIndex += 1;
      }
    }
    this.enemies.length = writeIndex;
  }

  collectGoldNearby(player, previousPosition) {
    if (!previousPosition) return 0;

    const px = player.getXPos() + 25;
    const py = player.getYPos() + 25;
    const previousX = previousPosition.x + 25;
    const previousY = previousPosition.y + 25;
    let collected = 0;
    let writeIndex = 0;
    for (const drop of this.goldDrops) {
      const distance = Math.hypot(drop.x + 25 - px, drop.y + 25 - py);
      const previousDistance = Math.hypot(
        drop.x + 25 - previousX,
        drop.y + 25 - previousY
      );
      if (distance > GOLD_PICKUP_RADIUS || distance >= previousDistance) {
        this.goldDrops[writeIndex] = drop;
        writeIndex += 1;
        continue;
      }
      if (!player.addGold(drop.amount)) {
        this.goldDrops[writeIndex] = drop;
        writeIndex += 1;
        continue;
      }
      collected += 1;
    }
    this.goldDrops.length = writeIndex;
    if (this.currentRoomState) {
      this.currentRoomState.goldDrops = this.goldDrops;
    }
    return collected;
  }

  draw() {
    for (const enemy of this.enemies) {
      if (enemy.isDead()) {
        drawingContext.globalAlpha = enemy.getDeathAlpha() / 255;   // fade out
        enemy.draw();
        drawingContext.globalAlpha = 1;
      } else {
        enemy.draw();
      }
    }
    for (const drop of this.goldDrops) {
      const x = drop.x + 25;
      const y = drop.y + 25;
      push();
      stroke(113, 75, 15);
      strokeWeight(3);
      fill(255, 205, 55);
      circle(x, y, 28);
      noStroke();
      fill(255, 241, 170);
      textAlign(CENTER, CENTER);
      textStyle(BOLD);
      textSize(13);
      text("$", x, y);
      textStyle(NORMAL);
      textSize(11);
      text(`+${drop.amount}`, x, y - 22);
      pop();
    }
  }
}