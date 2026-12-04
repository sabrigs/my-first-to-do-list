import { createTodos } from "./todos.js";
import { mountTodosUI } from "./todos-ui.js";

const todos = createTodos();
mountTodosUI(document.body, todos);
