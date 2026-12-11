// Tests for locked doors and cleared rooms (dungeon_room.js + enemy_manager.js)
describe("Door lock and cleared rooms", function () {
	let room;
	let player;
	let manager;

	function findSquare(squares, x, y) {
		return squares.find(s => s.getX() === x && s.getY() === y);
	}

	beforeEach(function () {
		room = new DungeonRoom(null, null, null, { N: true, S: false, W: false, E: false }, "hub");
		player = { getXPos: () => 500, getYPos: () => 300 };
		manager = new EnemyManager();
	});

	it("starts unlocked and not cleared", function () {
		expect(room.isLocked()).toBe(false);
		expect(room.isCurrentRoomCleared()).toBe(false);
	});

	it("does not block the door while unlocked", function () {
		expect(findSquare(room.getFilledSquares(), 500, 0)).toBeUndefined();
	});

	it("blocks the door while locked and frees it when unlocked", function () {
		room.setLocked(true);
		expect(room.isLocked()).toBe(true);
		expect(findSquare(room.getFilledSquares(), 500, 0)).toBeDefined();
		room.setLocked(false);
		expect(findSquare(room.getFilledSquares(), 500, 0)).toBeUndefined();
	});

	it("blocks the purple exit door while locked", function () {
		const exitRoom = new DungeonRoom(null, null, null, { N: true, S: false, W: false, E: false }, "exit", "S");
		exitRoom.setLocked(true);
		expect(findSquare(exitRoom.getFilledSquares(), 500, 550)).toBeDefined();
	});

	it("spawns enemies in a room that is not cleared", function () {
		manager.spawnForRoom(room, player);
		expect(manager.hasLivingEnemies()).toBe(true);
	});

	it("does not spawn enemies in a cleared room", function () {
		room.markCurrentRoomCleared();
		manager.spawnForRoom(room, player);
		expect(manager.enemies.length).toBe(0);
		expect(manager.hasLivingEnemies()).toBe(false);
	});

	it("has no living enemies once every enemy is dead", function () {
		manager.spawnForRoom(room, player);
		for (const e of manager.enemies) e.takeDamage(e.maxHealth);
		expect(manager.hasLivingEnemies()).toBe(false);
	});
});