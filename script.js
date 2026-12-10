// Objeto -> Tarefas
class Task {
    constructor(description, done = false, show=true) {
        this.description = description;
        this.done = done;
        this.id = getId();
        this.show = show
    }
}

// Gera ID
function getId() {
  return crypto.randomUUID();
}

//Array de tarefas
const taskList = [];


// OVERVIEW
function updateOverview() {
    const total = document.querySelector("#counter-total");
    total.textContent = taskList.length;

    const toDo = document.querySelector("#counter-to-do");
    toDo.textContent = taskList.filter((task) => task.done == false).length;

    const done = document.querySelector("#counter-done");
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

    const list = document.querySelector("#task-list");
    const newTask = obj;
    const template = document.querySelector("#task-row");

    const clone = document.importNode(template.content, true);

    let taskLine = clone.querySelector(".task-line")

    taskLine.id = `item-${newTask.id}`;
    
    let label = clone.querySelector("div.wrapperLeft label");
    label.htmlFor = `${newTask.id}`;
    label.textContent = newTask.description;
    
    let input = clone.querySelector("div.wrapperLeft input");
    input.id = `${newTask.id}`;

    let edit = clone.querySelector("div.wrapperRight button#edit");
    edit.id = `edit-${newTask.id}`;

    let del = clone.querySelector("div.wrapperRight button#delete");
    del.id = `del-${newTask.id}`;

    let save = clone.querySelector("div.wrapperRight button#save");
    save.id = `save-${newTask.id}`;

    let cancel = clone.querySelector("div.wrapperRight button#cancel");
    cancel.id = `cancel-${newTask.id}`;

    list.appendChild(clone);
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

function print(array) {
    for (let item of array) {
        showTask(item)
    }
}

print(taskList)


// 

// Atualiza os contadores
updateOverview();
filterList()
isEmptyState()

// Quando clica no botão, cria e mostra a tarefa
const form = document.querySelector("#addNewTask");
form.addEventListener("submit", (event) => {
    event.preventDefault();
    createShowTask();
    const input = document.querySelector("#input-task");
    input.value = "";
    input.focus();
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
        
        updateOverview();
        filterList()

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
        filterList()
    }
})


function filterList() {
    const itemsDiv = document.querySelectorAll(".task-line");
    
    const radioAll = document.querySelector("#all");
    const radioDone = document.querySelector("#done");
    const radioTodo = document.querySelector("#to-do");

    const tasksDone = taskList.filter((task) => task.done === true);
    const idTasksDone = tasksDone.map((task) => task.id);

    const tasksTodo = taskList.filter((task) => task.done === false);
    const idTasksTodo = tasksTodo.map((task) => task.id);

    const divsDone = []
    const divsTodo = []

    for (let div of itemsDiv) {
        
        const idDiv = div.id.replace("item-", "");

        if (idTasksDone.includes(idDiv)) {
            divsDone.push(div);
        }

        if (idTasksTodo.includes(idDiv)) {
            divsTodo.push(div);
        }
    }

    if (radioDone.checked === true) {
        for (let item of divsTodo) {
            item.classList.add("hidden");
        }

        for (let item of divsDone) {
            item.classList.remove("hidden");
        }
    }

    if (radioTodo.checked === true) {
        for (let item of divsTodo) {
            item.classList.remove("hidden");
        }

        for (let item of divsDone) {
            item.classList.add("hidden");
        }
    }
    
    if (radioAll.checked === true) {
        for (let item of divsTodo) {
            item.classList.remove("hidden");
        }

        for (let item of divsDone) {
            item.classList.remove("hidden");
        }
    }

    feedback()

}

function feedback() {
    const tasksLine = document.querySelectorAll('div[class="task-line"]');
    const emptyResult = document.querySelector("#empty-results");
    
   // Array tem algo e lista vazia (UI)
    if (isEmpty(tasksLine) && isEmpty(taskList) === false) {
        emptyResult.classList.remove("hidden");
        hideEmptyState();
    } 
    // Array vazio e lista vazia (UI)
    else if (isEmpty(tasksLine) && isEmpty(taskList) === true) {
        emptyResult.classList.add("hidden");
        showEmptyState();

    }
    else {
        emptyResult.classList.add("hidden");
        hideEmptyState();
    }
}

// Filtros
document.addEventListener("change", (event) => {
    if (event.target.matches('input[type="radio"]')) {
        filterList()
    }
})


// Edição
document.addEventListener("click", (event) => {
    // Pegar todos os botões deletar da página
    if (event.target.matches('button[aria-label="edit"]')) {
        
        // Identifica tarefa equivalente
        const button = event.target;
        const idButton = button.id.replace("edit-", "");
        const task = taskList.find((task) => task.id == idButton);
        
        const input = document.querySelector(`input[type="checkbox"][id="${idButton}"]`);
        const content = document.querySelector(`label[for="${idButton}"]`)
        input.type = "text";
        content.classList.add("hidden");
        input.value = content.textContent;
        
        
        const save = document.querySelector(`button[id="save-${idButton}"]`);
        const cancel = document.querySelector(`button[id="cancel-${idButton}"]`);
        const edit = document.querySelector(`button[id="edit-${idButton}"]`);
        const del = document.querySelector(`button[id="del-${idButton}"]`);
        
        save.classList.remove("hidden");
        cancel.classList.remove("hidden");
        edit.classList.add("hidden");
        del.classList.add("hidden");
        
    

        save.addEventListener("click", (event) => {
            
            task.description = input.value;
            
            
            input.type = "checkbox";
            content.textContent = input.value;
            content.classList.remove("hidden");
            
            
            save.classList.add("hidden");
            cancel.classList.add("hidden");
            edit.classList.remove("hidden");
            del.classList.remove("hidden");
            
            console.log("After:", taskList);
            console.log("input:", input)

        })

        cancel.addEventListener("click", (event) => {
            task.description = task.description;
            
            input.type = "checkbox";
            content.classList.remove("hidden");

            save.classList.add("hidden");
            cancel.classList.add("hidden");
            edit.classList.remove("hidden");
            del.classList.remove("hidden");

            console.log("After:", taskList);
        })
        
        updateOverview();
        isEmptyState()
        filterList()
    }
})