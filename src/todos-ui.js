import { EmptyNameError } from "./todos.js";

const EMPTY_STATES = {
  none: {
    title: "Nothing to do",
    description: "Add your first task to start.",
  },
  pending: {
    title: "All caught up",
    description: "You have no pending todos.",
  },
  done: {
    title: "Nothing done yet",
    description: "Check off a todo and it will show up here.",
  },
};

/**
 * Binds the todos core to the page. Owns everything that only matters on
 * screen: the filter, which row is being edited, empty-state copy, padding.
 *
 * @returns {() => void} unmount
 */
export function mountTodosUI(root, todos) {
  const doc = root.ownerDocument;
  const query = (selector) => {
    const node = root.querySelector(selector);
    if (!node) throw new Error(`mountTodosUI: missing ${selector}`);
    return node;
  };

  const el = {
    items: query("#items"),
    pending: query("#pending"),
    done: query("#done"),
    form: query("#add-todo-form"),
    formGroup: query("#add-todo-form fieldset"),
    formInput: query("#add-todo-input"),
    formError: query("#add-todo-error"),
    filters: root.querySelectorAll('input[name="task-filter"]'),
    emptyState: query("#empty-state"),
    emptyTitle: query("#empty-state-title"),
    emptyDescription: query("#empty-state-description"),
    list: query("#todo-list"),
    template: query("#todo-template"),
  };

  let filter =
    root.querySelector('input[name="task-filter"]:checked')?.value ?? "all";
  let editing = null; // { id, originalName, draft, invalid }
  let pendingFocus = null; // { id, role } to focus after the next render

  const controller = new AbortController();
  const { signal } = controller;

  // --- events --------------------------------------------------------------

  el.form.addEventListener(
    "submit",
    (event) => {
      event.preventDefault();
      try {
        todos.add(el.formInput.value);
      } catch (error) {
        if (!(error instanceof EmptyNameError)) throw error;
        setInvalid([el.formGroup, el.formInput], el.formError, true);
        el.formInput.focus();
        return;
      }
      el.formInput.value = "";
      setInvalid([el.formGroup, el.formInput], el.formError, false);
      el.formInput.focus();
    },
    { signal },
  );

  el.formInput.addEventListener(
    "input",
    () => setInvalid([el.formGroup, el.formInput], el.formError, false),
    { signal },
  );

  for (const radio of el.filters) {
    radio.addEventListener(
      "change",
      () => {
        if (!radio.checked) return;
        filter = radio.value;
        render();
      },
      { signal },
    );
  }

  el.list.addEventListener(
    "change",
    (event) => {
      const checkbox = event.target.closest('[data-role="toggle"]');
      if (checkbox) todos.toggle(rowId(checkbox));
    },
    { signal },
  );

  el.list.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("button[data-role]");
      if (!button) return;
      const id = rowId(button);
      if (button.dataset.role === "edit") startEdit(id);
      if (button.dataset.role === "remove") todos.remove(id);
    },
    { signal },
  );

  el.list.addEventListener(
    "keydown",
    (event) => {
      if (
        event.isComposing ||
        !event.target.matches('[data-role="edit-input"]')
      )
        return;
      if (event.key === "Enter") {
        event.preventDefault();
        saveEdit(rowId(event.target), event.target.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancelEdit();
      }
    },
    { signal },
  );

  el.list.addEventListener(
    "input",
    (event) => {
      if (!editing || !event.target.matches('[data-role="edit-input"]')) return;
      editing.draft = event.target.value;
      if (editing.invalid) {
        editing.invalid = false;
        syncEditError(event.target.closest("li"));
      }
    },
    { signal },
  );

  // --- editing (one row at a time) ----------------------------------------

  function startEdit(id) {
    const todo = todos.list("all").find((candidate) => candidate.id === id);
    if (!todo) return;
    editing = {
      id,
      originalName: todo.name,
      draft: todo.name,
      invalid: false,
    };
    pendingFocus = { id, role: "edit-input" };
    render();
  }

  function cancelEdit() {
    if (!editing) return;
    pendingFocus = { id: editing.id, role: "edit" };
    editing = null;
    render();
  }

  function saveEdit(id, rawName) {
    if (!editing || editing.id !== id) return;
    pendingFocus = { id, role: "edit" };

    try {
      todos.rename(id, rawName);
    } catch (error) {
      pendingFocus = null;
      if (!(error instanceof EmptyNameError)) throw error;
      editing.invalid = true;
      syncEditError(rowFor(id));
      return;
    }

    editing = null;
    render();
  }

  // --- rendering: rebuild the list on every change ------------------------

  function render() {
    const summary = todos.summary();
    const visible = todos.list(filter);

    // The open edit survives a remote change unless its todo is gone or was renamed.
    if (
      editing &&
      !visible.some(
        (todo) => todo.id === editing.id && todo.name === editing.originalName,
      )
    ) {
      editing = null;
    }

    const focus = pendingFocus ?? captureFocus();
    pendingFocus = null;

    el.items.textContent = String(summary.items).padStart(2, "0");
    el.pending.textContent = String(summary.pending).padStart(2, "0");
    el.done.textContent = String(summary.done).padStart(2, "0");

    el.list.replaceChildren(...visible.map(renderRow));
    el.list.hidden = visible.length === 0;

    renderEmptyState(summary, visible);
    restoreFocus(focus);
  }

  function renderRow(todo) {
    const row = el.template.content.firstElementChild.cloneNode(true);
    row.dataset.id = todo.id;
    row.querySelector('[data-role="name"]').textContent = todo.name;
    row.querySelector('[data-role="toggle"]').checked = todo.done;
    row
      .querySelector('[data-role="edit"]')
      .setAttribute("aria-label", `Edit ${todo.name}`);
    row
      .querySelector('[data-role="remove"]')
      .setAttribute("aria-label", `Delete ${todo.name}`);

    const errorId = `edit-error-${todo.id}`;
    row.querySelector('[data-role="edit-error"]').id = errorId;
    row
      .querySelector('[data-role="edit-input"]')
      .setAttribute("aria-describedby", errorId);

    if (editing?.id === todo.id) {
      row.classList.add("todo-list-item-editing");
      row.querySelector('[data-role="edit-input"]').value = editing.draft;
      syncEditError(row);
    }
    return row;
  }

  function renderEmptyState(summary, visible) {
    if (visible.length > 0) {
      el.emptyState.hidden = true;
      return;
    }
    // No todos at all wins over the filter.
    const copy = EMPTY_STATES[summary.items === 0 ? "none" : filter];
    el.emptyTitle.textContent = copy.title;
    el.emptyDescription.textContent = copy.description;
    el.emptyState.hidden = false;
  }

  function syncEditError(row) {
    if (!row) return;
    const input = row.querySelector('[data-role="edit-input"]');
    const error = row.querySelector('[data-role="edit-error"]');
    setInvalid([input], error, Boolean(editing?.invalid));
  }

  // --- focus survives the rebuild -----------------------------------------

  function captureFocus() {
    const active = doc.activeElement;
    if (!active || !el.list.contains(active) || !active.dataset.role)
      return null;
    const focus = { id: rowId(active), role: active.dataset.role };
    if (active.matches('[data-role="edit-input"]')) {
      focus.selection = [active.selectionStart, active.selectionEnd];
    }
    return focus;
  }

  function restoreFocus(focus) {
    if (!focus) return;
    const target = rowFor(focus.id)?.querySelector(
      `[data-role="${focus.role}"]`,
    );
    if (!target) return;
    target.focus();
    if (focus.role === "edit-input") {
      if (focus.selection) target.setSelectionRange(...focus.selection);
      else target.select();
    }
  }

  // --- helpers -------------------------------------------------------------

  function rowId(node) {
    return node.closest("li").dataset.id;
  }

  function rowFor(id) {
    return [...el.list.children].find((row) => row.dataset.id === id);
  }

  const unsubscribe = todos.subscribe(render);
  render();

  return function unmount() {
    unsubscribe();
    controller.abort();
  };
}

function setInvalid(controls, errorElement, invalid) {
  for (const control of controls) {
    if (invalid) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  }
  errorElement.hidden = !invalid;
}
