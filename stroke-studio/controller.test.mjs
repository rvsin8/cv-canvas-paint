import test from 'node:test';
import assert from 'node:assert/strict';

class Element {
  listeners = new Map(); attributes = new Map(); children = []; textContent = '';
  capturedPointers = new Set();
  setPointerCapture(id) { this.capturedPointers.add(id); }
  hasPointerCapture(id) { return this.capturedPointers.has(id); }
  releasePointerCapture(id) {
    if (this.capturedPointers.delete(id)) this.dispatch('lostpointercapture', { pointerId: id });
  }
  getBoundingClientRect() { return { left: 0, top: 0, width: 960, height: 540 }; }
  addEventListener(event, fn) { this.listeners.set(event, fn); }
  dispatch(event, values = {}) { return this.listeners.get(event)?.({ preventDefault() {}, ...values }); }
  setAttribute(key, value) { this.attributes.set(key, String(value)); }
  toggleAttribute(key, on) { if (on) this.attributes.set(key, ''); else this.attributes.delete(key); }
  replaceChildren(...items) { this.children = items; }
  append(...items) { this.children.push(...items); }
}
const elements = new Map();
const element = (id) => {
  if (!elements.has(id)) elements.set(id, new Element());
  return elements.get(id);
};
globalThis.document = { getElementById: element, querySelector: element, createElementNS: () => new Element() };
globalThis.window = new Element();
let request;
Object.defineProperty(globalThis, 'navigator', { configurable:true, value: { mediaDevices: {
  getUserMedia: (options) => request(options),
} } });
await import('./studio.mjs');

test('keyboard event wiring produces inspectable ink and shortcut undoes it', () => {
  element('free').dispatch('click');
  const pad = element('drawing');
  document.activeElement = pad;
  pad.dispatch('focus');
  pad.dispatch('keydown', { key: ' ' });
  pad.dispatch('keydown', { key: 'ArrowRight' });
  pad.dispatch('keydown', { key: 'Enter' });
  assert.equal(element('tally').textContent, '1 stroke');
  assert.equal(element('ink').children.length, 1);
  assert.equal(element('ink').children[0].attributes.get('d'), 'M480 270L489 270');
  element('main').dispatch('keydown', { key: 'z', ctrlKey: true });
  assert.equal(element('tally').textContent, '0 strokes');
});
test('off-by-default camera permission, cancellation and pagehide stop tracks', async () => {
  const button = element('camera-toggle');
  assert.equal(element('camera').srcObject, undefined);
  const makeStream = () => {
    const track = Object.assign(new Element(), { stopped:false, stop() { this.stopped = true; } });
    return { track, getTracks: () => [track], getVideoTracks: () => [track] };
  };
  const late = makeStream();
  let complete;
  request = (options) => {
    assert.deepEqual(options, { video: true, audio: false });
    return new Promise((resolve) => { complete = resolve; });
  };
  const pending = button.dispatch('click');
  await button.dispatch('click');
  complete(late);
  await pending;
  assert.equal(late.track.stopped, true);
  assert.equal(element('camera').srcObject, null);
  request = async () => { const error = new Error(); error.name = 'NotAllowedError'; throw error; };
  await button.dispatch('click');
  assert.match(element('camera-status').textContent, /not granted/);
  const active = makeStream();
  request = async () => active;
  await button.dispatch('click');
  assert.equal(element('camera').srcObject, active);
  window.dispatch('pagehide');
  assert.equal(active.track.stopped, true);
  assert.equal(element('camera').hidden, true);
});

test('interrupted pointer drafts release capture without committing old ink', () => {
  element('free').dispatch('click');
  element('reset').dispatch('click');
  const pad = element('drawing');
  const send = (type, pointerId, clientX, clientY) =>
    pad.dispatch(type, { pointerId, clientX, clientY, button: 0 });
  send('pointerdown', 5, 20, 30);
  send('pointerup', 5, 40, 50);
  assert.equal(element('tally').textContent, '1 stroke');
  for (const kind of ['blur', 'pagehide']) {
    send('pointerdown', 6, 60, 70);
    send('pointermove', 6, 80, 90);
    assert.equal(element('draft').children.length, 1);
    assert.equal(pad.hasPointerCapture(6), true);
    window.dispatch(kind);
    assert.equal(element('feedback').textContent, 'Unfinished stroke discarded.');
    assert.equal(pad.hasPointerCapture(6), false);
    assert.equal(element('draft').children.length, 0);
    send('pointerup', 6, 90, 100);
    assert.equal(element('tally').textContent, '1 stroke');
  }
  send('pointerdown', 7, 60, 70);
  send('pointerup', 7, 80, 90);
  assert.equal(element('tally').textContent, '2 strokes');
  assert.equal(element('ink').children[1].attributes.get('d'), 'M60 70L80 90');
});

test('window blur also cancels a keyboard draft and preserves completed ink', () => {
  const pad = element('drawing');
  element('pier').dispatch('click');
  element('free').dispatch('click');
  element('reset').dispatch('click');
  document.activeElement = pad;
  pad.dispatch('focus');
  for (const key of [' ', 'ArrowRight', 'Enter', ' ', 'ArrowDown']) {
    pad.dispatch('keydown', { key });
  }
  assert.equal(element('tally').textContent, '1 stroke');
  assert.equal(element('draft').children.length, 1);
  window.dispatch('blur');
  assert.equal(element('tally').textContent, '1 stroke');
  assert.equal(element('draft').children.length, 0);
  for (const key of [' ', 'ArrowUp', 'Enter']) pad.dispatch('keydown', { key });
  assert.equal(element('tally').textContent, '2 strokes');
});
