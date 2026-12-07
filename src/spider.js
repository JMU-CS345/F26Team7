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

  update(walls, player) {
    const dx = player.getXPos() - this.x;
    const dy = player.getYPos() - this.y;
    const dist = Math.hypot(dx, dy);
    let moving = false;
    const slow = this.getSpeedMultiplier();   // < 1 while slowed by ice

    if (this.attackFlash > 0) {
      this.attackFlash -= 1;
    }

    if (this.state === 'chase') {
      const lunging = dist < this.lungeRange;
      this.stepTowardPlayer(player, walls, (lunging ? this.lungeSpeed : this.speed) * slow);
      this.isAttacking = lunging;
      moving = true;
    }
    else if (this.state === 'retreat') {
      this.stepToward(-dx, -dy, dist, this.retreatSpeed * slow, walls); // opposite direction
      this.isAttacking = this.attackFlash > 0;
      moving = true;
      this.stateTimer -= 1;
      if (this.stateTimer <= 0) {
        this.state = 'rest';
        this.stateTimer = this.restFrames;
      }
    }
    else { // 'rest'
      this.isAttacking = false;
      this.stateTimer -= 1;
      if (this.stateTimer <= 0) {
        this.state = 'chase';
      }
    }

    if (moving) {
      this.frameTick += 1;
      if (this.frameTick >= this.frameInterval) {
        this.frameTick = 0;
        this.frameIndex = (this.frameIndex + 1) % this.frames.length;
      }
    }
  }

  stepTowardPlayer(player, walls, speed) {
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

    if (startCol === targetCol && startRow === targetRow) {
      this.stepTowardPoint(targetX, targetY, speed, walls);
      return;
    }

    const startKey = startRow * ROOM_COLS + startCol;
    const targetKey = targetRow * ROOM_COLS + targetCol;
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
        const nextKey = nextRow * ROOM_COLS + nextCol;
        if (nextCol < 1 || nextCol >= ROOM_COLS - 1 ||
          nextRow < 1 || nextRow >= ROOM_ROWS - 1 ||
          parents.has(nextKey) ||
          this.isBlocked(nextCol * ROOM_TILE, nextRow * ROOM_TILE, walls)) {
          continue;
        }
        parents.set(nextKey, currentKey);
        queue.push(nextKey);
      }
    }

    if (!parents.has(targetKey)) return;
    let nextKey = targetKey;
    while (parents.get(nextKey) !== startKey) {
      nextKey = parents.get(nextKey);
    }
    const nextCol = nextKey % ROOM_COLS;
    const nextRow = Math.floor(nextKey / ROOM_COLS);
    this.stepTowardPoint(nextCol * ROOM_TILE, nextRow * ROOM_TILE, speed, walls);
  }

  stepTowardPoint(targetX, targetY, speed, walls) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return;

    const moveDistance = Math.min(speed, distance);
    const moveX = (dx / distance) * moveDistance;
    const moveY = (dy / distance) * moveDistance;
    if (!this.isBlocked(this.x + moveX, this.y, walls)) {
      this.x += moveX;
    }
    if (!this.isBlocked(this.x, this.y + moveY, walls)) {
      this.y += moveY;
    }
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