describe("Player progression", function () {
  let originalPlayer;
  let originalScene;
  let originalShopState;
  let originalKey;
  let originalEnemyManager;
  let originalInventoryOpen;
  let originalInventoryProgress;

  beforeEach(function () {
    spyOn(window, "savePlayerProfile");
    originalPlayer = player;
    originalScene = scene_num;
    originalShopState = shopOpen;
    originalKey = key;
    originalEnemyManager = enemyManager;
    originalInventoryOpen = inventoryOpen;
    originalInventoryProgress = inventoryProgress;
  });

  afterEach(function () {
    player = originalPlayer;
    scene_num = originalScene;
    shopOpen = originalShopState;
    key = originalKey;
    enemyManager = originalEnemyManager;
    inventoryOpen = originalInventoryOpen;
    inventoryProgress = originalInventoryProgress;
  });

  function makePlayer() {
    return new Player(
      "left0", "left1", "left2",
      "right0", "right1", "right2",
      "down", "up",
      100, 120
    );
  }

  it("uses the configured compounding upgrade prices", function () {
    expect(getUpgradeCost("swordMastery", 0)).toBe(100);
    expect(getUpgradeCost("swordMastery", 1)).toBe(125);
    expect(getUpgradeCost("swordMastery", 2)).toBe(157);
    expect(getUpgradeCost("swordMastery", 3)).toBe(196);
    expect(getUpgradeCost("swordMastery", 4)).toBe(245);
  });

  it("rejects purchases without changing gold or stats", function () {
    const player = makePlayer();
    player.addGold(99);

    expect(purchasePlayerUpgrade(player, "swordMastery").success).toBeFalse();
    expect(player.getGold()).toBe(99);
    expect(player.meleeDamage).toBe(MELEE.damage);
    expect(player.upgradeLevels.swordMastery).toBe(0);
  });

  it("keeps gold non-negative and rejects invalid amounts", function () {
    const player = makePlayer();

    expect(player.spendGold(1)).toBeFalse();
    expect(player.addGold(-10)).toBeFalse();
    expect(player.addGold(0)).toBeFalse();
    expect(player.getGold()).toBe(0);
  });

  it("deducts the exact price and permanently applies each upgrade once", function () {
    const player = makePlayer();
    player.addGold(1000);

    expect(purchasePlayerUpgrade(player, "swordMastery").success).toBeTrue();
    expect(player.getGold()).toBe(900);
    expect(player.meleeDamage).toBe(MELEE.damage + 5);
    expect(player.upgradeLevels.swordMastery).toBe(1);
    expect(window.savePlayerProfile).toHaveBeenCalledWith(player);

    expect(purchasePlayerUpgrade(player, "vitality").success).toBeTrue();
    expect(player.maxHealth).toBe(120);
    expect(player.health).toBe(120);

    expect(purchasePlayerUpgrade(player, "agility").success).toBeTrue();
    expect(player.speed).toBeCloseTo(player.baseSpeed * 1.1);
  });

  it("recalculates stats from saved levels instead of applying upgrades twice", function () {
    const player = makePlayer();
    const profile = {
      gold: 75,
      upgrades: { swordMastery: 2, vitality: 1, agility: 3 }
    };

    player.restoreProgression(profile);
    player.restoreProgression(profile);

    expect(player.getGold()).toBe(75);
    expect(player.meleeDamage).toBe(MELEE.damage + 10);
    expect(player.maxHealth).toBe(120);
    expect(player.health).toBe(120);
    expect(player.speed).toBeCloseTo(player.baseSpeed * 1.3);
  });

  it("uses upgraded sword damage in the existing swing combat calculation", function () {
    const player = makePlayer();
    player.applyUpgrade("swordMastery");
    player.swingTimer = MELEE.duration - MELEE.strikeFrame;
    player.swingFacing = [1, 0];
    const enemy = {
      getHitbox: () => ({ x: 150, y: 110, width: 10, height: 10 }),
      takeDamage: jasmine.createSpy("takeDamage")
    };

    expect(player.updateSwing([enemy])).toBe(1);
    expect(enemy.takeDamage).toHaveBeenCalledOnceWith(MELEE.damage + 5);
  });

  it("drops enemy gold and awards it only when the player picks it up", function () {
    const player = makePlayer();
    const enemy = {
      x: 100,
      y: 100,
      goldReward: 25,
      goldRewarded: false,
      isDead: () => true,
      isGone: () => false
    };
    const manager = new EnemyManager();
    manager.enemies = [enemy];

    manager.removeDead();
    manager.removeDead();

    expect(player.getGold()).toBe(0);
    expect(manager.goldDrops).toEqual([{ x: 100, y: 100, amount: 25 }]);
    expect(enemy.goldRewarded).toBeTrue();

    expect(manager.collectGoldNearby(player, { x: 100, y: 100 })).toBe(0);
    expect(player.getGold()).toBe(0);

    player.setPosition(100, 70);
    manager.collectGoldNearby(player, { x: 100, y: 100 });
    player.setPosition(100, 90);
    expect(manager.collectGoldNearby(player, { x: 100, y: 70 })).toBe(1);
    expect(player.getGold()).toBe(25);
    expect(manager.goldDrops.length).toBe(0);
  });

  it("removes carried and dropped gold on death", function () {
    player = makePlayer();
    player.addGold(80);
    enemyManager = new EnemyManager();
    enemyManager.goldDrops = [{ x: 100, y: 100, amount: 25 }];
    enemyManager.currentRoomState = { goldDrops: enemyManager.goldDrops };
    inventoryOpen = true;
    inventoryProgress = 1;
    scene_num = 2;

    handlePlayerDeath();

    expect(player.getGold()).toBe(0);
    expect(player.goldFeedback.amount).toBe(-80);
    expect(enemyManager.goldDrops.length).toBe(0);
    expect(enemyManager.currentRoomState).toBeNull();
    expect(inventoryOpen).toBeFalse();
    expect(inventoryProgress).toBe(0);
    expect(scene_num).toBe(3);
    expect(window.savePlayerProfile).toHaveBeenCalledWith(player);
  });

  it("opens the shop only when the player is near the shopkeeper", function () {
    player = makePlayer();
    scene_num = SAFE_TOWN_SCENE;
    shopOpen = false;

    player.setPosition(0, 0);
    interactInSafeTown();
    expect(shopOpen).toBeFalse();

    player.setPosition(SHOPKEEPER.x, SHOPKEEPER.y + 75);
    interactInSafeTown();
    expect(shopOpen).toBeTrue();
    expect(UPGRADE_DEFINITIONS.length).toBe(3);
  });

  it("returns to the shopkeeper when H is pressed in town", function () {
    player = makePlayer();
    scene_num = SAFE_TOWN_SCENE;
    shopOpen = false;
    key = "h";

    keyPressed();

    expect(player.getXPos()).toBe(SHOPKEEPER.x - 100);
    expect(player.getYPos()).toBe(SHOPKEEPER.y);
  });
});
