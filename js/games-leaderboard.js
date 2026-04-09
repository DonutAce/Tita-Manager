import { auth, db } from "./firebase.js";
import { collection, getDocs, orderBy, query, limit } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";

const leaderboardEl = document.getElementById("gamesLeaderboard");

function renderEmpty(message) {
  if (!leaderboardEl) return;
  leaderboardEl.innerHTML = `<div class="leaderboard-empty">${message}</div>`;
}

function getDisplayName(data) {
  return data.username || data.displayName || data.email || "Player";
}

async function loadLeaderboard() {
  if (!leaderboardEl) return;

  try {
    const usersRef = collection(db, "users");
    const q = query(usersRef, orderBy("gameXp", "desc"), limit(10));
    const snap = await getDocs(q);

    if (snap.empty) {
      renderEmpty("No players yet.");
      return;
    }

    const rows = [];
    let rank = 1;
    snap.forEach(docSnap => {
      const data = docSnap.data() || {};
      const xp = Number(data.gameXp || 0);
      rows.push(`
        <div class="leaderboard-row">
          <span class="leaderboard-rank">${rank}</span>
          <span class="leaderboard-name">${getDisplayName(data)}</span>
          <span class="leaderboard-exp">${xp.toLocaleString()}</span>
        </div>
      `);
      rank += 1;
    });

    leaderboardEl.innerHTML = rows.join("");
  } catch (err) {
    console.error("Failed to load games leaderboard:", err);
    renderEmpty("Unable to load leaderboard.");
  }
}

auth.onAuthStateChanged(() => {
  loadLeaderboard();
});

loadLeaderboard();
