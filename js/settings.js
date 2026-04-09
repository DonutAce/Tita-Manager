import { auth, db, doc, setDoc, getDoc, deleteDoc } from "./firebase.js";
import { deleteUser } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-auth.js";

const deleteBtn = document.getElementById("deleteAccountBtn");
const confirmModal = document.getElementById("comfirmDelete");
const confirmYes = document.getElementById("confirmYesBtn");
const confirmNo = document.getElementById("confirmNoBtn");

const themeOptions = document.querySelectorAll("[data-theme-option]");
const pushNotifToggle = document.getElementById("push-notif");
const defaultPrioritySelect = document.querySelector(".setting-select");
const saveBtn = document.querySelector(".save-btn");

const notificationContainer = document.createElement("div");
notificationContainer.className = "notification-container";
document.body.prepend(notificationContainer);

function showNotification(message, type = "info", duration = 3000) {
  const notif = document.createElement("div");
  notif.className = `notification ${type}`;
  notif.textContent = message;
  notificationContainer.appendChild(notif);
  setTimeout(() => notif.remove(), duration);
}

function getCurrentTheme() {
  const fromTheme = localStorage.getItem("theme");
  if (fromTheme) return normalizeThemeKey(fromTheme);
  return localStorage.getItem("darkMode") === "true" ? "dark" : "light";
}

function normalizeThemeKey(themeKey) {
  if (themeKey === "violet") return "aurora";
  return themeKey;
}

function applyThemeSelectionUI(themeKey) {
  const names = {
    light: "Light",
    dark: "Dark",
    aurora: "Aurora",
    ember: "Ember",
    olive: "Olive",
    pink: "Pink",
  };

  themeOptions.forEach((btn) => {
    const active = btn.getAttribute("data-theme-option") === themeKey;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  const activeLabel = document.getElementById("active-theme-label");
  if (activeLabel) activeLabel.textContent = names[themeKey] || "Light";
}

auth.onAuthStateChanged(async (user) => {
  applyThemeSelectionUI(getCurrentTheme());

  if (!pushNotifToggle || !defaultPrioritySelect) return;
  if (!user) return;

  try {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) return;

    const data = userSnap.data() || {};
    const settings = data.settings || {};
    const ownedThemes = Array.isArray(data.purchasedThemes) ? data.purchasedThemes : [];
    const ownedThemeKeys = new Set(ownedThemes.map((theme) => normalizeThemeKey(theme)));

    themeOptions.forEach((btn) => {
      const key = normalizeThemeKey(btn.getAttribute("data-theme-option"));
      const unlocked = key === "light" || key === "dark" || ownedThemeKeys.has(key);
      if (unlocked) {
        btn.disabled = false;
        btn.classList.remove("locked");
      } else {
        btn.disabled = true;
        btn.classList.add("locked");
      }
    });
    pushNotifToggle.checked = settings.pushNotifications ?? false;
    defaultPrioritySelect.value = settings.defaultPriority || "medium";

    if (settings.theme) {
      applyThemeSelectionUI(normalizeThemeKey(settings.theme));
    } else if (settings.darkMode !== undefined) {
      applyThemeSelectionUI(settings.darkMode ? "dark" : "light");
    }
  } catch (err) {
    console.error("Failed to load user settings:", err);
  }
});

saveBtn?.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) {
    showNotification("Please log in to continue.", "error");
    return;
  }

  const themeKey = getCurrentTheme();
  const settings = {
    theme: themeKey,
    darkMode: themeKey === "dark",
    pushNotifications: Boolean(pushNotifToggle?.checked),
    defaultPriority: defaultPrioritySelect?.value || "medium",
  };

  try {
    await setDoc(doc(db, "users", user.uid), { settings }, { merge: true });
    showNotification("Settings saved.", "success");
  } catch (err) {
    console.error(err);
    showNotification("Couldn't save settings. Please try again.", "error");
  }
});

deleteBtn?.addEventListener("click", () => {
  if (confirmModal) confirmModal.style.display = "flex";
});

confirmNo?.addEventListener("click", () => {
  if (confirmModal) confirmModal.style.display = "none";
});

confirmYes?.addEventListener("click", async () => {
  const user = auth.currentUser;
  if (!user) {
    showNotification("No user is logged in.", "error");
    return;
  }

  try {
    await deleteDoc(doc(db, "users", user.uid));
    await deleteUser(user);
    showNotification("Account deleted successfully.", "success");
    window.location.href = "Log-in.html";
  } catch (error) {
    console.error(error);
    if (error.code === "auth/requires-recent-login") {
    showNotification("Please log in again to delete your account.", "error");
      await auth.signOut();
      window.location.href = "Log-in.html";
    } else {
      showNotification("Couldn't delete your account. Please try again.", "error");
    }
  } finally {
    if (confirmModal) confirmModal.style.display = "none";
  }
});
