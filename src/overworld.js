// ============================================================
// overworld.js  -  PLACEHOLDER for the overworld
// ============================================================
// The player arrives here by walking through the door that appears
// after Barry is defeated (see startLevel() in sketch.js).
// For now it is just a green screen; replace drawOverworld() with the real thing.
// ============================================================
const OVERWORLD_SCENE = 6;   // scene_num value used by draw() in sketch.js (5 is the safe town)

function startOverworld() {
  scene_num = OVERWORLD_SCENE;
  inventoryOpen = false;
  inventoryProgress = 0;
  cursor(ARROW);
}

function drawOverworld() {
  background(60, 130, 70);
  push();
  noStroke();
  textAlign(CENTER, CENTER);
  fill(255);
  textSize(56);
  text("OVERWORLD", width / 2, height / 2 - 40);
  textSize(22);
  text("Placeholder - the overworld will go here", width / 2, height / 2 + 20);
  textSize(16);
  text("Click anywhere to return to the main menu", width / 2, height / 2 + 60);
  pop();
}