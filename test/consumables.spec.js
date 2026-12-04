describe("ConsumableManager", function () {
  let manager;

  beforeEach(function () {
    manager = new ConsumableManager();
  });

  it("spawns one consumable immediately and only once in each room", function () {
    const map = Array.from({ length: 12 }, () => Array(20).fill(1));
    map[3][4] = 0;
    map[6][8] = 0;
    map[9][14] = 0;
    const player = {
      getXPos: () => 0,
      getYPos: () => 0
    };

    manager.spawnForRoom({ map }, player);

    expect(manager.pickups.length).toBe(1);
    expect(CONSUMABLE_TYPES.every(type => manager.getCount(type.id) === 0)).toBeTrue();
    expect(CONSUMABLE_TYPES).toContain(manager.pickups[0].type);
    expect(map[manager.pickups[0].y / 50][manager.pickups[0].x / 50]).toBe(0);
    expect(Math.hypot(
      manager.pickups[0].x - player.getXPos(),
      manager.pickups[0].y - player.getYPos()
    ))
      .toBeGreaterThanOrEqual(150);

    const pickup = manager.pickups[0];
    for (let frame = 0; frame < 1000; frame++) {
      manager.update(player);
    }
    expect(manager.pickups).toEqual([pickup]);

    const otherMap = Array.from({ length: 12 }, () => Array(20).fill(1));
    manager.spawnForRoom({ map: otherMap }, player);
    manager.spawnForRoom({ map }, player);
    expect(manager.pickups).toEqual([pickup]);

    player.getXPos = () => pickup.x;
    player.getYPos = () => pickup.y;
    expect(manager.collectNearby(player)).toEqual([pickup.type.id]);
    expect(manager.getCount(pickup.type.id)).toBe(1);
    expect(manager.pickups.length).toBe(0);
    manager.spawnForRoom({ map }, player);
    expect(manager.pickups.length).toBe(0);
  });

  it("places the pickup before the player reaches the new room entrance", function () {
    const map = Array.from({ length: 12 }, () => Array(20).fill(1));
    map[4][4] = 0;
    const player = {
      getXPos: () => 0,
      getYPos: () => 0
    };
    const entrancePosition = { x: 400, y: 400 };

    manager.spawnForRoom({ map }, player, entrancePosition);

    expect(manager.pickups.length).toBe(1);
    expect(player.getXPos()).toBe(0);
    expect(Math.hypot(
      manager.pickups[0].x - entrancePosition.x,
      manager.pickups[0].y - entrancePosition.y
    )).toBeGreaterThanOrEqual(150);
  });

  it("collects a nearby pickup during an update", function () {
    const map = Array.from({ length: 12 }, () => Array(20).fill(1));
    map[3][4] = 0;
    const player = {
      getXPos: () => 0,
      getYPos: () => 0
    };

    manager.spawnForRoom({ map }, player);
    const pickup = manager.pickups[0];
    player.getXPos = () => pickup.x;
    player.getYPos = () => pickup.y;

    manager.update(player);

    expect(manager.getCount(pickup.type.id)).toBe(1);
    expect(manager.pickups).toEqual([]);
  });

  it("heals only after the item's full consuming time", function () {
    manager.inventory.trailMix = 1;
    const player = { heal: jasmine.createSpy("heal") };

    expect(manager.startConsuming("trailMix")).toBeTrue();
    expect(manager.getCount("trailMix")).toBe(1);
    expect(manager.startConsuming("potion")).toBeFalse();
    for (let frame = 0; frame < 59; frame++) {
      expect(manager.update(player)).toBeFalse();
    }
    expect(player.heal).not.toHaveBeenCalled();
    expect(manager.getCount("trailMix")).toBe(1);

    expect(manager.update(player)).toBeTrue();
    expect(player.heal).toHaveBeenCalledOnceWith(20);
    expect(manager.getCount("trailMix")).toBe(0);
    expect(manager.activeConsumption).toBeNull();
  });

  it("rejects use when the inventory is empty", function () {
    expect(manager.startConsuming("steak")).toBeFalse();
    expect(manager.activeConsumption).toBeNull();
  });
});

describe("Inventory consumables", function () {
  let originalManager;

  beforeEach(function () {
    originalManager = consumableManager;
    consumableManager = new ConsumableManager();
  });

  afterEach(function () {
    consumableManager = originalManager;
  });

  it("shows picked-up items and hides them once consumed", function () {
    expect(getInventoryConsumables()).toEqual([]);
    const row = inventoryItemBounds(0);
    expect(inventoryItemAt(row.x + 5, row.y + 5)).toBeUndefined();

    consumableManager.inventory.trailMix = 1;
    expect(getInventoryConsumables()).toEqual([CONSUMABLE_TYPES[0]]);
    expect(inventoryItemAt(row.x + 5, row.y + 5)).toBe(CONSUMABLE_TYPES[0]);

    expect(consumableManager.startConsuming("trailMix")).toBeTrue();
    const player = { heal: function () {} };
    for (let frame = 0; frame < 60; frame++) {
      consumableManager.update(player);
    }

    expect(getInventoryConsumables()).toEqual([]);
    expect(inventoryItemAt(row.x + 5, row.y + 5)).toBeUndefined();
  });
});