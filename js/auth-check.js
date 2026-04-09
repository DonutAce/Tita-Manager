// js/auth-check.js
import { auth, signOut, db, doc, getDoc, updateDoc } from "./firebase.js";
import "./themed-alert.js";

// -------------------- Page protection --------------------
// Redirect to login if not signed in
auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.href = "Log-in.html";
        return;
    }

    try {
        const userRef = doc(db, "users", user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) return;
        const data = snap.data() || {};
        const updates = {};
        if (data.username && !data.usernameLower) {
            updates.usernameLower = String(data.username).toLowerCase();
        }
        const emailVal = data.email || user.email;
        if (emailVal && !data.emailLower) {
            updates.emailLower = String(emailVal).toLowerCase();
        }
        if (Object.keys(updates).length) {
            await updateDoc(userRef, updates);
        }
    } catch (err) {
        console.warn("Failed to normalize user search fields:", err);
    }
});

// -------------------- Logout button --------------------
const logoutBtn = document.querySelector(".logout");
if (logoutBtn) {
    logoutBtn.addEventListener("click", async (e) => {
        e.preventDefault(); // prevent default link
        try {
            await signOut(auth); // sign out from Firebase
            window.location.href = "Log-in.html"; // redirect immediately
        } catch (err) {
            console.error("Logout failed:", err);
            alert("Failed to log out. Please try again.");
        }
    });
}
