z wright
mamadou
nate
victor

## Gold, safe town, and upgrades

After character selection, use the arrow keys to explore the safe
town. Press **H** to return beside the shopkeeper. Walk to the shopkeeper near
the `UPGRADE SHOP` sign and press **E** to
open the shop. Buy Sword Mastery, Vitality, or Agility with the on-screen
buttons or keys **1**, **2**, and **3**; press **Escape** or select **Close
Shop** to leave. Walk to the dungeon gate and press **E** to start a run. Clear
a dungeon level to return to town; dying also returns the player to town.

Enemies drop gold when defeated; walk into the coins to collect it. Gold and
upgrade levels are saved in browser `localStorage` under
`mageQuest.playerProfile`. Sword Mastery adds 5
melee damage per purchase, Vitality adds 20 maximum and current health, and
Agility adds 10% of the base movement speed. Upgrade prices increase by 25%
per purchase, rounded up. Dying removes your carried gold and all uncollected
dungeon drops; purchased upgrades are kept.

Press **F3** while in a dungeon to toggle the performance overlay. It reports
FPS, average frame time, active enemies, path calculations, enemy AI time, and
collision checks.