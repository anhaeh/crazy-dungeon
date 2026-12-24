# Campaign Territories Implementation Plan

**Goal:** Campaign select shows six voxel territories mapped onto existing dungeon themes.

**Architecture:** Territory ids in `campaign.ts` map to themes. A generator writes isometric PNGs. The select screen reads those images.

## Tasks

1. Update campaign tests for the six territory ids and the theme of each.
2. Change `campaign.ts`, `types.ts`, `state.ts` and `main.ts` so a campaign map is a territory id.
3. Generate dioramas and point the select screen at them, with portraits on each card.
4. Run tests, build, and check the screen in the browser.
