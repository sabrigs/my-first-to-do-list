import { createTodoStore } from "./todos.js";
import { mountTodosUI } from "./todos-ui.js";

const todos = createTodoStore();
mountTodosUI(document.body, todos);
