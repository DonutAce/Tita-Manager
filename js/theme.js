// js/theme.js
import { auth, db, doc, getDoc, setDoc } from "./firebase.js";

const THEME_EXCLUDED_PATHS = new Set([
  "log-in.html",
  "sign-up.html",
  "sign-in.html",
  "signin.html",
]);

const VALID_THEMES = new Set(["light", "dark", "aurora", "ember", "olive", "pink"]);
const THEME_ALIASES = {
  violet: "aurora",
};

function isThemeExcludedPage() {
  const path = window.location.pathname.split("/").pop()?.toLowerCase() || "";
  return THEME_EXCLUDED_PATHS.has(path);
}

function normalizeTheme(value) {
  if (typeof value !== "string") return null;
  const mapped = THEME_ALIASES[value] || value;
  return VALID_THEMES.has(mapped) ? mapped : null;
}

function getStoredTheme() {
  const fromThemeKey = normalizeTheme(localStorage.getItem("theme"));
  if (fromThemeKey) return fromThemeKey;

  const oldDarkMode = localStorage.getItem("darkMode");
  if (oldDarkMode !== null) {
    return oldDarkMode === "true" ? "dark" : "light";
  }

  return "dark";
}

function updateThemePickerUI(themeKey) {
  const labelMap = {
    light: "Light",
    dark: "Dark",
    aurora: "Aurora",
    ember: "Ember",
    olive: "Olive",
    pink: "Pink",
  };

  const options = document.querySelectorAll("[data-theme-option]");
  options.forEach((option) => {
    const active = option.getAttribute("data-theme-option") === themeKey;
    option.classList.toggle("active", active);
    option.setAttribute("aria-pressed", String(active));
  });

  const activeThemeLabel = document.getElementById("active-theme-label");
  if (activeThemeLabel) {
    activeThemeLabel.textContent = labelMap[themeKey] || "Light";
  }
}

/* =========================
   APPLY THEME
========================= */
function applyTheme(themeKey) {
  if (isThemeExcludedPage()) return;

  const safeTheme = normalizeTheme(themeKey) || "dark";
  document.documentElement.setAttribute("data-theme", safeTheme);
  localStorage.setItem("theme", safeTheme);
  localStorage.setItem("darkMode", String(safeTheme === "dark"));
  updateThemePickerUI(safeTheme);
}

/* =========================
   APPLY CACHED THEME FAST
========================= */
applyTheme(getStoredTheme());

/* =========================
   LOAD FROM FIRESTORE
========================= */
auth.onAuthStateChanged(async (user) => {
  if (!user) return;

  try {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const settings = userSnap.data().settings || {};

      const savedTheme =
        normalizeTheme(settings.theme) ??
        (settings.darkMode === true ? "dark" : settings.darkMode === false ? "light" : null);

      if (savedTheme) applyTheme(savedTheme);
    }
  } catch (error) {
    console.error("Error loading theme:", error);
  }
});

/* =========================
   TOGGLE LISTENER
========================= */
document.addEventListener("DOMContentLoaded", () => {
  const options = document.querySelectorAll("[data-theme-option]");
  updateThemePickerUI(getStoredTheme());

  options.forEach((option) => {
    option.addEventListener("click", async () => {
      const selectedTheme = normalizeTheme(option.getAttribute("data-theme-option")) || "light";
      applyTheme(selectedTheme);

      if (!auth.currentUser) return;

      try {
        const userRef = doc(db, "users", auth.currentUser.uid);
        await setDoc(
          userRef,
          {
            settings: {
              theme: selectedTheme,
              darkMode: selectedTheme === "dark",
            },
          },
          { merge: true }
        );
      } catch (err) {
        console.error("Failed to save theme:", err);
      }
    });
  });

  // Backward compatibility if an old dark-mode checkbox still exists in some page
  const checkbox = document.getElementById("dark-mode");
  checkbox?.addEventListener("change", async () => {
    const selectedTheme = checkbox.checked ? "dark" : "light";
    applyTheme(selectedTheme);
    if (auth.currentUser) {
      try {
        const userRef = doc(db, "users", auth.currentUser.uid);
        await setDoc(
          userRef,
          {
            settings: {
              theme: selectedTheme,
              darkMode: selectedTheme === "dark",
            },
          },
          { merge: true }
        );
      } catch (err) {
        console.error("Failed to save theme:", err);
      }
    }
  });
});
