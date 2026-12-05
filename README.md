# Aisle

A shopping list that learns your supermarket's layout. The order you tick items off in is the order they appear next time.

## Put it on your iPhone (GitHub Pages)
1. Create a public repo (e.g. `aisle`) and upload every file in this folder to it.
2. Go to repo Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
3. After about a minute, open `https://<username>.github.io/aisle/` in Safari on the iPhone.
4. Tap Share → Add to Home Screen.

Your list lives in the home-screen app's own storage. Use Menu → Back up list now and then.

## Updating
If you change any file, bump `VERSION` in `sw.js` so phones pick up the new version.

## How the order learning works
- Each tick tells the app: this item comes after the one ticked just before it, and before everything still on the list.
- An item only moves if the current order contradicts that, so what the app knows about items not on today's list stays intact.
- New items sit at the bottom (marked NEW) until they're bought once.
- Undo straight after a mis-tap reverses what the tick taught.
- 3 hours without a tick ends the trip: ticked items are cleared, unticked items stay on the list.

## Looks and shopping mode
- Menu → **Look**: Market, Receipt, Route (your shop as a metro line) or Tiles. The choice is remembered on the phone.
- **Shop** button (top right): one big "Next" item with a Got it button, the rest underneath. "Not here – skip" moves an item to the end for this trip. **Stop** leaves shopping mode.

## Credits
Drawings: [OpenMoji](https://openmoji.org), the open-source emoji and icon project. License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `icons.js` contains recoloured, cropped versions of OpenMoji black SVGs.
Fonts in `fonts/` (Nunito, Inter, Space Grotesk, Fredoka, IBM Plex Mono) are under the SIL Open Font License 1.1, via Fontsource.
