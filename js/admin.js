import { auth, db, signOut, doc, getDoc, updateDoc, collection } from "./firebase.js";
import {
  getDocs,
  collectionGroup,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";

const refs = {
  loading: document.getElementById("adminLoading"),
  proofList: document.getElementById("proofList"),
  xpForm: document.getElementById("xpForm"),
  xpUserSelect: document.getElementById("xpUserSelect"),
  xpAmount: document.getElementById("xpAmount"),
  deductXpBtn: document.getElementById("deductXpBtn"),
  promoteForm: document.getElementById("promoteForm"),
  promoteUserSelect: document.getElementById("promoteUserSelect"),
  demoteBtn: document.getElementById("demoteBtn"),
  statusMessage: document.getElementById("statusMessage"),
  logoutLink: document.getElementById("logoutLink"),
  imageModal: document.getElementById("imageModal"),
  modalImage: document.getElementById("modalImage"),
};

const usersById = new Map();
let isAdminUser = false;

function isLocalhostHost() {
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function setStatus(message, type = "") {
  refs.statusMessage.textContent = message;
  refs.statusMessage.className = `status-message ${type}`.trim();
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text ?? "");
  return div.innerHTML;
}

function isImageProof(data) {
  const type = String(data.proofType || "").toLowerCase();
  if (type.startsWith("image/")) return true;
  const url = String(data.proofUrl || data.proofImage || "").toLowerCase();
  if (url.startsWith("data:image/")) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/.test(url);
}

function isDataUrl(value) {
  return String(value || "").trim().toLowerCase().startsWith("data:");
}

async function ensureAdmin(user) {
  const userRef = doc(db, "users", user.uid);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists()) return false;

  const data = userSnap.data() || {};
  if (data.isAdmin === true || String(data.role || "").toLowerCase() === "admin") {
    return true;
  }

  // Localhost bootstrap: first admin creation for development/testing
  if (isLocalhostHost()) {
    const adminsByFlag = await getDocs(query(collection(db, "users"), where("isAdmin", "==", true)));
    const adminsByRole = await getDocs(query(collection(db, "users"), where("role", "==", "admin")));
    const hasExistingAdmin = !adminsByFlag.empty || !adminsByRole.empty;

    if (!hasExistingAdmin) {
      await updateDoc(userRef, {
        isAdmin: true,
        role: "admin",
        promotedBy: "localhost-bootstrap",
        promotedAt: serverTimestamp(),
      });
      return true;
    }
  }

  return false;
}

function bindBaseEvents() {
  refs.logoutLink?.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      await signOut(auth);
      window.location.href = "Log-in.html";
    } catch (err) {
      console.error(err);
      setStatus("Failed to logout.", "error");
    }
  });

  refs.imageModal?.addEventListener("click", () => {
    refs.imageModal.classList.remove("show");
  });

  refs.xpForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdminUser) return;

    const uid = refs.xpUserSelect.value;
    const amount = Number(refs.xpAmount.value);
    if (!uid || !Number.isFinite(amount) || amount <= 0) {
      setStatus("Pick a user and valid EXP amount.", "error");
      return;
    }

    try {
      const userRef = doc(db, "users", uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        setStatus("Selected user was not found.", "error");
        return;
      }

      const data = snap.data() || {};
      const currentXP = Number(data.xp || 0);
      await updateDoc(userRef, {
        xp: currentXP + amount,
        lastAdminXpGrant: {
          amount,
          by: auth.currentUser.uid,
          at: serverTimestamp(),
        },
      });

      setStatus(`Added ${amount} EXP to ${usersById.get(uid)?.label || uid}.`, "success");
    } catch (err) {
      console.error(err);
      setStatus("Failed to add EXP.", "error");
    }
  });

  refs.deductXpBtn?.addEventListener("click", async () => {
    if (!isAdminUser) return;

    const uid = refs.xpUserSelect.value;
    const amount = Number(refs.xpAmount.value);
    if (!uid || !Number.isFinite(amount) || amount <= 0) {
      setStatus("Pick a user and valid EXP amount.", "error");
      return;
    }

    try {
      const userRef = doc(db, "users", uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        setStatus("Selected user was not found.", "error");
        return;
      }

      const data = snap.data() || {};
      const currentXP = Number(data.xp || 0);
      const nextXP = Math.max(0, currentXP - amount);

      await updateDoc(userRef, {
        xp: nextXP,
        lastAdminXpDeduction: {
          amount,
          by: auth.currentUser.uid,
          at: serverTimestamp(),
        },
      });

      setStatus(
        `Deducted ${amount} EXP from ${usersById.get(uid)?.label || uid}. New EXP: ${nextXP}.`,
        "success"
      );
    } catch (err) {
      console.error(err);
      setStatus("Failed to deduct EXP.", "error");
    }
  });

  refs.promoteForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdminUser) return;

    const uid = refs.promoteUserSelect.value;
    if (!uid) {
      setStatus("Pick a user first.", "error");
      return;
    }

    try {
      await updateDoc(doc(db, "users", uid), {
        isAdmin: true,
        role: "admin",
        promotedBy: auth.currentUser.uid,
        promotedAt: serverTimestamp(),
      });
      setStatus(`${usersById.get(uid)?.label || uid} is now admin.`, "success");
    } catch (err) {
      console.error(err);
      setStatus("Failed to promote user.", "error");
    }
  });

  refs.demoteBtn?.addEventListener("click", async () => {
    if (!isAdminUser) return;

    const uid = refs.promoteUserSelect.value;
    if (!uid) {
      setStatus("Pick a user first.", "error");
      return;
    }

    if (uid === auth.currentUser?.uid) {
      setStatus("You cannot remove your own admin access.", "error");
      return;
    }

    try {
      await updateDoc(doc(db, "users", uid), {
        isAdmin: false,
        role: "user",
        demotedBy: auth.currentUser.uid,
        demotedAt: serverTimestamp(),
      });
      setStatus(`${usersById.get(uid)?.label || uid} is no longer admin.`, "success");
    } catch (err) {
      console.error(err);
      setStatus("Failed to remove admin access.", "error");
    }
  });
}

async function loadUsersIntoSelects() {
  const usersSnap = await getDocs(collection(db, "users"));

  usersById.clear();
  refs.xpUserSelect.innerHTML = "";
  refs.promoteUserSelect.innerHTML = "";

  const placeholder1 = document.createElement("option");
  placeholder1.value = "";
  placeholder1.textContent = "Select user";
  refs.xpUserSelect.appendChild(placeholder1);

  const placeholder2 = document.createElement("option");
  placeholder2.value = "";
  placeholder2.textContent = "Select user";
  refs.promoteUserSelect.appendChild(placeholder2);

  usersSnap.forEach((snap) => {
    const uid = snap.id;
    const data = snap.data() || {};
    const label = data.username || data.email || uid;
    usersById.set(uid, { ...data, label });

    const optA = document.createElement("option");
    optA.value = uid;
    optA.textContent = `${label} (${uid})`;
    refs.xpUserSelect.appendChild(optA);

    const optB = document.createElement("option");
    optB.value = uid;
    optB.textContent = `${label} (${uid})`;
    refs.promoteUserSelect.appendChild(optB);
  });
}

function renderProofCard(docSnap) {
  const data = docSnap.data() || {};
  const userId = docSnap.ref.parent?.parent?.id || "unknown";
  const userLabel = usersById.get(userId)?.label || userId;

  const wrap = document.createElement("div");
  wrap.className = "proof-card";

  const proofSrc = data.proofUrl || data.proofImage || "";
  const proofName = escapeHtml(data.proofName || "Open proof file");
  const imageProof = isImageProof(data);
  const linkableProof = proofSrc && !isDataUrl(proofSrc);
  const dataUrlDownloadable = proofSrc && isDataUrl(proofSrc) && !imageProof;
  const safeDesc = escapeHtml(data.description || "No description");

  wrap.innerHTML = `
    ${
      proofSrc && imageProof
        ? `<img class="proof-image" src="${escapeHtml(proofSrc)}" alt="Proof image">`
        : ""
    }
    ${
      proofSrc && !imageProof
        ? `<div class="proof-file">${
            linkableProof
              ? `<a class="proof-link" href="${escapeHtml(proofSrc)}" target="_blank" rel="noopener noreferrer">${proofName}</a>`
              : dataUrlDownloadable
                ? `<a class="proof-link" href="${escapeHtml(proofSrc)}" download="${proofName}">${proofName}</a>`
                : `<span>${proofName}</span>`
          }</div>`
        : ""
    }
    <div class="proof-meta">
      <div><strong>User:</strong> ${escapeHtml(userLabel)}</div>
      <div><strong>Task:</strong> ${safeDesc}</div>
      ${proofSrc ? `<div><strong>Proof:</strong> ${
        linkableProof
          ? `<a class="proof-link-inline" href="${escapeHtml(proofSrc)}" target="_blank" rel="noopener noreferrer">${proofName}</a>`
          : dataUrlDownloadable
            ? `<a class="proof-link-inline" href="${escapeHtml(proofSrc)}" download="${proofName}">${proofName}</a>`
            : "Image attached (preview above)"
      }</div>` : ""}
      <div><strong>Status:</strong> ${escapeHtml(data.status || "unknown")}</div>
    </div>
    <div class="button-group">
      <button class="approve-btn" data-action="approve">Approve</button>
      <button class="reject-btn" data-action="reject">Reject</button>
    </div>
  `;

  const image = wrap.querySelector(".proof-image");
  if (image) {
    image.addEventListener("click", () => {
      refs.modalImage.src = image.src;
      refs.imageModal.classList.add("show");
    });
  }

  wrap.querySelector("[data-action='approve']")?.addEventListener("click", async () => {
    await moderateProof(docSnap, true);
  });

  wrap.querySelector("[data-action='reject']")?.addEventListener("click", async () => {
    await moderateProof(docSnap, false);
  });

  return wrap;
}

async function moderateProof(docSnap, approve) {
  if (!isAdminUser) return;
  try {
    await updateDoc(docSnap.ref, {
      status: approve ? "approved" : "rejected",
      reviewedBy: auth.currentUser.uid,
      reviewedAt: serverTimestamp(),
    });
    setStatus(approve ? "Task approved." : "Task rejected.", "success");
  } catch (err) {
    console.error(err);
    setStatus("Failed to update task status.", "error");
  }
}

function watchPendingProofs() {
  refs.loading.textContent = "Loading pending items...";
  refs.proofList.innerHTML = "";

  const q = query(collectionGroup(db, "tasks"), where("status", "==", "pending_verification"));
  onSnapshot(q, (snapshot) => {
    refs.proofList.innerHTML = "";

    if (snapshot.empty) {
      refs.loading.textContent = "No pending proofs found.";
      return;
    }

    refs.loading.textContent = "";
    snapshot.forEach((docSnap) => {
      refs.proofList.appendChild(renderProofCard(docSnap));
    });
  });
}

function lockAdminFeatures(message) {
  refs.loading.textContent = message;
  refs.proofList.innerHTML = "";
  refs.xpForm?.querySelectorAll("input,select,button").forEach((el) => (el.disabled = true));
  refs.promoteForm?.querySelectorAll("input,select,button").forEach((el) => (el.disabled = true));
  setStatus(message, "error");
}

bindBaseEvents();

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "Log-in.html";
    return;
  }

  try {
    isAdminUser = await ensureAdmin(user);
    if (!isAdminUser) {
      lockAdminFeatures("Access denied: this page is only for admins.");
      return;
    }

    await loadUsersIntoSelects();
    watchPendingProofs();
    setStatus("Admin tools ready.", "success");
  } catch (err) {
    console.error(err);
    lockAdminFeatures("Failed to initialize admin dashboard.");
  }
});
