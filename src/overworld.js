// ============================================================
// overworld.js  -  the overworld is the safe town (shops + the dungeon gate)
// ============================================================
// Walking through the purple door that appears after Barry is defeated
// (see updateRoomLock() in sketch.js) calls startLevel(OVERWORLD_LEVEL),
// which ends up here. We drop the player back in the safe town, and the
// next trip through the dungeon gate starts again from the first level.
// ============================================================
function startOverworld() {
  levelNum = 1;                 // the next run through the gate starts from the beginning
  shopOpen = false;
  inventoryOpen = false;
  inventoryProgress = 0;
  player.setPosition(500, 300);
  player.swingTimer = 0;
  scene_num = SAFE_TOWN_SCENE;
  cursor(ARROW);
}