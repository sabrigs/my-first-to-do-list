const defaultKey = "todos";
const filters = new Set(["all", "pending", "done"]);

export function createTodoStore({ key = defaultKey } = {}) {
  let items = loadSaved();
  const listeners = new Set();

  window.addEventListener("storage", handleStorageEvent);

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function list(filter = "all") {
    if (!filters.has(filter)) {
      throw new RangeError(`Unknown filter: ${filter}`);
    }

    if (filter === "all") {
      return items;
    }

    return items.filter((todo) => todo.done === (filter === "done"));
  }

  function summary() {
    const done = items.filter((todo) => todo.done).length;
    return { items: items.length, pending: items.length - done, done };
  }

  function add(rawName) {
    items = [...items, createTodo({ name: rawName })];
    commit();
  }

  function rename(id, rawName) {
    replace(id, (todo) => todo.rename(rawName));
  }

  function toggle(id) {
    replace(id, (todo) => todo.toggle());
  }

  function remove(id) {
    if (!items.some((todo) => todo.id === id)) return;
    items = items.filter((todo) => todo.id !== id);
    commit();
  }

  function destroy() {
    window.removeEventListener("storage", handleStorageEvent);
    listeners.clear();
  }

  function replace(id, change) {
    const current = items.find((todo) => todo.id === id);
    if (!current) return;

    const next = change(current);
    if (next === current) return;

    items = items.map((todo) => (todo === current ? next : todo));
    commit();
  }

  function commit() {
    persist();
    notify();
  }

  function notify() {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      // Quota exceeded or blocked: keep running from memory.
    }
  }

  function loadSaved() {
    const raw = localStorage.getItem(key);
    if (raw === null) {
      return [];
    }

    const saved = parseTodos(raw);
    if (saved) {
      return saved;
    }

    localStorage.removeItem(key);
    return [];
  }

  function parseTodos(json) {
    try {
      const todos = JSON.parse(json).map((data) => createTodo(data));
      const ids = new Set(todos.map((todo) => todo.id));
      return ids.size === todos.length ? todos : null;
    } catch {
      return null;
    }
  }

  // Another tab changed storage. Memory is replaced, never written back,
  // except to heal storage after invalid data.
  function handleStorageEvent(event) {
    if (event.storageArea !== localStorage) return;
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

  return {
    subscribe,
    list,
    summary,
    add,
    rename,
    toggle,
    remove,
    destroy,
  };
}

function createTodo(input) {
  const now = new Date().toISOString();
  const data = {
    id: crypto.randomUUID(),
    done: false,
    createdAt: now,
    updatedAt: now,
    ...input,
  };
  data.name = parseName(data.name);
  if (!isValid(data)) throw new TypeError("Invalid todo");

  return {
    ...data,
    rename(rawName) {
      const name = parseName(rawName);
      if (name === data.name) return this;
      return createTodo({ ...data, name, updatedAt: new Date().toISOString() });
    },
    toggle() {
      return createTodo({
        ...data,
        done: !data.done,
        updatedAt: new Date().toISOString(),
      });
    },
  };

  function parseName(rawName) {
    const name = String(rawName ?? "").trim();
    if (name === "") throw new EmptyNameError();
    return name;
  }

  function isValid(value) {
    return (
      typeof value.id === "string" &&
      value.id !== "" &&
      typeof value.done === "boolean" &&
      isIsoDate(value.createdAt) &&
      isIsoDate(value.updatedAt)
    );
  }

  function isIsoDate(value) {
    return typeof value === "string" && !Number.isNaN(Date.parse(value));
  }
}

export class EmptyNameError extends Error {
  constructor() {
    super();
    this.name = "EmptyNameError";
    this.message = "A todo name cannot be empty.";
  }
}
