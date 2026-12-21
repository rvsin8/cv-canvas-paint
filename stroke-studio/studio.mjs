import { cancel, clear, finish, fromRect, move, newSheet, path, start, step, undo } from './model.mjs';
const get = (id) => document.getElementById(id);
const el = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);
const pad = get('drawing'), paper = get('paper'), ink = get('ink'), draft = get('draft'), cursor = get('cursor');
const tally = get('tally'), undoButton = get('undo'), reset = get('reset'), feedback = get('feedback');
const camera = get('camera'), cameraButton = get('camera-toggle'), cameraStatus = get('camera-status');
let sheet = newSheet(), pointerId = null, keyboard = false, preview = null, requestId = 0, pending = false;
function mark(points) {
  if (points.length === 1) {
    const dot = el('circle');
    dot.setAttribute('cx', points[0].x);
    dot.setAttribute('cy', points[0].y);
    dot.setAttribute('r', '3.5');
    return dot;
  }
  const line = el('path');
  line.setAttribute('d', path(points));
  return line;
}
function render(previous) {
  if (!previous || previous.strokes !== sheet.strokes) ink.replaceChildren(...sheet.strokes.map(mark));
  if (!previous || previous.draft !== sheet.draft) draft.replaceChildren(...(sheet.draft ? [mark(sheet.draft)] : []));
  cursor.toggleAttribute('hidden', !keyboard || document.activeElement !== pad);
  cursor.setAttribute('cx', sheet.cursor.x);
  cursor.setAttribute('cy', sheet.cursor.y);
  get('coordinates').textContent = `${sheet.cursor.x} : ${sheet.cursor.y}`;
  tally.textContent = `${sheet.strokes.length} ${sheet.strokes.length === 1 ? 'stroke' : 'strokes'}`;
  // Keep controls focusable so the browser never drops focus after an undo or clear.
  undoButton.setAttribute('aria-disabled', String(!sheet.draft && !sheet.strokes.length));
  reset.setAttribute('aria-disabled', String(!sheet.draft && !sheet.strokes.length));
  undoButton.disabled = false;
  reset.disabled = false;
  pad.setAttribute('aria-label', `Drawing surface. ${tally.textContent}${sheet.draft ? ', stroke in progress' : ''}`);
}
function set(next, message) {
  const previous = sheet;
  sheet = next;
  render(previous);
  if (message) feedback.textContent = message;
}
function getPoint(e) { return fromRect(paper.getBoundingClientRect(), e.clientX, e.clientY); }
function endPointer() {
  const id = pointerId;
  pointerId = null;
  if (id != null && pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
}
pad.addEventListener('pointerdown', (e) => {
  if (pointerId != null || e.button !== 0) return;
  keyboard = false;
  pointerId = e.pointerId;
  pad.setPointerCapture(pointerId);
  set(start(cancel(sheet), getPoint(e)), 'Stroke started.');
});
pad.addEventListener('pointermove', (e) => {
  if (pointerId !== e.pointerId) return;
  const points = e.getCoalescedEvents?.() ?? [];
  set(points.length ? points.reduce((acc, item) => move(acc, getPoint(item)), sheet) : move(sheet, getPoint(e)));
});
pad.addEventListener('pointerup', (e) => {
  if (pointerId !== e.pointerId) return;
  endPointer();
  set(finish(move(sheet, getPoint(e))), 'Stroke saved.');
});
const abortPointer = (e) => {
  if (pointerId !== e.pointerId) return;
  endPointer();
  set(cancel(sheet), 'Unfinished stroke discarded.');
};
pad.addEventListener('pointercancel', abortPointer);
pad.addEventListener('lostpointercapture', abortPointer);
pad.addEventListener('focus', () => { keyboard = true; render(sheet); });
pad.addEventListener('blur', () => {
  if (pointerId == null && sheet.draft) set(cancel(sheet), 'Unfinished stroke discarded.');
  else render(sheet);
});
pad.addEventListener('keydown', (e) => {
  if (pointerId != null || e.metaKey || e.ctrlKey || e.altKey) return;
  keyboard = true;
  if (e.key.startsWith('Arrow')) { e.preventDefault(); set(step(sheet, e.key, e.shiftKey)); }
  else if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (!e.repeat) set(sheet.draft ? finish(sheet) : start(sheet), sheet.draft ? 'Stroke saved.' : 'Stroke started.');
  } else if (e.key === 'Escape' && sheet.draft) {
    e.preventDefault(); set(cancel(sheet), 'Unfinished stroke discarded.');
  }
});
function undoStroke() {
  if (!sheet.draft && !sheet.strokes.length) return;
  endPointer();
  set(undo(sheet), sheet.draft ? 'Unfinished stroke discarded.' : 'Last stroke removed.');
}
undoButton.addEventListener('click', undoStroke);
reset.addEventListener('click', () => {
  if (!sheet.draft && !sheet.strokes.length) return;
  endPointer(); set(clear(sheet), 'Sheet cleared.');
});
document.querySelector('main').addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
    e.preventDefault(); undoStroke();
  }
});
function stopCamera(status = 'Off. You can draw without it.') {
  requestId += 1;
  pending = false;
  const stream = preview;
  preview = null;
  for (const track of stream?.getTracks() ?? []) track.stop();
  camera.srcObject = null;
  camera.hidden = true;
  cameraButton.textContent = 'Start camera preview';
  cameraStatus.textContent = status;
}
cameraButton.addEventListener('click', async () => {
  if (preview || pending) { stopCamera(); return; }
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = 'Preview unavailable here. Use localhost or HTTPS; drawing still works.';
    return;
  }
  const id = ++requestId;
  pending = true;
  cameraButton.textContent = 'Cancel preview';
  cameraStatus.textContent = 'Waiting for browser permission…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    if (id !== requestId) { stream.getTracks().forEach((t) => t.stop()); return; }
    pending = false;
    preview = stream;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (preview === stream) stopCamera('The browser ended the preview. Drawing still works.');
      }, { once: true });
    }
    camera.srcObject = stream;
    camera.hidden = false;
    cameraButton.textContent = 'Stop camera preview';
    cameraStatus.textContent = 'On. Preview stays in this tab.';
  } catch (error) {
    if (id === requestId) stopCamera(error?.name === 'NotAllowedError'
      ? 'Permission not granted. Drawing still works.'
      : 'No camera preview available. Drawing still works.');
  }
});
window.addEventListener('pagehide', () => stopCamera());
render();
