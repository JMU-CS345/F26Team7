// Hat placement (in pixels, for the 50x50 mage tile). Tweak these if the hat looks off.
const HAT_SCALE = 0.75;    // 1 = same size as the mage tile, smaller = smaller hat
const HAT_BRIM_Y = 16;     // y position of the hat's brim inside the tile (0 = top edge, 50 = bottom edge)

// Size of the mage's body sprite relative to the 50x50 tile (1 = full tile).
// Smaller makes the mage look proportional to the hat and robe. The body is
// anchored at the feet and centered, so the robe still lines up.
const BODY_SCALE = 1.0;

// How big the whole mage (body, robe, hat, swing) is drawn. 1 = one 50x50 tile.
// It grows from the feet, centered on the tile. Collision stays tile-sized.
const PLAYER_SCALE = 1.4;

// Collision box = the 50x50 sprite shrunk by this many pixels on every side.
// Bigger = more forgiving around corners and doors (door gaps are 50px wide).
const HITBOX_INSET = 12;

// Melee swing (key 1). Times are in frames (60 per second).
const MELEE = {
    damage: 12,      // health taken from each enemy hit (enemies have 30)
    reach: 45,       // how far past the mage's body the swing reaches, in pixels
    width: 60,       // how wide the swing area is, in pixels
    duration: 18,    // total length of the swing
    strikeFrame: 9,  // frame of the swing where the damage lands (when the sword comes down)
    cooldown: 30     // frames before the mage can swing again
};

// Weapons with only ONE swing picture per direction are animated by tilting the picture
// (degrees, around the mage's feet): windUp is reached at the strike frame's start,
// strike is the follow-through. Positive = clockwise.
const SWING_TILT = {
    left:  { windUp: 10, strike: -12 },
    right: { windUp: -10, strike: 12 },
    up:    { windUp: -8, strike: 12 },
    down:  { windUp: 8, strike: -6 }
};

class Player {
    constructor(image0_left, image1_left, image2_left, 
        image0_right, image1_right, image2_right, 
        mage_down, mage_up,
        x, y, v){
        this.baseSpeed = 4;
        this.speed = this.baseSpeed;
        this.frames = [image0_left, image1_left, image2_left, 
        image0_right, image1_right, image2_right, mage_down, mage_up];
        this.current_image = 0;
        this.x = x;
        this.y = y;
        this.count = 7;
        this.movement = createVector(0,0);
        this.baseMaxHealth = 100;
        this.maxHealth = this.baseMaxHealth;
        this.health = this.maxHealth;
        this.gold = 0;
        this.upgradeLevels = defaultPlayerProfile().upgrades;
        this.meleeDamage = MELEE.damage;
        this.weaponDamageBonus = 0;          // extra melee damage from the equipped weapon (weapons.js)
        this.equippedWeaponId = "sword";
        this.ownedWeapons = ["sword"];
        this.goldFeedback = null;
        this.attackFrames = null;
        this.swingTimer = 0;
        this.swingCooldown = 0;
        this.swingFacing = [0, 1];
        this.swingHitDone = false;
    }
    
    // True if the player's hitbox, placed with its sprite's top-left at (nx, ny),
    // overlaps any 50x50 wall square.
    hitsWall(nx, ny, map_of_squares) {
        const left = nx + HITBOX_INSET;
        const right = nx + 50 - HITBOX_INSET;
        const top = ny + HITBOX_INSET;
        const bottom = ny + 50 - HITBOX_INSET;
        if (map_of_squares instanceof WallSpatialIndex) {
            return map_of_squares.overlaps(
                left, top, right - left, bottom - top
            );
        }
        for (let i = 0; i < map_of_squares.length; i++) {
            const wx = map_of_squares[i].getX();
            const wy = map_of_squares[i].getY();
            if (PERFORMANCE_METRICS.enabled) PERFORMANCE_METRICS.collisionChecks += 1;
            if (right > wx && left < wx + 50 && bottom > wy && top < wy + 50) {
                return true;
            }
        }
        return false;
    }

    // Moves up to `speed` pixels in direction (dx, dy), stopping flush against
    // walls and the screen edge instead of a few pixels short. Returns true if it moved.
    tryMove(dx, dy, map_of_squares) {
        for (let step = this.speed; step > 0; step--) {
            const nx = this.x + dx * step;
            const ny = this.y + dy * step;
            if (nx < 0 || nx > 1000 - 50 || ny < 0 || ny > 600 - 50) continue;
            if (!this.hitsWall(nx, ny, map_of_squares)) {
                this.x = nx;
                this.y = ny;
                return true;
            }
        }
        return false;
    }

    moveUp(map_of_squares) {
        this.current_image = 7; // face up even when blocked, so spells aim correctly
        if (!this.tryMove(0, -1, map_of_squares)) return;
        this.count -= 1;
    }
    moveDown(map_of_squares) {
        this.current_image = 6;
        if (!this.tryMove(0, 1, map_of_squares)) return;
        this.count -= 1;
    }
    moveLeft(map_of_squares) {
        //immediately flips the mage if it was facing right
        if (this.current_image > 2) {
            this.current_image = 0;
        }
        if (!this.tryMove(-1, 0, map_of_squares)) return;
        this.count -= 1;
        if (this.count == 0) {
            if (this.current_image >= 2) {
                this.current_image = 0;
            } else {
                this.current_image += 1;
            }
        }
    }
    moveRight(map_of_squares) {
        //immediately flips the mage if it was facing left
        if (this.current_image <= 2) {
            this.current_image = 3;
        }
        if (!this.tryMove(1, 0, map_of_squares)) return;
        this.count -= 1;
        if (this.count == 0) {
            if (this.current_image < 3 || this.current_image >= 5) {
                this.current_image = 3;
            } else {
                this.current_image += 1;
            }
        }
    }
    update() {
        if (this.count == 0) {
            this.count = 7;
        }
    }

    takeDamage(amount) {
        if (!Number.isFinite(amount) || amount < 0) {
            console.error("Player damage must be a non-negative number:", amount);
            return 0;
        }
        const previousHealth = this.health;
        this.health = Math.max(0, this.health - amount);
        return previousHealth - this.health;
    }

    heal(amount) {
        if (!Number.isFinite(amount) || amount < 0) {
            console.error("Player healing must be a non-negative number:", amount);
            return 0;
        }
        const previousHealth = this.health;
        this.health = Math.min(this.maxHealth, this.health + amount);
        return this.health - previousHealth;
    }

    isDead() {
        return this.health <= 0;
    }

    resetHealth() {
        this.health = this.maxHealth;
    }

    restoreProgression(profile) {
        const saved = normalizePlayerProfile(profile);
        this.gold = saved.gold;
        this.upgradeLevels = saved.upgrades;
        const swordMastery = getUpgradeDefinition("swordMastery");
        const vitality = getUpgradeDefinition("vitality");
        const agility = getUpgradeDefinition("agility");
        this.meleeDamage = MELEE.damage +
            this.upgradeLevels.swordMastery * swordMastery.damagePerLevel;
        this.maxHealth = this.baseMaxHealth +
            this.upgradeLevels.vitality * vitality.healthPerLevel;
        this.health = this.maxHealth;
        this.speed = this.baseSpeed *
            (1 + this.upgradeLevels.agility * agility.speedPercentPerLevel);
    }

    getGold() {
        return this.gold;
    }

    addGold(amount) {
        if (!Number.isSafeInteger(amount) || amount <= 0 ||
            !Number.isSafeInteger(this.gold + amount)) {
            return false;
        }
        this.gold += amount;
        this.goldFeedback = { amount, frames: 90 };
        savePlayerProfile(this);
        return true;
    }

    spendGold(amount) {
        if (!Number.isSafeInteger(amount) || amount <= 0 || this.gold < amount) {
            return false;
        }
        this.gold -= amount;
        this.goldFeedback = { amount: -amount, frames: 90 };
        savePlayerProfile(this);
        return true;
    }

    applyUpgrade(id) {
        const upgrade = getUpgradeDefinition(id);
        if (!upgrade) return false;
        this.upgradeLevels[id] += 1;
        if (id === "swordMastery") {
            this.meleeDamage += upgrade.damagePerLevel;
        } else if (id === "vitality") {
            this.maxHealth += upgrade.healthPerLevel;
            this.health = Math.min(this.maxHealth, this.health + upgrade.healthPerLevel);
        } else if (id === "agility") {
            this.speed = this.baseSpeed *
                (1 + this.upgradeLevels.agility * upgrade.speedPercentPerLevel);
        }
        return true;
    }

    rollbackUpgrade(id) {
        const upgrade = getUpgradeDefinition(id);
        if (!upgrade || this.upgradeLevels[id] <= 0) return false;
        this.upgradeLevels[id] -= 1;
        if (id === "swordMastery") {
            this.meleeDamage -= upgrade.damagePerLevel;
        } else if (id === "vitality") {
            this.maxHealth -= upgrade.healthPerLevel;
            this.health = Math.max(0, this.health - upgrade.healthPerLevel);
        } else if (id === "agility") {
            this.speed = this.baseSpeed *
                (1 + this.upgradeLevels.agility * upgrade.speedPercentPerLevel);
        }
        return true;
    }

    updateGoldFeedback() {
        if (!this.goldFeedback) return;
        this.goldFeedback.frames -= 1;
        if (this.goldFeedback.frames <= 0) this.goldFeedback = null;
    }

    getHealthRatio() {
        return this.health / this.maxHealth;
    }

    // frames = { left: [img1, img2], right: [img1, img2], down: [img1, img2], up: [img1, img2] }
    setAttackFrames(frames) {
        this.attackFrames = frames;
    }

    // starts a melee swing in the direction the mage faces; returns false if it can't swing yet
    startSwing() {
        if (this.isDead() || this.swingTimer > 0 || this.swingCooldown > 0) return false;
        this.swingTimer = MELEE.duration;
        this.swingFacing = this.getFacing();
        this.swingHitDone = false;
        return true;
    }

    isSwinging() {
        return this.swingTimer > 0;
    }

    // 0 = wind-up frame, 1 = strike frame
    getSwingFrame() {
        return (MELEE.duration - this.swingTimer) < MELEE.strikeFrame ? 0 : 1;
    }

    // rectangle in front of the mage that the swing can hit
    getSwingHitbox() {
        const [dx, dy] = this.swingFacing;
        const cx = this.x + 25;
        const cy = this.y + 25;
        const length = 25 + MELEE.reach;
        const half = MELEE.width / 2;
        if (dx !== 0) {
            return { x: dx > 0 ? cx : cx - length, y: cy - half, width: length, height: MELEE.width };
        }
        return { x: cx - half, y: dy > 0 ? cy : cy - length, width: MELEE.width, height: length };
    }

    // call once per frame; damages each enemy in range once, when the strike frame is reached.
    // returns how many enemies were hit this frame
    updateSwing(enemies = []) {
        if (this.swingCooldown > 0) this.swingCooldown -= 1;
        if (this.swingTimer <= 0) return 0;

        let hits = 0;
        const elapsed = MELEE.duration - this.swingTimer;
        if (!this.swingHitDone && elapsed >= MELEE.strikeFrame) {
            this.swingHitDone = true;
            const box = this.getSwingHitbox();
            for (const enemy of enemies) {
                if (typeof enemy.isDead === "function" && enemy.isDead()) continue;
                const e = enemy.getHitbox();
                if (box.x < e.x + e.width && box.x + box.width > e.x &&
                    box.y < e.y + e.height && box.y + box.height > e.y) {
                    enemy.takeDamage(this.getMeleeDamage());
                    hits += 1;
                }
            }
        }
        this.swingTimer -= 1;
        if (this.swingTimer === 0) this.swingCooldown = MELEE.cooldown;
        return hits;
    }

    // upgrades plus whatever the equipped weapon adds
    getMeleeDamage() {
        return this.meleeDamage + this.weaponDamageBonus;
    }

    getSwingDirection() {
        const [dx, dy] = this.swingFacing;
        if (dx < 0) return "left";
        if (dx > 0) return "right";
        if (dy > 0) return "down";
        return "up";
    }

    // null when the weapon has no picture for this direction (the normal sprite is shown instead)
    getAttackSprite() {
        const set = this.attackFrames && this.attackFrames[this.getSwingDirection()];
        if (!set || set.length === 0) return null;
        return set[this.getSwingFrame()] || set[0];
    }

    // radians to tilt the swing picture; only used when a direction has a single picture
    getSwingTilt() {
        const dir = this.getSwingDirection();
        const set = this.attackFrames && this.attackFrames[dir];
        if (!set || set.length !== 1 || !this.isSwinging()) return 0;
        const tilt = SWING_TILT[dir];
        const elapsed = MELEE.duration - this.swingTimer;
        let degrees;
        if (elapsed < MELEE.strikeFrame) {
            degrees = tilt.windUp * (elapsed / MELEE.strikeFrame);                // pull back
        } else {
            const recover = (elapsed - MELEE.strikeFrame) / (MELEE.duration - MELEE.strikeFrame);
            degrees = tilt.strike * (1 - recover);                                // swing through, settle
        }
        return degrees * Math.PI / 180;
    }

    // robe and hat images worn on top of the mage sprite (set when the game starts)
    setOutfit(hatImage, robeImage) {
        this.hat = hatImage;
        this.robe = robeImage;
    }

    drawOutfitPiece(img, flip) {
        if (!img) return;
        if (flip) {
            push();
            translate(this.x + 50, this.y);
            scale(-1, 1);
            image(img, 0, 0, 50, 50);
            pop();
        } else {
            image(img, this.x, this.y, 50, 50);
        }
    }

    // draws the hat sitting on top of the head; the tip trails behind, so mirror it when facing right
    drawHat() {
        if (!this.hat) return;
        const size = 50 * HAT_SCALE;
        const left = this.x + (50 - size) / 2;
        const top = this.y + HAT_BRIM_Y - size;
        const facingRight = this.current_image >= 3 && this.current_image <= 5;
        if (facingRight) {
            push();
            translate(left + size, top);
            scale(-1, 1);
            image(this.hat, 0, 0, size, size);
            pop();
        } else {
            image(this.hat, left, top, size, size);
        }
    }

    // draws a body/attack sprite at BODY_SCALE, centered and anchored at the feet
    drawBodySprite(img) {
        const size = 50 * BODY_SCALE;
        image(img, this.x + (50 - size) / 2, this.y + 50 - size, size, size);
    }

    draw() {
    let attackSprite = null;
    if (this.isSwinging() && this.attackFrames) {
        const candidate = this.getAttackSprite();
        // if an attack image failed to load, keep showing the normal sprite instead of vanishing
        if (candidate && candidate.width > 1) attackSprite = candidate;
    }

    push();
    translate(this.x + 25, this.y + 50);   // feet
    scale(PLAYER_SCALE);
    translate(-(this.x + 25), -(this.y + 50));
    this.drawBodySprite(this.frames[this.current_image]);
    this.drawOutfitPiece(this.robe, false);
    // the whole swing animation (every direction and frame) is drawn over the robe
    if (attackSprite) {
        push();
        translate(this.x + 25, this.y + 50);   // tilt around the feet
        rotate(this.getSwingTilt());
        translate(-(this.x + 25), -(this.y + 50));
        this.drawBodySprite(attackSprite);
        pop();
    }
    this.drawHat();
    pop();

    // Health bar floats just above the top of the (scaled) mage.
    const barX = this.x + 5;
    const barY = this.y + 50 - 50 * PLAYER_SCALE - 8;
    const barWidth = 40;
    const barHeight = 5;
    const healthRatio = constrain(this.getHealthRatio(), 0, 1);

    noStroke();
    fill(45, 20, 20);
    rect(barX, barY, barWidth, barHeight);
    fill(70, 220, 100);
    rect(barX, barY, barWidth * healthRatio, barHeight);
    }
    
    // returns [dx, dy] for the direction the mage is currently facing
    getFacing(){
        if (this.current_image <= 2) return [-1, 0];
        if (this.current_image <= 5) return [1, 0];
        if (this.current_image == 6) return [0, 1];
        return [0, -1];
    }
    getXPos(){
        return this.x;
    }
    setPosition(x, y){
        this.x = x;
        this.y = y;
    }
    getYPos(){
        return this.y;
    }

}