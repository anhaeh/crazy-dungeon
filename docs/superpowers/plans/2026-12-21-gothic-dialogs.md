# Gothic dialogs Implementation Plan

**Goal:** Give every in-game sheet the stone/bronze look of the user's mock.
**Architecture:** A script draws small 9-slice PNGs; the shared sheet and its CSS use them. Core dialogs carry a `highlights` list that the UI paints gold.
**Spec:** `docs/superpowers/specs/2026-12-21-gothic-dialogs-design.md`
**Constraints:** wording and open/close behaviour unchanged; nothing pushed.

- [x] **1. Highlights.** `NpcDialog.highlights?: string[]`, filled in `talk` (`core/rules/npcs.ts`): zombie `['5 floors down', boss]`, viking `['+3%', '<cost> gold coins']`, monk `['<cost> gold coins']`. Tests: values per NPC, each contained in the text.
- [x] **2. Sheet and dialog DOM.** `SheetOptions.portrait?: string` draws `.sheet__portrait` before the title. NPC dialog passes it, wraps highlights in `<strong class="dialog__hl">` and marks non-primary options `is-secondary`; the primary is the last non-close option, else the only one. Merchant passes its portrait; Cancel, menu entries but Retreat, and Discard beside Use are secondary. Tests: portrait, highlighted text intact, a missing highlight is ignored, primary per option set.
- [x] **3. Art and CSS.** `tools/gen-dialog-kit.mjs` writes `public/assets/ui/hud/dialog-{frame,slot,btn,btn-secondary,fill}.png`; `overlay.css` sheet section uses them. Quest log keeps its frame, size and monospace text.
- [x] **4. Check.** `npm test`, `npm run build`, screenshots at 360×640 and 390×844 of every sheet: long text, disabled option, scrolling merchant.
