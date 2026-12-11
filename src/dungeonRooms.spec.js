// Tests for remembering rooms, cleared rooms and locked doors (dungeon_room.js)
describe("DungeonLevel room memory", function () {
  let level;

  beforeEach(function () {
    level = new DungeonLevel(3, "floor", "wall", "wall_dirty");
  });

  function builtRooms() {
    let count = 0;
    level.rooms.forEach(row => row.forEach(room => { if (room !== null) count += 1; }));
    return count;
  }

  function firstDoor(room) {
    return Object.keys(room.doors).find(d => room.doors[d]);
  }

  it("shows the same room when you go through a door and come back", function () {
    const first = level.currentRoom();
    const firstMap = first.map;
    const dir = firstDoor(first);

    const second = level.moveThrough(dir);
    expect(second).not.toBe(first);
    expect(level.moveThrough(ROOM_OPPOSITE[dir])).toBe(first);
    expect(first.map).toBe(firstMap);
    expect(level.moveThrough(dir)).toBe(second);
  });

  it("keeps the same door positions when revisiting", function () {
    const first = level.currentRoom();
    const dir = firstDoor(first);
    const second = level.moveThrough(dir);
    const doorsBefore = JSON.stringify(second.doors);

    level.moveThrough(ROOM_OPPOSITE[dir]);
    level.moveThrough(dir);

    expect(JSON.stringify(level.currentRoom().doors)).toBe(doorsBefore);
  });

  it("only builds rooms when the player first reaches them", function () {
    const start = level.currentRoom();   // the start room is built when the level begins
    expect(builtRooms()).toBe(1);
    const dir = firstDoor(start);

    level.moveThrough(dir);
    expect(builtRooms()).toBe(2);

    level.moveThrough(ROOM_OPPOSITE[dir]);
    level.moveThrough(dir);
    expect(builtRooms()).toBe(2);
  });

  it("starts every room as not cleared", function () {
    expect(level.currentRoom().isCurrentRoomCleared()).toBe(false);
  });

  it("remembers which rooms were cleared", function () {
    const first = level.currentRoom();
    const dir = firstDoor(first);
    first.markCurrentRoomCleared();

    expect(level.moveThrough(dir).isCurrentRoomCleared()).toBe(false);
    expect(level.moveThrough(ROOM_OPPOSITE[dir]).isCurrentRoomCleared()).toBe(true);
  });

  it("forgets all rooms when a new level starts", function () {
    level.currentRoom().markCurrentRoomCleared();
    const next = new DungeonLevel(4, "floor", "wall", "wall_dirty");

    expect(next.currentRoom().isCurrentRoomCleared()).toBe(false);
    expect(next.currentRoom()).not.toBe(level.currentRoom());
  });
});

describe("DungeonLevel", function () {
  function makeLevel(n) {
    return new DungeonLevel(n === undefined ? 1 : n, "floor", "wall", "wall_dirty");
  }
  function eachRoom(level, fn) {
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (level.layout[r][c] !== null) fn(r, c, level.layout[r][c]);
      }
    }
  }

  it("random-walks the expected number of connected rooms with one start and one exit", function () {
    for (let n = 1; n <= 8; n++) {
      for (let attempt = 0; attempt < 25; attempt++) {
        const level = makeLevel(n);
        const dist = level.distancesFromStart();
        const counts = { start: 0, exit: 0, hub: 0, deadend: 0 };
        let total = 0;
        eachRoom(level, (r, c, type) => {
          counts[type] += 1;
          total += 1;
          expect(dist[r][c]).toBeGreaterThanOrEqual(0);   // reachable from the start room
        });
        expect(counts.start).toBe(1);
        expect(counts.exit).toBe(1);
        expect(total).toBe(Math.min(4 + n * 2, level.rows * level.cols - 6));
      }
    }
  });

  it("only opens doors that lead to a room, and every door has a matching door on the other side", function () {
    for (let attempt = 0; attempt < 50; attempt++) {
      const level = makeLevel(4);
      eachRoom(level, (r, c) => {
        for (const dir in ROOM_DIRS) {
          if (!level.doors[r][c][dir]) continue;
          const nr = r + ROOM_DIRS[dir][0];
          const nc = c + ROOM_DIRS[dir][1];
          expect(level.layout[nr] && level.layout[nr][nc]).toBeTruthy();
          expect(level.doors[nr][nc][ROOM_OPPOSITE[dir]]).toBeTrue();
        }
      });
    }
  });

  it("labels one-door rooms as dead ends and rooms with more doors as hubs", function () {
    for (let attempt = 0; attempt < 50; attempt++) {
      const level = makeLevel(3);
      eachRoom(level, (r, c, type) => {
        const doorCount = Object.values(level.doors[r][c]).filter(Boolean).length;
        if (type === "hub") expect(doorCount).toBeGreaterThan(1);
        if (type === "deadend") expect(doorCount).toBe(1);
      });
    }
  });

  it("starts in the start room and puts the exit somewhere else", function () {
    const level = makeLevel(2);
    expect(level.layout[level.currentR][level.currentC]).toBe("start");
    expect(level.currentRoom().type).toBe("start");
    expect(level.layout[level.exitR][level.exitC]).toBe("exit");
    expect(level.distancesFromStart()[level.exitR][level.exitC]).toBeGreaterThan(0);
  });

  it("builds each room only once", function () {
    const level = makeLevel(3);
    const first = level.currentRoom();
    const snapshot = JSON.stringify(first.map);

    expect(level.currentRoom()).toBe(first);
    expect(level.getRoom(level.startR, level.startC)).toBe(first);
    expect(JSON.stringify(first.map)).toBe(snapshot);
  });

  it("walks through a door and back into the very same room objects", function () {
    const level = makeLevel(3);
    const start = level.currentRoom();
    const dir = Object.keys(start.doors).find(d => start.doors[d]);

    const next = level.moveThrough(dir);
    expect(next).not.toBe(start);
    expect(next.doors[ROOM_OPPOSITE[dir]]).toBeTrue();

    const back = level.moveThrough(ROOM_OPPOSITE[dir]);
    expect(back).toBe(start);
    expect(level.moveThrough(dir)).toBe(next);
  });

  it("makes later levels bigger", function () {
    const count = level => {
      let total = 0;
      eachRoom(level, () => { total += 1; });
      return total;
    };
    expect(count(makeLevel(1))).toBeLessThan(count(makeLevel(5)));
  });
});

describe("DungeonRoom", function () {
  const ALL_DOORS = { N: true, S: true, W: true, E: true };

  it("puts a door tile in the middle of each open wall with a clear lane to the centre", function () {
    const room = new DungeonRoom("f", "w", "d", ALL_DOORS, "hub");

    expect(room.map[0][ROOM_MID_COL]).toBe(3);
    expect(room.map[ROOM_ROWS - 1][ROOM_MID_COL]).toBe(3);
    expect(room.map[ROOM_MID_ROW][0]).toBe(3);
    expect(room.map[ROOM_MID_ROW][ROOM_COLS - 1]).toBe(3);
    for (let i = 1; i < ROOM_ROWS - 1; i++) expect(room.map[i][ROOM_MID_COL]).toBe(0);
    for (let j = 1; j < ROOM_COLS - 1; j++) expect(room.map[ROOM_MID_ROW][j]).toBe(0);
  });

  it("walls off every side that has no door", function () {
    const room = new DungeonRoom("f", "w", "d", { N: true, S: false, W: false, E: false }, "deadend");

    for (let j = 0; j < ROOM_COLS; j++) {
      expect([1, 2]).toContain(room.map[ROOM_ROWS - 1][j]);
    }
    for (let i = 0; i < ROOM_ROWS; i++) {
      expect([1, 2]).toContain(room.map[i][0]);
      expect([1, 2]).toContain(room.map[i][ROOM_COLS - 1]);
    }
  });

  it("reports which door tile a position is standing in", function () {
    const room = new DungeonRoom("f", "w", "d", ALL_DOORS, "hub");

    expect(room.getDoorAt(525, 25)).toBe("N");
    expect(room.getDoorAt(525, 575)).toBe("S");
    expect(room.getDoorAt(25, 325)).toBe("W");
    expect(room.getDoorAt(975, 325)).toBe("E");
    expect(room.getDoorAt(525, 325)).toBeNull();

    const noNorth = new DungeonRoom("f", "w", "d", { N: false, S: true, W: false, E: false }, "deadend");
    expect(noNorth.getDoorAt(525, 25)).toBeNull();
  });

  it("only treats wall tiles as filled squares", function () {
    const room = new DungeonRoom("f", "w", "d", ALL_DOORS, "hub");
    let walls = 0;
    for (const row of room.map) for (const t of row) if (t === 1 || t === 2) walls += 1;

    expect(room.getFilledSquares().length).toBe(walls);
  });

  it("puts the purple exit door on a wall without a regular door, with a clear lane", function () {
    for (let attempt = 0; attempt < 50; attempt++) {
      const level = new DungeonLevel(3, "f", "w", "d");
      const room = level.getRoom(level.exitR, level.exitC);
      const d = roomDoorTile(room.exitDir);

      expect(room.type).toBe("exit");
      expect(room.doors[room.exitDir]).toBeFalse();
      expect(room.map[d.row][d.col]).toBe(5);
      expect(room.isAtExitDoor(d.col * 50 + 25, d.row * 50 + 25)).toBeTrue();
      expect(room.isAtExitDoor(525, 325)).toBeFalse();

      // every tile between the centre and the purple door is open floor
      const stepR = Math.sign(d.row - ROOM_MID_ROW);
      const stepC = Math.sign(d.col - ROOM_MID_COL);
      let r = ROOM_MID_ROW, c = ROOM_MID_COL;
      while (r !== d.row || c !== d.col) {
        expect(room.map[r][c]).toBe(0);
        r += stepR;
        c += stepC;
      }
    }
  });

  it("has no exit door in rooms that are not the exit", function () {
    const level = new DungeonLevel(3, "f", "w", "d");
    const start = level.currentRoom();

    expect(start.exitDir).toBeNull();
    expect(start.isAtExitDoor(525, 25)).toBeFalse();
  });

  it("remembers when it has been cleared of enemies", function () {
    const room = new DungeonRoom("f", "w", "d", ALL_DOORS, "hub");

    expect(room.isCurrentRoomCleared()).toBeFalse();
    room.markCurrentRoomCleared();
    expect(room.isCurrentRoomCleared()).toBeTrue();
  });
});
