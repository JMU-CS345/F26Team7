// ============================================================
// saveGame.js  -  the save file (no drawing code, so it can be unit tested)
// ============================================================
// The game is saved at SAVE POINTS in the safe town: when a new game starts, when you
// walk into the dungeon, when you come back after a level or a death, and when you finish
// the game. Quitting in the middle of a dungeon run puts you back in town next time.
//
// What lives where in localStorage:
//   mageQuest.saveGame      this file: chosen mage, level, carried consumables
//   mageQuest.playerProfile gold + upgrade levels (progression.js, saved whenever gold changes)
//   mageQuest.weaponProfile owned + equipped weapons (weapons.js)
// "Continue" loads all three. "New Game" deletes all three (deleteSavedGame).
// ============================================================
const SAVE_GAME_STORAGE_KEY = "mageQuest.saveGame";
const SAVE_GAME_VERSION = 1;

// state = { selectedCharacter, levelNum, consumableManager }
function buildSaveGame(state, now = Date.now()) {
	const consumables = {};
	for (const type of CONSUMABLE_TYPES) {
		consumables[type.id] = state.consumableManager.getCount(type.id);
	}
	return {
		version: SAVE_GAME_VERSION,
		savedAt: now,
		selectedCharacter: state.selectedCharacter,
		levelNum: state.levelNum,
		consumables: consumables
	};
}

// Returns a clean copy of a loaded save, or null if it is missing, from another version
// or damaged (so a broken save can never crash the game).
function normalizeSaveGame(data) {
	if (!data || typeof data !== "object" || data.version !== SAVE_GAME_VERSION) return null;
	if (!Number.isInteger(data.selectedCharacter) ||
		data.selectedCharacter < 0 || data.selectedCharacter >= ELEMENTS.length) {
		return null;
	}
	const counts = data.consumables && typeof data.consumables === "object" ? data.consumables : {};
	const consumables = {};
	for (const type of CONSUMABLE_TYPES) {
		consumables[type.id] = Number.isSafeInteger(counts[type.id]) && counts[type.id] >= 0 ? counts[type.id] : 0;
	}
	return {
		version: SAVE_GAME_VERSION,
		savedAt: Number.isFinite(data.savedAt) ? data.savedAt : 0,
		selectedCharacter: data.selectedCharacter,
		levelNum: Number.isSafeInteger(data.levelNum) && data.levelNum >= 1 ? data.levelNum : 1,
		consumables: consumables
	};
}

function saveGame(state) {
	const storage = getPlayerProfileStorage();
	if (!storage) return false;
	try {
		storage.setItem(SAVE_GAME_STORAGE_KEY, JSON.stringify(buildSaveGame(state)));
		return true;
	} catch (error) {
		console.error("Could not save the game:", error);
		return false;
	}
}

function loadSavedGame() {
	const storage = getPlayerProfileStorage();
	if (!storage) return null;
	try {
		const saved = storage.getItem(SAVE_GAME_STORAGE_KEY);
		return saved ? normalizeSaveGame(JSON.parse(saved)) : null;
	} catch (error) {
		console.error("Could not load the saved game:", error);
		return null;
	}
}

function hasSavedGame() {
	return loadSavedGame() !== null;
}

// Erases the whole save: the save file, gold + upgrades, and weapons.
function deleteSavedGame() {
	const storage = getPlayerProfileStorage();
	if (!storage) return false;
	try {
		storage.removeItem(SAVE_GAME_STORAGE_KEY);
		storage.removeItem(PLAYER_PROFILE_STORAGE_KEY);
		storage.removeItem(WEAPON_PROFILE_STORAGE_KEY);
		return true;
	} catch (error) {
		console.error("Could not delete the saved game:", error);
		return false;
	}
}

// Puts the saved consumables into the manager (replacing whatever it held).
function applySavedGame(save, consumableManager) {
	consumableManager.clearInventory();
	for (const type of CONSUMABLE_TYPES) {
		consumableManager.inventory[type.id] = save.consumables[type.id];
	}
}

// one line for the main menu, e.g. "Fire mage - Level 1 - 250 gold"
function describeSaveGame(save, gold) {
	return `${ELEMENTS[save.selectedCharacter].name} mage - Level ${save.levelNum} - ${gold} gold`;
}