import { auth, db, doc, getDoc, setDoc } from "./firebase.js";

const themeCards = document.querySelectorAll('.product-card[data-category="theme"]');
const borderCards = document.querySelectorAll('.product-card[data-category="border"]');
const purchaseModal = document.getElementById("purchaseModal");
const purchaseText = document.getElementById("purchaseText");
const confirmPurchaseBtn = document.getElementById("confirmPurchaseBtn");
const cancelPurchaseBtn = document.getElementById("cancelPurchaseBtn");

let pending = null;

function getThemeKey(card) {
  return card.getAttribute("data-theme-key");
}

function getBorderKey(card) {
  return card.getAttribute("data-border-key");
}

function normalizeThemeKey(themeKey) {
  if (themeKey === "violet") return "aurora";
  return themeKey;
}

function setOwned(card) {
  card.classList.add("owned");
  const btn = card.querySelector(".buy-btn");
  if (btn) {
    btn.textContent = "Owned";
    btn.disabled = true;
  }
}

function setBuyable(card) {
  card.classList.remove("owned");
  const btn = card.querySelector(".buy-btn");
  if (btn) {
    btn.textContent = "Buy Now";
    btn.disabled = false;
  }
}

function openConfirm(card, itemKey, typeLabel) {
  if (!purchaseModal) return;
  const name = card.querySelector("h3")?.textContent || "this item";
  if (purchaseText) {
    purchaseText.textContent = `Are you sure you want to buy ${name}?`;
  }
  pending = { card, itemKey, typeLabel };
  purchaseModal.classList.add("active");
}

function closeConfirm() {
  if (!purchaseModal) return;
  purchaseModal.classList.remove("active");
  pending = null;
}

async function loadOwnedThemes(userId) {
  const snap = await getDoc(doc(db, "users", userId));
  if (!snap.exists()) return [];
  const data = snap.data() || {};
  const themes = Array.isArray(data.purchasedThemes) ? data.purchasedThemes : [];
  return themes.map((theme) => normalizeThemeKey(theme));
}

async function loadOwnedBorders(userId) {
  const snap = await getDoc(doc(db, "users", userId));
  if (!snap.exists()) return [];
  const data = snap.data() || {};
  return Array.isArray(data.purchasedBorders) ? data.purchasedBorders : [];
}

async function saveOwnedThemes(userId, themes) {
  await setDoc(doc(db, "users", userId), { purchasedThemes: themes }, { merge: true });
}

async function saveOwnedBorders(userId, borders) {
  await setDoc(doc(db, "users", userId), { purchasedBorders: borders }, { merge: true });
}

auth.onAuthStateChanged(async (user) => {
  if (!user) return;

  let owned = await loadOwnedThemes(user.uid);
  owned = [...new Set(owned)];
  let ownedBorders = await loadOwnedBorders(user.uid);
  ownedBorders = [...new Set(ownedBorders.map((b) => String(b)))];

  themeCards.forEach((card) => {
    const key = normalizeThemeKey(getThemeKey(card));
    if (!key) return;
    if (key === "light" || key === "dark" || owned.includes(key)) {
      setOwned(card);
    } else {
      setBuyable(card);
    }

    const btn = card.querySelector(".buy-btn");
    if (!btn) return;

    btn.addEventListener("click", async () => {
      if (owned.includes(key) || key === "light" || key === "dark") return;
      openConfirm(card, key, "theme");
    });
  });

  borderCards.forEach((card) => {
    const key = getBorderKey(card);
    if (!key) return;
    if (ownedBorders.includes(String(key))) {
      setOwned(card);
    } else {
      setBuyable(card);
    }

    const btn = card.querySelector(".buy-btn");
    if (!btn) return;

    btn.addEventListener("click", async () => {
      if (ownedBorders.includes(String(key))) return;
      openConfirm(card, String(key), "border");
    });
  });

  if (confirmPurchaseBtn) {
    confirmPurchaseBtn.addEventListener("click", async () => {
      if (!pending) return;
      const { card, itemKey, typeLabel } = pending;
      if (typeLabel === "theme") {
        if (owned.includes(itemKey) || itemKey === "light" || itemKey === "dark") {
          closeConfirm();
          return;
        }
        owned = [...new Set([...owned, itemKey])];
        await saveOwnedThemes(user.uid, owned);
        setOwned(card);
      } else if (typeLabel === "border") {
        if (ownedBorders.includes(String(itemKey))) {
          closeConfirm();
          return;
        }
        ownedBorders = [...new Set([...ownedBorders, String(itemKey)])];
        await saveOwnedBorders(user.uid, ownedBorders);
        setOwned(card);
      }
      closeConfirm();
    });
  }

  if (cancelPurchaseBtn) {
    cancelPurchaseBtn.addEventListener("click", closeConfirm);
  }

  if (purchaseModal) {
    purchaseModal.addEventListener("click", (e) => {
      if (e.target === purchaseModal) closeConfirm();
    });
  }
});
