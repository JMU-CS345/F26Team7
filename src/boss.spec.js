describe("Barry the boss", function () {
  let barry;
  const playerAt = (x, y) => ({
    getXPos: () => x, getYPos: () => y,
    takeDamage: jasmine.createSpy("takeDamage"), isDead: () => false
  });
  const run = (frames, player) => { for (let i = 0; i < frames; i++) barry.update([], player); };

  beforeEach(function () {
    Barry.images = { right: "right.png", left: "left.png", up: "up.png" };
    Barry.blastImage = { width: 40 };
    barry = new Barry(450, 120);
  });

  it("is a big, tough enemy", function () {
    expect(barry instanceof Enemy).toBe(true);
    expect(barry.size).toBe(100);
    expect(barry.health).toBe(300);
    expect(barry.isDead()).toBe(false);
  });

  it("turns to face the player", function () {
    barry.update([], playerAt(100, 120));
    expect(barry.facing).toBe("left");
    expect(barry.currentImage()).toBe("left.png");

    barry.update([], playerAt(900, 120));
    expect(barry.facing).toBe("right");
    expect(barry.currentImage()).toBe("right.png");

    barry.update([], playerAt(500, 0));      // directly above him
    expect(barry.facing).toBe("up");
    expect(barry.currentImage()).toBe("up.png");

    barry.update([], playerAt(500, 500));    // below him: he only has side images
    expect(["left", "right"]).toContain(barry.facing);
  });

  // ---------- floating and aimed fireballs ----------
  describe("floating", function () {
    it("drifts slowly around the room without leaving it", function () {
      const player = playerAt(500, 480);
      const b = barry.bounds();
      barry.attackTimer = 1e9;                 // no special attacks in this test
      let travelled = 0;
      for (let i = 0; i < 900; i++) {
        const before = { x: barry.x, y: barry.y };
        barry.update([], player);
        const step = Math.hypot(barry.x - before.x, barry.y - before.y);
        expect(step).toBeLessThan(BARRY_AI.floatSpeed + 0.001);
        travelled += step;
        expect(barry.x).toBeGreaterThan(b.minX - 0.001);
        expect(barry.x).toBeLessThan(b.maxX + 0.001);
        expect(barry.y).toBeGreaterThan(b.minY - 0.001);
        expect(barry.y).toBeLessThan(b.maxY + 0.001);
      }
      expect(travelled).toBeGreaterThan(300);  // he really does move around
    });

    it("moves even slower while slowed by a spell", function () {
      barry.attackTimer = 1e9;
      barry.applySlow(100, 0.5);
      const before = { x: barry.x, y: barry.y };
      barry.update([], playerAt(500, 480));
      expect(Math.hypot(barry.x - before.x, barry.y - before.y)).toBeLessThan(BARRY_AI.floatSpeed * 0.5 + 0.001);
    });

    it("waits a moment after appearing, then keeps firing at the player", function () {
      const player = playerAt(500, 480);
      barry.attackTimer = 1e9;
      run(BARRY_AI.firstBlastDelay - 5, player);
      expect(barry.blastsFired).toBe(0);
      run(400, player);
      expect(barry.blastsFired).toBeGreaterThan(2);
    });

    it("fires a fireball straight at the player", function () {
      const player = playerAt(500, 480);
      barry.attackTimer = 1e9;
      barry.blastTimer = 1;

      barry.update([], player);

      expect(barry.fireballs.length).toBe(1);
      const f = barry.fireballs[0];
      const cx = barry.x + barry.size / 2, cy = barry.y + barry.size / 2;
      const toPlayer = Math.hypot(525 - cx, 505 - cy);
      const dot = (f.vx * (525 - cx) + f.vy * (505 - cy)) / (BARRY_AI.blast.speed * toPlayer);
      expect(dot).toBeGreaterThan(0.999);
      expect(Math.hypot(f.vx, f.vy)).toBeCloseTo(BARRY_AI.blast.speed, 5);
    });

    it("fires a fan of three once he is badly hurt", function () {
      barry.health = barry.maxHealth * 0.4;
      barry.fireBlast(playerAt(500, 480));
      expect(barry.fireballs.length).toBe(3);

      const healthy = new Barry(450, 120);
      healthy.fireBlast(playerAt(500, 480));
      expect(healthy.fireballs.length).toBe(1);
    });

    it("acts faster the more hurt he is", function () {
      expect(barry.scaledFrames(100)).toBe(100);
      barry.health = 0;
      expect(barry.scaledFrames(100)).toBe(Math.round(100 * (1 - BARRY_AI.rageSpeedUp)));
    });
  });

  // ---------- fireball behaviour ----------
  describe("fireballs", function () {
    it("hurt the player once, then give a short breather", function () {
      const player = playerAt(500, 300);                 // player's center is (525, 325)
      barry.attackTimer = 1e9;
      barry.blastTimer = 1e9;
      barry.fireballs.push(new BarryFireball(525, 325, { armFrames: 0, damage: 10 }));
      barry.fireballs.push(new BarryFireball(525, 325, { armFrames: 0, damage: 10 }));

      barry.update([], player);
      expect(player.takeDamage).toHaveBeenCalledTimes(1);
      expect(player.takeDamage).toHaveBeenCalledWith(10);
      expect(barry.fireHitCooldown).toBeGreaterThan(0);

      run(5, player);
      expect(player.takeDamage).toHaveBeenCalledTimes(1);   // still in the breather

      barry.fireHitCooldown = 0;
      run(1, player);
      expect(player.takeDamage).toHaveBeenCalledTimes(2);   // the second fireball
    });

    it("cannot hurt anyone while they are still fading in", function () {
      const player = playerAt(500, 300);
      barry.attackTimer = 1e9;
      barry.blastTimer = 1e9;
      barry.fireballs.push(new BarryFireball(525, 325, { armFrames: 8, damage: 10 }));

      run(5, player);
      expect(player.takeDamage).not.toHaveBeenCalled();

      run(5, player);
      expect(player.takeDamage).toHaveBeenCalled();
    });

    it("do not hurt a player who is already dead", function () {
      const player = playerAt(500, 300);
      player.isDead = () => true;
      barry.attackTimer = 1e9;
      barry.blastTimer = 1e9;
      barry.fireballs.push(new BarryFireball(525, 325, { armFrames: 0 }));

      barry.update([], player);

      expect(player.takeDamage).not.toHaveBeenCalled();
    });

    it("vanish when they hit a wall", function () {
      const wall = new Rectangle(200, 50, 50, 50);
      const f = new BarryFireball(100, 75, { vx: 10, armFrames: 0 });
      for (let i = 0; i < 20 && !f.done; i++) f.update([wall]);
      expect(f.done).toBe(true);
      expect(f.x).toBeLessThan(260);          // stopped at the wall instead of flying through
    });

    it("do not crash when no wall list is given", function () {
      const f = new BarryFireball(300, 300, { vx: 5, armFrames: 0 });
      expect(function () { f.update(); f.update(undefined); f.update(null); }).not.toThrow();
      expect(function () { barry.update(undefined, playerAt(500, 480)); }).not.toThrow();
    });

    it("vanish when they leave the room", function () {
      const f = new BarryFireball(900, 300, { vx: 10, armFrames: 0 });
      for (let i = 0; i < 40; i++) f.update([]);
      expect(f.done).toBe(true);
    });

    it("stay invisible and still until their delay and wait are over", function () {
      const f = new BarryFireball(300, 300, { vy: 5, delay: 3, wait: 2, armFrames: 0 });
      expect(f.isVisible()).toBe(false);
      for (let i = 0; i < 3; i++) f.update([]);
      expect(f.isVisible()).toBe(true);
      f.update([]); f.update([]);
      expect(f.y).toBe(300);                // still waiting
      f.update([]);
      expect(f.y).toBe(305);                // now flying
    });

    it("are cleared when Barry dies, and are not drawn", function () {
      barry.fireballs.push(new BarryFireball(300, 300, { vx: 5 }));
      barry.takeDamage(barry.maxHealth);

      barry.updateDeath();
      expect(barry.fireballs.length).toBe(0);
    });
  });

  // ---------- the ring ----------
  describe("ring attack", function () {
    const centerOf = p => ({ x: p.getXPos() + 25, y: p.getYPos() + 25 });
    const angleDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

    beforeEach(function () {
      spyOn(Math, "random").and.returnValue(0.5);   // no jitter: the gap points exactly at the room's middle
    });

    it("summons fireballs around the player one by one", function () {
      const player = playerAt(300, 250);
      barry.startRing(player);
      const total = barry.fireballs.length;
      const visible = () => barry.fireballs.filter(f => f.isVisible()).length;

      expect(barry.state).toBe("ring");
      expect(total).toBeGreaterThan(20);
      expect(total).toBeLessThanOrEqual(BARRY_AI.ring.count - BARRY_AI.ring.gapSlots);
      expect(visible()).toBe(1);

      run(10, player);
      expect(visible()).toBeGreaterThan(5);
      expect(visible()).toBeLessThan(total);

      run(total, player);
      expect(visible()).toBe(total);
    });

    it("leaves a gap that faces the middle of the room", function () {
      const player = playerAt(300, 250);
      const c = centerOf(player);
      const gapAngle = Math.atan2(300 - c.y, 500 - c.x);
      const step = (Math.PI * 2) / BARRY_AI.ring.count;

      barry.startRing(player);

      const nearest = Math.min(...barry.fireballs.map(f => angleDiff(Math.atan2(f.y - c.y, f.x - c.x), gapAngle)));
      expect(nearest).toBeGreaterThan(step * (BARRY_AI.ring.gapSlots / 2 - 0.1));   // the gap is open...
      expect(nearest).toBeLessThan(step * (BARRY_AI.ring.gapSlots / 2 + 1.5));      // ...but no wider than planned
    });

    it("leaves room for the player to run straight out through the gap", function () {
      const player = playerAt(300, 250);
      const c = centerOf(player);
      const gapAngle = Math.atan2(300 - c.y, 500 - c.x);
      barry.startRing(player);

      for (let t = 0; t <= BARRY_AI.ring.distance + 20; t += 5) {
        const px = c.x + Math.cos(gapAngle) * t;
        const py = c.y + Math.sin(gapAngle) * t;
        for (const f of barry.fireballs) {
          expect(Math.hypot(f.x - px, f.y - py)).toBeGreaterThan(f.radius + BARRY_PLAYER_RADIUS);
        }
      }
    });

    it("walls the player in everywhere else", function () {
      const player = playerAt(300, 250);
      const c = centerOf(player);
      const gapAngle = Math.atan2(300 - c.y, 500 - c.x);
      barry.startRing(player);

      let checked = 0;
      for (let j = 1; j < 8; j++) {
        const angle = gapAngle + (j * Math.PI) / 4;
        const px = c.x + Math.cos(angle) * BARRY_AI.ring.distance;
        const py = c.y + Math.sin(angle) * BARRY_AI.ring.distance;
        if (px < 70 || px > 930 || py < 70 || py > 530) continue;       // that direction is a wall
        checked += 1;
        expect(barry.fireballs.some(f => Math.hypot(f.x - px, f.y - py) < f.radius + BARRY_PLAYER_RADIUS)).toBe(true);
      }
      expect(checked).toBeGreaterThan(3);
    });

    it("never puts fireballs inside the walls", function () {
      const player = playerAt(60, 60);                  // right in the top-left corner
      barry.startRing(player);

      for (const f of barry.fireballs) {
        expect(f.x).toBeGreaterThan(50);
        expect(f.x).toBeLessThan(950);
        expect(f.y).toBeGreaterThan(50);
        expect(f.y).toBeLessThan(550);
      }
    });

    it("waits, then closes in on the player, then ends", function () {
      const player = playerAt(300, 250);
      const c = centerOf(player);
      barry.startRing(player);
      const first = barry.fireballs[0];
      const startDistance = Math.hypot(first.x - c.x, first.y - c.y);

      run(BARRY_AI.ring.hold + barry.fireballs.length + 5, player);
      expect(Math.hypot(first.x - c.x, first.y - c.y)).toBeLessThan(startDistance - 0.5);

      let frames = 0;
      while (barry.state === "ring" && frames++ < 600) barry.update([], player);
      expect(barry.state).toBe("float");
      expect(frames).toBeLessThan(400);
    });

    it("says one of his attack lines", function () {
      barry.startRing(playerAt(300, 250));
      expect(BARRY_ATTACK_LINES).toContain(barry.speechParts[0].text);
      expect(barry.speechTimer).toBe(BARRY_LINE_FRAMES);
    });
  });

  // ---------- the corner rush ----------
  describe("rush attack", function () {
    function runUntil(stateName, player, limit = 800) {
      let frames = 0;
      while (barry.state !== stateName && frames++ < limit) barry.update([], player);
      return frames;
    }
    const columnsPresent = () =>
      barry.fireballs.map(f => Math.round((f.x - (barry.rush.startCenterX)) * barry.rush.dir / BARRY_AI.rush.columnSpacing));

    it("runs to a corner, shakes, then dashes to the other side", function () {
      spyOn(Math, "random").and.returnValue(0.1);       // top-left corner
      const player = playerAt(500, 300);
      barry.startRush(player);
      expect(barry.state).toBe("toCorner");

      runUntil("windup", player);
      expect([barry.x, barry.y]).toEqual([50, 50]);

      runUntil("rush", player);
      expect(barry.state).toBe("rush");
      const startY = barry.y;

      runUntil("recover", player);
      expect(barry.x).toBe(850);                          // the opposite side
      expect(barry.y).toBe(startY);                       // straight across
      runUntil("float", player);
      expect(barry.state).toBe("float");
    });

    it("leaves a line of fireballs with one gap in it", function () {
      spyOn(Math, "random").and.returnValue(0.1);
      const player = playerAt(500, 300);
      barry.startRush(player);
      runUntil("recover", player);

      const cfg = BARRY_AI.rush;
      const columns = barry.rush.columns;
      const present = columnsPresent().sort((a, b) => a - b);
      expect(columns).toBe(21);
      expect(present.length).toBe(columns - cfg.gapColumns);

      const missing = [];
      for (let k = 0; k < columns; k++) if (!present.includes(k)) missing.push(k);
      expect(missing.length).toBe(cfg.gapColumns);
      expect(missing[missing.length - 1] - missing[0]).toBe(cfg.gapColumns - 1);   // the missing ones are side by side
    });

    it("puts the gap close to where the player is standing", function () {
      spyOn(Math, "random").and.returnValue(0.1);
      const player = playerAt(500, 300);
      barry.startRush(player);
      runUntil("windup", player);
      runUntil("rush", player);

      const cfg = BARRY_AI.rush;
      const playerColumn = Math.round((525 - barry.rush.startCenterX) / cfg.columnSpacing);
      const gapMiddle = barry.rush.gapStart + (cfg.gapColumns - 1) / 2;
      expect(Math.abs(gapMiddle - playerColumn)).toBeLessThanOrEqual(3);
    });

    it("keeps the gap inside the room even when the player is at the far edge", function () {
      spyOn(Math, "random").and.returnValue(0.1);
      barry.startRush(playerAt(880, 300));
      runUntil("rush", playerAt(880, 300));
      const cfg = BARRY_AI.rush;
      expect(barry.rush.gapStart).toBeGreaterThanOrEqual(0);
      expect(barry.rush.gapStart + cfg.gapColumns).toBeLessThanOrEqual(barry.rush.columns);
    });

    it("drops the curtain down from the top corners and up from the bottom corners", function () {
      const random = spyOn(Math, "random").and.returnValue(0.1);       // top-left
      const player = playerAt(500, 300);
      barry.startRush(player);
      runUntil("recover", player);
      expect(barry.fireballs.every(f => f.vy === BARRY_AI.rush.fallSpeed)).toBe(true);

      random.and.returnValue(0.9);                                      // bottom-right
      const other = new Barry(450, 120);
      other.startRush(player);
      let frames = 0;
      while (other.state !== "recover" && frames++ < 800) other.update([], player);
      expect(other.x).toBe(50);                                         // dashed to the left side
      expect(other.fireballs.length).toBeGreaterThan(10);
      expect(other.fireballs.every(f => f.vy < 0)).toBe(true);
    });

    it("makes the whole curtain fall together once the dash is over", function () {
      spyOn(Math, "random").and.returnValue(0.1);
      const player = playerAt(500, 300);
      barry.startRush(player);
      runUntil("recover", player);
      barry.attackTimer = 1e9;
      barry.blastTimer = 1e9;
      const startY = barry.fireballs.map(f => f.y);

      run(BARRY_AI.rush.hold - 5, player);
      expect(barry.fireballs.map(f => f.y)).toEqual(startY);            // all still hanging there

      run(30, player);
      expect(barry.fireballs.every((f, i) => f.y > startY[i])).toBe(true);
    });

    it("lets a player standing in the gap through, but hits one standing behind a fireball", function () {
      spyOn(Math, "random").and.returnValue(0.1);
      const cfg = BARRY_AI.rush;

      function playCurtain(targetX) {
        const b = new Barry(450, 120);
        let px = 500;                                    // where the player stands when the dash starts
        const spy = playerAt(0, 350);
        spy.getXPos = () => px;
        b.startRush(spy);
        let frames = 0;
        while (b.state !== "recover" && frames++ < 800) b.update([], spy);
        px = targetX;                                    // then they move to the spot being tested
        b.attackTimer = 1e9;
        b.blastTimer = 1e9;
        for (let i = 0; i < 400; i++) b.update([], spy);
        return { spy, b };
      }

      // find where the gap is for this setup
      const probe = new Barry(450, 120);
      const probePlayer = playerAt(500, 350);
      probe.startRush(probePlayer);
      while (probe.state !== "windup") probe.update([], probePlayer);
      while (probe.state !== "rush") probe.update([], probePlayer);
      const r = probe.rush;
      const gapCenterX = r.startCenterX + r.dir * cfg.columnSpacing * (r.gapStart + (cfg.gapColumns - 1) / 2);
      const wallColumn = r.gapStart + cfg.gapColumns + 2;                // a column that has a fireball
      const wallX = r.startCenterX + r.dir * cfg.columnSpacing * wallColumn;

      expect(playCurtain(gapCenterX - 25).spy.takeDamage).not.toHaveBeenCalled();
      expect(playCurtain(wallX - 25).spy.takeDamage).toHaveBeenCalled();
    });

    it("says one of his attack lines", function () {
      barry.startRush(playerAt(500, 300));
      expect(BARRY_ATTACK_LINES).toContain(barry.speechParts[0].text);
    });
  });

  // ---------- voicelines ----------
  describe("voicelines", function () {
    it("has the lines he was given", function () {
      expect(BARRY_ATTACK_LINES).toEqual([
        "TIME FOR A BARRY BLAST!",
        "Say goodnight little mage.",
        "Your power means nothing."
      ]);
      expect(BARRY_HEALTH_LINES.map(l => l.text)).toEqual([
        "You're a little tougher than I thought.",
        "Maybe I misjudged you.."
      ]);
    });

    it("never says the same attack line twice in a row", function () {
      let last = "";
      for (let i = 0; i < 40; i++) {
        barry.sayAttackLine();
        const line = barry.speechParts[0].text;
        expect(line).not.toBe(last);
        last = line;
      }
    });

    it("comments on his health once each, as it drops", function () {
      const player = playerAt(500, 480);
      barry.attackTimer = 1e9;
      barry.blastTimer = 1e9;
      barry.speechTimer = 0;

      run(3, player);
      expect(barry.speechTimer).toBe(0);                                 // full health: silent

      barry.health = barry.maxHealth * 0.65;
      barry.update([], player);
      expect(barry.speechParts[0].text).toBe("You're a little tougher than I thought.");
      expect(barry.speechTimer).toBeGreaterThan(100);

      barry.speechTimer = 0;
      run(3, player);
      expect(barry.speechTimer).toBe(0);                                 // not said again

      barry.health = barry.maxHealth * 0.3;
      barry.update([], player);
      expect(barry.speechParts[0].text).toBe("Maybe I misjudged you..");

      barry.speechTimer = 0;
      run(3, player);
      expect(barry.speechTimer).toBe(0);
    });
  });

  // ---------- drawing ----------
  function spyOnDrawing() {
    ["image", "push", "pop", "textAlign", "textStyle", "textSize", "rectMode", "stroke",
      "strokeWeight", "fill", "noStroke", "rect", "text", "translate", "rotate", "imageMode", "circle"]
      .forEach(name => spyOn(window, name));
    spyOn(window, "textWidth").and.returnValue(60);
  }

  it("starts out talking, then falls silent", function () {
    const player = playerAt(500, 480);
    expect(barry.getSpeechAlpha()).toBe(1);
    run(BARRY_SPEECH_FRAMES - BARRY_SPEECH_FADE_FRAMES, player);
    expect(barry.getSpeechAlpha()).toBe(1);

    run(BARRY_SPEECH_FADE_FRAMES / 2, player);
    expect(barry.getSpeechAlpha()).toBeGreaterThan(0);
    expect(barry.getSpeechAlpha()).toBeLessThan(1);

    run(BARRY_SPEECH_FADE_FRAMES, player);
    expect(barry.getSpeechAlpha()).toBe(0);
  });

  it("says \"Your MageQuest(TM) ends here...\" with a small raised TM", function () {
    spyOnDrawing();

    barry.draw();

    expect(window.text).toHaveBeenCalledWith("Your MageQuest", jasmine.any(Number), jasmine.any(Number));
    expect(window.text).toHaveBeenCalledWith("TM", jasmine.any(Number), jasmine.any(Number));
    expect(window.text).toHaveBeenCalledWith(" ends here...", jasmine.any(Number), jasmine.any(Number));

    const calls = window.text.calls.allArgs();
    const tm = calls.find(c => c[0] === "TM");
    const start = calls.find(c => c[0] === "Your MageQuest");
    const end = calls.find(c => c[0] === " ends here...");
    expect(tm[1]).toBeGreaterThan(start[1]);     // TM comes after MageQuest...
    expect(end[1]).toBeGreaterThan(tm[1]);       // ...and before the rest of the sentence
    expect(tm[2]).toBeLessThan(start[2]);        // and sits higher than the normal text
    expect(start[2]).toBeLessThan(barry.y);      // the bubble is above his head
  });

  it("draws his later lines as plain text", function () {
    barry.say("TIME FOR A BARRY BLAST!");
    spyOnDrawing();

    barry.draw();

    expect(window.text).toHaveBeenCalledWith("TIME FOR A BARRY BLAST!", jasmine.any(Number), jasmine.any(Number));
    expect(window.text).not.toHaveBeenCalledWith("TM", jasmine.any(Number), jasmine.any(Number));
  });

  it("does not talk once he is dead or the speech is over", function () {
    spyOnDrawing();
    barry.takeDamage(300);
    barry.draw();
    expect(window.text).not.toHaveBeenCalled();

    const quiet = new Barry(450, 120);
    quiet.speechTimer = 0;
    quiet.draw();
    expect(window.text).not.toHaveBeenCalled();
  });

  it("draws his fireballs with the blast picture, once they have appeared", function () {
    barry.speechTimer = 0;
    barry.fireballs = [
      new BarryFireball(300, 300, { vx: 5, armFrames: 0 }),
      new BarryFireball(400, 300, { vx: 5, delay: 5 })          // hasn't appeared yet
    ];
    spyOnDrawing();

    barry.draw();

    const blastCalls = window.image.calls.allArgs().filter(c => c[0] === Barry.blastImage);
    expect(blastCalls.length).toBe(1);
    expect(window.translate).toHaveBeenCalledWith(300, 300);
  });

  it("draws plain fireballs if the blast picture is missing", function () {
    Barry.blastImage = { width: 1 };
    barry.speechTimer = 0;
    barry.fireballs = [new BarryFireball(300, 300, { vx: 5, armFrames: 0 })];
    spyOnDrawing();

    barry.draw();

    expect(window.circle).toHaveBeenCalled();
    expect(window.image.calls.allArgs().some(c => c[0] === Barry.blastImage)).toBe(false);
  });

  it("does not draw fireballs once he is dead", function () {
    barry.speechTimer = 0;
    barry.fireballs = [new BarryFireball(300, 300, { vx: 5, armFrames: 0 })];
    barry.takeDamage(300);
    spyOnDrawing();

    barry.draw();

    expect(window.circle).not.toHaveBeenCalled();
    expect(window.image.calls.allArgs().some(c => c[0] === Barry.blastImage)).toBe(false);
  });

  it("draws a placeholder box when his art failed to load (p5 leaves a 1x1 image)", function () {
    Barry.images = { right: { width: 1 }, left: { width: 1 }, up: { width: 1 } };
    const brokenArt = new Barry(450, 120);
    brokenArt.speechTimer = 0;
    spyOnDrawing();

    brokenArt.draw();

    expect(window.image).not.toHaveBeenCalled();
    expect(window.rect.calls.allArgs().some(c => c[2] === 100 && c[3] === 100)).toBe(true);
  });

  it("still draws a placeholder box when his art is missing", function () {
    Barry.images = {};
    const noArt = new Barry(450, 120);
    noArt.speechTimer = 0;
    spyOnDrawing();

    noArt.draw();

    expect(window.image).not.toHaveBeenCalled();
    expect(window.rect.calls.allArgs().some(c => c[2] === 100 && c[3] === 100)).toBe(true);
  });
});

describe("Boss room spawning", function () {
  const manager = () => new EnemyManager();
  const player = { getXPos: () => 500, getYPos: () => 480 };
  const solidMap = () => Array.from({ length: 12 }, () => Array(20).fill(1));

  beforeEach(function () {
    Barry.images = { right: "r", left: "l", up: "u" };
  });

  it("puts only Barry in the boss room", function () {
    const m = manager();
    m.spawnForRoom({ type: "boss", map: solidMap(), isCurrentRoomCleared: () => false }, player);

    expect(m.enemies.length).toBe(1);
    expect(m.enemies[0] instanceof Barry).toBe(true);
  });

  it("does not bring Barry back once the boss room is cleared", function () {
    const m = manager();
    m.spawnForRoom({ type: "boss", map: solidMap(), isCurrentRoomCleared: () => true }, player);

    expect(m.enemies.length).toBe(0);
  });

  it("never spawns Barry in ordinary rooms", function () {
    const m = manager();
    m.spawnForRoom({ type: "hub", map: solidMap(), isCurrentRoomCleared: () => false }, player);

    expect(m.enemies.some(e => e instanceof Barry)).toBe(false);
  });
});

describe("Corridor level", function () {
  function corridorRoom() {
    return new DungeonLevel(CORRIDOR_LEVEL, "f", "w", "d", "corridor").currentRoom();
  }
  const isOpen = t => t === 0 || t === 5;

  it("is a single room with no regular doors and a purple door at its east end", function () {
    const level = new DungeonLevel(CORRIDOR_LEVEL, "f", "w", "d", "corridor");
    const room = level.currentRoom();

    expect(room.type).toBe("corridor");
    expect(room.doors).toEqual({ N: false, S: false, W: false, E: false });
    expect(room.exitDir).toBe("E");
    expect(room.map[ROOM_MID_ROW][ROOM_COLS - 1]).toBe(5);
    expect(room.isAtExitDoor(975, 325)).toBe(true);
  });

  it("is one long, one-tile-wide path from the start to the purple door", function () {
    for (let attempt = 0; attempt < 20; attempt++) {
      const room = corridorRoom();
      const open = [];
      room.map.forEach((row, i) => row.forEach((t, j) => { if (isOpen(t)) open.push([i, j]); }));

      // long: well over a screen's width of floor
      expect(open.length).toBeGreaterThan(50);

      // narrow: no open tile has more than two open neighbours (no rooms, no forks)
      for (const [i, j] of open) {
        const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .filter(([a, b]) => room.map[i + a] && isOpen(room.map[i + a][j + b])).length;
        expect(neighbours).toBeLessThan(3);
      }

      // connected: you can walk from the start tile to the door
      const seen = new Set(["2,1"]);
      const queue = [[2, 1]];
      while (queue.length) {
        const [i, j] = queue.shift();
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ni = i + a, nj = j + b;
          if (room.map[ni] && isOpen(room.map[ni][nj]) && !seen.has(ni + "," + nj)) {
            seen.add(ni + "," + nj);
            queue.push([ni, nj]);
          }
        }
      }
      expect(seen.has(ROOM_MID_ROW + "," + (ROOM_COLS - 1))).toBe(true);
      expect(seen.size).toBe(open.length);   // nothing is cut off or left over
    }
  });

  it("has no enemies", function () {
    const manager = new EnemyManager();
    manager.spawnForRoom(corridorRoom(), { getXPos: () => 50, getYPos: () => 100 });

    expect(manager.enemies.length).toBe(0);
  });
});

describe("Boss room", function () {
  function bossRoom() {
    return new DungeonLevel(BOSS_LEVEL, "f", "w", "d", "boss").currentRoom();
  }

  it("is an open arena with no doors at first", function () {
    const room = bossRoom();

    expect(room.type).toBe("boss");
    expect(room.exitDir).toBeNull();
    for (let i = 1; i < ROOM_ROWS - 1; i++) {
      for (let j = 1; j < ROOM_COLS - 1; j++) expect(room.map[i][j]).toBe(0);
    }
    expect(room.isAtExitDoor(975, 325)).toBe(false);
  });

  it("gets a purple door in the east wall when addExitDoor is called", function () {
    const room = bossRoom();
    const wallsBefore = room.getFilledSquares().length;

    room.addExitDoor("E");

    expect(room.exitDir).toBe("E");
    expect(room.map[ROOM_MID_ROW][ROOM_COLS - 1]).toBe(5);
    expect(room.isAtExitDoor(975, 325)).toBe(true);
    expect(room.getFilledSquares().length).toBe(wallsBefore - 1);   // that wall tile is now a doorway
    room.setLocked(true);
    expect(room.getFilledSquares().length).toBe(wallsBefore);       // and shuts again if locked
  });
});

describe("Level order", function () {
  let saved;
  let enemiesAlive;

  beforeEach(function () {
    saved = {
      player: player, enemyManager: enemyManager, spellManager: spellManager,
      consumableManager: consumableManager, level: level, dungeon: dungeon, levelNum: levelNum,
      scene: window.scene_num, shopOpen: shopOpen,
      inventoryOpen: inventoryOpen, inventoryProgress: inventoryProgress,
      floor: window.floor, wall: window.wall, wall_dirty: window.wall_dirty
    };
    window.floor = "floor";
    window.wall = "wall";
    window.wall_dirty = "wall_dirty";
    enemiesAlive = false;
    player = {
      x: 500, y: 300,
      isDead: () => false,
      moveUp() {}, moveDown() {}, moveLeft() {}, moveRight() {},
      update() {}, updateSwing() {}, draw() {}, swingTimer: 0,
      resetHealth: jasmine.createSpy("resetHealth"),
      getXPos() { return this.x; },
      getYPos() { return this.y; },
      setPosition(x, y) { this.x = x; this.y = y; }
    };
    enemyManager = {
      spawnForRoom: jasmine.createSpy("spawnForRoom"),
      hasLivingEnemies: () => enemiesAlive,
      getLivingEnemies: () => []
    };
    consumableManager = {
      spawnForRoom: jasmine.createSpy("consumables"),
      clearInventory: jasmine.createSpy("clearInventory")
    };
    spellManager = { clear: jasmine.createSpy("clear") };
    spyOn(window, "cursor");
  });

  afterEach(function () {
    player = saved.player;
    enemyManager = saved.enemyManager;
    spellManager = saved.spellManager;
    consumableManager = saved.consumableManager;
    level = saved.level;
    dungeon = saved.dungeon;
    levelNum = saved.levelNum;
    scene_num = saved.scene;
    shopOpen = saved.shopOpen;
    inventoryOpen = saved.inventoryOpen;
    inventoryProgress = saved.inventoryProgress;
    window.floor = saved.floor;
    window.wall = saved.wall;
    window.wall_dirty = saved.wall_dirty;
  });

  // pretend the player is standing in the purple door of the current room, then take a step
  function walkIntoExitDoor() {
    const door = roomDoorTile(dungeon.exitDir);
    player.x = door.col * ROOM_TILE;
    player.y = door.row * ROOM_TILE;
    movePlayer();
  }

  it("goes ordinary levels, then a corridor, then the boss, then the overworld", function () {
    expect(CORRIDOR_LEVEL).toBe(LEVELS_BEFORE_BOSS + 1);
    expect(BOSS_LEVEL).toBe(LEVELS_BEFORE_BOSS + 2);
    expect(OVERWORLD_LEVEL).toBe(LEVELS_BEFORE_BOSS + 3);
  });

  it("gives the overworld its own scene number (not the town, menu, game, death or character select)", function () {
    const taken = [0, 2, 3, CHARACTER_SELECT_SCENE, SAFE_TOWN_SCENE];
    expect(taken).not.toContain(OVERWORLD_SCENE);
  });

  it("builds ordinary levels, the corridor and the boss room in turn", function () {
    for (let n = 1; n <= LEVELS_BEFORE_BOSS; n++) {
      startLevel(n);
      expect(level.kind).toBe("normal");
      expect(dungeon.type).toBe("start");
      expect([player.x, player.y]).toEqual([500, 300]);
    }

    startLevel(CORRIDOR_LEVEL);
    expect(dungeon.type).toBe("corridor");
    expect([player.x, player.y]).toEqual([50, 100]);

    startLevel(BOSS_LEVEL);
    expect(dungeon.type).toBe("boss");
    expect([player.x, player.y]).toEqual([50, 300]);
  });

  it("sends the player to the safe town after the last ordinary level, and the gate opens the corridor", function () {
    startLevel(LEVELS_BEFORE_BOSS);
    level.currentR = level.exitR;
    level.currentC = level.exitC;
    dungeon = level.currentRoom();

    walkIntoExitDoor();

    expect(scene_num).toBe(SAFE_TOWN_SCENE);
    expect(levelNum).toBe(CORRIDOR_LEVEL);

    enterDungeonFromTown();

    expect(scene_num).toBe(2);
    expect(dungeon.type).toBe("corridor");
  });

  it("goes back to the town after each ordinary level", function () {
    startLevel(1);
    level.currentR = level.exitR;
    level.currentC = level.exitC;
    dungeon = level.currentRoom();

    walkIntoExitDoor();

    if (LEVELS_BEFORE_BOSS >= 1) {
      expect(scene_num).toBe(SAFE_TOWN_SCENE);
      expect(levelNum).toBe(2);
    }
  });

  it("leads from the corridor's purple door straight into the boss room", function () {
    startLevel(CORRIDOR_LEVEL);
    scene_num = 2;   // playing

    walkIntoExitDoor();

    expect(scene_num).toBe(2);
    expect(levelNum).toBe(BOSS_LEVEL);
    expect(dungeon.type).toBe("boss");
  });

  it("opens the door to the overworld only after the boss is defeated", function () {
    enemiesAlive = true;                      // Barry is alive
    startLevel(BOSS_LEVEL);
    expect(dungeon.isLocked()).toBe(true);
    expect(dungeon.exitDir).toBeNull();

    updateRoomLock();
    expect(dungeon.exitDir).toBeNull();       // still no door

    enemiesAlive = false;                     // Barry dies
    updateRoomLock();
    expect(dungeon.isLocked()).toBe(false);
    expect(dungeon.exitDir).toBe("E");
    expect(dungeon.map[ROOM_MID_ROW][ROOM_COLS - 1]).toBe(5);
  });

  it("leads from the new door into the overworld", function () {
    enemiesAlive = true;
    startLevel(BOSS_LEVEL);
    enemiesAlive = false;
    updateRoomLock();

    walkIntoExitDoor();

    expect(levelNum).toBe(OVERWORLD_LEVEL);
    expect(scene_num).toBe(OVERWORLD_SCENE);
    expect(scene_num).not.toBe(SAFE_TOWN_SCENE);
  });

  it("does not send a click in the safe town back to the main menu or reset the level", function () {
    levelNum = CORRIDOR_LEVEL;
    scene_num = SAFE_TOWN_SCENE;
    shopOpen = false;

    mousePressed();

    expect(scene_num).toBe(SAFE_TOWN_SCENE);
    expect(levelNum).toBe(CORRIDOR_LEVEL);
  });

  it("draws the overworld when the scene is the overworld", function () {
    spyOn(window, "drawOverworld");
    scene_num = OVERWORLD_SCENE;

    draw();

    expect(window.drawOverworld).toHaveBeenCalled();
  });

  it("sends a player who dies in the boss room back to the first dungeon", function () {
    startLevel(BOSS_LEVEL);
    scene_num = 2;

    restartGame();

    expect(levelNum).toBe(1);
    expect(scene_num).toBe(SAFE_TOWN_SCENE);

    enterDungeonFromTown();

    expect(level.kind).toBe("normal");
    expect(dungeon.type).toBe("start");
    expect(scene_num).toBe(2);
  });

  it("does not open a door in the boss room while Barry is still alive", function () {
    enemiesAlive = true;
    startLevel(BOSS_LEVEL);
    player.x = 950;
    player.y = 300;

    movePlayer();

    expect(levelNum).toBe(BOSS_LEVEL);
    expect(scene_num).not.toBe(OVERWORLD_SCENE);
  });
});

describe("Overworld placeholder", function () {
  let saved;

  beforeEach(function () {
    saved = {
      scene: window.scene_num, player: player, consumableManager: consumableManager,
      levelNum: levelNum, inventoryOpen: inventoryOpen
    };
    player = { resetHealth: jasmine.createSpy("resetHealth") };
    consumableManager = { clearInventory: jasmine.createSpy("clearInventory") };
    spyOn(window, "cursor");
  });

  afterEach(function () {
    scene_num = saved.scene;
    player = saved.player;
    consumableManager = saved.consumableManager;
    levelNum = saved.levelNum;
    inventoryOpen = saved.inventoryOpen;
  });

  it("switches to the overworld scene", function () {
    startOverworld();

    expect(scene_num).toBe(OVERWORLD_SCENE);
  });

  it("draws its placeholder text", function () {
    ["background", "push", "pop", "noStroke", "textAlign", "fill", "textSize", "text"]
      .forEach(name => spyOn(window, name));

    drawOverworld();

    expect(window.text).toHaveBeenCalledWith("OVERWORLD", jasmine.any(Number), jasmine.any(Number));
  });

  it("returns to the main menu when clicked", function () {
    scene_num = OVERWORLD_SCENE;
    levelNum = 6;

    mousePressed();

    expect(scene_num).toBe(0);
    expect(levelNum).toBe(1);
  });
});