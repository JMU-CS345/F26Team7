// Tests for the enemy death animation in enemy.js
describe("Enemy death", function () {
	let enemy;

	beforeEach(function () {
		enemy = new Enemy([null], 100, 100, { health: 10, deathFrames: 30 });
	});

	it("is not dead or gone while it has health", function () {
		expect(enemy.isDead()).toBe(false);
		expect(enemy.isGone()).toBe(false);
	});

	it("is dead but not gone right after dying", function () {
		enemy.takeDamage(10);
		expect(enemy.isDead()).toBe(true);
		expect(enemy.isGone()).toBe(false);
	});

	it("is gone once the death animation has finished", function () {
		enemy.takeDamage(10);
		for (let i = 0; i < 30; i++) enemy.updateDeath();
		expect(enemy.isGone()).toBe(true);
	});

	it("stays fully visible at first, then fades out", function () {
		enemy.takeDamage(10);
		expect(enemy.getDeathAlpha()).toBe(255);
		for (let i = 0; i < 25; i++) enemy.updateDeath();
		expect(enemy.getDeathAlpha()).toBeLessThan(255);
		for (let i = 0; i < 5; i++) enemy.updateDeath();
		expect(enemy.getDeathAlpha()).toBe(0);
	});
});