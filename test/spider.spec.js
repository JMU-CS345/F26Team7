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
});
