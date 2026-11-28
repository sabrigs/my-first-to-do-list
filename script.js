// Gera ID
function getId() {
  return crypto.randomUUID();
}

// Tarefas
function Task(description, done = false) {
    this.description = description;
    this.done = done;
    this.id = getId()
}

//Lista
const taskList = []

// Pegar descrição da tarefa
function getTaskDescription() {
    const input = document.querySelector("#input-task");
    return input.value;
}

// Criar nova tarefa
function createTask() {
    const description = getTaskDescription();
    const newTask = new Task(description);
    taskList.push(newTask);
    return newTask;
}

// Mostrar tarefa na lista
function addTask(event) {
    event.preventDefault();

    const newTask = createTask();
    
    const list = document.querySelector("#task-list");
    
    // Linha da tarefa
    const item = document.createElement("div");
    item.classList.add("task-line")
    
    // Wrapper
    const wrapperLeft = document.createElement("div");
    
        //Checkbox
        const input = document.createElement("input");
        input.type = "checkbox";
        input.id = `task-${newTask.id}`;
            
        //Label
        const label = document.createElement("label");
        label.htmlFor = `task-${newTask.id}`;
        label.textContent = newTask.description;
                
    // Wrapper
    const wrapperRight = document.createElement("div");
    
        const edit = document.createElement("button");
        edit.classList.add("outline");
        edit.ariaLabel = "edit";

        const editIcon = document.createElement("i");
        editIcon.classList.add("fa-regular");
        editIcon.classList.add("fa-pen-to-square");

        const del = document.createElement("button");
        del.classList.add("outline");
        del.ariaLabel = "delete";

        const delIcon = document.createElement("i");
        delIcon.classList.add("fa-regular");
        delIcon.classList.add("fa-trash-can");

        edit.appendChild(editIcon);
        del.appendChild(delIcon);
    
    wrapperLeft.append(input, label); 
    wrapperRight.append(edit, del); 
    item.appendChild(wrapperLeft);
    item.appendChild(wrapperRight)
    list.appendChild(item);

    checkQuantity(taskList);
}

function showEmptyState() {
    const emptyState = document.querySelector("#empty-state");
    emptyState.classList.remove("hidden");
}

function hideEmptyState() {
    const emptyState = document.querySelector("#empty-state");
    emptyState.classList.add("hidden");
}

function checkQuantity(array) {
    if (array.length === 0){
        showEmptyState();
    } else {
        hideEmptyState();
    }
}

// Concluir tarefa

// Deletar tarefa

// Editar tarefa


const form = document.querySelector("#addNewTask");
form.addEventListener("submit", addTask);

