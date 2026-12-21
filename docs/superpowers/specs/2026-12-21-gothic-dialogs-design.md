# Gothic dialogs: design

Approved by the user in conversation on 2026-12-21. Reference: a mock image of the zombie dialog supplied by the user.

**Intent.** Make every in-game window match the mock and the gothic HUD kit; today they keep the brown look of the old version.

**Look**
- All sheets (NPC dialogs, menu, bag, stats, merchant, save, confirm): stone and bronze frame with corner rivets, near-black textured fill, gold title, framed ✕, gold rule under the header.
- Framed portrait left of the title for NPCs only, merchant included.
- Quest log keeps its own frame and size, uses the game font (changed by the user afterwards), and takes the new header and ✕.
- Sheets stay at the bottom, detached from the screen edges, with the whole frame visible.
- Main action button is red. With two, side by side, the secondary one ("Maybe later", "Cancel") is dark stone. Disabled ones look dimmed.
- Gold highlights: floors and boss name (zombie), price and +3% (viking), price (monk). Wording unchanged.
- New pixel-art pieces modelled on the mock, 9-sliced so corners don't distort. Current game font.

**Approaches**
1. *Picked:* new 9-slice PNG pieces on the shared sheet.
2. The mock itself as background: has the text baked in and distorts at other sizes.
3. CSS only: loses the texture and rivets.

**Non-goals.** Game rules, how windows open and close, main menu and other full screens.

**Left to the builder.** How highlights are marked in the text, slice sizes, file layout.
