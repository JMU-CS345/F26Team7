// MageQuest - menu -> character select -> safe town
// Put this file next to index.html and load it AFTER p5.js:
//   <script src="https://cdn.jsdelivr.net/npm/p5@1.9.4/lib/p5.min.js"></script>
//   <script src="sketch.js"></script>

// ---------------------------------------------------------------
// CONFIG: everything the artist needs to touch lives up here.
// Drop files into an "assets" folder with these names (or change
// the paths). Anything missing falls back to a plain placeholder,
// so the game runs before any art exists.
// ---------------------------------------------------------------
const CONFIG = {
  canvasW: 960,
  canvasH: 540,

  assets: {
    menuBackground: "assets/gui/menu_background.png", // 960x540
    playButton:     "assets/gui/StartButton.png",
    playButtonHover: null,
    level1Background: "assets/Axe_Town_Items/grass.png",
    playerFrame1: "assets/Axe_Town_Items/Mage front (3).png",
    playerFrame2: "assets/Axe_Town_Items/Mage back (3).png",
    font: null, // e.g. "assets/MyFont.ttf"
    wallTile:      "assets/env/wall.png",
    dirtyWallTile: "assets/env/wall_dirty.PNG",
  },

  // Layout (positions are centers, in canvas pixels)
  layout: {
    titleY: 180,
    creditsY: 250,
    button: { x: 480, y: 565, w: 220, h: 70 },
  },

  player: {
    size: 48,          // width and height in pixels (placeholder box / sprite size)
    speed: 220,        // pixels per second
    frameTime: 0.25,   // seconds each animation frame is shown while walking
    startX: 456,       // top-left start position
    startY: 246,
  },

  room: {
    w: 880,
    h: 480,
    border: 40,
    doorW: 80,
  },

  colors: {
    background: [20, 16, 40],
    title: [255, 255, 255],
    credits: [190, 190, 220],
    button: [110, 70, 200],
    buttonHover: [150, 110, 240],
    buttonText: [255, 255, 255],
    level: [0, 0, 0],
    playerFrame1: [120, 190, 255], // box color on animation frame 1
    playerFrame2: [255, 200, 90],  // box color on animation frame 2
    playerNose: [30, 30, 60],
    roomFloor: [60, 50, 90],
    door: [140, 90, 50],
  },
};

// ---------------------------------------------------------------
// Game state
// ---------------------------------------------------------------
const STATE = { MENU: "menu", LEVEL1: "level1" };
let state = STATE.MENU;
let level1Initialized = false;
let player;
let imgs = {};          // loaded images (null if missing)
let gameFont = null;
let deathScreen;
let restartButton;
let mainMenuButton;
const DEATH_BUTTON_WIDTH = 220;
const DEATH_BUTTON_HEIGHT = 60;
const CHARACTER_SELECT_SCENE = 4;
const SAFE_TOWN_SCENE = 5;
var selectedCharacter = 0;
let enemyManager;
let spellManager;
let consumableManager;
let meleeWeaponImage;
let shopOpen = false;
let shopMessage = "Welcome, adventurer. A little gold today may save your life tomorrow.";
let shopMode = "upgrades";   // "upgrades" (shopkeeper) or "weapons" (blacksmith)
let safeTownWalls = [];
let savedGameSummary = null;   // { save, gold } while a save file exists (see saveGame.js)
let safeTownGrass;
let inventoryOpen = false;
let inventoryProgress = 0;
let inventorySelection = { kind: "weapon", id: "melee" };
let level;          // current DungeonLevel (grid of rooms)
let dungeon;        // the room the player is standing in
let levelNum = 1;//change back to 1
// Level order: 1..3 are ordinary dungeons, then a long corridor, then the boss room, then the overworld.
const LEVELS_BEFORE_BOSS = 1;
const CORRIDOR_LEVEL = LEVELS_BEFORE_BOSS + 1;
const BOSS_LEVEL = LEVELS_BEFORE_BOSS + 2;
const OVERWORLD_LEVEL = LEVELS_BEFORE_BOSS + 3;
const PROJECTILE_KEY = "2";   // fireball / icicle / rock
const WALL_KEY = "3";         // fire wall / ice wall / tree wall
const MELEE_KEY = "1";
const SHOPKEEPER = { x: 800, y: 150 };
const BLACKSMITH = { x: 650, y: 400 };
const DUNGEON_GATE = { x: 200, y: 300 };
const TOWN_INTERACTION_RANGE = 125;
const SHOP_CARD_Y = 145;
const SHOP_CARD_WIDTH = 285;
const SHOP_CARD_HEIGHT = 340;
const SHOP_CARD_GAP = 22;
function setup() {
  scene_num = 0; // game has not begun yet.
  start_pic = loadImage ('assets/gui/menu_background.png'); //menu image
  deathScreen = loadImage ('assets/gui/deathScreen.png'); // temporary death screen art
  restartButton = loadImage ('assets/gui/restart_button.svg');
  mainMenuButton = loadImage ('assets/gui/main_menu_button.svg');
  /*
    PLAYER VARIABLES
  */
  // player character moving left sprites
  mage_walking_left_0 = loadImage ('assets/player/Mage_left1.png');
  mage_walking_left_1 = loadImage ('assets/player/Mage_left2.png');
  mage_walking_left_2 = loadImage ('assets/player/Mage_left3.png');
  //player character moving right sprites
  mage_walking_right_0 = loadImage ('assets/player/Mage_right1.png');
  mage_walking_right_1 = loadImage ('assets/player/Mage_right2.png');
  mage_walking_right_2 = loadImage ('assets/player/Mage_right3.png');
  // player character moving up
  mage_down = loadImage ('assets/player/Mage_front.png');
  // player character moving down
  mage_up = loadImage ('assets/player/Mage_back.png');
  //create player
  player = new Player(mage_walking_left_0, mage_walking_left_1, mage_walking_left_2,
    mage_walking_right_0, mage_walking_right_1, mage_walking_right_2,
    mage_down, mage_up,
    500, 300);
  createCanvas (windowWidth, windowHeight);
  frameRate(60);
  not_generated = true;
  /*
  DUNGEON VARIABLES
  */
  wall = loadImage ('assets/env/wall.png');
  wall_dirty = loadImage ('assets/env/wall_dirty.PNG');
  floor = loadImage ('assets/env/floor.PNG');
  safeTownGrass = loadImage(CONFIG.assets.level1Background);
  buildSafeTownWalls();
  // the level and its rooms are built in startLevel() the first time level1() runs
  /*
   ENEMIES
  */
  Jerry.loadAssets();  // add one line like this per new enemy type
  Spider.loadAssets();
  Barry.loadAssets();
  enemyManager = new EnemyManager();
  loadElementAssets();
  spellManager = new SpellManager();
  consumableManager = new ConsumableManager();
  loadConsumableAssets();
  loadWeaponAssets();   // sword, axe and hammer swing pictures (see weapons.js)
  meleeWeaponImage = getWeaponDefinition(DEFAULT_WEAPON_ID).icon;
  player.restoreProgression(loadPlayerProfile());
  restoreWeaponProfile(player, loadWeaponProfile());   // owned weapons + which one is equipped
  refreshSavedGameSummary();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function draw() {
  switch (scene_num) {
    case 0:
    loadMainMenu();
    break;
    case 2:
    level1();
    break;
    case 3:
    drawDeathScreen();
    break;
    case CHARACTER_SELECT_SCENE:
    drawCharacterSelect();
    break;
    case SAFE_TOWN_SCENE:
    drawSafeTown();
    break;
    case OVERWORLD_SCENE:
    drawOverworld();
    break;
  }
  if (PERFORMANCE_METRICS.enabled) {
    updatePerformanceMetrics();
    drawPerformanceOverlay();
  }
}

function updatePerformanceMetrics() {
  const metrics = PERFORMANCE_METRICS;
  const now = performance.now();
  if (metrics.sampleStart === 0) metrics.sampleStart = now;
  metrics.frames += 1;
  metrics.frameTimeTotal += Math.max(0, deltaTime);
  const elapsed = now - metrics.sampleStart;
  if (elapsed < 1000) return;

  const sampleSeconds = elapsed / 1000;
  metrics.fps = metrics.frames / sampleSeconds;
  metrics.averageFrameTime = metrics.frameTimeTotal / metrics.frames;
  metrics.collisionChecksPerSecond = metrics.collisionChecks / sampleSeconds;
  metrics.pathCalculationsPerSecond = metrics.pathCalculations / sampleSeconds;
  metrics.pathfindingMsPerSecond = metrics.pathfindingMs / sampleSeconds;
  metrics.enemyAiMsPerSecond = metrics.enemyAiMs / sampleSeconds;
  metrics.collisionChecks = 0;
  metrics.pathCalculations = 0;
  metrics.pathfindingMs = 0;
  metrics.enemyAiMs = 0;
  metrics.frames = 0;
  metrics.frameTimeTotal = 0;
  metrics.sampleStart = now;
}

function drawPerformanceOverlay() {
  const metrics = PERFORMANCE_METRICS;
  push();
  resetMatrix();
  noStroke();
  fill(12, 12, 20, 220);
  rect(12, 12, 310, 158, 8);
  fill(235);
  textAlign(LEFT, TOP);
  textSize(13);
  text(
    `FPS: ${metrics.fps.toFixed(1)}  Frame: ${metrics.averageFrameTime.toFixed(2)} ms\n` +
    `Active enemies: ${metrics.activeEnemyCount}\n` +
    `Path calculations: ${metrics.pathCalculationsPerSecond.toFixed(1)}/s ` +
      `(${metrics.pathfindingMsPerSecond.toFixed(2)} ms/s)\n` +
    `Enemy AI: ${metrics.enemyAiMsPerSecond.toFixed(2)} ms/s\n` +
    `Collision checks: ${metrics.collisionChecksPerSecond.toFixed(0)}/s\n` +
    `F3: hide performance stats`,
    22, 21
  );
  pop();
}

// Where the main menu "Play" button sits (same {x, y, width, height} shape as the other buttons).
function mainMenuPlayButtonBounds() {
  return {
    x: windowWidth / 2.3,
    y: windowHeight / 1.3,
    width: 200,
    height: 52
  };
}

function mainMenuPlayButtonHovered() {
  return containsPoint(mainMenuPlayButtonBounds(), mouseX, mouseY);
}

// Opens character select. Only called from a fresh mouse press (see mousePressed),
// so a mouse button that was already held down when the menu appeared does nothing.
function pressMainMenuPlayButton() {
  if (!mainMenuPlayButtonHovered()) return false;
  scene_num = CHARACTER_SELECT_SCENE;
  return true;
}

function refreshSavedGameSummary() {
  const save = loadSavedGame();
  savedGameSummary = save ? { save: save, gold: loadPlayerProfile().gold } : null;
}

// Writes the save file. Only called at save points in town (see saveGame.js).
function saveCurrentGame() {
  if (window.AUTOSAVE_DISABLED) return false;   // the SpecRunner sets this so tests never touch a real save
  const saved = saveGame({ selectedCharacter, levelNum, consumableManager });
  if (saved) refreshSavedGameSummary();
  return saved;
}

// Main menu "Continue": load the save and appear in the safe town.
function continueSavedGame() {
  const save = loadSavedGame();
  if (!save) return false;
  selectedCharacter = save.selectedCharacter;
  levelNum = save.levelNum >= OVERWORLD_LEVEL ? 1 : save.levelNum;
  player.restoreProgression(loadPlayerProfile());
  restoreWeaponProfile(player, loadWeaponProfile());
  applySavedGame(save, consumableManager);
  startGame();
  return true;
}

// "New Game" with an existing save: wipe it so the new mage starts from scratch.
function resetProgressForNewGame() {
  deleteSavedGame();
  player.restoreProgression(defaultPlayerProfile());
  restoreWeaponProfile(player, defaultWeaponProfile());
  consumableManager.clearInventory();
  levelNum = 1;
  refreshSavedGameSummary();
}

function continueButtonBounds() {
  const play = mainMenuPlayButtonBounds();
  return { x: play.x, y: play.y - 76, width: play.width, height: play.height };
}

function drawContinueButton() {
  const button = continueButtonBounds();
  push();
  if (containsPoint(button, mouseX, mouseY)) {
    fill(mouseIsPressed ? color(218, 177, 218) : color(218, 160, 200));
  } else {
    fill("purple");
  }
  rect(button.x, button.y, button.width, button.height, 20);
  textAlign(CENTER, CENTER);
  textSize(40);
  fill("white");
  text("Continue", button.x + button.width / 2, button.y + button.height / 2);
  stroke(0);
  strokeWeight(3);
  textSize(16);
  text(describeSaveGame(savedGameSummary.save, savedGameSummary.gold),
    button.x + button.width / 2, button.y - 14);
  pop();
}

function buildSafeTownWalls() {
  safeTownWalls = [];
}

function getTownInteraction() {
  const playerX = player.getXPos() + 25;
  const playerY = player.getYPos() + 25;
  const shopDistance = Math.hypot(
    playerX - (SHOPKEEPER.x + 25),
    playerY - (SHOPKEEPER.y + 25)
  );
  if (shopDistance <= TOWN_INTERACTION_RANGE) return "shop";
  const blacksmithDistance = Math.hypot(
    playerX - (BLACKSMITH.x + 25),
    playerY - (BLACKSMITH.y + 25)
  );
  if (blacksmithDistance <= TOWN_INTERACTION_RANGE) return "weapons";
  const gateDistance = Math.hypot(
    playerX - (DUNGEON_GATE.x + 25),
    playerY - (DUNGEON_GATE.y + 25)
  );
  if (gateDistance <= TOWN_INTERACTION_RANGE) return "dungeon";
  return null;
}

function updateSafeTownPlayer() {
  if (shopOpen) return;
  if (keyIsDown(UP_ARROW)) player.moveUp(safeTownWalls);
  else if (keyIsDown(DOWN_ARROW)) player.moveDown(safeTownWalls);
  else if (keyIsDown(LEFT_ARROW)) player.moveLeft(safeTownWalls);
  else if (keyIsDown(RIGHT_ARROW)) player.moveRight(safeTownWalls);
  player.update();
}

function drawGrassTile(x, y, row, col) {
  const shade = (row + col) % 2 === 0;
  noStroke();
  fill(shade ? color(76, 142, 66) : color(84, 153, 72));
  rect(x, y, ROOM_TILE, ROOM_TILE);
  fill(shade ? color(105, 174, 76) : color(113, 181, 83));
  rect(x + 8 + (col * 11) % 29, y + 9 + (row * 7) % 27, 4, 3);
  rect(x + 30 + (row * 5) % 13, y + 32 - (col * 3) % 11, 3, 4);
  stroke(57, 113, 55);
  strokeWeight(1);
  line(x, y + ROOM_TILE - 1, x + ROOM_TILE, y + ROOM_TILE - 1);
  line(x + ROOM_TILE - 1, y, x + ROOM_TILE - 1, y + ROOM_TILE);
}

function drawShopWoodTile(x, y) {
  if (floor && floor.width > 0) {
    image(floor, x, y, ROOM_TILE, ROOM_TILE);
    return;
  }
  noStroke();
  fill(112, 73, 40);
  rect(x, y, ROOM_TILE, ROOM_TILE);
  stroke(78, 48, 28);
  strokeWeight(1);
  line(x, y + 16, x + ROOM_TILE, y + 16);
  line(x, y + 34, x + ROOM_TILE, y + 34);
  line(x + 25, y, x + 25, y + 16);
  line(x + 12, y + 16, x + 12, y + 34);
  line(x + 38, y + 34, x + 38, y + ROOM_TILE);
}

function drawDungeonDoor() {
  const x = DUNGEON_GATE.x - 55;
  const y = DUNGEON_GATE.y - 110;
  push();
  rectMode(CORNER);
  noStroke();
  fill(69, 61, 82);
  rect(x, y, 160, 220, 32, 32, 8, 8);
  fill(37, 29, 45);
  rect(x + 10, y + 12, 140, 202, 25, 25, 5, 5);
  fill(111, 69, 42);
  rect(x + 20, y + 24, 120, 186, 20, 20, 4, 4);
  stroke(65, 39, 27);
  strokeWeight(4);
  line(x + 80, y + 37, x + 80, y + 207);
  noStroke();
  fill(135, 87, 49);
  rect(x + 29, y + 42, 43, 150, 8);
  rect(x + 88, y + 42, 43, 150, 8);
  stroke(80, 48, 29);
  strokeWeight(2);
  noFill();
  rect(x + 29, y + 42, 43, 150, 8);
  rect(x + 88, y + 42, 43, 150, 8);
  noStroke();
  fill(237, 191, 83);
  circle(x + 72, y + 126, 9);
  circle(x + 88, y + 126, 9);
  fill(255, 225, 160);
  textAlign(CENTER, CENTER);
  textSize(20);
  text("DUNGEON", DUNGEON_GATE.x + 25, y - 16);
  pop();
}

function drawSafeTown() {
  clear();
  background(18, 15, 30);
  updateSafeTownPlayer();
  push();
  rectMode(CORNER);
  scale(width / 1000, height / 600);
  const grassLoaded = safeTownGrass && safeTownGrass.width > 0;
  if (grassLoaded) image(safeTownGrass, 0, 0, 1000, 600);
  for (let row = 0; row < ROOM_ROWS; row++) {
    for (let col = 0; col < ROOM_COLS; col++) {
      const x = col * ROOM_TILE;
      const y = row * ROOM_TILE;
      const isShopFloor = row >= 2 && row <= 4 && col >= 15 && col <= 17;
      if (isShopFloor) {
        drawShopWoodTile(x, y);
      } else if (!grassLoaded) {
        drawGrassTile(x, y, row, col);
      }
    }
  }

  drawDungeonDoor();

  if (mage_down) image(mage_down, SHOPKEEPER.x, SHOPKEEPER.y, 50, 50);
  const outfit = ELEMENTS[selectedCharacter];
  if (outfit.robeImg) image(outfit.robeImg, SHOPKEEPER.x, SHOPKEEPER.y, 50, 50);
  if (outfit.hatImg) {
    const hatSize = 50 * HAT_SCALE;
    image(outfit.hatImg, SHOPKEEPER.x + (50 - hatSize) / 2,
      SHOPKEEPER.y + HAT_BRIM_Y - hatSize, hatSize, hatSize);
  }
  fill(255, 225, 160);
  textSize(18);
  text("UPGRADE SHOP", SHOPKEEPER.x + 25, SHOPKEEPER.y - 28);
  fill(255);
  textSize(12);
  text("SHOPKEEPER", SHOPKEEPER.x + 25, SHOPKEEPER.y + 58);

  drawBlacksmith();
  player.draw();
  const interaction = getTownInteraction();
  if (interaction && !shopOpen) {
    fill(15, 12, 24, 225);
    rect(300, 520, 400, 42, 8);
    fill(255, 235, 185);
    textSize(16);
    textAlign(CENTER, CENTER);
    text(interaction === "shop"
      ? "[E] Talk to Shopkeeper"
      : interaction === "weapons"
        ? "[E] Browse Weapons"
        : "[E] Enter the Dungeon", 500, 541);
  } else if (!shopOpen && shopMessage === "May your blade strike true.") {
    fill(255, 225, 160);
    textSize(14);
    textAlign(CENTER, CENTER);
    text(shopMessage, 500, 541);
  }
  if (!shopOpen) {
    fill(210, 205, 225);
    textSize(12);
    textAlign(LEFT, CENTER);
    text("[H] Return to Shopkeeper", 20, 580);
  }
  if (shopOpen) drawShopInterface();
  pop();
  drawGoldCounter();
}

function shopCardBounds(index) {
  const totalWidth = SHOP_CARD_WIDTH * shopSlotCount() +
    SHOP_CARD_GAP * (shopSlotCount() - 1);
  return {
    x: (1000 - totalWidth) / 2 + index * (SHOP_CARD_WIDTH + SHOP_CARD_GAP),
    y: SHOP_CARD_Y,
    width: SHOP_CARD_WIDTH,
    height: SHOP_CARD_HEIGHT
  };
}

function shopPurchaseButtonBounds(index) {
  const card = shopCardBounds(index);
  return { x: card.x + 20, y: card.y + 250, width: card.width - 40, height: 48 };
}

function shopCloseButtonBounds() {
  return { x: 420, y: 520, width: 160, height: 46 };
}

function describeUpgradeStats(id) {
  if (id === "swordMastery") {
    return `DAMAGE: ${player.getMeleeDamage()} -> ${player.getMeleeDamage() + getUpgradeDefinition(id).damagePerLevel}`;
  }
  if (id === "vitality") {
    const increase = getUpgradeDefinition(id).healthPerLevel;
    return `HEALTH: ${player.maxHealth} -> ${player.maxHealth + increase}`;
  }
  const increase = getUpgradeDefinition(id).speedPercentPerLevel;
  const currentPercent = Math.round(player.speed / player.baseSpeed * 100);
  return `SPEED: ${currentPercent}% -> ${Math.round(currentPercent + increase * 100)}%`;
}

function getUpgradeDescriptionLines(id) {
  return getUpgradeDefinition(id).descriptionLines;
}

function drawShopInterface() {
  if (shopMode === "weapons") {
    drawWeaponShopInterface();
    return;
  }
  rectMode(CORNER);
  fill(8, 7, 18, 235);
  rect(0, 0, 1000, 600);
  textAlign(CENTER, CENTER);
  textFont("monospace");
  textSize(29);
  stroke(20, 12, 20);
  strokeWeight(4);
  fill(255, 213, 118);
  text("ADVENTURER'S UPGRADE SHOP", 500, 42);
  noStroke();
  textSize(17);
  text(`GOLD: ${player.getGold()}`, 500, 82);
  fill(228, 213, 183);
  textSize(13);
  text(shopMessage, 500, 111);

  UPGRADE_DEFINITIONS.forEach((upgrade, index) => {
    const card = shopCardBounds(index);
    const cost = getUpgradeCost(upgrade.id, player.upgradeLevels[upgrade.id]);
    const canAfford = player.getGold() >= cost;
    const button = shopPurchaseButtonBounds(index);
    stroke(190, 145, 62);
    strokeWeight(2);
    fill(29, 24, 38, 250);
    rect(card.x, card.y, card.width, card.height, 8);
    noStroke();
    fill(255, 220, 145);
    textSize(18);
    text(upgrade.name.toUpperCase(), card.x + card.width / 2, card.y + 32);
    fill(205, 194, 174);
    textSize(13);
    text(`LEVEL ${player.upgradeLevels[upgrade.id]}`,
      card.x + card.width / 2, card.y + 65);
    textSize(12);
    const descriptionLines = getUpgradeDescriptionLines(upgrade.id);
    text(descriptionLines[0], card.x + card.width / 2, card.y + 105);
    text(descriptionLines[1], card.x + card.width / 2, card.y + 122);
    fill(250, 231, 183);
    textSize(15);
    text(describeUpgradeStats(upgrade.id), card.x + card.width / 2, card.y + 158);
    fill(canAfford ? color(255, 211, 110) : color(170, 160, 160));
    textSize(14);
    text(`COST: ${cost} GOLD`, card.x + card.width / 2, card.y + 205);
    noStroke();
    fill(canAfford ? color(102, 74, 34) : color(70, 67, 72));
    rect(button.x, button.y, button.width, button.height, 6);
    fill(canAfford ? color(255, 232, 175) : color(170, 165, 165));
    textSize(13);
    text(canAfford ? `[${index + 1}] UPGRADE` : "INSUFFICIENT GOLD",
      button.x + button.width / 2, button.y + button.height / 2);
    if (!canAfford) {
      textSize(11);
      text(`${cost - player.getGold()} MORE GOLD NEEDED`,
        card.x + card.width / 2, card.y + 315);
    }
  });

  const close = shopCloseButtonBounds();
  noStroke();
  fill(91, 56, 38);
  rect(close.x, close.y, close.width, close.height, 6);
  fill(255, 235, 195);
  textSize(15);
  text("[ESC] CLOSE SHOP", close.x + close.width / 2, close.y + close.height / 2);
}

function purchaseShopUpgrade(index) {
  const upgrade = UPGRADE_DEFINITIONS[index];
  if (!upgrade) return false;
  const result = purchasePlayerUpgrade(player, upgrade.id);
  shopMessage = result.success
    ? "A wise investment, adventurer."
    : result.reason === "insufficient_gold"
      ? "Return when your pockets are heavier."
      : "That upgrade is unavailable.";
  return result.success;
}

function shopSlotCount() {
  return shopMode === "weapons" ? WEAPONS.length : UPGRADE_DEFINITIONS.length;
}

// pressing a card's button / number key: buy an upgrade, or buy / equip a weapon
function activateShopSlot(index) {
  return shopMode === "weapons" ? activateWeaponShopSlot(index) : purchaseShopUpgrade(index);
}

function activateWeaponShopSlot(index) {
  const weapon = WEAPONS[index];
  if (!weapon) return false;
  if (player.ownedWeapons.includes(weapon.id)) {
    if (player.equippedWeaponId === weapon.id) {
      shopMessage = `The ${weapon.name} is already in your hand.`;
      return false;
    }
    equipWeapon(player, weapon.id);
    shopMessage = `You take up the ${weapon.name}.`;
    return true;
  }
  const result = purchaseWeapon(player, weapon.id);
  shopMessage = result.success
    ? `The ${weapon.name} is yours, and already in your hand.`
    : result.reason === "insufficient_gold"
      ? "Return when your pockets are heavier."
      : "That weapon is unavailable.";
  return result.success;
}

function drawBlacksmith() {
  const x = BLACKSMITH.x;
  const y = BLACKSMITH.y;
  push();
  rectMode(CORNER);
  noStroke();
  fill(112, 73, 40);                      // counter
  rect(x - 55, y + 52, 160, 34, 4);
  fill(78, 48, 28);
  rect(x - 55, y + 80, 160, 6, 2);
  fill(70, 70, 78);                       // anvil
  rect(x + 60, y + 36, 40, 10, 2);
  rect(x + 70, y + 46, 20, 8);
  if (mage_down) image(mage_down, x, y, 50, 50);
  fill(255, 225, 160);
  textAlign(CENTER, CENTER);
  textSize(18);
  text("WEAPON SHOP", x + 25, y - 28);
  fill(255);
  textSize(12);
  text("BLACKSMITH", x + 25, y + 100);
  pop();
}

function drawWeaponShopInterface() {
  rectMode(CORNER);
  fill(8, 7, 18, 235);
  rect(0, 0, 1000, 600);
  textAlign(CENTER, CENTER);
  textFont("monospace");
  textSize(29);
  stroke(20, 12, 20);
  strokeWeight(4);
  fill(255, 213, 118);
  text("BLACKSMITH'S WEAPON SHOP", 500, 42);
  noStroke();
  textSize(17);
  text(`GOLD: ${player.getGold()}`, 500, 82);
  fill(228, 213, 183);
  textSize(13);
  text(shopMessage, 500, 111);

  WEAPONS.forEach((weapon, index) => {
    const card = shopCardBounds(index);
    const button = shopPurchaseButtonBounds(index);
    const owned = player.ownedWeapons.includes(weapon.id);
    const equipped = player.equippedWeaponId === weapon.id;
    const canAfford = player.getGold() >= weapon.price;
    const centerX = card.x + card.width / 2;
    stroke(equipped ? color(255, 226, 151) : color(190, 145, 62));
    strokeWeight(equipped ? 3 : 2);
    fill(29, 24, 38, 250);
    rect(card.x, card.y, card.width, card.height, 8);
    noStroke();
    fill(255, 220, 145);
    textSize(18);
    text(weapon.name.toUpperCase(), centerX, card.y + 28);
    fill(205, 194, 174);
    textSize(12);
    text(equipped ? "EQUIPPED" : owned ? "OWNED" : "FOR SALE", centerX, card.y + 52);
    drawContainedImage(weapon.icon, centerX - 45, card.y + 66, 90, 90);
    text(weapon.descriptionLines[0], centerX, card.y + 168);
    text(weapon.descriptionLines[1], centerX, card.y + 185);
    fill(250, 231, 183);
    textSize(14);
    text(`DAMAGE: ${player.getMeleeDamage()} -> ${player.meleeDamage + weapon.damageBonus}`,
      centerX, card.y + 212);
    fill(!owned && !canAfford ? color(170, 160, 160) : color(255, 211, 110));
    text(owned ? "PURCHASED" : `COST: ${weapon.price} GOLD`, centerX, card.y + 234);

    const active = !equipped && (owned || canAfford);
    noStroke();
    fill(active ? color(102, 74, 34) : color(70, 67, 72));
    rect(button.x, button.y, button.width, button.height, 6);
    fill(active ? color(255, 232, 175) : color(170, 165, 165));
    textSize(13);
    const label = equipped ? "EQUIPPED"
      : owned ? `[${index + 1}] EQUIP`
      : canAfford ? `[${index + 1}] BUY & EQUIP`
      : "INSUFFICIENT GOLD";
    text(label, button.x + button.width / 2, button.y + button.height / 2);
    if (!owned && !canAfford) {
      textSize(11);
      text(`${weapon.price - player.getGold()} MORE GOLD NEEDED`, centerX, card.y + 315);
    }
  });

  const close = shopCloseButtonBounds();
  noStroke();
  fill(91, 56, 38);
  rect(close.x, close.y, close.width, close.height, 6);
  fill(255, 235, 195);
  textSize(15);
  text("[ESC] CLOSE SHOP", close.x + close.width / 2, close.y + close.height / 2);
}

function enterDungeonFromTown() {
  shopOpen = false;
  inventoryOpen = false;
  inventoryProgress = 0;
  player.swingTimer = 0;
  not_generated = false;
  saveCurrentGame();   // save point: consumables as you walk into the dungeon
  startLevel(levelNum);
  scene_num = 2;
}

function interactInSafeTown() {
  const interaction = getTownInteraction();
  if (interaction === "shop") {
    shopOpen = true;
    shopMode = "upgrades";
    shopMessage = "Welcome, adventurer. A little gold today may save your life tomorrow.";
  } else if (interaction === "weapons") {
    shopOpen = true;
    shopMode = "weapons";
    shopMessage = "Steel for sale, 300 gold apiece. Buy one and it's yours to wield.";
  } else if (interaction === "dungeon") {
    enterDungeonFromTown();
  }
}

function loadMainMenu(){
  clear();
  background(start_pic);
  const button = mainMenuPlayButtonBounds();
  // change button's color if hovered over
  if (mainMenuPlayButtonHovered()) {
    fill(mouseIsPressed ? color(218, 177, 218) : color(218, 160, 200));
  } else {
    fill("purple");
  }
  // create the 'play' button
  rect(button.x, button.y, button.width, button.height, 20);
  // create text for button, centered inside it
  textAlign(CENTER, CENTER);
  textSize(savedGameSummary ? 30 : 50);
  fill ("white");
  text (savedGameSummary ? "New Game" : "Play", button.x + button.width / 2, button.y + button.height / 2);
  if (savedGameSummary) drawContinueButton();
}

function startGame() {
  // dress the mage in the chosen element's robe and hat
  player.setOutfit(ELEMENTS[selectedCharacter].hatImg, ELEMENTS[selectedCharacter].robeImg);
  cursor(ARROW);
  startLevel1();
}

function characterCardBounds(index) {
  const width = 150;
  const height = 285;
  const gap = 30;
  const totalWidth = width * 3 + gap * 2;
  return {
    x: windowWidth / 2 - totalWidth / 2 + index * (width + gap),
    y: 120,
    width: width,
    height: height
  };
}

function characterCardHovered(index) {
  const card = characterCardBounds(index);
  return mouseX >= card.x && mouseX <= card.x + card.width &&
    mouseY >= card.y && mouseY <= card.y + card.height;
}

function characterSelectButtonBounds() {
  return {
    x: width / 2 - 110,
    y: height - 90,
    width: 220,
    height: 55
  };
}

function characterSelectButtonHovered() {
  const button = characterSelectButtonBounds();
  return mouseX >= button.x && mouseX <= button.x + button.width &&
    mouseY >= button.y && mouseY <= button.y + button.height;
}

function formatCooldown(frames) {
  return `${(frames / 60).toFixed(1)}s`;
}

function drawCharacterCard(index, name) {
  const card = characterCardBounds(index);
  const selected = selectedCharacter === index;
  const hovered = characterCardHovered(index);

  rectMode(CORNER);
  stroke(selected ? 255 : 120, selected ? 220 : 120, selected ? 90 : 160);
  strokeWeight(selected ? 5 : 2);
  fill(35, 30, 65);
  rect(card.x, card.y, card.width, card.height, 12);

  // preview: the mage wearing this element's robe and hat
  const outfit = ELEMENTS[index];
  if (mage_down) {
    image(mage_down, card.x + 45, card.y + 25, 60, 60);
  }
  image(outfit.robeImg, card.x + 45, card.y + 25, 60, 60);
  const hatSize = 60 * HAT_SCALE;
  image(outfit.hatImg, card.x + 45 + (60 - hatSize) / 2, card.y + 25 + HAT_BRIM_Y * 1.2 - hatSize, hatSize, hatSize);

  noStroke();
  fill(hovered ? 255 : 220);
  textAlign(CENTER, CENTER);
  textSize(22);
  text(name, card.x + card.width / 2, card.y + 130);
  fill(170, 170, 200);
  textSize(14);
  text(ELEMENTS[index].spellsText, card.x + card.width / 2, card.y + 165);
  textSize(11);
  text(`2: ${ELEMENTS[index].projectile.name}`, card.x + card.width / 2, card.y + 188);
  text(`Cooldown: ${formatCooldown(ELEMENTS[index].projectile.cooldown)}`,
    card.x + card.width / 2, card.y + 202);
  text(`3: ${ELEMENTS[index].wall.name}`, card.x + card.width / 2, card.y + 220);
  text(`Cooldown: ${formatCooldown(ELEMENTS[index].wall.cooldown)}`,
    card.x + card.width / 2, card.y + 234);
}

function drawCharacterSelect() {
  background(20, 16, 40);
  cursor(characterCardHovered(0) || characterCardHovered(1) ||
    characterCardHovered(2) || characterSelectButtonHovered() ? HAND : ARROW);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(42);
  text("Choose Your Character", width / 2, 55);
  if (savedGameSummary) {
    textSize(16);
    fill(255, 170, 170);
    text("A new game erases your saved progress. Press ESC to go back.", width / 2, 98);
    fill(255);
    textSize(42);
  }

  drawCharacterCard(0, "Fire");
  drawCharacterCard(1, "Ice");
  drawCharacterCard(2, "Earth");

  const button = characterSelectButtonBounds();
  rectMode(CORNER);
  noStroke();
  fill(characterSelectButtonHovered() ? 150 : 110,
    characterSelectButtonHovered() ? 110 : 70,
    characterSelectButtonHovered() ? 240 : 200);
  rect(button.x, button.y, button.width, button.height, 12);
  fill(255);
  textSize(26);
  text("Continue", button.x + button.width / 2, button.y + button.height / 2);
}

function startLevel1() {
  if (scene_num === 2) return;
  scene_num = SAFE_TOWN_SCENE;
  shopOpen = false;
  player.setPosition(500, 300);
  player.swingTimer = 0;
  saveCurrentGame();   // save point: a new or continued game starts in town
}

// Builds a fresh level (new random-walk layout) and drops the player in its start room.
function startLevel(n) {
  levelNum = n;
  if (levelNum >= OVERWORLD_LEVEL) {
    startOverworld();                    // overworld.js (placeholder)
    return;
  }
  const kind = levelNum === CORRIDOR_LEVEL ? "corridor" : levelNum === BOSS_LEVEL ? "boss" : "normal";
  level = new DungeonLevel(levelNum, floor, wall, wall_dirty, kind);
  dungeon = level.currentRoom();
  // corridor: start at its west end; boss room: enter from the west; otherwise the middle
  const spawn = kind === "corridor" ? { x: 50, y: 100 } :
    kind === "boss" ? { x: 50, y: 300 } : { x: 500, y: 300 };
  player.setPosition(spawn.x, spawn.y);
  enemyManager.spawnForRoom(dungeon, player);
  consumableManager.spawnForRoom(dungeon, player);
  spellManager.clear();
  updateRoomLock();
}

// Doors are shut while any enemy in the room is alive. Once they are all dead
// the room is marked cleared, so its enemies never respawn when you come back.
function updateRoomLock() {
  const hasEnemies = enemyManager.hasLivingEnemies();
  dungeon.setLocked(hasEnemies);
  if (!hasEnemies && !dungeon.isCurrentRoomCleared()) {
    dungeon.markCurrentRoomCleared();
  }
  // boss defeated: open the door to the overworld
  if (!hasEnemies && dungeon.type === "boss" && !dungeon.exitDir) {
    dungeon.addExitDoor("E");
  }
}

function movePlayer(){
  if (player.isDead()) {
    player.draw();
    return;
  }

  updateRoomLock();   // lock/unlock doors before moving, so they block this frame

  const collisionIndex = dungeon.getCollisionIndex();
  if(keyIsDown(UP_ARROW)){
      player.moveUp(collisionIndex);
  }
  else if (keyIsDown(DOWN_ARROW)) {
    player.moveDown(collisionIndex);
  }
  else if(keyIsDown(RIGHT_ARROW)){
      player.moveRight(collisionIndex);
  }
  else if (keyIsDown(LEFT_ARROW)) {
    player.moveLeft(collisionIndex);
    
  }
    player.update();
    player.updateSwing(enemyManager.enemies);
  const cx = player.getXPos() + 25;
  const cy = player.getYPos() + 25;
  const door = dungeon.isLocked() ? null : dungeon.getDoorAt(cx, cy);
  if (door){
    dungeon = level.moveThrough(door);   // same room object every time you come back
    player.setPosition(ROOM_SPAWN[door].x, ROOM_SPAWN[door].y);
    enemyManager.spawnForRoom(dungeon, player);
    consumableManager.spawnForRoom(dungeon, player, ROOM_SPAWN[door]);
    spellManager.clear();
    updateRoomLock();
  }
  else if (!dungeon.isLocked() && dungeon.isAtExitDoor(cx, cy)){
    if (levelNum >= LEVELS_BEFORE_BOSS) {
      startLevel(levelNum + 1);        // corridor -> boss room -> overworld: straight through, no town
    } else {
      levelNum += 1;                   // ordinary levels: back to the safe town first
      player.setPosition(500, 300);
      shopOpen = false;
      scene_num = SAFE_TOWN_SCENE;
      saveCurrentGame();               // save point: level cleared
    }
  }
  player.draw();
}

function drawCooldownCircle(x, y, radius, remaining, total) {
  push();
  const progress = total > 0 ? 1 - remaining / total : 1;
  noFill();
  stroke(70, 70, 85);
  strokeWeight(4);
  circle(x, y, radius * 2);
  stroke(progress >= 1 ? color(90, 230, 120) : color(255, 190, 80));
  arc(x, y, radius * 2, radius * 2, -HALF_PI,
    -HALF_PI + TWO_PI * constrain(progress, 0, 1));
  if (remaining > 0) {
    noStroke();
    fill(255);
    textSize(11);
    text(`${(remaining / 60).toFixed(1)}s`, x, y);
  }
  pop();
}

function drawGoldCounter() {
  const scale = Math.min(width / 960, height / 540);
  const satchel = satchelToggleBounds();
  const x = satchel.x + satchel.width + 10 * scale;
  const y = satchel.y;
  const feedback = player.goldFeedback;
  push();
  rectMode(CORNER);
  noStroke();
  fill(20, 16, 30, 230);
  rect(x, y, 170 * scale, 38 * scale, 7 * scale);
  textFont("monospace");
  textAlign(LEFT, CENTER);
  textSize(17 * scale);
  stroke(35, 22, 18);
  strokeWeight(3 * scale);
  fill(feedback && feedback.amount > 0
    ? color(255, 232, 120)
    : feedback && feedback.amount < 0
      ? color(255, 150, 110)
      : color(245, 194, 66));
  text(`GOLD  ${player.getGold()}`, x + 12 * scale, y + 19 * scale);
  if (feedback) {
    noStroke();
    fill(feedback.amount > 0 ? color(145, 245, 145) : color(255, 175, 140));
    textSize(13 * scale);
    text(`${feedback.amount > 0 ? "+" : ""}${feedback.amount} Gold`,
      x + 178 * scale, y + 19 * scale);
    player.updateGoldFeedback();
  }
  pop();
}

function drawAbilityHud() {
  const element = ELEMENTS[selectedCharacter];
  const abilities = [
    { key: PROJECTILE_KEY, config: element.projectile, remaining: spellManager.projectileCooldown },
    { key: WALL_KEY, config: element.wall, remaining: spellManager.wallCooldown }
  ];
  const panelWidth = 280;
  const panelHeight = 94;
  const panelX = Math.max(10, width - panelWidth - 10);
  const panelY = 10;

  push();
  rectMode(CORNER);
  noStroke();
  fill(20, 16, 40, 220);
  rect(panelX, panelY, panelWidth, panelHeight, 10);

  abilities.forEach((ability, index) => {
    const x = panelX + 68 + index * 125;
    const y = panelY + 45;
    if (ability.config.img) image(ability.config.img, x - 18, y - 18, 36, 36);
    drawCooldownCircle(x, y, 22, ability.remaining, ability.config.cooldown);
    noStroke();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(13);
    text(ability.key, x, y + 34);
  });
  pop();
}

function getSatchelLayout() {
  const scale = Math.min(width / 960, height / 540);
  const shell = {
    x: (width - 920 * scale) / 2,
    y: (height - 500 * scale) / 2,
    width: 920 * scale,
    height: 500 * scale
  };
  return {
    scale,
    shell,
    weapons: {
      x: shell.x + 18 * scale,
      y: shell.y + 78 * scale,
      width: 176 * scale,
      height: 244 * scale
    },
    consumables: {
      x: shell.x + 208 * scale,
      y: shell.y + 78 * scale,
      width: 420 * scale,
      height: 244 * scale
    },
    abilities: {
      x: shell.x + 642 * scale,
      y: shell.y + 78 * scale,
      width: 260 * scale,
      height: 244 * scale
    },
    details: {
      x: shell.x + 18 * scale,
      y: shell.y + 344 * scale,
      width: 884 * scale,
      height: 138 * scale
    }
  };
}

function inventoryItemBounds(index, layout = getSatchelLayout()) {
  const scale = layout.scale;
  const slotWidth = 122 * scale;
  const gap = 10 * scale;
  const totalWidth = slotWidth * 3 + gap * 2;
  return {
    x: layout.consumables.x + (layout.consumables.width - totalWidth) / 2 +
      index * (slotWidth + gap),
    y: layout.consumables.y + 72 * scale,
    width: slotWidth,
    height: 154 * scale
  };
}

function getInventoryConsumables() {
  return CONSUMABLE_TYPES.filter(type => consumableManager.getCount(type.id) > 0);
}

function inventoryItemAt(x, y) {
  return getInventoryConsumables().find((type, index) => {
    const slot = inventoryItemBounds(index);
    return x >= slot.x && x <= slot.x + slot.width &&
      y >= slot.y && y <= slot.y + slot.height;
  });
}

function getAbilitySlots() {
  const element = ELEMENTS[selectedCharacter];
  return [
    {
      kind: "ability",
      id: "projectile",
      name: element.projectile.name,
      image: element.projectile.img,
      key: PROJECTILE_KEY,
      config: element.projectile,
      remaining: spellManager.projectileCooldown
    },
    {
      kind: "ability",
      id: "wall",
      name: element.wall.name,
      image: element.wall.img,
      key: WALL_KEY,
      config: element.wall,
      remaining: spellManager.wallCooldown
    }
  ];
}

function getEquippedWeaponDefinition() {
  return getWeaponDefinition(player.equippedWeaponId) || getWeaponDefinition(DEFAULT_WEAPON_ID);
}

function getSelectedInventoryItem() {
  if (inventorySelection.kind === "weapon") {
    return {
      kind: "weapon",
      id: "melee",
      name: getEquippedWeaponDefinition().name,
      image: getEquippedWeaponDefinition().icon || meleeWeaponImage,
      description: `Equipped melee weapon. ${player.getMeleeDamage()} damage, ${MELEE.reach}px reach.`,
      action: "EQUIPPED",
      disabled: true
    };
  }

  if (inventorySelection.kind === "consumable") {
    const type = CONSUMABLE_TYPES.find(item => item.id === inventorySelection.id);
    if (!type || consumableManager.getCount(type.id) === 0) return null;
    return {
      kind: "consumable",
      id: type.id,
      name: type.name,
      image: type.image,
      description: `Restores ${type.healing} health after ${type.consumeFrames / 60} seconds. Press ${type.key}.`,
      action: consumableManager.activeConsumption ? "IN USE" : "USE ITEM",
      disabled: Boolean(consumableManager.activeConsumption)
    };
  }

  if (inventorySelection.kind === "ability") {
    const ability = getAbilitySlots().find(item => item.id === inventorySelection.id);
    if (!ability) return null;
    const cooldown = ability.config.cooldown / 60;
    return {
      ...ability,
      description: `${ability.config.damage} damage. ${cooldown.toFixed(1)} second cooldown.`,
      action: ability.remaining > 0
        ? `COOLDOWN ${(ability.remaining / 60).toFixed(1)}s`
        : "CAST",
      disabled: ability.remaining > 0
    };
  }
  return null;
}

function ensureInventorySelection() {
  if (inventorySelection.kind === "consumable" &&
    consumableManager.getCount(inventorySelection.id) === 0) {
    inventorySelection = { kind: "weapon", id: "melee" };
  }
}

function containsPoint(bounds, x, y) {
  return x >= bounds.x && x <= bounds.x + bounds.width &&
    y >= bounds.y && y <= bounds.y + bounds.height;
}

function satchelCloseBounds(layout = getSatchelLayout()) {
  const size = 36 * layout.scale;
  return {
    x: layout.shell.x + layout.shell.width - 52 * layout.scale,
    y: layout.shell.y + 14 * layout.scale,
    width: size,
    height: size
  };
}

function satchelActionBounds(layout = getSatchelLayout()) {
  return {
    x: layout.details.x + layout.details.width - 152 * layout.scale,
    y: layout.details.y + layout.details.height - 54 * layout.scale,
    width: 132 * layout.scale,
    height: 38 * layout.scale
  };
}

function satchelInteractiveAt(x, y, layout = getSatchelLayout()) {
  if (containsPoint(satchelCloseBounds(layout), x, y) ||
    containsPoint(weaponSlotBounds(layout), x, y) ||
    inventoryItemAt(x, y) ||
    getAbilitySlots().some((item, index) =>
      containsPoint(abilitySlotBounds(index, layout), x, y))) {
    return true;
  }
  const selected = getSelectedInventoryItem();
  return Boolean(selected && !selected.disabled &&
    containsPoint(satchelActionBounds(layout), x, y));
}

function satchelToggleBounds() {
  const scale = Math.min(width / 960, height / 540);
  return { x: 16 * scale, y: 16 * scale, width: 138 * scale, height: 38 * scale };
}

function drawSatchelPanel(bounds, scale, selected = false) {
  const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.08);
  push();
  rectMode(CORNER);
  stroke(selected
    ? color(255, 222, 138, 180 + pulse * 75)
    : color(147, 111, 54));
  strokeWeight((selected ? 1.6 + pulse * 0.5 : 1) * scale);
  fill(15, 11, 28, 248 * inventoryProgress);
  rect(bounds.x, bounds.y, bounds.width, bounds.height, 8 * scale);
  noFill();
  stroke(205, 166, 87, 100 * inventoryProgress);
  strokeWeight(scale);
  rect(bounds.x + 4 * scale, bounds.y + 4 * scale,
    bounds.width - 8 * scale, bounds.height - 8 * scale, 6 * scale);
  pop();
}

function drawSatchelCorners(bounds, scale) {
  const length = 20 * scale;
  const inset = 8 * scale;
  push();
  stroke(244, 207, 123, 225 * inventoryProgress);
  strokeWeight(2 * scale);
  line(bounds.x + inset, bounds.y + inset, bounds.x + inset + length, bounds.y + inset);
  line(bounds.x + inset, bounds.y + inset, bounds.x + inset, bounds.y + inset + length);
  line(bounds.x + bounds.width - inset, bounds.y + inset,
    bounds.x + bounds.width - inset - length, bounds.y + inset);
  line(bounds.x + bounds.width - inset, bounds.y + inset,
    bounds.x + bounds.width - inset, bounds.y + inset + length);
  line(bounds.x + inset, bounds.y + bounds.height - inset,
    bounds.x + inset + length, bounds.y + bounds.height - inset);
  line(bounds.x + inset, bounds.y + bounds.height - inset,
    bounds.x + inset, bounds.y + bounds.height - inset - length);
  line(bounds.x + bounds.width - inset, bounds.y + bounds.height - inset,
    bounds.x + bounds.width - inset - length, bounds.y + bounds.height - inset);
  line(bounds.x + bounds.width - inset, bounds.y + bounds.height - inset,
    bounds.x + bounds.width - inset, bounds.y + bounds.height - inset - length);
  pop();
}

function drawSatchelParticles(layout) {
  const { shell, scale } = layout;
  push();
  noStroke();
  for (let i = 0; i < 16; i++) {
    const t = ((frameCount * 0.18 + i * 31) % 400) / 400;
    const side = i % 4;
    let x = shell.x;
    let y = shell.y;
    if (side === 0) { x += (24 + t * 872) * scale; y += 14 * scale; }
    else if (side === 1) { x += 906 * scale; y += (24 + t * 452) * scale; }
    else if (side === 2) { x += (24 + t * 872) * scale; y += 486 * scale; }
    else { x += 14 * scale; y += (24 + t * 452) * scale; }
    fill(235, 203, 125, (65 + 45 * Math.sin(frameCount * 0.04 + i)) * inventoryProgress);
    circle(x, y, (1.5 + (i % 3)) * scale);
  }
  pop();
}

function drawContainedImage(img, x, y, maxWidth, maxHeight) {
  if (!img || !img.width || !img.height) return;
  const imageScale = Math.min(maxWidth / img.width, maxHeight / img.height);
  push();
  imageMode(CENTER);
  image(img, x + maxWidth / 2, y + maxHeight / 2,
    img.width * imageScale, img.height * imageScale);
  pop();
}

function drawSatchelHeader(layout) {
  const { shell, scale } = layout;
  push();
  noStroke();
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  textSize(23 * scale);
  fill(248, 222, 161, 255 * inventoryProgress);
  text("THE ARCANE SATCHEL", shell.x + 28 * scale, shell.y + 38 * scale);
  textStyle(NORMAL);
  textSize(10 * scale);
  fill(183, 162, 124, 230 * inventoryProgress);
  text("INVENTORY", shell.x + 30 * scale, shell.y + 59 * scale);

  const close = satchelCloseBounds(layout);
  const hovered = containsPoint(close, mouseX, mouseY);
  rectMode(CORNER);
  stroke(hovered ? color(255, 220, 135) : color(158, 120, 62));
  strokeWeight(scale);
  fill(hovered ? color(79, 45, 59, 250 * inventoryProgress) :
    color(35, 25, 43, 250 * inventoryProgress));
  rect(close.x, close.y, close.width, close.height, 6 * scale);
  noStroke();
  fill(255, 227, 177, 255 * inventoryProgress);
  textAlign(CENTER, CENTER);
  textSize(18 * scale);
  text("X", close.x + close.width / 2, close.y + close.height / 2);
  pop();
}

function drawSatchelConsumables(layout) {
  const { consumables: panel, scale } = layout;
  drawSatchelPanel(panel, scale);
  noStroke();
  fill(229, 198, 126, 255 * inventoryProgress);
  textAlign(LEFT, CENTER);
  textSize(10 * scale);
  text("KEYBINDS", panel.x + 14 * scale, panel.y + 16 * scale);
  fill(197, 184, 159, 255 * inventoryProgress);
  textSize(9 * scale);
  text("I / ESC Close  |  Arrows Move", panel.x + 14 * scale, panel.y + 31 * scale);
  text("2 Projectile  |  3 Wall  |  4-6 Consumables",
    panel.x + 14 * scale, panel.y + 44 * scale);
  fill(229, 198, 126, 255 * inventoryProgress);
  textSize(10 * scale);
  text("CONSUMABLES", panel.x + 14 * scale, panel.y + 60 * scale);

  const items = getInventoryConsumables();
  if (items.length === 0) {
    fill(152, 143, 163, 230 * inventoryProgress);
    textAlign(CENTER, CENTER);
    textSize(12 * scale);
    text("Your satchel is empty", panel.x + panel.width / 2,
      panel.y + panel.height / 2 + 24 * scale);
    return;
  }

  items.forEach((type, index) => {
    const slot = inventoryItemBounds(index, layout);
    const selected = inventorySelection.kind === "consumable" &&
      inventorySelection.id === type.id;
    const hovered = containsPoint(slot, mouseX, mouseY);
    drawSatchelPanel(slot, scale, selected || hovered);
    drawContainedImage(type.image, slot.x + 31 * scale, slot.y + 9 * scale,
      60 * scale, 60 * scale);
    noStroke();
    fill(240, 231, 211, 255 * inventoryProgress);
    textAlign(CENTER, CENTER);
    textSize(11 * scale);
    text(type.name, slot.x + slot.width / 2, slot.y + 96 * scale);

    const badgeWidth = 56 * scale;
    const badgeX = slot.x + (slot.width - badgeWidth) / 2;
    const badgeY = slot.y + 120 * scale;
    noStroke();
    fill(83, 60, 33, 240 * inventoryProgress);
    rect(badgeX, badgeY, badgeWidth, 22 * scale, 7 * scale);
    fill(255, 224, 153, 255 * inventoryProgress);
    textSize(11 * scale);
    text(`x ${consumableManager.getCount(type.id)}`,
      slot.x + slot.width / 2, badgeY + 11 * scale);
  });
}

function weaponSlotBounds(layout) {
  const panel = layout.weapons;
  const scale = layout.scale;
  return {
    x: panel.x + 12 * scale,
    y: panel.y + 48 * scale,
    width: panel.width - 24 * scale,
    height: 178 * scale
  };
}

function abilitySlotBounds(index, layout) {
  const panel = layout.abilities;
  const scale = layout.scale;
  return {
    x: panel.x + 12 * scale,
    y: panel.y + (48 + index * 92) * scale,
    width: panel.width - 24 * scale,
    height: 82 * scale
  };
}

function drawSatchelWeapons(layout) {
  const { weapons: panel, scale } = layout;
  drawSatchelPanel(panel, scale);
  noStroke();
  fill(229, 198, 126, 255 * inventoryProgress);
  textAlign(LEFT, CENTER);
  textSize(13 * scale);
  text("WEAPONS", panel.x + 14 * scale, panel.y + 24 * scale);

  const slot = weaponSlotBounds(layout);
  drawSatchelPanel(slot, scale, true);
  const equippedWeapon = getEquippedWeaponDefinition();
  drawContainedImage(equippedWeapon.icon || meleeWeaponImage, slot.x + 37 * scale, slot.y + 10 * scale,
    78 * scale, 95 * scale);
  noStroke();
  fill(244, 231, 204, 255 * inventoryProgress);
  textAlign(CENTER, CENTER);
  textSize(12 * scale);
  text(equippedWeapon.name, slot.x + slot.width / 2, slot.y + 119 * scale);

  const badgeWidth = 86 * scale;
  noStroke();
  fill(105, 78, 35, 245 * inventoryProgress);
  rect(slot.x + (slot.width - badgeWidth) / 2, slot.y + 144 * scale,
    badgeWidth, 22 * scale, 7 * scale);
  fill(255, 226, 151, 255 * inventoryProgress);
  textSize(9 * scale);
  text("EQUIPPED", slot.x + slot.width / 2, slot.y + 155 * scale);
}

function drawSatchelAbilities(layout) {
  const { abilities: panel, scale } = layout;
  drawSatchelPanel(panel, scale);
  noStroke();
  fill(229, 198, 126, 255 * inventoryProgress);
  textAlign(LEFT, CENTER);
  textSize(13 * scale);
  text("ABILITIES", panel.x + 14 * scale, panel.y + 24 * scale);

  getAbilitySlots().forEach((ability, index) => {
    const slot = abilitySlotBounds(index, layout);
    const selected = inventorySelection.kind === "ability" &&
      inventorySelection.id === ability.id;
    const hovered = containsPoint(slot, mouseX, mouseY);
    drawSatchelPanel(slot, scale, selected || hovered);
    const iconX = slot.x + 8 * scale;
    const iconY = slot.y + 8 * scale;
    drawContainedImage(ability.image, iconX, iconY, 48 * scale, 48 * scale);
    drawCooldownCircle(iconX + 24 * scale, iconY + 24 * scale,
      27 * scale, ability.remaining, ability.config.cooldown);

    fill(240, 231, 211, 255 * inventoryProgress);
    textAlign(LEFT, CENTER);
    textSize(11 * scale);
    text(ability.name, slot.x + 64 * scale, slot.y + 28 * scale);
    fill(197, 178, 142, 255 * inventoryProgress);
    textSize(9 * scale);
    text(`KEY ${ability.key}`, slot.x + 64 * scale, slot.y + 53 * scale);
  });
}

function drawSatchelDetails(layout) {
  const { details, scale } = layout;
  drawSatchelPanel(details, scale);
  noStroke();
  ensureInventorySelection();
  const selected = getSelectedInventoryItem();
  if (!selected) return;

  fill(255, 224, 158, 255 * inventoryProgress);
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  textSize(17 * scale);
  drawContainedImage(selected.image, details.x + 18 * scale, details.y + 36 * scale,
    54 * scale, 54 * scale);
  text(selected.name.toUpperCase(), details.x + 88 * scale, details.y + 34 * scale);
  textStyle(NORMAL);
  fill(204, 194, 177, 255 * inventoryProgress);
  textSize(11 * scale);
  text(selected.description, details.x + 88 * scale, details.y + 66 * scale);

  const action = satchelActionBounds(layout);
  const hovered = containsPoint(action, mouseX, mouseY);
  const active = !selected.disabled;
  rectMode(CORNER);
  stroke(active && hovered ? color(255, 232, 161) : color(167, 127, 62));
  strokeWeight(scale);
  fill(active
    ? (hovered ? color(111, 76, 35, 255 * inventoryProgress) : color(76, 52, 31, 255 * inventoryProgress))
    : color(38, 34, 41, 230 * inventoryProgress));
  rect(action.x, action.y, action.width, action.height, 7 * scale);
  noStroke();
  fill(active ? color(255, 225, 160, 255 * inventoryProgress) :
    color(148, 139, 128, 220 * inventoryProgress));
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(10 * scale);
  text(selected.action, action.x + action.width / 2, action.y + action.height / 2);
  textStyle(NORMAL);
}

function drawArcaneSatchel() {
  const layout = getSatchelLayout();
  const { shell, scale } = layout;
  push();
  rectMode(CORNER);
  noStroke();
  fill(4, 3, 12, 190 * inventoryProgress);
  rect(0, 0, width, height);

  rectMode(CORNER);
  stroke(133, 95, 43, 245 * inventoryProgress);
  strokeWeight(2 * scale);
  fill(10, 8, 21, 250 * inventoryProgress);
  rect(shell.x, shell.y, shell.width, shell.height, 12 * scale);
  noFill();
  stroke(224, 185, 103, 140 * inventoryProgress);
  strokeWeight(scale);
  rect(shell.x + 5 * scale, shell.y + 5 * scale,
    shell.width - 10 * scale, shell.height - 10 * scale, 9 * scale);
  drawSatchelCorners(shell, scale);
  drawSatchelParticles(layout);
  drawSatchelHeader(layout);
  drawSatchelWeapons(layout);
  drawSatchelConsumables(layout);
  drawSatchelAbilities(layout);
  drawSatchelDetails(layout);
  ensureInventorySelection();
  cursor(satchelInteractiveAt(mouseX, mouseY, layout) ? HAND : ARROW);
  pop();
}

function updateInventoryAnimation() {
  const target = inventoryOpen ? 1 : 0;
  inventoryProgress += (target - inventoryProgress) * 0.22;
  if (Math.abs(target - inventoryProgress) < 0.005) inventoryProgress = target;
}

function drawSatchelToggleButton() {
  const bounds = satchelToggleBounds();
  const scale = Math.min(width / 960, height / 540);
  const hovered = containsPoint(bounds, mouseX, mouseY);
  push();
  rectMode(CORNER);
  stroke(hovered ? color(255, 223, 139) : color(171, 130, 63));
  strokeWeight(scale);
  fill(hovered ? color(72, 48, 37, 245) : color(21, 15, 33, 225));
  rect(bounds.x, bounds.y, bounds.width, bounds.height, 7 * scale);
  noStroke();
  fill(248, 221, 165);
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  textSize(11 * scale);
  text("SATCHEL  [I]", bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2);
  cursor(hovered ? HAND : ARROW);
  pop();
}

function useSelectedInventoryItem() {
  const selected = getSelectedInventoryItem();
  if (!selected || selected.disabled) return false;

  if (selected.kind === "consumable") {
    if (!consumableManager.startConsuming(selected.id)) return false;
  } else if (selected.id === "projectile") {
    spellManager.castProjectile(player, ELEMENTS[selectedCharacter].projectile);
  } else if (selected.id === "wall") {
    spellManager.castWall(player, ELEMENTS[selectedCharacter].wall,
      dungeon.getFilledSquares());
  } else {
    return false;
  }
  inventoryOpen = false;
  return true;
}

function handleSatchelMousePressed(x, y) {
  const layout = getSatchelLayout();
  if (containsPoint(satchelCloseBounds(layout), x, y)) {
    inventoryOpen = false;
    return;
  }
  if (containsPoint(satchelActionBounds(layout), x, y)) {
    useSelectedInventoryItem();
    return;
  }

  const weapon = weaponSlotBounds(layout);
  if (containsPoint(weapon, x, y)) {
    inventorySelection = { kind: "weapon", id: "melee" };
    return;
  }
  const consumable = inventoryItemAt(x, y);
  if (consumable) {
    inventorySelection = { kind: "consumable", id: consumable.id };
    return;
  }
  const ability = getAbilitySlots().find((item, index) =>
    containsPoint(abilitySlotBounds(index, layout), x, y));
  if (ability) {
    inventorySelection = { kind: "ability", id: ability.id };
    return;
  }
  if (!containsPoint(layout.shell, x, y)) inventoryOpen = false;
}

function drawConsumablePickups() {
  for (const pickup of consumableManager.pickups) {
    drawContainedImage(pickup.type.image, pickup.x + 5, pickup.y + 5, 40, 40);
  }
}

function drawConsumptionProgress() {
  const consumption = consumableManager.activeConsumption;
  if (!consumption) return;

  const radius = 32;
  const centerX = constrain(player.getXPos() + 25, radius + 2, 1000 - radius - 2);
  const centerY = constrain(player.getYPos() + 25, radius + 2, 600 - radius - 2);
  const progress = constrain(
    1 - consumption.remaining / consumption.total, 0, 1
  );
  const iconY = Math.max(2, centerY - 66);

  push();
  noFill();
  stroke(12, 9, 20, 220);
  strokeWeight(7);
  circle(centerX, centerY, radius * 2);
  stroke(130, 94, 44, 230);
  strokeWeight(4);
  arc(centerX, centerY, radius * 2, radius * 2, -HALF_PI,
    -HALF_PI + TWO_PI * progress);
  stroke(255, 216, 126);
  strokeWeight(2);
  strokeCap(ROUND);
  arc(centerX, centerY, radius * 2, radius * 2, -HALF_PI,
    -HALF_PI + TWO_PI * progress);
  pop();

  drawContainedImage(consumption.type.image, centerX - 9, iconY, 18, 18);
  push();
  noStroke();
  fill(255, 225, 160);
  textAlign(CENTER, CENTER);
  textSize(10);
  text(`${(consumption.remaining / 60).toFixed(1)}s`, centerX,
    Math.max(20, centerY - 40));
  pop();
}

function handlePlayerDeath() {
  const carriedGold = player.getGold();
  if (carriedGold > 0) player.spendGold(carriedGold);
  enemyManager.clearGoldDrops();
  inventoryOpen = false;
  inventoryProgress = 0;
  scene_num = 3;
}

function level1() {
  clear();
  background(0);
  if (not_generated){
    startLevel(levelNum);
    not_generated = false;
  }
  updateInventoryAnimation();
  push();
  scale(width / 1000, height / 600);
  dungeon.drawDungeon();
  drawConsumablePickups();
  if (player.isDead()) {
    pop();
    handlePlayerDeath();
    return;
  }

  if (inventoryProgress > 0) {
    player.draw();
    enemyManager.draw();
    spellManager.draw();
    pop();
    drawArcaneSatchel();
    drawGoldCounter();
    return;
  }

  const previousPlayerPosition = {
    x: player.getXPos(),
    y: player.getYPos()
  };
  const previousRoomMap = dungeon.map;
  movePlayer();
  consumableManager.collectNearby(player);
  consumableManager.update(player);
  drawConsumptionProgress();
  const dungeonWalls = dungeon.getFilledSquares();
  const spellWalls = spellManager.getBlockingTiles();
  enemyManager.update(dungeonWalls, player, deltaTime, spellWalls);
  spellManager.update(dungeon.getCollisionIndex(), enemyManager.enemies);
  enemyManager.removeDead();
  if (dungeon.map === previousRoomMap) {
    enemyManager.collectGoldNearby(player, previousPlayerPosition);
  }
  enemyManager.draw();
  spellManager.draw();
  pop();
  drawAbilityHud();
  drawSatchelToggleButton();
  drawGoldCounter();
}

function deathButtonBounds(index) {
  const gap = 20;
  const totalWidth = DEATH_BUTTON_WIDTH * 2 + gap;
  const firstX = width / 2 - totalWidth / 2;
  return {
    x: firstX + index * (DEATH_BUTTON_WIDTH + gap),
    y: height - 160,
    width: DEATH_BUTTON_WIDTH,
    height: DEATH_BUTTON_HEIGHT
  };
}

// Works out where the room sits. The door is a gap in the top wall.
function getRoom() {
  const R = CONFIG.room;
  const outerX = Math.floor((width - R.w) / 2);
  const outerY = Math.floor((height - R.h) / 2);
  return {
    x: firstX + index * (DEATH_BUTTON_WIDTH + gap),
    y: height - 160,
    width: DEATH_BUTTON_WIDTH,
    height: DEATH_BUTTON_HEIGHT
  };
}

function deathButtonHovered(index) {
  const button = deathButtonBounds(index);
  return mouseX >= button.x &&
    mouseX <= button.x + button.width &&
    mouseY >= button.y &&
    mouseY <= button.y + button.height;
}

function drawDeathButton(index, label) {
  const button = deathButtonBounds(index);
  const hovered = deathButtonHovered(index);

  const buttonImage = index === 0 ? restartButton : mainMenuButton;
  if (buttonImage) {
    image(buttonImage, button.x, button.y, button.width, button.height);
    return;
  }

  rectMode(CORNER);
  noStroke();
  fill(hovered ? 150 : 110, hovered ? 110 : 70, hovered ? 240 : 200);
  rect(button.x, button.y, button.width, button.height, 12);
  stroke(255);
  strokeWeight(3);
  noFill();
  rect(button.x, button.y, button.width, button.height, 12);
  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(28);
  text(label, button.x + button.width / 2, button.y + button.height / 2);
}

function drawDeathScreen() {
  if (deathScreen) {
    image(deathScreen, 0, 0, width, height);
  } else {
    background(20, 16, 40);
  }

  cursor(deathButtonHovered(0) || deathButtonHovered(1) ? HAND : ARROW);
  drawDeathButton(0, "Restart");
  drawDeathButton(1, "Main Menu");
  drawGoldCounter();
}

function createPlayer() {
  const P = CONFIG.player;
  const r = getRoom();
  player = {
    x: r.innerX + r.innerW / 2 - P.size / 2,
    y: r.innerY + r.innerH / 2 - P.size / 2,
    w: P.size,
    h: P.size,
    moving: false,
    facing: 1, 
    lastAxis: "x", 
    look: "side",
    animFrame: 0,
    animTimer: 0,
  };
}

function isBlocked(x, y, w, h) {
  const r = getRoom();

  // Fully inside the floor
  if (x >= r.innerX && y >= r.innerY &&
    x + w <= r.innerX + r.innerW && y + h <= r.innerY + r.innerH) return false;

  if (x >= r.doorX && x + w <= r.doorX + r.doorW &&
    y >= r.outerY && y + h <= r.innerY + r.innerH) return false;

  return true;
}

function updatePlayer(dt) {
  const P = CONFIG.player;

  let dx = 0;
  let dy = 0;
  if (keyIsDown(LEFT_ARROW)) dx -= 1;
  if (keyIsDown(RIGHT_ARROW)) dx += 1;
  if (keyIsDown(UP_ARROW)) dy -= 1;
  if (keyIsDown(DOWN_ARROW)) dy += 1;

  // No diagonal movement: if a horizontal key and a vertical key are both
  // held, only the one pressed most recently counts.
  if (dx !== 0 && dy !== 0) {
    if (player.lastAxis === "x") dy = 0;
    else dx = 0;
  }

  player.moving = dx !== 0 || dy !== 0;

  // Face the way we're walking. "facing" (left/right) drives the sprite flip and
  // only changes on horizontal moves; "look" also tracks up/down for the nose.
  if (dx < 0) { player.facing = -1; player.look = "side"; }
  else if (dx > 0) { player.facing = 1; player.look = "side"; }
  else if (dy < 0) player.look = "up";
  else if (dy > 0) player.look = "down";

  if (player.moving) {
    // Only one of dx / dy is non-zero at this point
    dx = dx * P.speed * dt;
    dy = dy * P.speed * dt;

    // Move one axis at a time so the wizard can slide along walls later
    if (!isBlocked(player.x + dx, player.y, player.w, player.h)) player.x += dx;
    if (!isBlocked(player.x, player.y + dy, player.w, player.h)) player.y += dy;

    // Keep the wizard on the canvas for now
    player.x = constrain(player.x, 0, width - player.w);
    player.y = constrain(player.y, 0, height - player.h);

    // Flip between the two animation frames while walking
    player.animTimer += dt;
    if (player.animTimer >= P.frameTime) {
      player.animTimer -= P.frameTime;
      player.animFrame = 1 - player.animFrame;
    }
  } else {
    background(20, 16, 40);
  }

  cursor(deathButtonHovered(0) || deathButtonHovered(1) ? HAND : ARROW);
  drawDeathButton(0, "Restart");
  drawDeathButton(1, "Main Menu");
}

function restartGame() {
  player.resetHealth();
  player.setPosition(500, 300);
  player.current_image = 0;
  player.count = 7;
  player.swingTimer = 0;
  inventoryOpen = false;
  inventoryProgress = 0;
  shopOpen = false;
  levelNum = 1;          // dying sends you back to the first dungeon level
  scene_num = SAFE_TOWN_SCENE;
  saveCurrentGame();   // save point: back in town after dying
}

function returnToMainMenu() {
  player.resetHealth();
  consumableManager.clearInventory();
  inventoryOpen = false;
  inventoryProgress = 0;
  shopOpen = false;
  levelNum = 1;
  not_generated = true;
  selectedCharacter = 0;
  scene_num = 0;
  refreshSavedGameSummary();
}

function keyPressed(event) {
  if (scene_num === 2 && keyCode === 114) {
    if (event && event.repeat) return false;
    PERFORMANCE_METRICS.enabled = !PERFORMANCE_METRICS.enabled;
    PERFORMANCE_METRICS.sampleStart = performance.now();
    PERFORMANCE_METRICS.frames = 0;
    PERFORMANCE_METRICS.frameTimeTotal = 0;
    PERFORMANCE_METRICS.collisionChecks = 0;
    PERFORMANCE_METRICS.pathCalculations = 0;
    PERFORMANCE_METRICS.pathfindingMs = 0;
    PERFORMANCE_METRICS.pathfindingMsPerSecond = 0;
    PERFORMANCE_METRICS.enemyAiMs = 0;
    return false;
  }

  if (scene_num === CHARACTER_SELECT_SCENE && keyCode === ESCAPE) {
    scene_num = 0;           // back to the main menu without touching the save
    return;
  }

  if (scene_num === SAFE_TOWN_SCENE) {
    const pressedKey = typeof key === "string" ? key.toLowerCase() : "";
    if (shopOpen) {
      if (event && event.repeat) return;
      if (keyCode === ESCAPE || pressedKey === "escape") {
        shopOpen = false;
        shopMessage = "May your blade strike true.";
      } else if (/^[1-3]$/.test(pressedKey)) {
        activateShopSlot(Number(pressedKey) - 1);
      }
    } else if (pressedKey === "h") {
      player.setPosition(SHOPKEEPER.x - 100, SHOPKEEPER.y);
    } else if (pressedKey === "e") {
      interactInSafeTown();
    }
    return;
  }
  if (scene_num !== 2) return;

  const pressedKey = typeof key === "string" ? key.toLowerCase() : "";
  if (pressedKey === "i") {
    if (player.isDead()) return;
    inventoryOpen = !inventoryOpen;
    if (inventoryOpen) ensureInventorySelection();
    return;
  }
  if (keyCode === ESCAPE) {
    inventoryOpen = false;
    return;
  }

  if (inventoryOpen || inventoryProgress > 0) {
    if (!player.isDead()) {
      const selectedConsumable = CONSUMABLE_TYPES.find(type => type.key === key);
      if (selectedConsumable &&
        consumableManager.startConsuming(selectedConsumable.id)) {
        inventorySelection = { kind: "consumable", id: selectedConsumable.id };
        inventoryOpen = false;
      }
    }
    return;
  }
  if (player.isDead()) return;

  // Spells depend on the chosen element (Fire / Ice / Earth).
  const consumable = CONSUMABLE_TYPES.find(type => type.key === key);
  if (consumable) {
    consumableManager.startConsuming(consumable.id);
    return;
  }
  const element = ELEMENTS[selectedCharacter];
  if (key === MELEE_KEY) {
    player.startSwing();
  } else if (key === PROJECTILE_KEY) {
    spellManager.castProjectile(player, element.projectile);
  } else if (key === WALL_KEY) {
    spellManager.castWall(player, element.wall, dungeon.getFilledSquares());
  }
}

function mousePressed() {
  if (scene_num === OVERWORLD_SCENE) {
    levelNum = 1;
    saveCurrentGame();       // game finished: the next Continue starts a fresh run from level 1
    returnToMainMenu();      // placeholder: click anywhere to leave the overworld
    return;
  }
  if (scene_num === 0) {
    if (savedGameSummary && containsPoint(continueButtonBounds(), mouseX, mouseY)) {
      continueSavedGame();
      return;
    }
    pressMainMenuPlayButton();
    return;
  }

  if (scene_num === 3) {
    if (deathButtonHovered(0)) restartGame();
    else if (deathButtonHovered(1)) returnToMainMenu();
    return;
  }

  if (scene_num === CHARACTER_SELECT_SCENE) {
    for (let i = 0; i < 3; i++) {
      if (characterCardHovered(i)) {
        selectedCharacter = i;
        return;
      }
    }
    if (characterSelectButtonHovered()) {
      if (savedGameSummary) resetProgressForNewGame();   // New Game replaces the old save
      startGame();
    }
    return;
  }

  if (scene_num === SAFE_TOWN_SCENE && shopOpen) {
    const shopX = mouseX * 1000 / width;
    const shopY = mouseY * 600 / height;
    const close = shopCloseButtonBounds();
    if (shopX >= close.x && shopX <= close.x + close.width &&
        shopY >= close.y && shopY <= close.y + close.height) {
      shopOpen = false;
      shopMessage = "May your blade strike true.";
      return;
    }
    for (let index = 0; index < shopSlotCount(); index++) {
      const button = shopPurchaseButtonBounds(index);
      if (shopX >= button.x && shopX <= button.x + button.width &&
          shopY >= button.y && shopY <= button.y + button.height) {
        activateShopSlot(index);
        return;
      }
    }
    return;
  }

  if (scene_num === 2) {
    if (inventoryOpen) {
      handleSatchelMousePressed(mouseX, mouseY);
      return;
    }
    if (inventoryProgress > 0 || player.isDead()) return;
    if (containsPoint(satchelToggleBounds(), mouseX, mouseY)) {
      inventoryOpen = true;
      ensureInventorySelection();
    }
  }
}