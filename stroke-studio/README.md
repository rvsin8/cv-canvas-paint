# Stroke Studio · Harbor exercises

A browser rehearsal for Air Draw, built as a small set of harbor field notes. Follow the numbered rings of Pier Turn or Inlet Walk in a single stroke. A line may pass through several rings; the studio checks progress along each segment, in order. The result is practice feedback, not a gesture-recognition score or handwriting grade.

Run from a local server in this directory:

```sh
python3 -m http.server 8788 --bind 127.0.0.1
# Open http://127.0.0.1:8788/
node --test *.test.mjs
```

A practice trace starts the keyboard cursor at ring 1. Tab to the sheet, press Space, use arrows (Shift+arrows for larger hops), and press Enter to lift. Pointer users start the stroke on the first ring. Use Undo to remove the most recent stroke, or Try a fresh trace to go back to the first ring. Free Sheet keeps its ink separately while you switch to a practice exercise.

The original Python app is unchanged. This sibling uses plain JavaScript/SVG; the optional camera button opens a local mirror only. The camera is off by default. No audio, recording, network upload, or browser hand tracking.
