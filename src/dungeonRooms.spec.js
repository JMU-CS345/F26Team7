// Tests for remembering rooms and cleared rooms in dungeon_room.js
describe("DungeonRoom room memory", function () {
	let dungeon;

	beforeEach(function () {
		dungeon = new DungeonRoom(null, null, null);
		dungeon.generateDungeon();
	});

	it("shows the same room when you go back and then forward again", function () {
		const first = dungeon.map;
		dungeon.enterNextRoom();
		const second = dungeon.map;
		expect(second).not.toBe(first);
		dungeon.goBack();
		expect(dungeon.map).toBe(first);
		dungeon.enterNextRoom();
		expect(dungeon.map).toBe(second);
	});

	it("keeps the same door positions when revisiting", function () {
		dungeon.enterNextRoom();
		const exit = dungeon.getExitCol();
		const entrance = dungeon.getEntranceCol();
		dungeon.goBack();
		dungeon.enterNextRoom();
		expect(dungeon.getExitCol()).toBe(exit);
		expect(dungeon.getEntranceCol()).toBe(entrance);
	});

	it("does not generate a new room when one already exists ahead", function () {
		dungeon.enterNextRoom();
		dungeon.goBack();
		dungeon.enterNextRoom();
		expect(dungeon.rooms.length).toBe(2);
	});

	it("starts every room as not cleared", function () {
		expect(dungeon.isCurrentRoomCleared()).toBe(false);
	});

	it("remembers which rooms were cleared", function () {
		dungeon.markCurrentRoomCleared();
		dungeon.enterNextRoom();
		expect(dungeon.isCurrentRoomCleared()).toBe(false);
		dungeon.goBack();
		expect(dungeon.isCurrentRoomCleared()).toBe(true);
	});

	it("forgets all rooms when a new run starts", function () {
		dungeon.markCurrentRoomCleared();
		dungeon.enterNextRoom();
		dungeon.generateDungeon();
		expect(dungeon.rooms.length).toBe(1);
		expect(dungeon.isCurrentRoomCleared()).toBe(false);
	});

	it("can be locked and unlocked", function () {
		dungeon.setLocked(true);
		expect(dungeon.isLocked()).toBe(true);
		dungeon.setLocked(false);
		expect(dungeon.isLocked()).toBe(false);
	});
});