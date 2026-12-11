// Tests for the weapon shop logic (weapons.js) and how weapons change the melee swing (player.js)
describe("Weapons", function () {
	let player;

	function fakeEnemy(x, y) {
		return {
			health: 100,
			getHitbox: () => ({ x: x, y: y, width: 34, height: 34 }),
			takeDamage: function (amount) { this.health -= amount; }
		};
	}

	beforeEach(function () {
		if (typeof createVector !== "function") {
			window.createVector = (x, y) => ({ x: x, y: y });
		}
		// never touch the real saved game when the specs run
		spyOn(window, "savePlayerProfile").and.returnValue(true);
		spyOn(window, "saveWeaponProfile").and.returnValue(true);
		player = new Player(null, null, null, null, null, null, null, null, 500, 300);
		for (const weapon of WEAPONS) {
			weapon.attackFrames = { left: [], right: [], down: [weapon.id + "-down"], up: [weapon.id + "-up"] };
		}
		player.gold = 1000;
		equipWeapon(player, "sword");   // hands the sword's (stubbed) pictures to the player
	});

	it("sells the axe and the hammer for 300 gold each, and the sword is free", function () {
		expect(getWeaponDefinition("sword").price).toBe(0);
		expect(getWeaponDefinition("axe").price).toBe(300);
		expect(getWeaponDefinition("hammer").price).toBe(300);
		expect(getWeaponDefinition("spoon")).toBeNull();
	});

	it("starts owning and holding only the sword", function () {
		expect(player.ownedWeapons).toEqual(["sword"]);
		expect(player.equippedWeaponId).toBe("sword");
		expect(player.getMeleeDamage()).toBe(player.meleeDamage);
	});

	it("buying a weapon takes 300 gold, owns it and equips it", function () {
		const result = purchaseWeapon(player, "axe");

		expect(result.success).toBe(true);
		expect(player.getGold()).toBe(700);
		expect(player.ownedWeapons).toContain("axe");
		expect(player.equippedWeaponId).toBe("axe");
		expect(player.weaponDamageBonus).toBe(getWeaponDefinition("axe").damageBonus);
		expect(player.attackFrames).toBe(getWeaponDefinition("axe").attackFrames);
		expect(window.saveWeaponProfile).toHaveBeenCalled();
	});

	it("does not sell a weapon the player cannot afford", function () {
		player.gold = 299;

		const result = purchaseWeapon(player, "hammer");

		expect(result.success).toBe(false);
		expect(result.reason).toBe("insufficient_gold");
		expect(player.getGold()).toBe(299);
		expect(player.ownedWeapons).toEqual(["sword"]);
		expect(player.equippedWeaponId).toBe("sword");
	});

	it("does not charge twice for a weapon the player already owns", function () {
		purchaseWeapon(player, "axe");

		const result = purchaseWeapon(player, "axe");

		expect(result.success).toBe(false);
		expect(result.reason).toBe("already_owned");
		expect(player.getGold()).toBe(700);
	});

	it("rejects a weapon that does not exist", function () {
		expect(purchaseWeapon(player, "spoon")).toEqual({ success: false, reason: "invalid_weapon" });
		expect(player.getGold()).toBe(1000);
	});

	it("switches between owned weapons but not to ones it does not own", function () {
		purchaseWeapon(player, "axe");

		expect(equipWeapon(player, "hammer")).toBe(false);
		expect(player.equippedWeaponId).toBe("axe");
		expect(equipWeapon(player, "sword")).toBe(true);
		expect(player.equippedWeaponId).toBe("sword");
		expect(player.weaponDamageBonus).toBe(0);
	});

	it("deals the weapon's extra damage on top of upgrades", function () {
		purchaseWeapon(player, "hammer");
		player.current_image = 3; // facing right
		const enemy = fakeEnemy(555, 308);

		player.startSwing();
		for (let i = 0; i < MELEE.duration; i++) player.updateSwing([enemy]);

		expect(enemy.health).toBe(100 - (MELEE.damage + getWeaponDefinition("hammer").damageBonus));
	});

	describe("saved weapons", function () {
		it("falls back to the sword for missing or broken data", function () {
			expect(normalizeWeaponProfile(null)).toEqual(defaultWeaponProfile());
			expect(normalizeWeaponProfile("axe")).toEqual(defaultWeaponProfile());
			expect(normalizeWeaponProfile({ owned: "axe", equipped: 7 })).toEqual(defaultWeaponProfile());
		});

		it("keeps valid weapons, drops unknown ones and never loses the sword", function () {
			expect(normalizeWeaponProfile({ owned: ["hammer", "spoon"], equipped: "hammer" }))
				.toEqual({ owned: ["sword", "hammer"], equipped: "hammer" });
		});

		it("will not equip a weapon that is not owned", function () {
			expect(normalizeWeaponProfile({ owned: ["sword"], equipped: "axe" }).equipped).toBe("sword");
		});

		it("restores owned and equipped weapons onto the player", function () {
			restoreWeaponProfile(player, { owned: ["sword", "axe"], equipped: "axe" });

			expect(player.ownedWeapons).toEqual(["sword", "axe"]);
			expect(player.equippedWeaponId).toBe("axe");
			expect(player.weaponDamageBonus).toBe(getWeaponDefinition("axe").damageBonus);
		});

		it("round-trips through storage", function () {
			const store = {};
			const fakeStorage = {
				getItem: key => (key in store ? store[key] : null),
				setItem: (key, value) => { store[key] = value; }
			};
			spyOn(window, "getPlayerProfileStorage").and.returnValue(fakeStorage);
			window.saveWeaponProfile.and.callThrough();
			purchaseWeapon(player, "hammer");

			expect(loadWeaponProfile()).toEqual({ owned: ["sword", "hammer"], equipped: "hammer" });
		});

		it("loads the default profile when nothing is stored or storage is unavailable", function () {
			spyOn(window, "getPlayerProfileStorage").and.returnValue(null);
			expect(loadWeaponProfile()).toEqual(defaultWeaponProfile());
		});
	});

	describe("swing pictures", function () {
		it("shows nothing special when a direction has no picture yet", function () {
			player.current_image = 3; // facing right: the stubbed weapons have no right pictures
			player.startSwing();

			expect(player.getAttackSprite()).toBeNull();
			expect(player.getSwingTilt()).toBe(0);
		});

		it("uses the same picture for the whole swing when there is only one, and tilts it", function () {
			purchaseWeapon(player, "hammer");
			player.current_image = 7; // facing up
			player.startSwing();

			expect(player.getAttackSprite()).toBe("hammer-up");
			for (let i = 0; i < MELEE.strikeFrame; i++) player.updateSwing([]);
			expect(player.getAttackSprite()).toBe("hammer-up");
			expect(player.getSwingTilt()).not.toBe(0);
		});

		it("uses the wind-up and strike pictures when a weapon has two", function () {
			getWeaponDefinition("sword").attackFrames.up = ["windup", "strike"];
			player.current_image = 7;
			player.startSwing();

			expect(player.getAttackSprite()).toBe("windup");
			for (let i = 0; i < MELEE.strikeFrame; i++) player.updateSwing([]);
			expect(player.getAttackSprite()).toBe("strike");
			expect(player.getSwingTilt()).toBe(0);
		});
	});
});