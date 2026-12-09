// ============================================================
// barry.js  -  the boss of MageQuest
// ============================================================
// Barry stands in the middle of the boss room, turns to face the player
// and greets them when they walk in. He has no movement AI yet:
// add it by overriding update() below (the base Enemy class is in enemy.js).
//
// Load order in index.html: enemy.js, then barry.js.
// ============================================================
const BARRY_SPEECH_START = "Your MageQuest";
const BARRY_SPEECH_TM = "TM";               // drawn small and raised, like a real trademark
const BARRY_SPEECH_END = " ends here...";
const BARRY_SPEECH_FRAMES = 300;            // ~5 seconds at 60 fps
const BARRY_SPEECH_FADE_FRAMES = 40;        // fades out over the last bit

class Barry extends Enemy {
  // Call once in setup(), next to Jerry.loadAssets() and Spider.loadAssets().
  static loadAssets() {
    Barry.images = {
      right: loadImage("assets/enemies/Barry_Right.png"),
      left: loadImage("assets/enemies/Barry_Left.png"),
      up: loadImage("assets/enemies/Barry_Up.png"),
    };
  }

  constructor(x, y) {
    const imgs = Barry.images || {};
    super([imgs.right, imgs.left, imgs.up], x, y, {
      size: 100,           // bigger than the normal 50px enemies
      speed: 0,            // no movement until the AI exists
      damage: 20,          // touching him hurts
      health: 300,
      hitboxInset: 12,
      deathFrames: 60,
    });
    this.facing = "left";            // "left" | "right" | "up" (the images Barry has)
    this.speechTimer = BARRY_SPEECH_FRAMES;
  }

  // ---------- behaviour (replace this with the AI later) ----------
  update(walls, player) {
    this.faceTowards(player);
    if (this.speechTimer > 0) {
      this.speechTimer -= 1;
    }
  }

  // look at the player: up if they are mostly above him, otherwise left or right
  faceTowards(player) {
    const dx = player.getXPos() + 25 - (this.x + this.size / 2);
    const dy = player.getYPos() + 25 - (this.y + this.size / 2);
    if (dy < 0 && Math.abs(dy) > Math.abs(dx)) {
      this.facing = "up";
    } else {
      this.facing = dx < 0 ? "left" : "right";
    }
  }

  currentImage() {
    const imgs = Barry.images || {};
    return imgs[this.facing];
  }

  // 1 while he is talking, fading to 0 at the end, 0 once finished
  getSpeechAlpha() {
    if (this.speechTimer <= 0) return 0;
    return Math.min(1, this.speechTimer / BARRY_SPEECH_FADE_FRAMES);
  }

  // ---------- drawing ----------
  draw() {
    const img = this.currentImage();
    if (img && img.width > 0) {
      image(img, this.x, this.y, this.size, this.size);
    } else {
      // placeholder box so the boss is visible even if the art is missing
      push();
      noStroke();
      fill(140, 30, 30);
      rect(this.x, this.y, this.size, this.size);
      pop();
    }
    if (!this.isDead()) {
      this.drawSpeech();
    }
  }

  // "Your MageQuest(TM) ends here..." in a bubble above his head
  drawSpeech() {
    const alpha = this.getSpeechAlpha();
    if (alpha <= 0) return;

    push();
    textAlign(LEFT, CENTER);
    textStyle(BOLD);
    textSize(20);
    const startW = textWidth(BARRY_SPEECH_START);
    const endW = textWidth(BARRY_SPEECH_END);
    textSize(10);
    const tmW = textWidth(BARRY_SPEECH_TM);

    const padding = 14;
    const boxW = startW + tmW + endW + padding * 2;
    const boxH = 38;
    const boxX = constrain(this.x + this.size / 2 - boxW / 2, 4, 1000 - boxW - 4);
    const boxY = this.y - boxH - 8;
    const textY = boxY + boxH / 2;

    rectMode(CORNER);
    stroke(255, 220, 120, 255 * alpha);
    strokeWeight(2);
    fill(20, 16, 40, 235 * alpha);
    rect(boxX, boxY, boxW, boxH, 8);

    noStroke();
    fill(255, 255, 255, 255 * alpha);
    let cursorX = boxX + padding;
    textSize(20);
    text(BARRY_SPEECH_START, cursorX, textY);
    cursorX += startW;
    textSize(10);
    text(BARRY_SPEECH_TM, cursorX, textY - 9);   // small and raised
    cursorX += tmW;
    textSize(20);
    text(BARRY_SPEECH_END, cursorX, textY);
    pop();
  }
}
