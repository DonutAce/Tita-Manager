/*
Create Task page module.
Responsibilities:
- Create and delete tasks
- Upload proof when user marks a task as done
- Render board columns and counters
- Sync task completion statistics
*/

import { auth, db } from "./firebase.js";
import "./themed-alert.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";
import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.14.0/firebase-storage.js";

const storage = getStorage();
const ALLOWED_PROOF_EXTENSIONS = [".pdf", ".docx", ".pptx"];
const ALLOWED_PROOF_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation"
];
const FORCE_INLINE_PROOF_ON_LOCALHOST = ["localhost", "127.0.0.1", "::1"].includes(
  window.location.hostname
);
const EXP_PER_APPROVED_TASK = 30;

// DOM references
const taskForm = document.querySelector(".task-form");
const titleInput = document.getElementById("task-title");
const descInput = document.getElementById("task-description");
const deadlineInput = document.getElementById("task-deadline");
const timeInput = document.getElementById("task-time");
const priorityInputs = document.getElementsByName("task-priority");
const todoColumn = document.querySelectorAll(".kanban-column")[0].querySelector(".tasks-container");
const doneColumn = document.querySelectorAll(".kanban-column")[1].querySelector(".tasks-container");
const dateOptions = document.querySelectorAll(".date-option");

let currentUser = null;
let tasksCache = [];
let currentFilter = null;

// Date/time rules
const today = new Date();
const yyyy = today.getFullYear();
const mm = String(today.getMonth() + 1).padStart(2, "0");
const dd = String(today.getDate()).padStart(2, "0");
deadlineInput.min = `${yyyy}-${mm}-${dd}`;

function updateMinTime() {
  const selectedDate = new Date(deadlineInput.value);
  const now = new Date();
  if (
    selectedDate.getFullYear() === now.getFullYear() &&
    selectedDate.getMonth() === now.getMonth() &&
    selectedDate.getDate() === now.getDate()
  ) {
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    timeInput.min = `${hours}:${minutes}`;
  } else {
    timeInput.min = "00:00";
  }
}

// Notifications
const notificationContainer = document.createElement("div");
notificationContainer.className = "notification-container";
document.body.prepend(notificationContainer);

function showNotification(message, type = "info", duration = 3000) {
  const notif = document.createElement("div");
  notif.className = `notification ${type}`;
  notif.textContent = message;
  notificationContainer.appendChild(notif);

  setTimeout(() => {
    notif.remove();
  }, duration);
}

timeInput.addEventListener("input", updateMinTime);
deadlineInput.addEventListener("change", updateMinTime);
// Auth state
onAuthStateChanged(auth, user => {
  if (user) {
    currentUser = user;
    listenToTasks();
  } else {
    currentUser = null;
  }
});

// Utility helpers
function getSelectedPriority() {
  for (const p of priorityInputs) if (p.checked) return p.value;
  return "medium";
}

function formatDateDisplay(dateStr, timeStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + (timeStr ? "T" + timeStr : ""));
  const opts = { month: "short", day: "numeric" };
  const datePart = d.toLocaleDateString(undefined, opts);
  let timePart = "";
  if (timeStr) {
    const t = new Date(dateStr + "T" + timeStr);
    timePart = t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return timePart ? `${datePart}, ${timePart}` : datePart;
}

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeFilename(name) {
  return String(name || "attachment").replace(/[^a-zA-Z0-9._-]/g, "_");
}

function isDataUrl(value) {
  return String(value || "").trim().toLowerCase().startsWith("data:");
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function isAllowedProofFile(file) {
  const type = String(file?.type || "").toLowerCase();
  const name = String(file?.name || "").toLowerCase();
  const isImage = type.startsWith("image/");
  const byMime = ALLOWED_PROOF_MIME_TYPES.includes(type);
  const byExt = ALLOWED_PROOF_EXTENSIONS.some(ext => name.endsWith(ext));
  return isImage || byMime || byExt;
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

async function uploadTaskProof(uid, taskId, file) {
  const safeName = sanitizeFilename(file.name);
  const storagePath = `users/${uid}/task_proofs/${taskId}_${Date.now()}_${safeName}`;
  const fileRef = ref(storage, storagePath);
  await uploadBytes(fileRef, file);
  const proofUrl = await getDownloadURL(fileRef);

  return {
    proofUrl,
    proofName: file.name || safeName,
    proofType: file.type || "application/octet-stream",
    proofSize: file.size || 0,
    proofImage: (file.type || "").startsWith("image/") ? proofUrl : null
  };
}

async function saveInlineProof(taskRef, file) {
  const dataUrl = await readFileAsDataUrl(file);
  await updateDoc(taskRef, {
    status: "pending_verification",
    proofUrl: dataUrl,
    proofName: file.name || "proof-file",
    proofType: file.type || "application/octet-stream",
    proofSize: file.size || 0,
    proofImage: (file.type || "").startsWith("image/") ? dataUrl : null
  });
}

async function grantCompletionExp(taskId) {
  if (!currentUser || !taskId) return;

  const userRef = doc(db, "users", currentUser.uid);
  const taskRef = doc(db, "users", currentUser.uid, "tasks", taskId);

  try {
    await runTransaction(db, async transaction => {
      const taskSnap = await transaction.get(taskRef);
      if (!taskSnap.exists()) return;

      const taskData = taskSnap.data() || {};
      if (taskData.xpGranted) return;

      const userSnap = await transaction.get(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};
      const currentXP = Number(userData.xp || 0);

      transaction.update(taskRef, { xpGranted: true });
      transaction.set(userRef, { xp: currentXP + EXP_PER_APPROVED_TASK }, { merge: true });
    });
  } catch (err) {
    console.error("Failed to grant task EXP:", err);
  }
}

// Task creation
taskForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!currentUser) return showNotification("Please sign in to continue.", "warning");

  const title = titleInput.value.trim();
  const description = descInput.value.trim();
  const deadline = deadlineInput.value;
  const time = timeInput.value;
  const priority = getSelectedPriority();

  if (!title || !deadline) return showNotification("Please fill in the required fields.", "warning");

  // --- Prevent past date/time on submit ---
  const selectedDateTime = new Date(deadline + (time ? "T" + time : ""));
  const now = new Date();
  if (selectedDateTime < now) {
    return showNotification("Pick a future date and time.");
  }
  // --- End validation ---

  try {
    const tasksRef = collection(db, "users", currentUser.uid, "tasks");
    const q = query(tasksRef, where("status", "==", "todo"));
    const snap = await getDocs(q);
    if (snap.size >= 10) return showNotification("You already have 10 active tasks. Finish one to add more.");

    const newTask = {
      title,
      description,
      deadline,
      time: time || null,
      priority,
      status: "todo",
      createdAt: serverTimestamp()
    };

    await addDoc(tasksRef, newTask);
    taskForm.reset();
    document.getElementById("medium").checked = true;
    showNotification("Task created!", "success");
  } catch (err) {
    console.error("Add task error", err);
    showNotification("Couldn't create the task. Please try again.", "error");
  }
});

// Realtime task listener
function listenToTasks() {
  const tasksRef = collection(db, "users", currentUser.uid, "tasks");
  onSnapshot(tasksRef, snapshot => {
    tasksCache = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

    // Keep status transitions consistent with admin review.
    tasksCache.forEach(async task => {
      const taskRef = doc(db, "users", currentUser.uid, "tasks", task.id);
      if (task.status === "rejected") {
        await updateDoc(taskRef, { status: "todo" });
      } else if (task.status === "approved") {
        await updateDoc(taskRef, { status: "done" });
        await grantCompletionExp(task.id);
      }
    });

    renderTasks();
    updateStats();
  });
}

function renderTasks() {
  todoColumn.innerHTML = "";
  doneColumn.innerHTML = "";

  const filtered = tasksCache.filter(t => {
    if (!currentFilter) return true;
    const d = t.deadline ? new Date(t.deadline + (t.time ? "T" + t.time : "")) : null;
    return d && d >= currentFilter.from && d <= currentFilter.to;
  });

  const todoTasks = filtered.filter(t => t.status === "todo");
  const doneTasks = filtered.filter(t => t.status === "done");
  const pendingTasks = filtered.filter(t => t.status === "pending_verification");

  todoTasks.forEach(t => todoColumn.appendChild(createTaskCard(t)));
  pendingTasks.forEach(t => doneColumn.appendChild(createTaskCard(t, true, true)));
  doneTasks.forEach(t => doneColumn.appendChild(createTaskCard(t, true)));

  document.querySelectorAll(".column-header")[0].querySelector(".task-count").textContent = todoTasks.length;
  document.querySelectorAll(".column-header")[1].querySelector(".task-count").textContent =
    doneTasks.length + pendingTasks.length;
}

function createTaskCard(task, isDone = false, isPending = false) {
  const card = document.createElement("div");
  card.className = "task-card";

  const safeTitle = escapeHtml(task.title || "");
  const safeDescription = escapeHtml(task.description || "");
  const safeProofName = escapeHtml(task.proofName || "Open proof");
  const proofUrlRaw = String(task.proofUrl || task.proofImage || "");
  const safeProofUrl = escapeHtml(proofUrlRaw);
  const linkableProof = proofUrlRaw && !isDataUrl(proofUrlRaw);
  const dataUrlDownloadable = isDataUrl(proofUrlRaw) && !(task.proofType || "").startsWith("image/");
  const proofSize = formatBytes(task.proofSize);

  if (isDone) {
    card.classList.add("completed");
  }
  if (task.status === "pending_verification") {
    card.classList.add("pending");
  }
  if (task.status === "approved" || task.status === "done") {
    card.classList.add("accepted");
  }

  card.innerHTML = `
    <div class="task-priority ${task.priority || "medium"}"></div>
    <h4>${safeTitle}</h4>
    <p>${formatDateDisplay(task.deadline, task.time)}</p>
    ${task.description ? `<p style="opacity:0.8">${safeDescription}</p>` : ""}
    ${linkableProof ? `<a class="attachment-link" href="${safeProofUrl}" target="_blank" rel="noopener noreferrer">${safeProofName}${proofSize ? ` (${proofSize})` : ""}</a>` : ""}
    ${dataUrlDownloadable ? `<a class="attachment-link" href="${safeProofUrl}" download="${safeProofName}">${safeProofName}${proofSize ? ` (${proofSize})` : ""}</a>` : ""}
    ${!linkableProof && !dataUrlDownloadable && safeProofUrl ? `<p style="opacity:0.8">Proof image attached</p>` : ""}
    ${
      (isDone || isPending) && task.proofImage
        ? `<img src="${task.proofImage}" alt="Proof" style="max-width:100%; margin-top:8px; border-radius:8px;">`
        : ""
    }
    ${isPending ? `<p style="color:orange;">Pending Verification</p>` : ""}
    ${task.status === "approved" ? `<p style="color:green;">Approved</p>` : ""}
    ${task.status === "rejected" ? `<p style="color:red;">Rejected</p>` : ""}
  `;

  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.gap = "8px";
  actions.style.marginTop = "10px";

  if (!isDone && !isPending) {
    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.onclick = () => deleteTask(task.id);

    const doneBtn = document.createElement("button");
    doneBtn.textContent = "Done";
    doneBtn.onclick = () => markTaskDone(task);

    actions.appendChild(deleteBtn);
    actions.appendChild(doneBtn);
  }

  card.appendChild(actions);
  return card;
}

// Task actions
async function deleteTask(taskId) {
  const confirmed = await window.__tmConfirm("Delete this task?", {
    title: "Delete Task",
    icon: "!"
  });
  if (!confirmed) return;
  try {
    const taskRef = doc(db, "users", currentUser.uid, "tasks", taskId);
    await deleteDoc(taskRef);
  } catch (err) {
    console.error("Delete error", err);
    showNotification("Couldn't delete the task. Please try again.", "error");
  }
}

// Upload proof and send task for admin verification
async function markTaskDone(task) {
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*,.pdf,.docx,.pptx";
  fileInput.click();

  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    if (!file) return showNotification("Please upload a proof file.", "warning");
    if (!isAllowedProofFile(file)) {
      return showNotification("Only images, PDF, DOCX, or PPTX files are allowed.", "warning");
    }

    try {
      const maxFileSize = 10 * 1024 * 1024;
      if (file.size > maxFileSize) {
        return showNotification("Proof file must be 10 MB or smaller.", "warning");
      }

      const taskRef = doc(db, "users", currentUser.uid, "tasks", task.id);
      if (FORCE_INLINE_PROOF_ON_LOCALHOST) {
        const inlineLimit = 900 * 1024;
        if (file.size > inlineLimit) {
          return showNotification("File is too large. Please use a smaller file (max 900 KB).", "warning");
        }
        await saveInlineProof(taskRef, file);
        showNotification("Proof saved and sent for review.", "success");
        return;
      }

      try {
        const proofData = await uploadTaskProof(currentUser.uid, task.id, file);
        await updateDoc(taskRef, {
          status: "pending_verification",
          ...proofData
        });
        showNotification("Proof uploaded and sent for review.", "success");
      } catch (uploadErr) {
        // Fallback for environments where Storage upload is blocked.
        const inlineLimit = 900 * 1024;
        if (file.size > inlineLimit) {
          throw uploadErr;
        }

        await saveInlineProof(taskRef, file);
        showNotification("Proof saved and sent for review.", "success");
      }
    } catch (err) {
      console.error("Error uploading proof", err);
      showNotification("Couldn't upload the proof. Please try again later.", "error");
    }
  };
}

// Date filter buttons
function setFilter(range) {
  const now = new Date();
  let from;
  let to;
  switch (range) {
    case "Today":
      from = new Date(now.setHours(0, 0, 0, 0));
      to = new Date(now.setHours(23, 59, 59, 999));
      break;
    case "Tomorrow":
      from = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      to = new Date(from);
      to.setHours(23, 59, 59, 999);
      break;
    default:
      currentFilter = null;
      return renderTasks();
  }
  currentFilter = { from, to };
  renderTasks();
}
dateOptions.forEach(btn => btn.addEventListener("click", () => setFilter(btn.textContent.trim())));

// Statistics
async function updateStats() {
  if (!currentUser) return;
  const tasksRef = collection(db, "users", currentUser.uid, "tasks");
  const snap = await getDocs(tasksRef);
  let total = 0;
  let completed = 0;
  let inProgress = 0;
  let overdue = 0;
  const now = new Date();

  snap.forEach(d => {
    total += 1;
    const t = d.data();
    if (t.status === "done") completed += 1;
    else if (t.status === "todo") inProgress += 1;
    if (t.status !== "done" && t.deadline) {
      const dl = new Date(t.deadline + (t.time ? "T" + t.time : ""));
      if (dl < now) overdue += 1;
    }
  });

  const statNodes = document.querySelectorAll(".task-stats .stat-item");
  if (statNodes.length >= 4) {
    statNodes[0].querySelector(".stat-value").textContent = total;
    statNodes[1].querySelector(".stat-value").textContent = completed;
    statNodes[2].querySelector(".stat-value").textContent = inProgress;
    statNodes[3].querySelector(".stat-value").textContent = overdue;
  }

  try {
    const userRef = doc(db, "users", currentUser.uid);
    await updateDoc(userRef, { tasksDone: completed });
  } catch (err) {
    console.error("Failed to sync tasksDone to profile:", err);
  }
}

if (auth.currentUser) {
  currentUser = auth.currentUser;
  listenToTasks();
}
