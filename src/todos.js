const filters = new Set(["all", "pending", "done"]);

export function createTodos({ key = "todos" } = {}) {
  let items = loadSaved();
  const listeners = new Set();

  function list(filter = "all") {
    if (!filters.has(filter)) {
      throw new RangeError(`Unknown filter: ${filter}`);
    }
    if (filter === "all") return items;
    return items.filter((todo) => todo.done === (filter === "done"));
  }

  function summary() {
    const done = items.filter((todo) => todo.done).length;
    return { items: items.length, pending: items.length - done, done };
  }

  function add(rawName) {
    const todo = createTodo({ name: rawName });
    if (!todo) return false;
    items = [...items, todo];
    commit();
    return true;
  }

  function update(id, changes) {
    const current = items.find((todo) => todo.id === id);
    if (!current) return true;

    const next = structuredClone(current);
    if ("name" in changes) {
      next.name = parseName(changes.name);
      if (next.name === null) return false;
    }
    if ("done" in changes) next.done = Boolean(changes.done);
    if (next.name === current.name && next.done === current.done) return true;

    next.updatedAt = new Date().toISOString();
    items = items.map((todo) => (todo === current ? next : todo));
    commit();
    return true;
  }

  function remove(id) {
    if (!items.some((todo) => todo.id === id)) return;
    items = items.filter((todo) => todo.id !== id);
    commit();
  }

  function subscribe(listener) {
    if (listeners.size === 0) startSync();
    listeners.add(listener);

    return () => {
      if (!listeners.delete(listener)) return;
      if (listeners.size === 0) stopSync();
    };
  }

  function startSync() {
    items = loadSaved();
    window.addEventListener("storage", handleStorageEvent);
  }

  function stopSync() {
    window.removeEventListener("storage", handleStorageEvent);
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
    if (raw === null) return [];

    const saved = parseTodos(raw);
    if (saved) return saved;

    localStorage.removeItem(key);
    return [];
  }

  function parseTodos(json) {
    try {
      const todos = JSON.parse(json).map((data) => createTodo(data));
      if (todos.includes(null)) return null;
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

  return { list, summary, add, update, remove, subscribe };
}

function createTodo(input) {
  const now = new Date().toISOString();
  const todo = {
    id: crypto.randomUUID(),
    done: false,
    createdAt: now,
    updatedAt: now,
    ...input,
  };
  todo.name = parseName(todo.name);
  if (todo.name === null || !isValid(todo)) return null;

  const { id, name, done, createdAt, updatedAt } = todo;
  return { id, name, done, createdAt, updatedAt };
}

function parseName(rawName) {
  const name = String(rawName ?? "").trim();
  return name === "" ? null : name;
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
