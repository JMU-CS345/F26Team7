describe("Barry the boss", function () {
  let barry;
  const playerAt = (x, y) => ({ getXPos: () => x, getYPos: () => y });

  beforeEach(function () {
    Barry.images = { right: "right.png", left: "left.png", up: "up.png" };
    barry = new Barry(450, 120);
  });

  it("is a big, tough enemy that stands still", function () {
    expect(barry instanceof Enemy).toBe(true);
    expect(barry.size).toBe(100);
    expect(barry.health).toBe(300);
    expect(barry.isDead()).toBe(false);

    for (let i = 0; i < 200; i++) barry.update([], playerAt(500, 480));
    expect(barry.x).toBe(450);
    expect(barry.y).toBe(120);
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

  it("starts out talking, then falls silent", function () {
    expect(barry.getSpeechAlpha()).toBe(1);
    for (let i = 0; i < BARRY_SPEECH_FRAMES - BARRY_SPEECH_FADE_FRAMES; i++) {
      barry.update([], playerAt(500, 480));
    }
    expect(barry.getSpeechAlpha()).toBe(1);

    for (let i = 0; i < BARRY_SPEECH_FADE_FRAMES / 2; i++) barry.update([], playerAt(500, 480));
    expect(barry.getSpeechAlpha()).toBeGreaterThan(0);
    expect(barry.getSpeechAlpha()).toBeLessThan(1);

    for (let i = 0; i < BARRY_SPEECH_FADE_FRAMES; i++) barry.update([], playerAt(500, 480));
    expect(barry.getSpeechAlpha()).toBe(0);
  });

  function spyOnDrawing() {
    ["image", "push", "pop", "textAlign", "textStyle", "textSize", "rectMode", "stroke",
      "strokeWeight", "fill", "noStroke", "rect", "text"].forEach(name => spyOn(window, name));
    spyOn(window, "textWidth").and.returnValue(60);
  }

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

  it("still draws a placeholder box when his art is missing", function () {
    Barry.images = {};
    const noArt = new Barry(450, 120);
    noArt.speechTimer = 0;
    spyOnDrawing();

    noArt.draw();

    expect(window.image).not.toHaveBeenCalled();
    expect(window.rect).toHaveBeenCalledWith(450, 120, 100, 100);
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

  it("lets the player walk through the new door even if collision was cached before it opened", function () {
    const room = bossRoom();
    room.setLocked(true);
    room.getCollisionIndex();     // cache the locked collision data
    room.setLocked(false);
    room.getCollisionIndex();     // cache the open collision data (east wall still solid)

    room.addExitDoor("E");

    const doorX = (ROOM_COLS - 1) * ROOM_TILE;
    const doorY = ROOM_MID_ROW * ROOM_TILE;
    expect(room.getCollisionIndex().overlaps(doorX + 5, doorY + 5, 40, 40)).toBe(false);
    room.setLocked(true);
    expect(room.getCollisionIndex().overlaps(doorX + 5, doorY + 5, 40, 40)).toBe(true);   // still shuts when locked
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

    expect(scene_num).toBe(SAFE_TOWN_SCENE);   // the overworld is the safe town
    expect(levelNum).toBe(1);                  // and the next run starts from level 1
  });

  it("does not send a click in the safe town back to the main menu or reset the level", function () {
    levelNum = CORRIDOR_LEVEL;
    scene_num = SAFE_TOWN_SCENE;
    shopOpen = false;

    mousePressed();

    expect(scene_num).toBe(SAFE_TOWN_SCENE);
    expect(levelNum).toBe(CORRIDOR_LEVEL);
  });

  it("does not open a door in the boss room while Barry is still alive", function () {
    enemiesAlive = true;
    startLevel(BOSS_LEVEL);
    player.x = 950;
    player.y = 300;

    movePlayer();

    expect(levelNum).toBe(BOSS_LEVEL);
    expect(scene_num).not.toBe(SAFE_TOWN_SCENE);
  });
});

describe("Returning to the overworld (safe town)", function () {
  let saved;

  beforeEach(function () {
    saved = {
      scene: window.scene_num, player: player, levelNum: levelNum,
      inventoryOpen: inventoryOpen, shopOpen: shopOpen
    };
    player = { setPosition: jasmine.createSpy("setPosition"), swingTimer: 5 };
    spyOn(window, "cursor");
  });

  afterEach(function () {
    scene_num = saved.scene;
    player = saved.player;
    levelNum = saved.levelNum;
    inventoryOpen = saved.inventoryOpen;
    shopOpen = saved.shopOpen;
  });

  it("puts the player in the safe town", function () {
    scene_num = 2;

    startOverworld();

    expect(scene_num).toBe(SAFE_TOWN_SCENE);
    expect(player.setPosition).toHaveBeenCalledWith(500, 300);
  });

  it("resets the level so the dungeon gate starts a new run", function () {
    levelNum = OVERWORLD_LEVEL;

    startOverworld();

    expect(levelNum).toBe(1);
  });

  it("closes the shop and the satchel", function () {
    shopOpen = true;
    inventoryOpen = true;

    startOverworld();

    expect(shopOpen).toBe(false);
    expect(inventoryOpen).toBe(false);
  });
});