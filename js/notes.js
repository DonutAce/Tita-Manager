// js/notes.js
import { auth, db } from "./firebase.js";
import {
    collection,
    addDoc,
    getDocs,
    deleteDoc,
    doc,
    updateDoc,
    query,
    where,
    orderBy,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";

let currentUser = null;
let notesCollectionRef = null;

const notesGrid = document.querySelector(".notes-grid");
const folderTabs = document.querySelectorAll(".folder-tab");
let activeFolder = "all"; // special "all" keyword
let editingNoteId = null;

// ------------------ FOLDER TAB CLICK ------------------
folderTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        // Remove active from all tabs
        folderTabs.forEach(t => t.classList.remove("active"));
        tab.classList.add("active");

        // Set activeFolder to tab's dataset
        activeFolder = tab.dataset.folder;
        loadNotes();
    });
});

// ------------------ AUTH ------------------
auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.href = "Log-in.html";
        return;
    }

    currentUser = user;
    notesCollectionRef = collection(db, "users", user.uid, "notes");

    loadNotes();
});

// ------------------ LOAD NOTES ------------------
async function loadNotes() {
    notesGrid.innerHTML = "";

    let q;

    if (activeFolder.toLowerCase() === "all") {
        // Show all notes
        q = query(notesCollectionRef, orderBy("createdAt", "desc"));
    } else {
        // Show notes matching the folder exactly as stored in Firestore
        q = query(
            notesCollectionRef,
            where("folder", "==", activeFolder),
            orderBy("createdAt", "desc")
        );
    }

    const snapshot = await getDocs(q);

    snapshot.forEach((docSnap) => {
        const note = docSnap.data();
        renderNoteCard(docSnap.id, note);
    });
}

// ------------------ RENDER NOTE ------------------
function renderNoteCard(id, note) {
    const card = document.createElement("div");
    card.className = "note-card";
    card.onclick = () => openEditor(id, note);

    card.innerHTML = `
    <div class="note-header">
      <h3>${note.title || "Untitled"}</h3>
      <span class="note-color ${note.color || "cyan"}"></span>
    </div>
    <p class="note-preview">${note.content || ""}</p>
    <div class="note-footer">
      <span class="note-date">
        ${note.createdAt?.toDate().toLocaleDateString() || ""}
      </span>
      <div class="note-tags">
        <span class="note-tag">${note.folder}</span>
      </div>
    </div>
  `;

    notesGrid.appendChild(card);
}

// ------------------ OPEN EDITOR ------------------
window.openEditor = function (id = null, note = null) {
    editingNoteId = id;

    let modal = document.querySelector(".note-editor-modal");

    if (!modal) {
        createEditorModal();
        modal = document.querySelector(".note-editor-modal");
    }

    modal.classList.add("active");

    document.getElementById("editorTitle").value = note?.title || "";
    document.getElementById("editorContent").value = note?.content || "";
    document.getElementById("editorFolder").value = note?.folder || "Personal";
};

// ------------------ CREATE EDITOR MODAL ------------------
function createEditorModal() {
    const modal = document.createElement("div");
    modal.className = "note-editor-modal";

    modal.innerHTML = `
    <div class="editor-content">
      <div class="editor-header">
        <input id="editorTitle" placeholder="Note title..." />
        <button class="editor-close-btn" onclick="closeEditor()"><span class="material-symbols-outlined icon-current" aria-hidden="true">close</span></button>
      </div>

      <div class="editor-body">
        <textarea id="editorContent" placeholder="Write your note..."></textarea>
      </div>

      <div style="padding:1rem; display:flex; gap:1rem;">
        <select id="editorFolder">
          <option>Work</option>
          <option>Personal</option>
          <option>Ideas</option>
          <option>Study</option>
        </select>

        <button onclick="saveNote()" class="new-note-btn">Save</button>

        <button onclick="deleteNote()" style="background:#e74c3c;color:white;border:none;padding:0.5rem 1rem;border-radius:8px;">
          Delete
        </button>
      </div>
    </div>
  `;

    document.body.appendChild(modal);
}

// ------------------ CLOSE EDITOR ------------------
window.closeEditor = function () {
    document.querySelector(".note-editor-modal").classList.remove("active");
};

// ------------------ SAVE NOTE ------------------
window.saveNote = async function () {
    const title = document.getElementById("editorTitle").value;
    const content = document.getElementById("editorContent").value;
    const folder = document.getElementById("editorFolder").value; // exact match

    if (!title && !content) return;

    if (editingNoteId) {
        await updateDoc(doc(notesCollectionRef, editingNoteId), {
            title,
            content,
            folder
        });
    } else {
        await addDoc(notesCollectionRef, {
            title,
            content,
            folder,
            color: "cyan",
            createdAt: serverTimestamp()
        });
    }

    closeEditor();
    loadNotes();
};

// ------------------ DELETE NOTE ------------------
window.deleteNote = async function () {
    if (!editingNoteId) return;

    await deleteDoc(doc(notesCollectionRef, editingNoteId));

    closeEditor();
    loadNotes();
};

// ------------------ NEW NOTE BUTTON ------------------
document.querySelector(".new-note-btn")
    .addEventListener("click", () => openEditor());
