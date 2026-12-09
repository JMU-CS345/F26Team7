const PLAYER_PROFILE_STORAGE_KEY = "mageQuest.playerProfile";
const BASE_PLAYER_PROFILE = {
  gold: 0,
  upgrades: {
    swordMastery: 0,
    vitality: 0,
    agility: 0
  }
};

const UPGRADE_DEFINITIONS = [
  {
    id: "swordMastery",
    name: "Sword Mastery",
    descriptionLines: ["Increase sword damage", "by 5 per purchase."],
    baseCost: 100,
    damagePerLevel: 5
  },
  {
    id: "vitality",
    name: "Vitality",
    descriptionLines: ["Max health +20 and", "heal +20 per purchase."],
    baseCost: 150,
    healthPerLevel: 20
  },
  {
    id: "agility",
    name: "Agility",
    descriptionLines: ["Move 10% faster per", "purchase."],
    baseCost: 125,
    speedPercentPerLevel: 0.1
  }
];

function defaultPlayerProfile() {
  return {
    gold: BASE_PLAYER_PROFILE.gold,
    upgrades: { ...BASE_PLAYER_PROFILE.upgrades }
  };
}

function getPlayerProfileStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch (error) {
    console.error("Could not access saved player progression:", error);
    return null;
  }
}

function normalizePlayerProfile(profile) {
  if (!profile || typeof profile !== "object") return defaultPlayerProfile();
  const upgrades = profile.upgrades && typeof profile.upgrades === "object"
    ? profile.upgrades
    : {};
  const normalizeLevel = level =>
    Number.isSafeInteger(level) && level >= 0 ? level : 0;
  return {
    gold: Number.isSafeInteger(profile.gold) && profile.gold >= 0
      ? profile.gold
      : 0,
    upgrades: {
      swordMastery: normalizeLevel(upgrades.swordMastery),
      vitality: normalizeLevel(upgrades.vitality),
      agility: normalizeLevel(upgrades.agility)
    }
  };
}

function loadPlayerProfile() {
  const storage = getPlayerProfileStorage();
  if (!storage) return defaultPlayerProfile();
  try {
    const savedProfile = storage.getItem(PLAYER_PROFILE_STORAGE_KEY);
    return savedProfile
      ? normalizePlayerProfile(JSON.parse(savedProfile))
      : defaultPlayerProfile();
  } catch (error) {
    console.error("Could not load saved player progression:", error);
    return defaultPlayerProfile();
  }
}

function savePlayerProfile(player) {
  const storage = getPlayerProfileStorage();
  if (!storage) return false;
  const profile = {
    gold: player.getGold(),
    upgrades: { ...player.upgradeLevels }
  };
  try {
    storage.setItem(PLAYER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch (error) {
    console.error("Could not save player progression:", error);
    return false;
  }
}

function getUpgradeDefinition(id) {
  return UPGRADE_DEFINITIONS.find(upgrade => upgrade.id === id) || null;
}

function getUpgradeCost(id, level) {
  const upgrade = getUpgradeDefinition(id);
  if (!upgrade || !Number.isSafeInteger(level) || level < 0) return null;
  return Math.ceil(upgrade.baseCost * Math.pow(1.25, level));
}

function purchasePlayerUpgrade(player, id) {
  const upgrade = getUpgradeDefinition(id);
  if (!upgrade) return { success: false, reason: "invalid_upgrade" };

  const level = player.upgradeLevels[id];
  const cost = getUpgradeCost(id, level);
  if (player.getGold() < cost) {
    return { success: false, reason: "insufficient_gold", cost };
  }
  if (!player.applyUpgrade(id)) {
    return { success: false, reason: "unavailable", cost };
  }
  if (!player.spendGold(cost)) {
    player.rollbackUpgrade(id);
    return { success: false, reason: "insufficient_gold", cost };
  }

  return { success: true, cost, level: player.upgradeLevels[id] };
}
