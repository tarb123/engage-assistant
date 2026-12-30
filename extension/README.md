# Engagement Assistant Helper

Browser extension for the Engagement Assistant (https://engagement-assistant.vercel.app). It types your approved comment into LinkedIn's comment box. You press LinkedIn's own Comment button.

## Try it on a laptop (Mac or Windows)

1. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
2. Remove the Chrome Web Store version if it is installed, or two copies will run.
3. Press **Load unpacked** and choose this folder.

## Where things are

- `manifest.json`, `icons/` and the `.js` files next to them: the helper.
- `store/`: store zips, listing text and screenshots, and the Firefox and Safari versions.
- `build-browsers.py`: makes the Firefox and Safari versions again (`python build-browsers.py`).
