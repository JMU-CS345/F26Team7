// ============================================================
// weapons.js  -  melee weapons you can buy at the Weapon Shop
// ============================================================
// The sword is free and always owned. The axe and hammer cost WEAPON_PRICE gold.
// Buying a weapon equips it right away. Owned weapons and the equipped one are saved
// in localStorage (separate from the gold / upgrade profile in progression.js).
//
// To tweak a weapon, edit the WEAPONS table. "sprites" lists the swing images for each
// direction: one image = the swing is animated by tilting it (see Player.getSwingTilt),
// two images = [wind-up, strike]. An empty list means "no art yet": the mage keeps his
// normal sprite while swinging, but the hit still lands.
// ============================================================
const WEAPON_PRICE = 300;
const DEFAULT_WEAPON_ID = "sword";
const WEAPON_PROFILE_STORAGE_KEY = "mageQuest.weaponProfile";
const WEAPON_DIRECTIONS = ["left", "right", "down", "up"];
const HAMMER_ART = "assets/player_actions/";
const AXE_ART = "assets/Axe_Town_Items/";

const WEAPONS = [
	{
		id: "sword",
		name: "Sword",
		price: 0,
		damageBonus: 0,
		descriptionLines: ["Your trusty starting", "blade. Free to carry."],
		sprites: {
			left: [HAMMER_ART + "Mage_left_attack1.png", HAMMER_ART + "Mage_left_attack2.png"],
			right: [HAMMER_ART + "Mage_right_attack1 .png", HAMMER_ART + "Mage_right_attack2.png"],   // sic: the file name has a space
			down: [HAMMER_ART + "Mage_front_attack1.png", HAMMER_ART + "Mage_front_attack2.png"],
			up: [HAMMER_ART + "Mage_back_attack1.png", HAMMER_ART + "Mage_back_attack2.png"]
		}
	},
	{
		id: "axe",
		name: "Axe",
		price: WEAPON_PRICE,
		damageBonus: 4,
		descriptionLines: ["A double-bladed axe.", "Hits harder than a sword."],
		sprites: {
			left: [],    // TODO: add the left / right axe file names from assets/Axe_Town_Items
			right: [],
			down: [AXE_ART + "Mage front(3).png"],
			up: [AXE_ART + "Mage back(3).png"]
		}
	},
	{
		id: "hammer",
		name: "Hammer",
		price: WEAPON_PRICE,
		damageBonus: 8,
		descriptionLines: ["A heavy war hammer.", "Hits the hardest."],
		sprites: {
			left: [HAMMER_ART + "Mage_Left_Hammer_F1.png"],
			right: [HAMMER_ART + "Mage_Right_Hammer_F.png"],
			down: [HAMMER_ART + "Mage_Front_Hammer.png"],
			up: [HAMMER_ART + "Mage_Back_Hammer.png"]
		}
	}
];

function getWeaponDefinition(id) {
	return WEAPONS.find(weapon => weapon.id === id) || null;
}

// Call ONCE inside setup(), before restoreWeaponProfile().
function loadWeaponAssets() {
	for (const weapon of WEAPONS) {
		weapon.attackFrames = {};
		for (const dir of WEAPON_DIRECTIONS) {
			weapon.attackFrames[dir] = weapon.sprites[dir].map(path => loadImage(path));
		}
		weapon.icon = weapon.attackFrames.down[0] || null;
	}
}

// ---------- saved profile ----------
function defaultWeaponProfile() {
	return { owned: [DEFAULT_WEAPON_ID], equipped: DEFAULT_WEAPON_ID };
}

function normalizeWeaponProfile(profile) {
	if (!profile || typeof profile !== "object") return defaultWeaponProfile();
	const owned = new Set([DEFAULT_WEAPON_ID]);
	if (Array.isArray(profile.owned)) {
		for (const id of profile.owned) {
			if (getWeaponDefinition(id)) owned.add(id);
		}
	}
	return {
		owned: WEAPONS.map(weapon => weapon.id).filter(id => owned.has(id)),
		equipped: owned.has(profile.equipped) ? profile.equipped : DEFAULT_WEAPON_ID
	};
}

function loadWeaponProfile() {
	const storage = getPlayerProfileStorage();
	if (!storage) return defaultWeaponProfile();
	try {
		const saved = storage.getItem(WEAPON_PROFILE_STORAGE_KEY);
		return saved ? normalizeWeaponProfile(JSON.parse(saved)) : defaultWeaponProfile();
	} catch (error) {
		console.error("Could not load saved weapons:", error);
		return defaultWeaponProfile();
	}
}

function saveWeaponProfile(player) {
	const storage = getPlayerProfileStorage();
	if (!storage) return false;
	try {
		storage.setItem(WEAPON_PROFILE_STORAGE_KEY, JSON.stringify({
			owned: [...player.ownedWeapons],
			equipped: player.equippedWeaponId
		}));
		return true;
	} catch (error) {
		console.error("Could not save weapons:", error);
		return false;
	}
}

// ---------- owning and equipping ----------
function restoreWeaponProfile(player, profile) {
	const saved = normalizeWeaponProfile(profile);
	player.ownedWeapons = saved.owned;
	equipWeapon(player, saved.equipped, false);
}

// Puts an owned weapon in the player's hand. Returns false if the player doesn't own it.
function equipWeapon(player, id, save = true) {
	const weapon = getWeaponDefinition(id);
	if (!weapon || !player.ownedWeapons.includes(id)) return false;
	player.equippedWeaponId = id;
	player.weaponDamageBonus = weapon.damageBonus;
	if (weapon.attackFrames) player.setAttackFrames(weapon.attackFrames);
	if (save) saveWeaponProfile(player);
	return true;
}

// Buys a weapon and equips it. Returns { success, reason?, cost }.
function purchaseWeapon(player, id) {
	const weapon = getWeaponDefinition(id);
	if (!weapon) return { success: false, reason: "invalid_weapon" };
	if (player.ownedWeapons.includes(id)) {
		return { success: false, reason: "already_owned", cost: weapon.price };
	}
	if (player.getGold() < weapon.price || !player.spendGold(weapon.price)) {
		return { success: false, reason: "insufficient_gold", cost: weapon.price };
	}
	player.ownedWeapons.push(id);
	equipWeapon(player, id);
	return { success: true, cost: weapon.price };
}