const CONSUMABLE_TYPES = [
  {
    id: "trailMix",
    name: "Trail Mix",
    size: "Small",
    key: "4",
    imagePath: "assets/consumables/trail_mix.svg",
    healing: 20,
    consumeFrames: 60,
    color: [205, 145, 75]
  },
  {
    id: "potion",
    name: "Potion",
    size: "Medium",
    key: "5",
    imagePath: "assets/consumables/potion.svg",
    healing: 40,
    consumeFrames: 120,
    color: [100, 190, 245]
  },
  {
    id: "steak",
    name: "Steak",
    size: "Large",
    key: "6",
    imagePath: "assets/consumables/steak.svg",
    healing: 70,
    consumeFrames: 180,
    color: [190, 75, 65]
  }
];

const MIN_PICKUP_DISTANCE = 150;

function loadConsumableAssets() {
  for (const type of CONSUMABLE_TYPES) {
    type.image = loadImage(type.imagePath);
  }
}

class ConsumableManager {
  constructor() {
    this.pickups = [];
    this.inventory = Object.fromEntries(CONSUMABLE_TYPES.map(type => [type.id, 0]));
    this.activeConsumption = null;
    this.dungeon = null;
    this.roomStates = new WeakMap();
    this.currentRoomState = null;
  }

  spawnForRoom(dungeon, player, playerPosition = null) {
    this.dungeon = dungeon;
    this.currentRoomState = this.roomStates.get(dungeon.map);
    if (!this.currentRoomState) {
      this.currentRoomState = {
        pickups: [],
        hasSpawned: false
      };
      this.roomStates.set(dungeon.map, this.currentRoomState);
    }
    this.pickups = this.currentRoomState.pickups;
    if (!this.currentRoomState.hasSpawned) {
      this.spawnRandomPickup(player, playerPosition);
      this.currentRoomState.hasSpawned = true;
    }
  }

  collectNearby(player) {
    const px = player.getXPos() + 25;
    const py = player.getYPos() + 25;
    const collected = [];
    this.pickups = this.pickups.filter(pickup => {
      if (Math.hypot(pickup.x + 25 - px, pickup.y + 25 - py) > 40) return true;
      this.inventory[pickup.type.id] += 1;
      collected.push(pickup.type.id);
      return false;
    });
    this.currentRoomState.pickups = this.pickups;
    return collected;
  }

  startConsuming(id) {
    const type = CONSUMABLE_TYPES.find(item => item.id === id);
    if (!type || this.activeConsumption || this.inventory[id] <= 0) return false;
    this.activeConsumption = {
      type,
      remaining: type.consumeFrames,
      total: type.consumeFrames
    };
    return true;
  }

  update(player) {
    this.collectNearby(player);
    let consumed = false;
    if (this.activeConsumption) {
      this.activeConsumption.remaining -= 1;
      if (this.activeConsumption.remaining <= 0) {
        player.heal(this.activeConsumption.type.healing);
        this.inventory[this.activeConsumption.type.id] -= 1;
        this.activeConsumption = null;
        consumed = true;
      }
    }

    return consumed;
  }

  spawnRandomPickup(player, playerPosition) {
    const px = (playerPosition ? playerPosition.x : player.getXPos()) + 25;
    const py = (playerPosition ? playerPosition.y : player.getYPos()) + 25;
    const availableSpots = [];

    for (let row = 1; row < this.dungeon.map.length - 1; row++) {
      for (let col = 1; col < this.dungeon.map[row].length - 1; col++) {
        if (this.dungeon.map[row][col] !== 0) continue;
        const spot = { x: col * 50, y: row * 50 };
        const farFromPlayer =
          Math.hypot(spot.x + 25 - px, spot.y + 25 - py) >= MIN_PICKUP_DISTANCE;
        const farFromPickups = this.pickups.every(pickup =>
          Math.hypot(spot.x - pickup.x, spot.y - pickup.y) >= MIN_PICKUP_DISTANCE
        );
        if (farFromPlayer && farFromPickups) availableSpots.push(spot);
      }
    }

    if (availableSpots.length === 0) return false;
    const spot = availableSpots[Math.floor(Math.random() * availableSpots.length)];
    const type = CONSUMABLE_TYPES[
      Math.floor(Math.random() * CONSUMABLE_TYPES.length)
    ];
    this.pickups.push({ type, ...spot });
    return true;
  }

  getCount(id) {
    return this.inventory[id] || 0;
  }

  clearInventory() {
    this.inventory = Object.fromEntries(CONSUMABLE_TYPES.map(type => [type.id, 0]));
    this.pickups = [];
    this.activeConsumption = null;
    this.dungeon = null;
    this.roomStates = new WeakMap();
    this.currentRoomState = null;
  }
}
