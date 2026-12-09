describe("Spider", function () {
  beforeEach(function () {
    Spider.frames = [{}, {}];
    Spider.attackFrame = {};
  });

  it("routes around walls to reach the player", function () {
    const spider = new Spider(200, 250);
    const player = {
      getXPos: () => 400,
      getYPos: () => 250
    };
    const walls = [{ x: 300, y: 200, width: 50, height: 150 }];
    let tookDetour = false;

    for (let frame = 0; frame < 300; frame++) {
      spider.update(walls, player);
      if (Math.abs(spider.y - 250) > 1) tookDetour = true;
      expect(spider.isBlocked(spider.x, spider.y, walls)).toBeFalse();
    }

    expect(tookDetour).toBeTrue();
    expect(Math.hypot(player.getXPos() - spider.x, player.getYPos() - spider.y))
      .toBeLessThan(60);
  });

  it("reuses its route while it and the player remain in the same tiles", function () {
    const spider = new Spider(200, 250);
    const player = {
      getXPos: () => 400,
      getYPos: () => 250
    };
    const walls = [{ x: 300, y: 200, width: 50, height: 150 }];
    spyOn(spider, "isBlocked").and.callThrough();

    for (let frame = 0; frame < 10; frame++) {
      spider.update(walls, player);
    }

    expect(spider.isBlocked.calls.count()).toBeLessThan(150);
  });

  it("recalculates when a new wall blocks its cached waypoint", function () {
    const spider = new Spider(200, 250);
    const player = {
      getXPos: () => 400,
      getYPos: () => 250
    };
    const walls = [];
    spider.update(walls, player);
    walls.push({ x: 250, y: 250, width: 50, height: 50 });

    for (let frame = 0; frame < 10 && spider.y === 250; frame++) {
      spider.update(walls, player);
    }

    expect(spider.y).not.toBe(250);
  });

  it("limits route planning for several spiders chasing at once", function () {
    const player = {
      getXPos: () => 700,
      getYPos: () => 300
    };
    const walls = [{ x: 400, y: 150, width: 50, height: 300 }];
    const spiders = [
      new Spider(100, 250),
      new Spider(150, 300),
      new Spider(200, 350)
    ];
    for (const spider of spiders) {
      spyOn(spider, "hasClearPath").and.callThrough();
    }

    for (let frame = 0; frame < 60; frame++) {
      for (const spider of spiders) {
        spider.update(walls, player, 1000 / 60);
      }
    }

    for (const spider of spiders) {
      expect(spider.hasClearPath.calls.count()).toBe(1);
      expect(spider.x).toBeGreaterThan(100);
    }
  });
});
