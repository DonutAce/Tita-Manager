import { auth, db } from "./firebase.js";
import { doc, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.0/firebase-firestore.js";

const DEFAULT_CAP = 60;

function getTodayKey() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getDailyKey(gameId) {
  return `tm-xp:${gameId}:${getTodayKey()}`;
}

async function addXp(amount) {
  if (!auth.currentUser) return false;
  if (!Number.isFinite(amount) || amount <= 0) return false;

  const userRef = doc(db, "users", auth.currentUser.uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    const data = snap.exists() ? snap.data() : {};
    const currentXp = Number(data.xp || 0);
    const currentGameXp = Number(data.gameXp || 0);
    tx.set(
      userRef,
      { xp: currentXp + amount, gameXp: currentGameXp + amount },
      { merge: true }
    );
  });

  return true;
}

window.tmAwardGameXp = async function (payload) {
  if (!payload || !payload.gameId) return { awarded: 0, reason: "missing_game_id" };

  const gameId = String(payload.gameId);
  const amount = Math.max(0, Math.round(Number(payload.amount || 0)));
  const cap = Math.max(0, Math.round(Number(payload.dailyCap || DEFAULT_CAP)));

  if (amount <= 0) return { awarded: 0, reason: "zero_amount" };
  if (!auth.currentUser) return { awarded: 0, reason: "not_signed_in" };

  const key = getDailyKey(gameId);
  const already = Number(localStorage.getItem(key) || 0);
  const available = Math.max(0, cap - already);
  const award = Math.min(amount, available);

  if (award <= 0) return { awarded: 0, reason: "daily_cap_reached" };

  const ok = await addXp(award);
  if (ok) {
    localStorage.setItem(key, String(already + award));
    return { awarded: award, reason: "ok" };
  }

  return { awarded: 0, reason: "failed" };
};
