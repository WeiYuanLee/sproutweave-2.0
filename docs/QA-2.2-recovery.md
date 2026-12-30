# 2.2-dev.1 recovery candidate — not deployed

The local working environment disconnected after the initial implementation and tests. This branch reconstructs the implementation from the recorded edits against the known deployed 2.1 commit. It is not a byte-for-byte verified copy of the interrupted workspace. Re-run all tests on this commit before merging or deploying.

Observed in the original workspace, before disconnect (not asserted for this recovered commit):
- Production and Playables builds succeeded.
- 20/20 Node tests passed before final map-art adjustment.
- All five expeditions solved with three stars in four device configurations (20 solutions). Desktop / portrait / landscape used Chromium WebGL; forced fallback used 2.5D. Reward idempotency, undo, home isolation, reload and expansion passed.
- After map-art adjustment, production and Playables builds and all four expedition browser tests passed again. Mobile map screenshot inspected.
- The full existing functional regression and dense performance benchmark had started but their result could not be collected. Do not mark them as PASS.

Scope: five original missions, procedural miniature map, biome-specific terrain colors and decorative edge features; shared legal grid and terrain heights. Home and challenge records remain independent. v5 save migration. Each expedition awards one seed on first eligible claim; the existing tutorial tool unlocks are unchanged.

Formal release gates (physical phone, real players, official platform) remain open.
