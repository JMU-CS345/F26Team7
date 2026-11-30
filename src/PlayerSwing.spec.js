// Tests for the melee swing (key 1) in player.js
describe("Player melee swing", function () {
	let player;

	function fakeEnemy(x, y) {
		return {
			health: 30,
			getHitbox: () => ({ x: x, y: y, width: 34, height: 34 }),
			takeDamage: function (amount) { this.health -= amount; }
		};
	}

	beforeEach(function () {
		if (typeof createVector !== "function") {
			window.createVector = (x, y) => ({ x: x, y: y });
		}
		player = new Player(null, null, null, null, null, null, null, null, 500, 300);
		player.current_image = 3; // facing right
	});

	function runSwing(enemies) {
		let hits = 0;
		for (let i = 0; i < MELEE.duration; i++) hits += player.updateSwing(enemies);
		return hits;
	}

	it("starts a swing and reports it", function () {
		expect(player.startSwing()).toBe(true);
		expect(player.isSwinging()).toBe(true);
	});

	it("cannot start a second swing while swinging", function () {
		player.startSwing();
		expect(player.startSwing()).toBe(false);
	});

	it("cannot swing again until the cooldown has passed", function () {
		player.startSwing();
		runSwing([]);
		expect(player.isSwinging()).toBe(false);
		expect(player.startSwing()).toBe(false);
		for (let i = 0; i < MELEE.cooldown; i++) player.updateSwing([]);
		expect(player.startSwing()).toBe(true);
	});

	it("cannot swing while dead", function () {
		player.takeDamage(player.maxHealth);
		expect(player.startSwing()).toBe(false);
	});

	it("damages an enemy in front of the mage", function () {
		const enemy = fakeEnemy(555, 308);
		player.startSwing();
		expect(runSwing([enemy])).toBe(1);
		expect(enemy.health).toBe(30 - MELEE.damage);
	});

	it("hits an enemy only once per swing", function () {
		const enemy = fakeEnemy(555, 308);
		player.startSwing();
		runSwing([enemy]);
		expect(enemy.health).toBe(30 - MELEE.damage);
	});

	it("does not damage enemies out of range or behind the mage", function () {
		const far = fakeEnemy(700, 308);
		const behind = fakeEnemy(430, 308);
		player.startSwing();
		expect(runSwing([far, behind])).toBe(0);
		expect(far.health).toBe(30);
		expect(behind.health).toBe(30);
	});

	it("does not deal damage during the wind-up frames", function () {
		const enemy = fakeEnemy(555, 308);
		player.startSwing();
		for (let i = 0; i < MELEE.strikeFrame - 1; i++) player.updateSwing([enemy]);
		expect(enemy.health).toBe(30);
	});

	it("aims the swing the way the mage was facing", function () {
		player.current_image = 7; // facing up
		player.startSwing();
		const box = player.getSwingHitbox();
		expect(box.y + box.height).toBe(player.y + 25);
		expect(box.y).toBeLessThan(player.y);
	});
});