# Campaign Mode — design

## Goal

A third game mode, **Campaign**, next to Classic and Adventure. The player picks a map (a dungeon theme) before picking a class, and plays Adventure-style runs (village hub, deepening floors) where every floor is of that theme until 100 monsters are slain; then the next map in a fixed order takes over. Clearing the fifth map wins.

## Player flow

1. Main menu → **Campaign** → **map select** (5 cards: Cave, Crypt, Plateau, Swamp, Inferno; each shows a floor tile of the theme and the portraits of its native monsters) → class select → run.
2. Order is fixed and circular from the chosen map over `['cave', 'crypt', 'plateau', 'swamp', 'inferno']`, e.g. Swamp → Inferno → Cave → Crypt → Plateau.
3. Inside a map the run plays like Adventure Mode: village with the same villagers and captain quest, cave down to floor 1, up-stairs on every floor, boss rooms every 6th floor. Every floor, boss rooms included, uses the map's theme; regular floors only spawn monsters whose `habitats` include it.
4. A line under the HUD status panel shows the map progress, `Swamp 47/100` (both the portrait and the desktop HUD; the floor label stays `D3` / `Village`). Kills on any floor of the current map count.
5. At 100 kills: toast "<Map> cleared! Return to the village"; from then on any portal or up-stairs on a dungeon floor leads to the village. Going down the cave again starts the next map at floor 1: visited floors are dropped, level / items / gold / area are kept.
6. Clearing the fifth map's 100 kills wins the run (`victory`). Death ends the run as in Adventure. Campaign runs cannot be saved (like Adventure).

## Rules

- `GameMode` gains `'campaign'`. A campaign run has `s.adventure` set (so all Adventure behaviour applies) plus `s.adventure.campaign: { order, index, kills, cleared }`.
- `GenInput.theme?: DungeonTheme` forces the theme of regular floors and boss rooms. The rng roll that picks the theme still happens, so Classic/Adventure seeds build the same dungeons as before.
- Area never goes above 7 (`MAX_AREA`), so later boss rooms keep using `boss_7`. Killing `boss_7` only wins outside Campaign.
- Campaign kills never count after the map is cleared (no double victory, no overflow).

## Code

- `core/types.ts`: `GameMode`, `CampaignState`, `AdventureState.campaign?`.
- `core/rules/campaign.ts` (new): `CAMPAIGN_MAPS`, `CAMPAIGN_KILLS`, `MAP_NAMES`, `campaignOrder`, `campaignTheme`, `campaignCleared`, `campaignKill`, `campaignAdvance`.
- `core/state.ts`: `newGame(classId, rng, mode, map?)`; `enterAdventureFloor` passes the forced theme; area capped.
- `core/dungeon/generate.ts`, `core/dungeon/boss.ts`: honour `i.theme`.
- `core/rules/combat.ts`: call `campaignKill`; boss_7 victory only outside Campaign.
- `core/rules/movement.ts`: cleared map → portals/stairs go to the village; village cave → `campaignAdvance` first.
- `ui/screens/map-select.ts` (new) + CSS; `ui/screens/main-menu.ts` button; `main.ts` router; `ui/hud.ts` `campaignProgress` (in `PlayerVitals.campaign`) shown by both HUDs.

## Tests

`tests/core/campaign.test.ts`: circular order; floors and boss rooms forced to the map theme with native monsters; Classic seeds unchanged by the forced-theme option; kill counter, clear toast, portal/stairs to village, next map from floor 1 with floors reset; victory after the 5th map; boss_7 no longer wins in Campaign; area cap. `tests/ui/map-select.test.ts`: 5 cards, picking one calls back with the theme. HUD label test for the campaign suffix.
