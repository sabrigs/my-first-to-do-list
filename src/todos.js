const DEFAULT_KEY = "todos";
const FILTERS = new Set(["all", "pending", "done"]);

export class EmptyNameError extends Error {
  constructor() {
    super();
    this.name = "EmptyNameError";
    this.message = "A todo name cannot be empty.";
  }
}

/**
 * Creates a todo list that keeps its state in memory, mirrors it to a Web
 * Storage object and stays in sync with other tabs. It never touches the DOM.
 *
 * @param {object} [options]
 * @param {Storage} [options.storage] Any Web Storage object. Defaults to
 *   localStorage, or memory only when storage is unavailable.
 * @param {string} [options.key] Storage key. Defaults to "todos".
 */
export function createTodos({
  storage = getDefaultStorage(),
  key = DEFAULT_KEY,
} = {}) {
  let items = loadSaved();
  const listeners = new Set();

  const listensToStorage =
    Boolean(storage) && typeof globalThis.addEventListener === "function";
  if (listensToStorage)
    globalThis.addEventListener("storage", handleStorageEvent);

  return Object.freeze({
    subscribe,
    list,
    summary,
    add,
    rename,
    toggle,
    remove,
    destroy,
  });

  // --- queries -------------------------------------------------------------

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function list(filter = "all") {
    if (!FILTERS.has(filter)) throw new RangeError(`Unknown filter: ${filter}`);
    const visible =
      filter === "all"
        ? items
        : items.filter((todo) => todo.done === (filter === "done"));
    return Object.freeze([...visible]);
  }

  function summary() {
    const done = items.filter((todo) => todo.done).length;
    return Object.freeze({
      items: items.length,
      pending: items.length - done,
      done,
    });
  }

  // --- commands ------------------------------------------------------------

  function add(rawName) {
    const name = cleanName(rawName);
    const now = new Date().toISOString();
    const todo = Object.freeze({
      id: crypto.randomUUID(),
      name,
      done: false,
      createdAt: now,
      updatedAt: now,
    });
    items = [...items, todo];
    commit();
  }

  function rename(id, rawName) {
    const name = cleanName(rawName);
    const current = items.find((todo) => todo.id === id);
    if (!current || current.name === name) return;
    update(id, () => ({ name }));
  }

  function toggle(id) {
    update(id, (todo) => ({ done: !todo.done }));
  }

  function remove(id) {
    if (!items.some((todo) => todo.id === id)) return;
    items = items.filter((todo) => todo.id !== id);
    commit();
  }

  function destroy() {
    if (listensToStorage)
      globalThis.removeEventListener("storage", handleStorageEvent);
    listeners.clear();
  }

  // --- internals -----------------------------------------------------------

  function update(id, makeChange) {
    const current = items.find((todo) => todo.id === id);
    if (!current) return;
    const next = Object.freeze({
      ...current,
      ...makeChange(current),
      updatedAt: new Date().toISOString(),
    });
    items = items.map((todo) => (todo.id === id ? next : todo));
    commit();
  }

  function commit() {
    persist();
    notify();
  }

  function notify() {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        console.error(error);
      }
    }
  }

  // Memory is the source of truth: a failed write is ignored and the app keeps working.
  function persist() {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(items));
    } catch {
      // Storage is full or blocked. The list lives on in memory.
    }
  }

  function loadSaved() {
    if (!storage) return [];
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      return [];
    }
    if (raw === null) return [];
    const saved = parseTodos(raw);
    if (saved) return saved;
    try {
      storage.removeItem(key); // corrupt or wrong shape: start fresh
    } catch {
      // Nothing more to do.
    }
    return [];
  }

  // Another tab changed storage. Memory is replaced, never written back,
  // except to heal storage after invalid data.
  function handleStorageEvent(event) {
    if (event.storageArea !== storage) return;
    if (event.key !== null && event.key !== key) return;

    let next;
    if (event.key === null || event.newValue === null) {
      next = [];
    } else {
      next = parseTodos(event.newValue);
      if (!next) {
        persist();
        return;
      }
    }

    if (JSON.stringify(next) === JSON.stringify(items)) return;
    items = next;
    notify();
  }
}

function getDefaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // Accessing localStorage can throw when storage is blocked.
  }
}

function cleanName(rawName) {
  const name = String(rawName ?? "").trim();
  if (name === "") throw new EmptyNameError();
  return name;
}

function isIsoDate(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isTodo(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof value.id === "string" &&
    value.id !== "" &&
    typeof value.name === "string" &&
    value.name.trim() !== "" &&
    typeof value.done === "boolean" &&
    isIsoDate(value.createdAt) &&
    isIsoDate(value.updatedAt)
  );
}

// Returns a list of frozen todos, or null when the JSON is not a valid todo list.
function parseTodos(json) {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(data) || !data.every(isTodo)) return null;
  if (new Set(data.map((todo) => todo.id)).size !== data.length) return null;
  return data.map(({ id, name, done, createdAt, updatedAt }) =>
    Object.freeze({ id, name, done, createdAt, updatedAt }),
  );
}
