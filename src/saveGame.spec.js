// Tests for the save file (saveGame.js)
describe("Save game", function () {
	let store;
	let consumables;

	beforeEach(function () {
		store = {};
		const fakeStorage = {
			getItem: key => (key in store ? store[key] : null),
			setItem: (key, value) => { store[key] = String(value); },
			removeItem: key => { delete store[key]; }
		};
		spyOn(window, "getPlayerProfileStorage").and.returnValue(fakeStorage);   // never touch the real save
		consumables = new ConsumableManager();
		consumables.inventory.trailMix = 2;
		consumables.inventory.steak = 1;
	});

	function state(overrides) {
		return Object.assign({ selectedCharacter: 1, levelNum: 1, consumableManager: consumables }, overrides);
	}

	it("has no save until the game has been saved", function () {
		expect(hasSavedGame()).toBe(false);
		expect(loadSavedGame()).toBeNull();
	});

	it("saves and loads the mage, level and consumables", function () {
		expect(saveGame(state({ levelNum: 2 }))).toBe(true);

		const save = loadSavedGame();
		expect(save.selectedCharacter).toBe(1);
		expect(save.levelNum).toBe(2);
		expect(save.consumables).toEqual({ trailMix: 2, potion: 0, steak: 1 });
		expect(hasSavedGame()).toBe(true);
	});

	it("restores the saved consumables, replacing what the manager held", function () {
		saveGame(state());
		const other = new ConsumableManager();
		other.inventory.potion = 5;

		applySavedGame(loadSavedGame(), other);

		expect(other.getCount("trailMix")).toBe(2);
		expect(other.getCount("potion")).toBe(0);
		expect(other.getCount("steak")).toBe(1);
	});

	it("ignores a save that is damaged, from another version or not JSON", function () {
		store[SAVE_GAME_STORAGE_KEY] = "{not json";
		spyOn(console, "error");
		expect(loadSavedGame()).toBeNull();

		store[SAVE_GAME_STORAGE_KEY] = JSON.stringify({ version: 99, selectedCharacter: 0 });
		expect(loadSavedGame()).toBeNull();

		store[SAVE_GAME_STORAGE_KEY] = JSON.stringify({ version: SAVE_GAME_VERSION, selectedCharacter: 7 });
		expect(loadSavedGame()).toBeNull();
		expect(normalizeSaveGame(null)).toBeNull();
		expect(normalizeSaveGame("save")).toBeNull();
	});

	it("repairs bad numbers instead of trusting them", function () {
		const save = normalizeSaveGame({
			version: SAVE_GAME_VERSION, selectedCharacter: 0, levelNum: -3, savedAt: "yesterday",
			consumables: { trailMix: -1, potion: 2.5, steak: 4 }
		});

		expect(save.levelNum).toBe(1);
		expect(save.savedAt).toBe(0);
		expect(save.consumables).toEqual({ trailMix: 0, potion: 0, steak: 4 });
	});

	it("deleting the save also erases gold, upgrades and weapons", function () {
		saveGame(state());
		store[PLAYER_PROFILE_STORAGE_KEY] = "{}";
		store[WEAPON_PROFILE_STORAGE_KEY] = "{}";

		expect(deleteSavedGame()).toBe(true);

		expect(store).toEqual({});
		expect(hasSavedGame()).toBe(false);
	});

	it("reports failure instead of throwing when storage is unavailable", function () {
		window.getPlayerProfileStorage.and.returnValue(null);

		expect(saveGame(state())).toBe(false);
		expect(loadSavedGame()).toBeNull();
		expect(deleteSavedGame()).toBe(false);
	});

	it("describes a save for the main menu", function () {
		expect(describeSaveGame(normalizeSaveGame(buildSaveGame(state({ selectedCharacter: 0, levelNum: 3 }))), 250))
			.toBe("Fire mage - Level 3 - 250 gold");
	});
});