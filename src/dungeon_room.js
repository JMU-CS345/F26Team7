// ---------------------------------------------------------------
// Shared constants (virtual 1000x600 space, 20 x 12 tiles of 50px)
// ---------------------------------------------------------------
const ROOM_ROWS = 12;
const ROOM_COLS = 20;
const ROOM_TILE = 50;
const ROOM_MID_ROW = 6;
const ROOM_MID_COL = 10;

// row/col offsets for moving around the level grid
const ROOM_DIRS = { N: [-1, 0], S: [1, 0], W: [0, -1], E: [0, 1] };
const ROOM_OPPOSITE = { N: "S", S: "N", W: "E", E: "W" };

// Where the player appears (top-left) after walking out through door <key>.
// Leaving through N means you arrive at the SOUTH side of the next room, etc.
const ROOM_SPAWN = {
  N: { x: 500, y: 500 },
  S: { x: 500, y: 50 },
  W: { x: 900, y: 300 },
  E: { x: 50,  y: 300 },
};

// tile codes: 0 floor, 1 wall, 2 dirty wall, 3 door, 5 purple exit door to next level
function roomDoorTile(dir) {
  if (dir === "N") return { row: 0, col: ROOM_MID_COL };
  if (dir === "S") return { row: ROOM_ROWS - 1, col: ROOM_MID_COL };
  if (dir === "W") return { row: ROOM_MID_ROW, col: 0 };
  return { row: ROOM_MID_ROW, col: ROOM_COLS - 1 }; // E
}

// ---------------------------------------------------------------
// One room. Generated ONCE in the constructor and never re-rolled.
// ---------------------------------------------------------------
class DungeonRoom {
  constructor(floor, wall, wall_dirty, doors, type, exitDir = null) {
    this.floor = floor;
    this.wall = wall;
    this.wall_dirty = wall_dirty;
    this.doors = doors;   // {N:bool, S:bool, W:bool, E:bool}
    this.type = type;     // "start" | "hub" | "deadend" | "exit" | "corridor" | "boss"
    this.exitDir = exitDir; // wall holding the purple exit door (exit room only)
    this.cleared = false;   // set once every enemy in the room is dead
    this.locked = false;    // true while enemies are alive: doors become solid
    this.door_squares = [];
    this.locked_squares = [];
    this.map = [];
    this.all_filled_squares = [];
    this.openCollisionIndex = null;
    this.lockedCollisionIndex = null;
    this.backgroundGraphics = null;
    this.generate();
  }

  generate() {
    const wall_probability = this.type === "boss" ? 0 : 0.15;   // the boss arena is an empty room
    const dirty_probability = 0.6;

    for (let i = 0; i < ROOM_ROWS; i++) {
      this.map[i] = [];
      for (let j = 0; j < ROOM_COLS; j++) {
        const border = i === 0 || j === 0 || i === ROOM_ROWS - 1 || j === ROOM_COLS - 1;
        if (border || Math.random() < wall_probability) {
          this.map[i][j] = Math.random() < dirty_probability ? 2 : 1;
        } else {
          this.map[i][j] = 0;
        }
      }
    }

    if (this.type === "corridor") this.carveCorridor();

    // Carve each door plus a clear lane from it to the room's centre,
    // so random walls can never seal a door off.
    const mr = ROOM_MID_ROW, mc = ROOM_MID_COL;
    this.map[mr][mc] = 0;
    if (this.doors.N) { for (let i = 0; i <= mr; i++) this.map[i][mc] = 0; this.map[0][mc] = 3; }
    if (this.doors.S) { for (let i = mr; i < ROOM_ROWS; i++) this.map[i][mc] = 0; this.map[ROOM_ROWS - 1][mc] = 3; }
    if (this.doors.W) { for (let j = 0; j <= mc; j++) this.map[mr][j] = 0; this.map[mr][0] = 3; }
    if (this.doors.E) { for (let j = mc; j < ROOM_COLS; j++) this.map[mr][j] = 0; this.map[mr][ROOM_COLS - 1] = 3; }

    // Purple exit door on a wall with no regular door, with its own clear lane
    // from the centre so nothing can block it.
    if (this.exitDir === "N") { for (let i = 0; i <= mr; i++) this.map[i][mc] = 0; this.map[0][mc] = 5; }
    if (this.exitDir === "S") { for (let i = mr; i < ROOM_ROWS; i++) this.map[i][mc] = 0; this.map[ROOM_ROWS - 1][mc] = 5; }
    if (this.exitDir === "W") { for (let j = 0; j <= mc; j++) this.map[mr][j] = 0; this.map[mr][0] = 5; }
    if (this.exitDir === "E") { for (let j = mc; j < ROOM_COLS; j++) this.map[mr][j] = 0; this.map[mr][ROOM_COLS - 1] = 5; }

    this.buildSquares();
  }

  // wall rectangles (and door rectangles, which turn solid while locked)
  buildSquares() {
    // wall rectangles only change when the room is generated, so build them once
    this.all_filled_squares = [];
    for (let i = 0; i < ROOM_ROWS; i++) {
      for (let j = 0; j < ROOM_COLS; j++) {
        if (this.map[i][j] === 1 || this.map[i][j] === 2) {
          this.all_filled_squares.push(new Rectangle(j * ROOM_TILE, i * ROOM_TILE, ROOM_TILE, ROOM_TILE));
        }
      }
    }

    // door tiles (regular + purple exit) that turn solid while the room is locked
    this.door_squares = [];
    for (let i = 0; i < ROOM_ROWS; i++) {
      for (let j = 0; j < ROOM_COLS; j++) {
        if (this.map[i][j] === 3 || this.map[i][j] === 5) {
          this.door_squares.push(new Rectangle(j * ROOM_TILE, i * ROOM_TILE, ROOM_TILE, ROOM_TILE));
        }
      }
    }
    this.locked_squares = this.all_filled_squares.concat(this.door_squares);
  }

  // A long, narrow snake: three one-tile-wide runs joined at alternating ends.
  // It starts at the top-left (tile row 2, col 1) and ends at the east door (row 6).
  carveCorridor() {
    for (let i = 0; i < ROOM_ROWS; i++) {
      for (let j = 0; j < ROOM_COLS; j++) {
        this.map[i][j] = Math.random() < 0.6 ? 2 : 1;
      }
    }
    for (let j = 1; j <= ROOM_COLS - 2; j++) {
      this.map[2][j] = 0;   // east
      this.map[4][j] = 0;   // west
      this.map[6][j] = 0;   // east again, ending at the door
    }
    this.map[3][ROOM_COLS - 2] = 0;   // joins the first two runs at the east end
    this.map[5][1] = 0;               // joins the last two runs at the west end
  }

  // Opens a purple exit door in a wall that is currently solid (used when the boss dies).
  addExitDoor(dir) {
    this.exitDir = dir;
    const d = roomDoorTile(dir);
    this.map[d.row][d.col] = 5;
    this.buildSquares();
    // the wall that used to be here is gone, so drop everything cached from the old map
    this.openCollisionIndex = null;
    this.lockedCollisionIndex = null;
    if (this.backgroundGraphics) {
      this.backgroundGraphics.remove();
      this.backgroundGraphics = null;
    }
  }

  drawDungeon() {
    if (!this.backgroundGraphics &&
        this.floor && this.floor.width > 1 &&
        this.wall && this.wall.width > 1 &&
        this.wall_dirty && this.wall_dirty.width > 1) {
      this.backgroundGraphics = createGraphics(
        ROOM_COLS * ROOM_TILE, ROOM_ROWS * ROOM_TILE
      );
      for (let i = 0; i < ROOM_ROWS; i++) {
        for (let j = 0; j < ROOM_COLS; j++) {
          const t = this.map[i][j];
          const img = t === 1 ? this.wall : t === 2 ? this.wall_dirty : this.floor;
          this.backgroundGraphics.image(
            img, j * ROOM_TILE, i * ROOM_TILE, ROOM_TILE, ROOM_TILE
          );
        }
      }
    }

    if (this.backgroundGraphics) {
      image(this.backgroundGraphics, 0, 0);
    } else {
      for (let i = 0; i < ROOM_ROWS; i++) {
        for (let j = 0; j < ROOM_COLS; j++) {
          const t = this.map[i][j];
          const img = t === 1 ? this.wall : t === 2 ? this.wall_dirty : this.floor;
          image(img, j * ROOM_TILE, i * ROOM_TILE, ROOM_TILE, ROOM_TILE);
        }
      }
    }
    push();
    rectMode(CORNER);
    noStroke();
    fill("brown");
    for (const dir in this.doors) {
      if (this.doors[dir]) {
        const d = roomDoorTile(dir);
        fill(this.locked ? color(90, 20, 20) : color("brown"));   // dark red = locked
        rect(d.col * ROOM_TILE, d.row * ROOM_TILE, ROOM_TILE, ROOM_TILE);
      }
    }
    if (this.exitDir) {
      const d = roomDoorTile(this.exitDir);
      fill(this.locked ? color(70, 40, 100) : color(150, 80, 220));
      rect(d.col * ROOM_TILE, d.row * ROOM_TILE, ROOM_TILE, ROOM_TILE);
    }
    pop();
  }

  // walls, plus the doors while the room is locked
  getFilledSquares() { return this.locked ? this.locked_squares : this.all_filled_squares; }

  getCollisionIndex() {
    if (!this.openCollisionIndex) {
      this.openCollisionIndex = new WallSpatialIndex().rebuild(this.all_filled_squares);
    }
    if (!this.lockedCollisionIndex) {
      this.lockedCollisionIndex = new WallSpatialIndex().rebuild(this.locked_squares);
    }
    return this.locked ? this.lockedCollisionIndex : this.openCollisionIndex;
  }

  dispose() {
    if (this.backgroundGraphics) {
      this.backgroundGraphics.remove();
      this.backgroundGraphics = null;
    }
  }

  // locked = doors are closed (enemies still alive)
  setLocked(value) { this.locked = Boolean(value); }
  isLocked() { return this.locked; }

  // EnemyManager asks this before spawning, so a cleared room stays empty
  isCurrentRoomCleared() { return this.cleared; }
  markCurrentRoomCleared() { this.cleared = true; }

  // returns "N" / "S" / "W" / "E" if (x, y) is standing in a door tile, else null
  getDoorAt(x, y) {
    const col = Math.floor(x / ROOM_TILE);
    const row = Math.floor(y / ROOM_TILE);
    for (const dir in this.doors) {
      if (!this.doors[dir]) continue;
      const d = roomDoorTile(dir);
      if (d.row === row && d.col === col) return dir;
    }
    return null;
  }

  // true if (x, y) is standing in the purple exit door
  isAtExitDoor(x, y) {
    if (!this.exitDir) return false;
    const d = roomDoorTile(this.exitDir);
    return Math.floor(x / ROOM_TILE) === d.col && Math.floor(y / ROOM_TILE) === d.row;
  }
}

// ---------------------------------------------------------------
// One level = a 2D grid of rooms laid out by a random walk.
//   layout[r][c] : null | "start" | "hub" | "deadend" | "exit"
//   doors[r][c]  : which of N/S/W/E are open
//   rooms[r][c]  : the DungeonRoom, created the first time you enter it
// The layout is built once in the constructor.
// ---------------------------------------------------------------
class DungeonLevel {
  // kind: "normal" (random-walk rooms), "corridor" or "boss" (a single room each)
  constructor(levelNum, floor, wall, wall_dirty, kind = "normal") {
    this.levelNum = levelNum;
    this.kind = kind;
    this.floor = floor;
    this.wall = wall;
    this.wall_dirty = wall_dirty;
    this.rows = 5;
    this.cols = 5;
    this.layout = [];
    this.doors = [];
    this.rooms = [];
    this.generateLayout();
    this.currentR = this.startR;
    this.currentC = this.startC;
  }

  generateLayout() {
    for (let r = 0; r < this.rows; r++) {
      this.layout[r] = [];
      this.doors[r] = [];
      this.rooms[r] = [];
      for (let c = 0; c < this.cols; c++) {
        this.layout[r][c] = null;
        this.doors[r][c] = { N: false, S: false, W: false, E: false };
        this.rooms[r][c] = null;
      }
    }

    // corridor / boss levels are one room in the middle of the grid
    if (this.kind !== "normal") {
      this.startR = Math.floor(this.rows / 2);
      this.startC = Math.floor(this.cols / 2);
      this.layout[this.startR][this.startC] = this.kind;
      if (this.kind === "corridor") {       // the corridor's far end is a purple door to the boss
        this.exitR = this.startR;
        this.exitC = this.startC;
        this.exitDir = "E";
      } else {                              // the boss room gets its door when the boss dies
        this.exitR = null;
        this.exitC = null;
        this.exitDir = null;
      }
      return;
    }

    // more rooms each level, capped so the walk always fits on the grid
    const target = Math.min(4 + this.levelNum * 2, this.rows * this.cols - 6);

    // --- random walk ---
    let r = Math.floor(this.rows / 2);
    let c = Math.floor(this.cols / 2);
    this.startR = r;
    this.startC = c;
    this.layout[r][c] = "hub";
    let count = 1;
    let safety = 0;
    const names = Object.keys(ROOM_DIRS);
    while (count < target && safety++ < 5000) {
      const d = names[Math.floor(Math.random() * names.length)];
      const nr = r + ROOM_DIRS[d][0];
      const nc = c + ROOM_DIRS[d][1];
      if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) continue;
      // open a door between the two rooms we just walked between
      this.doors[r][c][d] = true;
      this.doors[nr][nc][ROOM_OPPOSITE[d]] = true;
      if (this.layout[nr][nc] === null) {
        this.layout[nr][nc] = "hub";
        count++;
      }
      r = nr;
      c = nc;
    }

    // --- label rooms: one door = dead end, otherwise hub ---
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        if (this.layout[i][j] === null) continue;
        const doorCount = Object.values(this.doors[i][j]).filter(Boolean).length;
        this.layout[i][j] = doorCount === 1 ? "deadend" : "hub";
      }
    }
    this.layout[this.startR][this.startC] = "start";

    // --- the exit is the dead end farthest from the start ---
    const dist = this.distancesFromStart();
    let best = null;
    let bestDist = -1;
    for (let i = 0; i < this.rows; i++) {
      for (let j = 0; j < this.cols; j++) {
        if (this.layout[i][j] === "deadend" && dist[i][j] > bestDist) {
          best = [i, j];
          bestDist = dist[i][j];
        }
      }
    }
    if (best === null) { // no dead ends (the walk looped): fall back to the farthest room
      for (let i = 0; i < this.rows; i++) {
        for (let j = 0; j < this.cols; j++) {
          if (this.layout[i][j] !== null && this.layout[i][j] !== "start" &&
              Object.values(this.doors[i][j]).includes(false) && dist[i][j] > bestDist) {
            best = [i, j];
            bestDist = dist[i][j];
          }
        }
      }
    }
    this.layout[best[0]][best[1]] = "exit";
    this.exitR = best[0];
    this.exitC = best[1];

    // purple door goes on a wall with no regular door; prefer the wall opposite the way in
    const open = this.doors[this.exitR][this.exitC];
    const free = Object.keys(open).filter(d => !open[d]);
    const entry = Object.keys(open).find(d => open[d]);
    this.exitDir = free.includes(ROOM_OPPOSITE[entry]) ? ROOM_OPPOSITE[entry] : free[0];
  }

  distancesFromStart() {
    const dist = [];
    for (let i = 0; i < this.rows; i++) dist[i] = new Array(this.cols).fill(-1);
    const queue = [[this.startR, this.startC]];
    dist[this.startR][this.startC] = 0;
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const d in ROOM_DIRS) {
        if (!this.doors[r][c][d]) continue;
        const nr = r + ROOM_DIRS[d][0];
        const nc = c + ROOM_DIRS[d][1];
        if (dist[nr][nc] === -1) {
          dist[nr][nc] = dist[r][c] + 1;
          queue.push([nr, nc]);
        }
      }
    }
    return dist;
  }

  // the room at (r, c); built the first time it's asked for, then reused forever
  getRoom(r, c) {
    if (this.rooms[r][c] === null) {
      this.rooms[r][c] = new DungeonRoom(this.floor, this.wall, this.wall_dirty,
        this.doors[r][c], this.layout[r][c],
        r === this.exitR && c === this.exitC ? this.exitDir : null);
    }
    return this.rooms[r][c];
  }

  currentRoom() {
    return this.getRoom(this.currentR, this.currentC);
  }

  dispose() {
    for (const row of this.rooms) {
      for (const room of row) {
        if (room) room.dispose();
      }
    }
  }

  // walk through door dir ("N"/"S"/"W"/"E"); returns the room you arrive in
  moveThrough(dir) {
    this.currentR += ROOM_DIRS[dir][0];
    this.currentC += ROOM_DIRS[dir][1];
    return this.currentRoom();
  }

  // handy for checking the layout: console.log(level.debugLayout())
  debugLayout() {
    const sym = { start: "S", hub: "H", deadend: "D", exit: "X", corridor: "C", boss: "B" };
    return this.layout.map(row => row.map(t => (t ? sym[t] : ".")).join(" ")).join("\n");
  }
}