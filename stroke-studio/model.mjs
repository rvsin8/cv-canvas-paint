export const SIZE = { width: 960, height: 540 };
export const origin = { x: 480, y: 270 };
const clamp = (v, hi) => Math.max(0, Math.min(hi, Math.round(v)));
export function point(x, y) {
  return { x: clamp(x, SIZE.width), y: clamp(y, SIZE.height) };
}
export function fromRect(rect, x, y) {
  if (rect.width <= 0 || rect.height <= 0) return { ...origin };
  return point((x - rect.left) * SIZE.width / rect.width, (y - rect.top) * SIZE.height / rect.height);
}
export function newSheet() { return { strokes: [], draft: null, cursor: { ...origin } }; }
export function start(sheet, at = sheet.cursor) {
  return sheet.draft ? sheet : { ...sheet, cursor: at, draft: [at] };
}
export function move(sheet, cursor) {
  const last = sheet.draft?.at(-1);
  const append = last && (last.x !== cursor.x || last.y !== cursor.y);
  return { ...sheet, cursor, draft: append ? [...sheet.draft, cursor] : sheet.draft };
}
export function finish(sheet) {
  return sheet.draft ? { ...sheet, strokes: [...sheet.strokes, sheet.draft], draft: null } : sheet;
}
export function cancel(sheet) { return { ...sheet, draft: null }; }
export function undo(sheet) { return sheet.draft ? cancel(sheet) : { ...sheet, strokes: sheet.strokes.slice(0, -1) }; }
export function clear(sheet) { return { ...sheet, strokes: [], draft: null }; }
export function step(sheet, direction, large = false) {
  const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[direction];
  if (!delta) return sheet;
  const size = large ? 36 : 9;
  return move(sheet, point(sheet.cursor.x + size * delta[0], sheet.cursor.y + size * delta[1]));
}
export function path(points) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('');
}
