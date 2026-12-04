import { EmptyNameError } from "./todos.js";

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

export function mountTodosUI(root, todos) {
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

  let filter =
    root.querySelector('input[name="task-filter"]:checked')?.value ?? "all";
  let editing = null; // { id, invalid }

  function setFormInvalid(invalid) {
    setInvalid(
      [elements.formGroup, elements.formInput],
      elements.formError,
      invalid,
    );
  }

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    try {
      todos.add(elements.formInput.value);
    } catch (error) {
      if (!(error instanceof EmptyNameError)) throw error;
      setFormInvalid(true);
      elements.formInput.focus();
      return;
    }
    elements.formInput.value = "";
    setFormInvalid(false);
    elements.formInput.focus();
  });

  elements.formInput.addEventListener("input", () => setFormInvalid(false));

  for (const radio of elements.filters) {
    radio.addEventListener("change", () => {
      if (!radio.checked) return;
      filter = radio.value;
      render();
    });
  }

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

  function saveEdit(row, rawName) {
    try {
      todos.rename(editing.id, rawName);
    } catch (error) {
      if (!(error instanceof EmptyNameError)) throw error;
      editing.invalid = true;
      syncEditError(row);
      return;
    }

    cancelEdit(row);
  }

  function render() {
    const summary = todos.summary();
    const visible = todos.list(filter);

    elements.items.textContent = String(summary.items).padStart(2, "0");
    elements.pending.textContent = String(summary.pending).padStart(2, "0");
    elements.done.textContent = String(summary.done).padStart(2, "0");

    elements.list.replaceChildren(...visible.map(renderRow));
    elements.list.hidden = visible.length === 0;

    renderEmptyState(summary, visible);
  }

  function renderRow(todo) {
    const row = elements.template.content.firstElementChild.cloneNode(true);
    const toggle = row.querySelector('[data-role="toggle"]');
    const editButton = row.querySelector('[data-role="edit"]');
    const removeButton = row.querySelector('[data-role="remove"]');
    const editInput = row.querySelector('[data-role="edit-input"]');
    const editError = row.querySelector('[data-role="edit-error"]');
    const errorId = `edit-error-${todo.id}`;

    row.dataset.id = todo.id;
    row.querySelector('[data-role="name"]').textContent = todo.name;
    toggle.checked = todo.done;
    editButton.setAttribute("aria-label", `Edit ${todo.name}`);
    removeButton.setAttribute("aria-label", `Delete ${todo.name}`);
    editError.id = errorId;
    editInput.setAttribute("aria-describedby", errorId);

    toggle.addEventListener("change", () => todos.toggle(todo.id));
    removeButton.addEventListener("click", () => todos.remove(todo.id));
    editButton.addEventListener("click", () => startEdit(todo));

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
      if (isStillEditing && root.ownerDocument.hasFocus()) cancelEdit(row);
    });

    editInput.addEventListener("input", () => {
      if (!editing.invalid) return;
      editing.invalid = false;
      syncEditError(row);
    });

    if (editing?.id === todo.id) {
      row.classList.add("todo-list-item-editing");
      editInput.value = todo.name;
      syncEditError(row);
    }
    return row;
  }

  function renderEmptyState(summary, visible) {
    if (visible.length > 0) {
      elements.emptyState.hidden = true;
      return;
    }
    const copy = emptyStates[summary.items === 0 ? "none" : filter];
    elements.emptyTitle.textContent = copy.title;
    elements.emptyDescription.textContent = copy.description;
    elements.emptyState.hidden = false;
  }

  function syncEditError(row) {
    const input = row.querySelector('[data-role="edit-input"]');
    const error = row.querySelector('[data-role="edit-error"]');
    setInvalid([input], error, editing.invalid);
  }

  // Any change to the todos ends an open edit instead of rebuilding it half typed.
  todos.subscribe(() => {
    editing = null;
    render();
  });

  render();
}

function setInvalid(controls, errorElement, invalid) {
  for (const control of controls) {
    if (invalid) control.setAttribute("aria-invalid", "true");
    else control.removeAttribute("aria-invalid");
  }
  errorElement.hidden = !invalid;
}
