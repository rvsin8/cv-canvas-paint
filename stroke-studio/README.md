# Stroke Studio

A browser-side input bench for Air Draw. Practice where a stroke starts and ends before trying the original Python hand-gesture app. Every tap or drag is one undoable stroke. Keyboard drawing has the same start, finish, cancel and undo states.

Open from a local server in this directory:

```sh
python3 -m http.server 8788 --bind 127.0.0.1
# Open http://127.0.0.1:8788/
node --test model.test.mjs controller.test.mjs
```

The new companion is plain JavaScript and SVG, not a rewrite of `main.py`. Its optional camera is a dimmed local mirror. It starts only after you press the preview button and grant permission, requests no audio, and stops when toggled off or when leaving the page. No upload, recording, storage, third-party assets or dependencies. There is **no browser hand tracker**.

For a manual check without a camera: Tab to the drawing surface, press Space, move with the arrows, and press Space again. One stroke should appear; Ctrl/Command+Z should remove it. Try a touch or mouse stroke and cancel a keyboard stroke with Escape. Shrink the window to a phone width and check that the controls never cover the paper.
