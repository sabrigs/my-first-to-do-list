/*
 * The todos store: owns the list of todos and every rule about them.
 *
 * This module never touches the page (no document, no elements). The UI asks
 * it for data (list, summary), asks it to change data (add, update, remove),
 * and subscribes to hear when something changed. Saving to localStorage and
 * syncing between browser tabs are hidden in here too, so the UI never has to
 * think about them.
 */

// The only filter names list() accepts. A Set makes the lookup a simple .has().
const filters = new Set(["all", "pending", "done"]);

/*
 * Creates a store and returns its public API.
 *
 * Everything declared inside this function (items, listeners, helpers) is
 * private: code outside can only reach what is in the returned object at the
 * bottom. This pattern is called a "closure" or "factory function".
 *
 * `key` is the localStorage key the todos are saved under. It has a default,
 * but can be changed (handy for tests, or two independent lists).
 */
export function createTodos({ key = "todos" } = {}) {
  // The current todos. Always replaced with a new array, never mutated in
  // place, so a list someone got earlier never changes under their feet.
  let items = loadSaved();
  // Functions to call whenever the todos change (see subscribe()).
  const listeners = new Set();

  /*
   * Returns the todos matching a filter: "all", "pending" or "done".
   * An unknown filter is a programming mistake, so it throws loudly instead
   * of quietly returning an empty list.
   */
  function list(filter = "all") {
    if (!filters.has(filter)) {
      throw new RangeError(`Unknown filter: ${filter}`);
    }

    if (filter === "all") {
      return items;
    }

    const wantsDone = filter === "done";

    return items.filter((todo) => todo.done === wantsDone);
  }

  /*
   * Returns the counts shown in the header: total, pending and done.
   * Computed from `items` every time, so it can never get out of sync.
   */
  function summary() {
    const done = items.filter((todo) => todo.done).length;

    return {
      items: items.length,
      pending: items.length - done,
      done: done,
    };
  }

  /*
   * Adds a new todo from whatever the user typed.
   * Returns false when the name is invalid (e.g. empty), so the UI can show
   * an error. Returns true when the todo was added.
   */
  function add(rawName) {
    const todo = createTodo({ name: rawName });
    if (!todo) return false;

    items = [...items, todo];
    commit();
    return true;
  }

  /*
   * Changes the name and/or done state of one todo.
   * `changes` may contain `name`, `done`, or both.
   *
   * Returns false only when the new name is invalid. A missing todo, or a
   * change that changes nothing, is not an error: it returns true and does
   * nothing (no save, no notify), which avoids needless re-renders.
   */
  function update(id, changes) {
    const current = items.find((todo) => todo.id === id);
    if (!current) return true;

    // Work on a copy so `current` stays untouched until we know it's valid.
    const nextTodo = structuredClone(current);

    if ("name" in changes) {
      nextTodo.name = parseName(changes.name);
      if (nextTodo.name === null) return false;
    }

    if ("done" in changes) {
      nextTodo.done = Boolean(changes.done);
    }

    const isNameUnchanged = nextTodo.name === current.name;
    const isDoneUnchanged = nextTodo.done === current.done;
    const hasNoChanges = isNameUnchanged && isDoneUnchanged;
    if (hasNoChanges) return true;

    nextTodo.updatedAt = new Date().toISOString();
    items = items.map((todo) => (todo === current ? nextTodo : todo));
    commit();
    return true;
  }

  /*
   * Deletes a todo by id. Removing a todo that doesn't exist does nothing.
   */
  function remove(id) {
    const todoExists = items.some((todo) => todo.id === id);
    if (!todoExists) return;

    items = items.filter((todo) => todo.id !== id);
    commit();
  }

  /*
   * Registers a function to be called after every change, and returns a
   * function that unregisters it ("unsubscribe").
   *
   * This is the observer pattern: the store doesn't know who is listening or
   * what they do, it only says "something changed". Listening to other tabs
   * starts with the first subscriber and stops after the last one leaves, so
   * nothing runs when nobody cares.
   */
  function subscribe(listener) {
    const isFirstListener = listeners.size === 0;
    if (isFirstListener) {
      startSync();
    }

    listeners.add(listener);

    return () => {
      // delete() returns false if this listener was already removed.
      const wasSubscribed = listeners.delete(listener);
      if (!wasSubscribed) return;

      const hasNoListeners = listeners.size === 0;
      if (hasNoListeners) {
        stopSync();
      }
    };
  }

  /*
   * Starts listening for changes made in other tabs. Reloads first, in case
   * storage changed while nobody was subscribed.
   */
  function startSync() {
    items = loadSaved();
    window.addEventListener("storage", handleStorageEvent);
  }

  // Stops listening for changes made in other tabs.
  function stopSync() {
    window.removeEventListener("storage", handleStorageEvent);
  }

  /*
   * The single exit point for every change made in this tab:
   * save it, then tell the listeners. Keeping these two steps together means
   * no change can be saved but not shown, or shown but not saved.
   */
  function commit() {
    persist();
    notify();
  }

  /*
   * Calls every listener. Iterates over a copy, so a listener that
   * unsubscribes while being called doesn't break the loop.
   */
  function notify() {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  // Writes the todos to localStorage as JSON.
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      // Quota exceeded or blocked: keep running from memory.
    }
  }

  /*
   * Reads the saved todos from localStorage.
   * Nothing saved -> empty list. Saved data that is broken (hand-edited,
   * from an older version...) is thrown away so it can't crash the app.
   */
  function loadSaved() {
    const raw = localStorage.getItem(key);
    if (raw === null) return [];

    const saved = parseTodos(raw);
    if (saved) return saved;

    localStorage.removeItem(key);
    return [];
  }

  /*
   * Turns a JSON string into a list of valid todos, or null if anything is
   * wrong: bad JSON, an invalid todo, or two todos sharing the same id.
   * All or nothing: we never keep "half" of a broken list.
   */
  function parseTodos(json) {
    try {
      const parsed = JSON.parse(json);
      const todos = parsed.map((data) => createTodo(data));

      const hasInvalidTodo = todos.includes(null);
      if (hasInvalidTodo) return null;

      // A Set drops duplicates, so a smaller Set means two todos share an id.
      const uniqueIds = new Set(todos.map((todo) => todo.id));
      const hasDuplicateIds = uniqueIds.size !== todos.length;
      if (hasDuplicateIds) return null;

      return todos;
    } catch {
      return null;
    }
  }

  // Another tab changed storage. Memory is replaced, never written back,
  // except to heal storage after invalid data.
  //
  // The browser fires the "storage" event only in *other* tabs, never in the
  // tab that made the change. event.key === null means storage was cleared.
  function handleStorageEvent(event) {
    const isFromLocalStorage = event.storageArea === localStorage;
    if (!isFromLocalStorage) return;

    const wasStorageCleared = event.key === null;
    const isOurKey = event.key === key;
    const isUnrelatedKey = !wasStorageCleared && !isOurKey;
    if (isUnrelatedKey) return;

    const wasOurKeyRemoved = event.newValue === null;
    let nextItems;

    if (wasStorageCleared || wasOurKeyRemoved) {
      nextItems = [];
    } else {
      nextItems = parseTodos(event.newValue);
      if (!nextItems) {
        // The other tab saved invalid data: overwrite it with our good copy.
        persist();
        return;
      }
    }

    const isSameAsCurrent = JSON.stringify(nextItems) === JSON.stringify(items);
    if (isSameAsCurrent) return;

    items = nextItems;
    notify();
  }

  // The public API. Everything else above stays private.
  return { list, summary, add, update, remove, subscribe };
}

/*
 * Builds a clean, valid todo object, or returns null if it can't.
 *
 * Used both for brand-new todos ({ name } only, defaults fill the rest) and
 * for todos loaded from storage (all fields given). Having one place that
 * decides "what is a valid todo" means both paths follow the same rules.
 * Copying only the known fields drops any unknown extra ones.
 */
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
  const hasValidName = todo.name !== null;
  if (!hasValidName || !isValid(todo)) return null;

  return {
    id: todo.id,
    name: todo.name,
    done: todo.done,
    createdAt: todo.createdAt,
    updatedAt: todo.updatedAt,
  };
}

/*
 * Cleans up a todo name: converts to string and trims spaces.
 * Returns null when nothing is left, meaning "not a valid name".
 */
function parseName(rawName) {
  // `??` replaces null/undefined with "", so String() never gives "null".
  const name = String(rawName ?? "").trim();
  return name === "" ? null : name;
}

// Checks that every field besides the name has the right type.
function isValid(value) {
  return (
    typeof value.id === "string" &&
    value.id !== "" &&
    typeof value.done === "boolean" &&
    isIsoDate(value.createdAt) &&
    isIsoDate(value.updatedAt)
  );
}

// True when the value is a string the Date parser understands.
function isIsoDate(value) {
  if (typeof value !== "string") return false;

  const timestamp = Date.parse(value);
  return !Number.isNaN(timestamp);
}
