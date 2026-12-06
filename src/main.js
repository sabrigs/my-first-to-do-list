/*
 * Entry point: the only file that knows about both halves of the app.
 *
 * It builds the todos store (data + rules, no DOM) and hands it to the UI
 * (DOM only, no storage). Neither module imports the other, so each one can
 * be read, tested, or replaced on its own. This file is the "wiring".
 */
import { createTodos } from "./todos.js";
import { mountTodosUI } from "./todos-ui.js";

const todos = createTodos();
mountTodosUI(document.body, todos);
