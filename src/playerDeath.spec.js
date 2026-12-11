describe("Player health", function () {
  function makePlayer() {
    return new Player(
      "left0", "left1", "left2",
      "right0", "right1", "right2",
      "down", "up",
      100, 120
    );
  }

  it("starts at full health and draws a proportional health bar", function () {
    const player = makePlayer();
    player.takeDamage(50);
    spyOn(window, "image");
    spyOn(window, "noStroke");
    spyOn(window, "fill");
    spyOn(window, "rect");

    player.draw();

    expect(player.getHealthRatio()).toBe(0.5);
    expect(window.rect).toHaveBeenCalledWith(105, 92, 40, 5);
    expect(window.rect).toHaveBeenCalledWith(105, 92, 20, 5);
  });

  it("reduces health by damage without going below zero", function () {
    const player = makePlayer();

    expect(player.takeDamage(35)).toBe(35);
    expect(player.health).toBe(65);
    expect(player.getHealthRatio()).toBeCloseTo(0.65);

    expect(player.takeDamage(100)).toBe(65);
    expect(player.health).toBe(0);
    expect(player.isDead()).toBeTrue();
  });

  it("rejects invalid damage and leaves health unchanged", function () {
    const player = makePlayer();
    spyOn(console, "error");

    expect(player.takeDamage(-1)).toBe(0);
    expect(player.takeDamage(Infinity)).toBe(0);
    expect(player.health).toBe(100);
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it("resets health after death", function () {
    const player = makePlayer();
    player.takeDamage(100);

    player.resetHealth();

    expect(player.health).toBe(100);
    expect(player.isDead()).toBeFalse();
  });

  it("uses a smaller collision hitbox than the player sprite", function () {
    const player = makePlayer();
    player.setPosition(100, 100);
    const wall = new Rectangle(150, 100, 50, 50);

    // The 50px sprite would be blocked at x = 100 (its edge already touches the wall).
    // The hitbox is inset by HITBOX_INSET on each side, so the player can walk further in.
    for (let frame = 0; frame < 10; frame++) {
      player.moveRight([wall]);
    }

    // stops flush against the wall: hitbox right edge (x + 50 - inset) meets wall left edge (150)
    const expectedX = 150 - 50 + HITBOX_INSET;
    expect(player.getXPos()).toBe(expectedX);
    expect(player.getXPos()).toBeGreaterThan(100);

    player.moveRight([wall]);
    expect(player.getXPos()).toBe(expectedX);
  });

  it("stops flush against walls from every direction and at the screen edge", function () {
    const wall = new Rectangle(300, 300, 50, 50);
    const walk = (startX, startY, move) => {
      const p = makePlayer();
      p.setPosition(startX, startY);
      for (let frame = 0; frame < 200; frame++) p[move]([wall]);
      return p;
    };

    expect(walk(100, 300, "moveRight").getXPos()).toBe(300 - 50 + HITBOX_INSET);
    expect(walk(500, 300, "moveLeft").getXPos()).toBe(350 - HITBOX_INSET);
    expect(walk(300, 100, "moveDown").getYPos()).toBe(300 - 50 + HITBOX_INSET);
    expect(walk(300, 500, "moveUp").getYPos()).toBe(350 - HITBOX_INSET);

    // a wall that only overlaps part of the player's side still blocks it
    expect(walk(335, 100, "moveDown").getYPos()).toBe(300 - 50 + HITBOX_INSET);

    const edge = makePlayer();
    edge.setPosition(10, 10);
    for (let frame = 0; frame < 50; frame++) {
      edge.moveLeft([]);
      edge.moveUp([]);
    }
    expect(edge.getXPos()).toBe(0);
    expect(edge.getYPos()).toBe(0);
  });

  it("faces the pressed direction even when a wall blocks the move", function () {
    const player = makePlayer();
    player.setPosition(100, 100);
    const wall = new Rectangle(100, 100 + HITBOX_INSET - 50, 50, 50);

    player.moveUp([wall]);

    expect(player.getYPos()).toBe(100);
    expect(player.getFacing()).toEqual([0, -1]);
  });
});

describe("Death screen buttons", function () {
  let testPlayer;

  beforeEach(function () {
    width = 1000;
    height = 600;
    testPlayer = {
      health: 0,
      x: 10,
      y: 20,
      current_image: 4,
      count: 2,
      gold: 0,
      goldFeedback: null,
      getGold: () => 0,
      updateGoldFeedback: jasmine.createSpy("updateGoldFeedback"),
      update: function () {},
      draw: function () {},
      moveUp: function () {},
      moveDown: function () {},
      moveLeft: function () {},
      moveRight: function () {},
      getXPos: function () { return this.x; },
      getYPos: function () { return this.y; },
      setPosition: function (x, y) {
        this.x = x;
        this.y = y;
      },
      resetHealth: jasmine.createSpy("resetHealth")
    };
    player = testPlayer;
    not_generated = false;
    selectedCharacter = 2;
    levelNum = 3;
  });

  it("places two non-overlapping buttons at the bottom of the death screen", function () {
    const restart = deathButtonBounds(0);
    const mainMenu = deathButtonBounds(1);

    expect(restart.width).toBe(220);
    expect(restart.height).toBe(60);
    expect(mainMenu.x).toBeGreaterThan(restart.x + restart.width);
    expect(restart.y).toBe(440);
    mouseX = restart.x + 1;
    mouseY = restart.y + 1;
    expect(deathButtonHovered(0)).toBeTrue();
    mouseX = 0;
    mouseY = 0;
    expect(deathButtonHovered(0)).toBeFalse();
  });

  it("draws both death-screen buttons", function () {
    spyOn(window, "background");
    spyOn(window, "cursor");
    spyOn(window, "image");
    spyOn(window, "drawDeathButton");

    drawDeathScreen();

    expect(window.drawDeathButton).toHaveBeenCalledWith(0, "Restart");
    expect(window.drawDeathButton).toHaveBeenCalledWith(1, "Main Menu");
  });

  it("returns to the safe town with reset player state", function () {
    restartGame();

    expect(testPlayer.resetHealth).toHaveBeenCalled();
    expect(testPlayer.x).toBe(500);
    expect(testPlayer.y).toBe(300);
    expect(testPlayer.current_image).toBe(0);
    expect(testPlayer.count).toBe(7);
    expect(not_generated).toBeFalse();
    expect(levelNum).toBe(1);           // dying sends you back to the first dungeon (it was 3 before)
    expect(scene_num).toBe(SAFE_TOWN_SCENE);
  });

  it("returns to the main menu and resets character selection and level", function () {
    returnToMainMenu();

    expect(testPlayer.resetHealth).toHaveBeenCalled();
    expect(not_generated).toBeTrue();
    expect(selectedCharacter).toBe(0);
    expect(levelNum).toBe(1);
    expect(scene_num).toBe(0);
  });
});