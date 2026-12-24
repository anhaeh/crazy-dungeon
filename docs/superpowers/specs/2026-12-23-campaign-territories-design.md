# Campaign territories — design

## Goal

Campaign Mode opens on a territory select styled like the mockup: six voxel dioramas, each with its name and the portraits of the monsters that live there. Each territory is played on a dungeon theme that already exists.

## Territories

Fixed circular order. 100 kills still open the next one. Clearing the sixth wins the run.

| Id | Name | Theme |
|---|---|---|
| `village` | Village | cave |
| `swamp` | Swamp | swamp |
| `crypt` | Crypt | crypt |
| `frozen_village` | Frozen Village | plateau |
| `ashen_town` | Ashen Town | inferno |
| `ruins` | Ruins | plateau |

Frozen Village and Ruins share Plateau, so they spawn the same native monsters.

## Screen

- Title: "Choose your territory".
- Each card: diorama `public/assets/campaign/<id>.png`, name, native monster portraits.
- Selecting a card fills the panel with the blurb and the route of territory names.
- Buttons stay "Choose Map" and "Back".
- Portrait phones use 2 columns.

## Dioramas

`node tools/gen-territories.mjs` builds each scene with the voxel modeller and writes an isometric PNG. Scenes:

- Village: grass island, blue-roof houses, fountain, tree.
- Swamp: mud and water, dead tree, hut, reeds.
- Crypt: stone, mausoleum, gravestones, braziers.
- Frozen Village: snow, snowy houses, pines, fountain.
- Ashen Town: dark stone, burnt houses, lava river.
- Ruins: grass and stone, broken arches, pool.

## Code

- `CampaignMap` ids replace `DungeonTheme` as the campaign map id.
- `campaignTheme(s)` returns the theme of the current territory.
- HUD shows the territory name, e.g. `Frozen Village 47/100`.
- Classic and Adventure are unchanged.
