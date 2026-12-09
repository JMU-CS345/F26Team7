// ============================================================
// spider.js  -  the "Spider" enemy
// ============================================================
// Super aggressive: chases the player and lunges when close.
// After it lands a hit it runs away, rests for a moment, then comes back.
//
// States:  'chase'   -> hunting the player (can deal damage)
//          'retreat' -> running away after a hit (harmless)
//          'rest'    -> waiting before the next attack (harmless)
// ============================================================
class Spider extends Enemy {
  // Call ONCE inside setup().
  static loadAssets() {
    Spider.frames = [
      loadImage('assets/enemies/Spider_frame1.png'),
      loadImage('assets/enemies/Spider_frame2.png')
    ];
    Spider.attackFrame = loadImage('assets/enemies/Spider_attack_frame.png');
  }

  constructor(x, y) {
    super(Spider.frames, x, y, {
      speed: 2,          // chase speed (player is 4)
      damage: 15,
      goldReward: 25,
      frameInterval: 8     // legs move fast
    });

    // ---- tuning ----
    this.lungeRange = 90;      // distance (px) at which it lunges and shows the attack image
    this.lungeSpeed = 3;     // speed while lunging
    this.retreatSpeed = 3.5;   // speed while running away
    this.retreatFrames = 70;   // how long it runs away
    this.restFrames = 90;      // how long it waits before coming back (60 frames = 1 sec)
    this.attackFlashFrames = 15; // attack image stays visible this long after a hit

    this.state = 'chase';
    this.stateTimer = 0;
    this.attackFlash = 0;
    this.isAttacking = false;
    this.pathTargetKey = null;
    this.pathKeys = null;
    this.pathCursor = 0;
    this.pathDirect = false;
    this.pathRefreshTimer = 0;
    this.pathNeedsRefresh = false;
  }

  // only dangerous while hunting
  canDamage() {
    return this.state === 'chase';
  }

  // EnemyManager calls this right after the spider damages the player
  onHitPlayer(player) {
    this.state = 'retreat';
    this.stateTimer = this.retreatFrames;
    this.attackFlash = this.attackFlashFrames;
  }

  update(walls, player, dt = 1000 / 60) {
    const frameScale = Math.min(dt, 50) / (1000 / 60);
    const dx = player.getXPos() - this.x;
    const dy = player.getYPos() - this.y;
    const dist = Math.hypot(dx, dy);
    let moving = false;
    const slow = this.getSpeedMultiplier();   // < 1 while slowed by ice

    if (this.attackFlash > 0) {
      this.attackFlash -= frameScale;
    }

    if (this.state === 'chase') {
      const lunging = dist < this.lungeRange;
      this.stepTowardPlayer(player, walls,
        (lunging ? this.lungeSpeed : this.speed) * slow * frameScale, dt);
      this.isAttacking = lunging;
      moving = true;
    }
    else if (this.state === 'retreat') {
      this.stepToward(-dx, -dy, dist,
        this.retreatSpeed * slow * frameScale, walls); // opposite direction
      this.isAttacking = this.attackFlash > 0;
      moving = true;
      this.stateTimer -= frameScale;
      if (this.stateTimer <= 0) {
        this.state = 'rest';
        this.stateTimer = this.restFrames;
      }
    }
    else { // 'rest'
      this.isAttacking = false;
      this.stateTimer -= frameScale;
      if (this.stateTimer <= 0) {
        this.state = 'chase';
      }
    }

    if (moving) {
      this.frameTick += frameScale;
      if (this.frameTick >= this.frameInterval) {
        this.frameTick = 0;
        this.frameIndex = (this.frameIndex + 1) % this.frames.length;
      }
    }
  }

  stepTowardPlayer(player, walls, speed, dt = 1000 / 60) {
    const targetX = player.getXPos();
    const targetY = player.getYPos();
    const startCol = Math.max(1, Math.min(ROOM_COLS - 2,
      Math.floor((this.x + this.size / 2) / ROOM_TILE)));
    const startRow = Math.max(1, Math.min(ROOM_ROWS - 2,
      Math.floor((this.y + this.size / 2) / ROOM_TILE)));
    const targetCol = Math.max(1, Math.min(ROOM_COLS - 2,
      Math.floor((targetX + this.size / 2) / ROOM_TILE)));
    const targetRow = Math.max(1, Math.min(ROOM_ROWS - 2,
      Math.floor((targetY + this.size / 2) / ROOM_TILE)));
    const targetKey = targetRow * ROOM_COLS + targetCol;

    if (startCol === targetCol && startRow === targetRow) {
      this.pathTargetKey = targetKey;
      this.pathKeys = [];
      this.pathDirect = true;
      this.pathRefreshTimer = 0;
      this.pathNeedsRefresh = false;
      if (!this.stepTowardPoint(targetX, targetY, speed, walls)) {
        this.pathNeedsRefresh = true;
      }
      return;
    }

    const startKey = startRow * ROOM_COLS + startCol;
    this.pathRefreshTimer = Math.max(0, this.pathRefreshTimer - Math.min(dt, 50));
    let pathPositionInvalid = false;
    if (!this.pathDirect && this.pathKeys && this.pathKeys.length > 0) {
      const currentIndex = this.pathKeys.indexOf(startKey, this.pathCursor);
      if (currentIndex >= 0) this.pathCursor = currentIndex;
      else pathPositionInvalid = true;
    }

    let nextKey = !this.pathDirect && this.pathKeys &&
      this.pathCursor < this.pathKeys.length - 1
      ? this.pathKeys[this.pathCursor + 1]
      : null;
    const nextIsBlocked = nextKey !== null &&
      this.isBlocked(
        (nextKey % ROOM_COLS) * ROOM_TILE,
        Math.floor(nextKey / ROOM_COLS) * ROOM_TILE,
        walls
      );
    const targetChanged = this.pathTargetKey !== targetKey;
    const pathUnavailable = !this.pathDirect &&
      (!this.pathKeys || this.pathKeys.length === 0);
    const canRefresh = this.pathRefreshTimer <= 0;
    const shouldRefresh = nextIsBlocked || pathPositionInvalid ||
      (this.pathNeedsRefresh && canRefresh) ||
      (!this.pathTargetKey && canRefresh) ||
      (canRefresh && (targetChanged || pathUnavailable));

    if (shouldRefresh) {
      const pathStart = PERFORMANCE_METRICS.enabled ? performance.now() : 0;
      if (PERFORMANCE_METRICS.enabled) {
        PERFORMANCE_METRICS.pathCalculations += 1;
      }
      this.pathNeedsRefresh = false;
      this.pathTargetKey = targetKey;
      this.pathRefreshTimer = 250;

      if (this.hasClearPath(targetX, targetY, walls)) {
        this.pathKeys = [];
        this.pathCursor = 0;
        this.pathDirect = true;
        if (!this.stepTowardPoint(targetX, targetY, speed, walls)) {
          this.pathNeedsRefresh = true;
        }
        if (PERFORMANCE_METRICS.enabled) {
          PERFORMANCE_METRICS.pathfindingMs += performance.now() - pathStart;
        }
        return;
      }

      const parents = new Map([[startKey, null]]);
      const queue = [startKey];
      const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      for (let index = 0; index < queue.length && !parents.has(targetKey); index++) {
        const currentKey = queue[index];
        const col = currentKey % ROOM_COLS;
        const row = Math.floor(currentKey / ROOM_COLS);
        for (const [dc, dr] of directions) {
          const nextCol = col + dc;
          const nextRow = row + dr;
          const neighborKey = nextRow * ROOM_COLS + nextCol;
          if (nextCol < 1 || nextCol >= ROOM_COLS - 1 ||
            nextRow < 1 || nextRow >= ROOM_ROWS - 1 ||
            parents.has(neighborKey) ||
            this.isBlocked(nextCol * ROOM_TILE, nextRow * ROOM_TILE, walls)) {
            continue;
          }
          parents.set(neighborKey, currentKey);
          queue.push(neighborKey);
        }
      }

      this.pathDirect = false;
      this.pathKeys = [];
      this.pathCursor = 0;
      if (parents.has(targetKey)) {
        let currentKey = targetKey;
        while (currentKey !== null) {
          this.pathKeys.push(currentKey);
          currentKey = parents.get(currentKey);
        }
        this.pathKeys.reverse();
      }
      if (PERFORMANCE_METRICS.enabled) {
        PERFORMANCE_METRICS.pathfindingMs += performance.now() - pathStart;
      }
    }

    if (this.pathDirect) {
      if (!this.stepTowardPoint(targetX, targetY, speed, walls)) {
        if (!this.pathNeedsRefresh) this.pathRefreshTimer = 0;
        this.pathNeedsRefresh = true;
      }
      return;
    }

    if (!this.pathKeys || this.pathKeys.length === 0) return;
    nextKey = this.pathCursor < this.pathKeys.length - 1
      ? this.pathKeys[this.pathCursor + 1]
      : null;
    if (nextKey === null) {
      if (!this.stepTowardPoint(targetX, targetY, speed, walls)) {
        this.pathNeedsRefresh = true;
      }
      return;
    }
    const nextCol = nextKey % ROOM_COLS;
    const nextRow = Math.floor(nextKey / ROOM_COLS);
    this.stepTowardPoint(nextCol * ROOM_TILE, nextRow * ROOM_TILE, speed, walls);
  }

  hasClearPath(targetX, targetY, walls) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (ROOM_TILE / 2)));
    for (let step = 1; step <= steps; step++) {
      const progress = step / steps;
      if (this.isBlocked(this.x + dx * progress, this.y + dy * progress, walls)) {
        return false;
      }
    }
    return true;
  }

  stepTowardPoint(targetX, targetY, speed, walls) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return true;

    const moveDistance = Math.min(speed, distance);
    const moveX = (dx / distance) * moveDistance;
    const moveY = (dy / distance) * moveDistance;
    let blocked = false;
    if (moveX !== 0 && !this.isBlocked(this.x + moveX, this.y, walls)) {
      this.x += moveX;
    } else if (moveX !== 0) {
      blocked = true;
    }
    if (moveY !== 0 && !this.isBlocked(this.x, this.y + moveY, walls)) {
      this.y += moveY;
    } else if (moveY !== 0) {
      blocked = true;
    }
    return !blocked;
  }

  // Move toward (dx, dy). X and Y are tried separately so the spider
  // slides along walls instead of freezing when one direction is blocked.
  stepToward(dx, dy, dist, speed, walls) {
    if (dist === 0) return;
    const moveX = (dx / dist) * speed;
    const moveY = (dy / dist) * speed;
    if (!this.isBlocked(this.x + moveX, this.y, walls)) {
      this.x += moveX;
    }
    if (!this.isBlocked(this.x, this.y + moveY, walls)) {
      this.y += moveY;
    }
  }

  draw() {
    const img = this.isAttacking ? Spider.attackFrame : this.frames[this.frameIndex];
    image(this.getStatusImage(img), this.x, this.y, this.size, this.size);
  }
}