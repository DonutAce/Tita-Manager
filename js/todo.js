import { auth, db } from "./firebase.js";
import "./themed-alert.js";
import { doc, getDoc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";

// DOM refs
const addTaskForm = document.querySelector(".add-task-form");
const taskInput = document.querySelector(".task-input");
const dueInput = document.querySelector(".due-date-input");
const prioritySelect = document.querySelector(".priority-select");
const tasksList = document.querySelector(".tasks-list");
const allCountSpan = document.querySelector(".filter-tab .count");
const progressFill = document.querySelector(".progress-fill");
const progressHeader = document.querySelector(".progress-header span");
const dueDateInput = document.querySelector(".due-date-input");

// Local state
let tasks = [];
let userRefGlobal = null;

// Render tasks
function renderTasks() {
  tasksList.innerHTML = "";
  let completedCount = 0;

  tasks.forEach((task, index) => {
    const taskDiv = document.createElement("div");
    taskDiv.className = "task-item";
    if (task.completed) taskDiv.classList.add("completed");

    // Priority
    const priorityDiv = document.createElement("div");
    priorityDiv.className = `priority-indicator ${task.priority}`;
    taskDiv.appendChild(priorityDiv);

    // Checkbox
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.className = "task-checkbox";
    checkbox.id = `task-check-${index}`;
    checkbox.addEventListener("change", () => {
      task.completed = checkbox.checked;
      updateUserTasks();
      renderTasks();
    });
    taskDiv.appendChild(checkbox);

    const label = document.createElement("label");
    label.className = "checkbox-label";
    label.htmlFor = checkbox.id;
    taskDiv.appendChild(label);

    // Task Content
    const taskContent = document.createElement("div");
    taskContent.className = "task-content";

    const taskText = document.createElement("p");
    taskText.className = "task-text";
    taskText.contentEditable = true;
    taskText.textContent = task.title;
    taskText.addEventListener("blur", () => {
      task.title = taskText.textContent.trim() || "Untitled Task";
      updateUserTasks();
    });
    taskContent.appendChild(taskText);

    const dueDiv = document.createElement("div");
    dueDiv.className = "task-meta";
    const dueLabel = document.createElement("span");
    dueLabel.innerHTML = '<span class="material-symbols-outlined icon-leading" aria-hidden="true">calendar_month</span>Due:';
    const dueValue = document.createElement("span");
    dueValue.contentEditable = true;
    dueValue.textContent = task.dueDate;
    dueValue.addEventListener("blur", () => {
      task.dueDate = dueValue.textContent.trim() || "None";
      updateUserTasks();
    });
    dueDiv.appendChild(dueLabel);
    dueDiv.appendChild(dueValue);
    taskContent.appendChild(dueDiv);

    taskDiv.appendChild(taskContent);

    // Actions
    const actionsDiv = document.createElement("div");
    actionsDiv.className = "task-actions";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "task-action-btn delete";
    deleteBtn.type = "button";
    deleteBtn.setAttribute("aria-label", "Delete task");
    deleteBtn.innerHTML = '<span class="material-symbols-outlined icon-current" aria-hidden="true">delete</span>';
    deleteBtn.addEventListener("click", () => {
      tasks.splice(index, 1);
      updateUserTasks();
      renderTasks();
    });
    actionsDiv.appendChild(deleteBtn);

    taskDiv.appendChild(actionsDiv);

    tasksList.appendChild(taskDiv);

    if (task.completed) completedCount++;
  });

  // Update All count
  allCountSpan.textContent = tasks.length;

  // Update progress
  const percent = tasks.length ? (completedCount / tasks.length) * 100 : 0;
  progressFill.style.width = percent + "%";
  progressHeader.textContent = `${completedCount} of ${tasks.length} tasks completed`;
}

// Save tasks to Firestore
async function updateUserTasks() {
  if (!userRefGlobal) return;
  try {
    await updateDoc(userRefGlobal, { tasks });
  } catch (err) {
    console.error("Error saving tasks:", err);
  }
}

// Load tasks from Firestore
async function loadUserTasks(userRef) {
  userRefGlobal = userRef;
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    tasks = snap.data().tasks || [];
  } else {
    tasks = [];
    await setDoc(userRef, { tasks: [] }, { merge: true });
  }
  renderTasks();
}

// Set minimum date to today
const today = new Date().toISOString().split("T")[0];
dueDateInput.setAttribute("min", today);

// Add new task
addTaskForm.addEventListener("submit", (e) => {
  e.preventDefault();

  // -------------------- MAX TASK LIMIT --------------------
  if (tasks.length >= 15) {
    alert("You can only have 15 tasks at a time.");
    return;
  }

  if (!dueInput.value) {
    alert("Please choose a due date before adding a task.");
    return;
  }
  const newTask = {
    title: taskInput.value.trim() || "Untitled Task",
    priority: prioritySelect.value,
    completed: false,
    dueDate: dueInput.value
  };
  tasks.push(newTask);
  taskInput.value = "";
  dueInput.value = "";
  updateUserTasks();
  renderTasks();
});

// When adding a task, make sure a date is selected (original duplicated code kept)
addTaskForm.addEventListener("submit", (e) => {
  e.preventDefault();

  // -------------------- MAX TASK LIMIT --------------------
  if (tasks.length >= 15) {
    alert("You can only have 15 tasks at a time.");
    return;
  }

  const newTask = {
    title: taskInput.value.trim() || "Untitled Task",
    priority: prioritySelect.value,
    completed: false,
    dueDate: dueDateInput.value
  };

  tasks.push(newTask);
  taskInput.value = "";
  dueDateInput.value = "";
  updateUserTasks();
  renderTasks();
});

// Auth check
auth.onAuthStateChanged(async (user) => {
  if (!user) {
    setTimeout(() => {
      if (!auth.currentUser) window.location.href = "Log-in.html";
    }, 700);
    return;
  }
  const userRef = doc(db, "users", user.uid);
  loadUserTasks(userRef);
});
