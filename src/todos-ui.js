/*
 * The todos UI: connects the HTML page to the todos store.
 *
 * It does two jobs, and only these two:
 *   1. Turn user actions (submit, click, type) into calls on the store.
 *   2. Redraw the page from the store's data whenever it changes.
 *
 * It never edits the todos directly and never touches localStorage. All
 * rules live in todos.js; this file only deals with the DOM.
 */

// Text shown when the visible list is empty, keyed by why it's empty:
// "none" = no todos at all, otherwise the name of the active filter.
const emptyStates = {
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

/*
 * Wires the existing HTML (inside `root`) to a todos store and draws it.
 *
 * The markup already lives in index.html; this function finds the elements,
 * attaches event listeners, and fills in the dynamic parts. `todos` is the
 * object returned by createTodos().
 */
export function mountTodosUI(root, todos) {
  // Look up every element we need once, up front, and keep them in one
  // place. If an id changes in the HTML, this is the only spot to fix.
  const elements = {
    items: root.querySelector("#items"),
    pending: root.querySelector("#pending"),
    done: root.querySelector("#done"),
    form: root.querySelector("#add-todo-form"),
    formGroup: root.querySelector("#add-todo-form fieldset"),
    formInput: root.querySelector("#add-todo-input"),
    formError: root.querySelector("#add-todo-error"),
    filters: root.querySelectorAll('input[name="task-filter"]'),
    emptyState: root.querySelector("#empty-state"),
    emptyTitle: root.querySelector("#empty-state-title"),
    emptyDescription: root.querySelector("#empty-state-description"),
    list: root.querySelector("#todo-list"),
    template: root.querySelector("#todo-template"),
  };

  // UI-only state. It's about how things are shown, not about the todos
  // themselves, so it lives here and not in the store.
  // The filter radio checked in the HTML, or "all" if none is checked.
  // `?.` stops (giving undefined) when querySelector finds nothing, and
  // `??` then falls back to "all".
  const checkedFilter = root.querySelector('input[name="task-filter"]:checked');
  let filter = checkedFilter?.value ?? "all";

  // The todo currently being edited, as { id, invalid }, or null when none.
  let editing = null;

  // Shows or hides the error on the "add todo" form.
  function setFormInvalid(invalid) {
    setInvalid(
      [elements.formGroup, elements.formInput],
      elements.formError,
      invalid,
    );
  }

  /*
   * Adding a todo. preventDefault() stops the browser from reloading the
   * page (the default for a form submit). The store decides whether the
   * name is valid; the UI only reacts to the answer. Notice we don't call
   * render() here: the store notifies us through subscribe() below.
   */
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();

    const wasAdded = todos.add(elements.formInput.value);
    if (wasAdded) {
      elements.formInput.value = "";
    }

    setFormInvalid(!wasAdded);
    elements.formInput.focus();
  });

  // Hide the error as soon as the user starts fixing their input.
  elements.formInput.addEventListener("input", () => {
    setFormInvalid(false);
  });

  // Switching filters is UI state only, so we redraw ourselves.
  for (const radio of elements.filters) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;

      filter = radio.value;
      render();
    });
  }

  /*
   * Puts one row into edit mode: remember which todo is being edited,
   * redraw so that row shows its input, then focus and select its text.
   */
  function startEdit(todo) {
    editing = {
      id: todo.id,
      invalid: false,
    };
    render();

    const input = elements.list.querySelector(
      ".todo-list-item-editing [data-role='edit-input']",
    );
    input.focus();
    input.select();
  }

  // Only leaves edit mode on this row. Rebuilding the list here would destroy
  // a button the user is in the middle of clicking when the input blurs.
  function cancelEdit(row) {
    editing = null;
    row.classList.remove("todo-list-item-editing");
  }

  /*
   * Tries to save the edited name. If the store rejects it, keep the row in
   * edit mode and show the error; otherwise just leave edit mode (the store
   * will notify and the list redraws with the new name).
   */
  function saveEdit(row, rawName) {
    const wasSaved = todos.update(editing.id, { name: rawName });
    if (!wasSaved) {
      editing.invalid = true;
      syncEditError(row);
      return;
    }

    cancelEdit(row);
  }

  /*
   * Redraws everything from scratch using the store's current data.
   *
   * Rebuilding the whole list instead of patching individual rows keeps
   * the code simple: the page is always just "a picture of the data", so
   * there's no way for the two to drift apart. Fine for a small list.
   */
  function render() {
    const summary = todos.summary();
    const visible = todos.list(filter);

    elements.items.textContent = formatCount(summary.items);
    elements.pending.textContent = formatCount(summary.pending);
    elements.done.textContent = formatCount(summary.done);

    elements.list.replaceChildren(...visible.map(renderRow));
    elements.list.hidden = visible.length === 0;

    renderEmptyState(summary, visible);
  }

  /*
   * Builds the <li> for one todo from the <template> in index.html and
   * attaches its event listeners.
   *
   * Elements are found by data-role attributes instead of classes, so the
   * CSS can change freely without breaking the JavaScript. The aria-*
   * attributes give screen reader users meaningful labels and errors.
   */
  function renderRow(todo) {
    const row = elements.template.content.firstElementChild.cloneNode(true);
    const toggle = row.querySelector('[data-role="toggle"]');
    const editButton = row.querySelector('[data-role="edit"]');
    const removeButton = row.querySelector('[data-role="remove"]');
    const editInput = row.querySelector('[data-role="edit-input"]');
    const editError = row.querySelector('[data-role="edit-error"]');
    const errorId = `edit-error-${todo.id}`;

    // Fill in the row's content and accessibility labels.
    row.dataset.id = todo.id;
    // textContent (not innerHTML) so a name like "<b>hi</b>" shows as text
    // and can't inject HTML into the page.
    row.querySelector('[data-role="name"]').textContent = todo.name;
    toggle.checked = todo.done;
    editButton.setAttribute("aria-label", `Edit ${todo.name}`);
    removeButton.setAttribute("aria-label", `Delete ${todo.name}`);
    editError.id = errorId;
    editInput.setAttribute("aria-describedby", errorId);

    // Each button just asks the store (or edit mode) to do something.
    toggle.addEventListener("change", () => {
      todos.update(todo.id, { done: !todo.done });
    });

    removeButton.addEventListener("click", () => {
      todos.remove(todo.id);
    });

    editButton.addEventListener("click", () => {
      startEdit(todo);
    });

    // Enter saves, Escape cancels. isComposing skips keys pressed while
    // typing with an input method (e.g. Japanese), where Enter confirms
    // a character rather than submitting.
    editInput.addEventListener("keydown", (event) => {
      if (event.isComposing) return;

      if (event.key === "Enter") {
        event.preventDefault();
        saveEdit(row, editInput.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        cancelEdit(row);
      }
    });

    editInput.addEventListener("blur", () => {
      // Switching tabs or windows also blurs the input; that should not cancel.
      const isStillEditing = editing?.id === todo.id;
      const isPageFocused = root.ownerDocument.hasFocus();
      if (isStillEditing && isPageFocused) {
        cancelEdit(row);
      }
    });

    // Hide the edit error once the user starts changing the text.
    editInput.addEventListener("input", () => {
      if (!editing.invalid) return;

      editing.invalid = false;
      syncEditError(row);
    });

    // If this is the todo being edited, draw it in edit mode.
    const isEditingThisTodo = editing?.id === todo.id;
    if (isEditingThisTodo) {
      row.classList.add("todo-list-item-editing");
      editInput.value = todo.name;
      syncEditError(row);
    }

    return row;
  }

  /*
   * Shows the "empty" message when no todos are visible, with text that
   * explains why: no todos at all, or just none matching the filter.
   */
  function renderEmptyState(summary, visible) {
    const hasVisibleTodos = visible.length > 0;
    if (hasVisibleTodos) {
      elements.emptyState.hidden = true;
      return;
    }

    const hasNoTodos = summary.items === 0;
    const copy = hasNoTodos ? emptyStates.none : emptyStates[filter];
    elements.emptyTitle.textContent = copy.title;
    elements.emptyDescription.textContent = copy.description;
    elements.emptyState.hidden = false;
  }

  // Makes a row's error message match `editing.invalid`.
  function syncEditError(row) {
    const input = row.querySelector('[data-role="edit-input"]');
    const error = row.querySelector('[data-role="edit-error"]');
    setInvalid([input], error, editing.invalid);
  }

  // Any change to the todos ends an open edit instead of rebuilding it half typed.
  //
  // This is the one place the UI redraws after data changes, whether the
  // change came from this tab or another one. Event handlers above only ask
  // the store to change; they never update the page themselves.
  todos.subscribe(() => {
    editing = null;
    render();
  });

  // First draw, with whatever was loaded from storage.
  render();
}

/*
 * Marks form controls as valid or invalid and shows/hides their error.
 * aria-invalid lets screen readers announce the problem, and the CSS can
 * style it too. Kept outside mountTodosUI because it needs no UI state.
 */
function setInvalid(controls, errorElement, invalid) {
  for (const control of controls) {
    if (invalid) {
      control.setAttribute("aria-invalid", "true");
    } else {
      control.removeAttribute("aria-invalid");
    }
  }

  errorElement.hidden = !invalid;
}

// Turns a number into the two-digit text shown in the header: 3 -> "03".
function formatCount(count) {
  return String(count).padStart(2, "0");
}
