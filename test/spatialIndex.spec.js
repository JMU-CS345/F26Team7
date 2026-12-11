describe("Wall spatial index", function () {
  it("checks nearby walls without reporting distant collisions", function () {
    const index = new WallSpatialIndex().rebuild([
      { x: 100, y: 100, width: 50, height: 50 },
      { x: 800, y: 450, width: 50, height: 50 }
    ]);

    expect(index.overlaps(110, 110, 20, 20)).toBeTrue();
    expect(index.overlaps(200, 200, 20, 20)).toBeFalse();
  });

  it("rebuilds without retaining expired dynamic walls", function () {
    const index = new WallSpatialIndex();
    index.rebuild([], [{ x: 300, y: 250, width: 50, height: 50 }]);
    expect(index.overlaps(310, 260, 20, 20)).toBeTrue();

    index.rebuild([], []);

    expect(index.overlaps(310, 260, 20, 20)).toBeFalse();
  });

  it("uses the current room's locked or unlocked door collisions", function () {
    const room = new DungeonRoom(null, null, null,
      { N: true, S: false, W: false, E: false }, "hub");
    room.setLocked(true);
    expect(room.getCollisionIndex().overlaps(508, 8, 34, 34)).toBeTrue();

    room.setLocked(false);

    expect(room.getCollisionIndex().overlaps(508, 8, 34, 34)).toBeFalse();
  });

  it("updates distant enemies less often while preserving accumulated time", function () {
    Jerry.frames = [{}, {}];
    const manager = new EnemyManager();
    const jerry = new Jerry(100, 100);
    jerry.dx = 1;
    jerry.dy = 0;
    jerry.turnTimer = 100;
    manager.enemies.push(jerry);
    spyOn(jerry, "update").and.callThrough();
    const player = {
      getXPos: () => 700,
      getYPos: () => 500,
      takeDamage() {}
    };

    for (let frame = 0; frame < 4; frame++) {
      manager.update([], player, 1000 / 60);
    }

    expect(jerry.update.calls.count()).toBe(2);
    expect(jerry.x).toBe(106);
  });
});
