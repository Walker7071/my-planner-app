import { useSyncExternalStore } from 'react';
import { applyChange, temporaryId, withIds } from './offline';
import { toast } from './toast';

/** Whether this page is open on the phone. On the computer it always comes from the computer itself. */
export const AWAY = !['localhost', '127.0.0.1'].includes(window.location.hostname);

// The phone works on a copy of the lists and never waits for the computer: a change is kept here first, shown at once and
// sent as soon as the computer can be reached. `view` is the copy with the changes that are still waiting.
const PATIENCE = 15_000; // ms for one answer; a computer that is off does not even say no
const REFRESH = 60_000;

let db = null; // without a storage it works too, but only as long as the page is open
let copy = null; // the lists as the computer had them
let received = null; // the answer from which the copy was made, to see whether the next one is any different
let view = null;
let waiting = []; // oldest first
let ids = {}; // temporary id -> the one given by the computer
let lastId = 0;
let state = { online: null, refused: false, syncedAt: null, waiting: 0 };

const watchers = new Set();
const readers = new Set();
const publish = (changes) => {
  state = { ...state, ...changes, waiting: waiting.length };
  watchers.forEach((w) => w());
};
const show = () => {
  view = copy && waiting.reduce(applyChange, copy);
  if (view) readers.forEach((r) => r(view));
};

/** Calls back with all lists whenever they change. */
export const onLists = (reader) => { readers.add(reader); };
const subscribe = (watcher) => { watchers.add(watcher); return () => watchers.delete(watcher); };
/** `online` is null until the first try; `refused` means that the computer answers but does not let this phone in. */
export const useConnection = () => useSyncExternalStore(subscribe, () => state);

const openStorage = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('planner', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('state');
    request.result.createObjectStore('changes', { keyPath: 'n', autoIncrement: true });
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** One transaction; resolves with the result of the request that `work` returns. */
const store = (work) => new Promise((resolve, reject) => {
  if (!db) { resolve(undefined); return; }
  const transaction = db.transaction(['state', 'changes'], 'readwrite');
  const request = work(transaction.objectStore('state'), transaction.objectStore('changes'));
  transaction.oncomplete = () => resolve(request?.result);
  transaction.onabort = () => reject(transaction.error);
});
const read = (key) => store((kept) => kept.get(key));

/** The changes and ids may also come from another window of the planner. */
async function readChanges() {
  if (!db) return;
  ids = { ...ids, ...await read('ids') };
  // Taken over in one go: a change made in between has either been read here or is added after this.
  const kept = await store((_, changes) => changes.getAll());
  waiting = [...kept, ...waiting.filter((w) => w.n < 0)];
}

let loading = null;
const load = () => (loading ??= (async () => {
  db = await openStorage().catch(() => null);
  if (!db) return;
  navigator.storage?.persist?.().catch(() => {}); // so that a full phone does not throw it away
  copy = await read('copy') ?? null;
  state.syncedAt = await read('syncedAt') ?? null;
  await readChanges();
  show();
  publish();
})());

class Unreachable extends Error {
  constructor(refused = false) { super('unreachable'); this.refused = refused; }
}

async function ask(path, options) {
  try {
    const response = await fetch(`/api/${path}`, { ...options, signal: AbortSignal.timeout(PATIENCE) });
    // Tailscale itself answers with 502 when the planner does not run.
    if ([502, 503, 504].includes(response.status)) throw new Unreachable();
    if (response.status === 403) throw new Unreachable(true);
    return { status: response.status, ok: response.ok, result: response.headers.get('X-Change-Result'), text: await response.text() };
  } catch (e) {
    throw e instanceof Unreachable ? e : new Unreachable();
  }
}

/** Returns why the change was not taken over, or nothing. */
async function send(change) {
  const path = withIds(change.path, ids);
  const body = change.body && withIds(JSON.stringify(change.body), ids);
  // It belongs to something that the computer has not taken yet.
  if (waiting.some((w) => w.temp && w !== change && `${path} ${body}`.includes(w.temp))) return undefined;
  const { status, ok, result, text } = await ask(path, {
    method: change.method, body,
    headers: { 'X-Change-Id': change.id, 'X-Change-Age': String(Math.max(0, Date.now() - change.at)), ...(body && { 'Content-Type': 'application/json' }) },
  });
  if (status >= 500) return undefined; // it stays and is sent again the next time
  if (ok && result !== 'older') {
    const made = change.temp && JSON.parse(text).id;
    if (made) ids[change.temp] = made;
    copy = applyChange(copy, { ...change, path, body: body && JSON.parse(body), temp: made });
    received = null;
  }
  waiting = waiting.filter((w) => w !== change);
  await store((kept, changes) => { kept.put(copy, 'copy'); kept.put(ids, 'ids'); return changes.delete(change.n); });
  if (ok) return result ?? undefined;
  return status === 404 ? change.method !== 'DELETE' && 'gone' : 'invalid';
}

const LOST = {
  older: 'The computer had a newer version of a change made here, so that one stays.',
  gone: 'Something you changed here had been deleted on the computer.',
  invalid: 'The computer did not accept a change made here.',
};

async function round() {
  await readChanges();
  try {
    const lost = [];
    for (const change of [...waiting]) lost.push(await send(change));
    const { ok, text } = await ask('lists', { cache: 'no-cache' });
    if (!ok) throw new Unreachable();
    const syncedAt = Date.now();
    if (text !== received) {
      copy = JSON.parse(text);
      received = text;
      await store((kept) => kept.put(copy, 'copy'));
    }
    show();
    await store((kept) => kept.put(syncedAt, 'syncedAt'));
    publish({ online: true, refused: false, syncedAt });
    const reason = lost.find(Boolean);
    if (reason) toast(LOST[reason], { error: true });
  } catch (e) {
    if (!(e instanceof Unreachable)) throw e;
    publish({ online: false, refused: e.refused });
  }
}

/**
 * Two windows of the planner must not send the same change at the same time. A window that Android has put to sleep may hold
 * the turn for ever, so the wait has an end; the computer would notice a change sent twice.
 */
const inTurn = (work) => (navigator.locks
  ? navigator.locks.request('planner-sync', { signal: AbortSignal.timeout(PATIENCE) }, work).catch((e) => { if (e?.name === 'TimeoutError') return work(); throw e; })
  : work());

let running = null;
let again = false;
/** Sends what is waiting and fetches what is new. */
export function sync() {
  if (running) { again = true; return running; }
  running = (async () => {
    await load();
    do {
      again = false;
      await inTurn(round);
    } while (again && state.online);
  })().finally(() => { running = null; });
  return running;
}

export async function list(name) {
  await load();
  // A copy made by an earlier version may lack a list.
  if (!copy?.[name]) await (running ?? sync());
  if (!copy?.[name]) throw new Error(state.refused ? 'refused' : 'away');
  return view[name];
}

/** Takes a change and returns the changed item, as the server would. */
export async function change(path, { method, body }) {
  await load();
  if (!copy) throw new Error('away');
  const entry = { id: crypto.randomUUID(), at: Date.now(), method, path: withIds(path, ids) };
  if (body) entry.body = JSON.parse(withIds(JSON.stringify(body), ids));
  if (method === 'POST' && !path.includes('/')) { lastId = temporaryId(lastId); entry.temp = lastId; }
  const n = await store((_, changes) => changes.add(entry)).catch(() => undefined);
  entry.n = n ?? -entry.at;
  if (!waiting.some((w) => w.n === entry.n)) waiting = [...waiting, entry];
  show();
  publish();
  sync();
  const [name, key] = entry.path.split('/');
  if (name === 'settings') return view.settings;
  if (name === 'days') return view.days.find((d) => d.date === key);
  return view[name].find((x) => x.id === (entry.temp ?? Number(key))) ?? null;
}

export function startSync() {
  sync();
  const whenSeen = () => { if (document.visibilityState === 'visible') sync(); };
  document.addEventListener('visibilitychange', whenSeen);
  window.addEventListener('online', whenSeen);
  setInterval(whenSeen, REFRESH);
}
