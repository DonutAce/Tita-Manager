import { auth, db, collection, query, where, getDocs, limit, orderBy } from "./firebase.js";

const modal = document.getElementById("userSearchModal");
const openButtons = document.querySelectorAll(".open-user-search");

let input = null;
let results = null;
let empty = null;
let inlineWrapper = null;

let currentUserId = null;
let debounceTimer = null;
const SEARCH_LIMIT = 5;
const SUGGEST_LIMIT = 5;

function setupInlineSearch() {
  if (!openButtons.length) return;

  const button = openButtons[0];
  const wrapper = document.createElement("div");
  wrapper.className = "search-inline";
  button.parentNode.insertBefore(wrapper, button);
  wrapper.appendChild(button);

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "search-inline-input";
  searchInput.placeholder = "Search users";
  wrapper.insertBefore(searchInput, button);

  const dropdown = document.createElement("div");
  dropdown.className = "search-dropdown";

  const resultsWrap = document.createElement("div");
  resultsWrap.className = "search-results";

  const emptyText = document.createElement("p");
  emptyText.className = "search-empty";
  emptyText.textContent = "Type at least 1 character.";

  dropdown.appendChild(resultsWrap);
  dropdown.appendChild(emptyText);
  wrapper.appendChild(dropdown);

  inlineWrapper = wrapper;
  input = searchInput;
  results = resultsWrap;
  empty = emptyText;

  const positionDropdown = () => {
    if (!inlineWrapper || !dropdown) return;
    const rect = button.getBoundingClientRect();
    const dropdownWidth = dropdown.offsetWidth || 360;
    const top = rect.bottom + 10;
    const left = Math.max(12, rect.right - dropdownWidth);
    dropdown.style.top = `${top}px`;
    dropdown.style.left = `${left}px`;
  };

  const openInline = () => {
    inlineWrapper.classList.add("active");
    input.focus();
    showSuggested("");
    requestAnimationFrame(positionDropdown);
  };

  const closeInline = () => {
    inlineWrapper.classList.remove("active");
    input.value = "";
    results.innerHTML = "";
    empty.textContent = "Type at least 1 character.";
    empty.style.display = "block";
  };

  button.addEventListener("click", (event) => {
    event.preventDefault();
    if (inlineWrapper.classList.contains("active")) {
      closeInline();
    } else {
      openInline();
    }
  });

  document.addEventListener("click", (event) => {
    if (!inlineWrapper.contains(event.target)) {
      closeInline();
    }
  });

  window.addEventListener("resize", () => {
    if (inlineWrapper.classList.contains("active")) {
      positionDropdown();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && inlineWrapper.classList.contains("active")) {
      closeInline();
    }
  });
}

setupInlineSearch();

if (modal) {
  modal.style.display = "none";
}

auth.onAuthStateChanged((user) => {
  currentUserId = user ? user.uid : null;
});

function renderResults(list) {
  if (!results) return;
  results.innerHTML = "";
  if (!list.length) {
    if (empty) {
      empty.textContent = "No users found.";
      empty.style.display = "block";
    }
    return;
  }

  if (empty) empty.style.display = "none";

  list.forEach((item) => {
    const card = document.createElement("div");
    card.className = "search-result";

    const name = document.createElement("div");
    name.className = "result-name";
    name.textContent = item.isYou ? `${item.display} (You)` : item.display;

    const meta = document.createElement("div");
    meta.className = "result-meta";
    meta.textContent = item.title || "Member";

    const action = document.createElement("a");
    action.className = "result-link";
    action.href = item.href;
    action.textContent = "View Profile";

    card.appendChild(name);
    card.appendChild(meta);
    card.appendChild(action);
    results.appendChild(card);
  });
}

function mapUser(docSnap) {
  const data = docSnap.data() || {};
  const display = data.username || "Unnamed user";
  const isYou = currentUserId && docSnap.id === currentUserId;
  return {
    id: docSnap.id,
    display,
    title: data.title || data.rank || "Member",
    isYou,
    href: isYou ? "profile.html" : `profile.html?uid=${docSnap.id}`
  };
}

async function fallbackFilter(term, excludeIds = new Set()) {
  const usersRef = collection(db, "users");
  const termLower = term.trim().toLowerCase();
  try {
    const snap = await getDocs(query(usersRef, limit(50)));
    const list = [];
    snap.forEach((docSnap) => {
      if (excludeIds.has(docSnap.id)) return;
      const data = docSnap.data() || {};
      const name = (data.username || "").toLowerCase();
      if (!termLower || name.startsWith(termLower)) {
        list.push(mapUser(docSnap));
      }
    });
    return list.slice(0, SUGGEST_LIMIT);
  } catch (err) {
    console.warn("[user-search] fallback filter failed", err);
    return [];
  }
}

async function getSuggested(excludeIds = new Set(), term = "") {
  const usersRef = collection(db, "users");
  const termLower = term.trim().toLowerCase();
  const end = termLower + "\uf8ff";
  const tries = termLower
    ? [
        () => getDocs(query(usersRef, where("usernameLower", ">=", termLower), where("usernameLower", "<=", end), limit(SUGGEST_LIMIT))),
        () => getDocs(query(usersRef, where("emailLower", ">=", termLower), where("emailLower", "<=", end), limit(SUGGEST_LIMIT)))
      ]
    : [
        () => getDocs(query(usersRef, limit(SUGGEST_LIMIT))),
        () => getDocs(query(usersRef, orderBy("usernameLower"), limit(SUGGEST_LIMIT))),
        () => getDocs(query(usersRef, orderBy("username"), limit(SUGGEST_LIMIT))),
        () => getDocs(query(usersRef, orderBy("email"), limit(SUGGEST_LIMIT)))
      ];

  for (const run of tries) {
    try {
      const snap = await run();
      const list = [];
      snap.forEach((docSnap) => {
        if (excludeIds.has(docSnap.id)) return;
        list.push(mapUser(docSnap));
      });
      if (list.length) return list.slice(0, SUGGEST_LIMIT);
    } catch (err) {
      console.warn("[user-search] suggestion query failed", err);
    }
  }

  return await fallbackFilter(term, excludeIds);
}

async function showSuggested(term = "") {
  if (!results) return;
  const list = await getSuggested(new Set(), term);
  if (!list.length) {
    if (empty) {
      empty.textContent = term ? "No suggestions yet." : "Suggested users";
      empty.style.display = "block";
    }
    results.innerHTML = "";
    return;
  }
  if (empty) {
    empty.textContent = "Suggested users";
    empty.style.display = "block";
  }
  renderResults(list);
}

async function runSearch(term) {
  if (!term || term.length < 1) {
    if (results) results.innerHTML = "";
    if (empty) empty.style.display = "none";
    await showSuggested("");
    return;
  }

  if (empty) {
    empty.textContent = "Searching...";
    empty.style.display = "block";
  }

  const usersRef = collection(db, "users");
  const termLower = term.toLowerCase();
  const end = termLower + "\uf8ff";

  const queries = [
    query(usersRef, where("usernameLower", ">=", termLower), where("usernameLower", "<=", end), limit(SEARCH_LIMIT)),
    query(usersRef, where("emailLower", ">=", termLower), where("emailLower", "<=", end), limit(SEARCH_LIMIT)),
    query(usersRef, where("username", "==", term), limit(SEARCH_LIMIT)),
    query(usersRef, where("email", "==", term), limit(SEARCH_LIMIT))
  ];

  const map = new Map();

  for (const q of queries) {
    try {
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        if (map.has(docSnap.id)) return;
        map.set(docSnap.id, mapUser(docSnap));
      });
    } catch (err) {
      console.warn("[user-search] query failed", err);
    }
  }

  let list = Array.from(map.values());
  if (list.length < SEARCH_LIMIT) {
    const excludeIds = new Set(list.map((item) => item.id));
    const suggested = await getSuggested(excludeIds, term);
    list = list.concat(suggested).slice(0, SEARCH_LIMIT);
  }

  if (!list.length) {
    await showSuggested(term);
    return;
  }

  renderResults(list);
}

if (input) {
  input.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    const term = input.value.trim();
    debounceTimer = setTimeout(() => runSearch(term), 250);
  });
}
