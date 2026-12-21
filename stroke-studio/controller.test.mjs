import test from 'node:test';
import assert from 'node:assert/strict';

class Element {
  listeners = new Map(); attributes = new Map(); children = []; textContent = '';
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
