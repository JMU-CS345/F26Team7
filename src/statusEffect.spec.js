// Tests for burn / slow effects (enemy.js + spells.js)
describe("Spell status effects", function () {
	let enemy;

	beforeEach(function () {
		enemy = new Enemy([null], 100, 100, { health: 30, speed: 2 });
	});

	it("burn damages the enemy over time", function () {
		enemy.applyEffect({ type: "burn", duration: 90, damage: 2, tickFrames: 30 });
		for (let i = 0; i < 30; i++) enemy.updateStatus();
		expect(enemy.health).toBe(28);
		for (let i = 0; i < 60; i++) enemy.updateStatus();
		expect(enemy.health).toBe(24);
	});

	it("burn stops when it runs out", function () {
		enemy.applyEffect({ type: "burn", duration: 30, damage: 2, tickFrames: 30 });
		for (let i = 0; i < 120; i++) enemy.updateStatus();
		expect(enemy.isBurning()).toBe(false);
		expect(enemy.health).toBe(28);
	});

	it("re-applying burn refreshes it instead of stacking", function () {
		enemy.applyEffect({ type: "burn", duration: 60, damage: 2, tickFrames: 30 });
		enemy.applyEffect({ type: "burn", duration: 60, damage: 2, tickFrames: 30 });
		for (let i = 0; i < 30; i++) enemy.updateStatus();
		expect(enemy.health).toBe(28);
	});

	it("slow lowers the speed multiplier and then wears off", function () {
		expect(enemy.getSpeedMultiplier()).toBe(1);
		enemy.applyEffect({ type: "slow", duration: 10, factor: 0.5 });
		expect(enemy.isSlowed()).toBe(true);
		expect(enemy.getSpeedMultiplier()).toBe(0.5);
		for (let i = 0; i < 10; i++) enemy.updateStatus();
		expect(enemy.getSpeedMultiplier()).toBe(1);
	});

	it("a slowed enemy walks slower", function () {
		const fast = new Enemy([null], 100, 100, { speed: 2 });
		const slow = new Enemy([null], 100, 100, { speed: 2 });
		fast.dx = 1; fast.dy = 0; fast.turnTimer = 100;
		slow.dx = 1; slow.dy = 0; slow.turnTimer = 100;
		slow.applyEffect({ type: "slow", duration: 100, factor: 0.5 });
		fast.update([], null);
		slow.update([], null);
		expect(slow.x - 100).toBe((fast.x - 100) / 2);
	});

	it("dead enemies ignore new effects", function () {
		enemy.takeDamage(30);
		enemy.applyEffect({ type: "burn", duration: 60, damage: 2, tickFrames: 30 });
		expect(enemy.isBurning()).toBe(false);
	});

	it("fire and ice spells carry effects, earth does not and hits hardest", function () {
		expect(ELEMENTS[0].projectile.effect.type).toBe("burn");
		expect(ELEMENTS[1].projectile.effect.type).toBe("slow");
		expect(ELEMENTS[2].projectile.effect).toBeUndefined();
		expect(ELEMENTS[2].projectile.damage).toBeGreaterThan(ELEMENTS[0].projectile.damage);
		expect(ELEMENTS[2].projectile.damage).toBeGreaterThan(ELEMENTS[1].projectile.damage);
		expect(ELEMENTS[2].wall.damage).toBeGreaterThan(ELEMENTS[0].wall.damage);
		expect(ELEMENTS[2].wall.damage).toBeGreaterThan(ELEMENTS[1].wall.damage);
	});

	it("a projectile hit applies its effect", function () {
		const config = ELEMENTS[1].projectile;
		const proj = new Projectile(100, 100, 1, 0, config);
		const target = new Enemy([null], 90, 90, { health: 30 });
		proj.update([], [target]);
		expect(target.isSlowed()).toBe(true);
		expect(target.health).toBe(30 - config.damage);
	});
});