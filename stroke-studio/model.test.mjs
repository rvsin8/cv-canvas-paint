import test from 'node:test';
import assert from 'node:assert/strict';
import { cancel, clear, finish, fromRect, move, newSheet, path, point, start, step, undo } from './model.mjs';
test('keyboard arrow moves pen and a complete stroke is undoable in one operation', () => {
  const s = newSheet();
  const line = finish(step(step(start(s), 'ArrowRight'), 'ArrowDown', true));
  assert.equal(path(line.strokes[0]), 'M480 270L489 270L489 306');
  assert.deepEqual(undo(line).strokes, []);
  assert.deepEqual(s.strokes, []);
});
test('cancellation and undo of an active draft preserve prior ink', () => {
  const committed = finish(start(newSheet(), point(0, 0)));
  const draft = step(start(committed), 'ArrowRight');
  for (const result of [cancel(draft), undo(draft)]) {
    assert.equal(result.draft, null);
    assert.deepEqual(result.strokes, committed.strokes);
  }
  assert.deepEqual(clear(draft).strokes, []);
});
test('pointer mapping hits the same virtual grid at desktop/mobile scale', () => {
  for (const width of [320, 960, 1920]) {
    const box = { left: 17, top: 51, width, height: width * 9 / 16 };
    assert.deepEqual(fromRect(box, box.left+width/2, box.top+box.height/2), { x: 480, y: 270 });
    assert.deepEqual(fromRect(box, -100, 10000), { x: 0, y: 540 });
  }
});
test('a tap commits a dot; duplicate positions don’t grow the draft', () => {
  const s = start(newSheet(), point(120, 120));
  assert.equal(move(s, point(120, 120)).draft, s.draft);
  assert.deepEqual(finish(s).strokes, [[point(120, 120)]]);
});
