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

// Gera ID
function getId() {
  return crypto.randomUUID();
}

// Tarefas testes
const test1 = new Task("Cortar o cabelo");
const test2 = new Task("Comprar maça e banana");
const test3 = new Task("Limpar a casa");

//Array de tarefas
const taskList = [test1, test2, test3]


// OVERVIEW
function updateOverview() {
    const total = document.querySelector("#total");
    total.textContent = taskList.length;

    const toDo = document.querySelector("#to-do");
    toDo.textContent = taskList.filter((task) => task.done == false).length;

    const done = document.querySelector("#done");
    done.textContent = taskList.filter((task) => task.done == true).length;
}


// EMPTY STATE
function showEmptyState() {
    const emptyState = document.querySelector("#empty-state");
    emptyState.classList.remove("hidden");
}

function hideEmptyState() {
    const emptyState = document.querySelector("#empty-state");
    emptyState.classList.add("hidden");
}

function isEmpty(array) {
    return array.length === 0;
}

function isEmptyState() {
    if (isEmpty(taskList)) {
        showEmptyState();
    } else {
        hideEmptyState();
    }   
}


// HISTÓRICO

// Mostra as tarefas já registradas
function printArray(array) {
    for (let task of array){
        showTask(task)
    }
}


// CRIAR TAREFAS

// Pegar descrição da tarefa
function getTaskDescription() {
    const input = document.querySelector("#input-task");
    return input.value;
}

// Criar nova tarefa no array de tarefas
function createTask() {
    const description = getTaskDescription();
    const newTask = new Task(description);
    taskList.push(newTask);
    return newTask;
}

// Mostrar nova tarefa na UI
function showTask(obj) {
    const newTask = obj;
    const list = document.querySelector("#task-list");
    
    // Adiciona nova linha na lista
    const item = document.createElement("div");
    item.classList.add("task-line")
    item.id = `item-${newTask.id}`;
    
    // Wrapper
    const wrapperLeft = document.createElement("div");
    wrapperLeft.classList.add("wrapperLeft")
    
        //Checkbox
        const input = document.createElement("input");
        input.type = "checkbox";
        input.id = `${newTask.id}`;
            
        //Label
        const label = document.createElement("label");
        label.htmlFor = `label-${newTask.id}`;
        label.textContent = newTask.description;
                
    // Wrapper
    const wrapperRight = document.createElement("div");
    wrapperRight.classList.add("wrapperRight")
    
        const edit = document.createElement("button");
        edit.classList.add("outline")
        edit.ariaLabel = "edit";
        edit.id = `edit-${newTask.id}`

        const editIcon = document.createElement("i");
        editIcon.classList.add("fa-regular");
        editIcon.classList.add("fa-pen-to-square");
        
        edit.appendChild(editIcon);

        const del = document.createElement("button");
        del.classList.add("outline")
        del.ariaLabel = "delete";
        del.id = `del-${newTask.id}`

        const delIcon = document.createElement("i");
        delIcon.classList.add("fa-regular");
        delIcon.classList.add("fa-trash-can");

        del.appendChild(delIcon);
    
    wrapperLeft.append(input, label); 
    wrapperRight.append(edit, del); 
    item.append(wrapperLeft, wrapperRight);
    list.append(item);
}


// Cria e adiciona tarefa na lista 
function createShowTask(){
    const newTask = createTask();
    showTask(newTask);
    updateOverview();
}


// CONCLUIR TAREFA
function isDone(task) {
    return task.done === true;
}

function checkDone(task) {
    if (isDone(task)) {
        const checkbox = document.querySelector(`#${task.id}`);
        checkbox.checked = true;
    }
}

function checked(event) {
    const idTarget = event.target.id;
    const task = taskList.find((task) => task.id == idTarget);
    task.done = event.target.checked;
}


// REMOVER TAREFA

function removeFromList(item) {
    // Remove do array
    const index = taskList.indexOf(item);
    taskList.splice(index, 1)
    
    // Remove da UI
    const taskItem = document.querySelector(`#item-${item.id}`);
    taskItem.remove();
}


// INICIALIZAÇÃO

// Carrega as tarefas do histórico
printArray(taskList);

// 
isEmptyState()

// Atualiza os contadores
updateOverview();

// Quando clica no botão, cria e mostra a tarefa
const form = document.querySelector("#addNewTask");
form.addEventListener("submit", (event) => {
    event.preventDefault();
    createShowTask();
    const input = document.querySelector("#input-task");
    input.value = "";
});

// Adiciona evento a cada um dos checkboxes
document.addEventListener("change", (event) => {
    // Pegar todos os checkboxes da página
    if (event.target.matches('input[type="checkbox"]')) {
        
        // Identifica tarefa equivalente
        const checkbox = event.target;
        const idCheckbox = checkbox.id;
        const task = taskList.find((task) => task.id === idCheckbox);
        
        // Conclui/volta a tarefa
        task.done = checkbox.checked;

        console.log(idCheckbox, task.description, task.done);
        
        updateOverview();
    }
})

// Deleta tarefa
document.addEventListener("click", (event) => {
    // Pegar todos os botões deletar da página
    if (event.target.matches('button[aria-label="delete"]')) {
        
        // Identifica tarefa equivalente
        const button = event.target;
        const idButton = button.id.replace("del-", "");
        const task = taskList.find((task) => task.id == idButton);
        
        // Remove a tarefa
        removeFromList(task);

        updateOverview();
        isEmptyState()
    }
})