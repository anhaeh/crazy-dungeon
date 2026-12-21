# Quest log: design

Approved by the user in conversation on 2026-12-21.

**Intent.** Bring back the original game's quest log so the player can review everything that happened in the current dungeon; today it only shows in 2 s toasts.

**Behaviour**
- New "Quest log" button in the ≡ menu opens the full history of the current dungeon.
- Newest entry first, always.
- The history is truncated when a new dungeon begins; its first entry is "Begin dungeon N". Loading a save restarts the dungeon, so the log starts fresh. Saves are unchanged.
- Each kind has its own icon: attack, critical, monster attack, monster death, gold, drop, item picked, item discarded, skill, healing, level up, NPC/chest, purchase, dungeon start, hero death (and victory). Existing pixel art where there is some, same-style drawings where not.
- Not logged: steps, bumps, target selection, fog.
- Texts in English, like the rest of the game.

**Look.** Centred window, 75% of the viewport height and nearly full width, scrollable, game font (first monospace 1.25rem; changed by the user), minimap frame (`minimap-frame.png` 9-slice). Closes with ✕ or a tap outside.

**Rules touched.** The monster's counter-hit must say which monster dealt it; discarding an item must emit an event; events must carry enough data to log without parsing toast texts.

**Approaches**
1. *Picked:* a separate log that listens to the event bus. Same in 2D and 3D, keeps rules free of texts.
2. Log inside the game state: mixes texts with rules and would touch the state saves are taken from.
3. Copy the toasts: loses the event kind and the damage.

**Non-goals.** Persisting the log, filters, logs of previous dungeons.

**Left to the builder.** Exact wording, icon drawings, file layout.
