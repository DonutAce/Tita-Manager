import { auth, db, doc, getDoc } from "./firebase.js";

function setAdminNavVisible(visible) {
  const links = document.querySelectorAll(".admin-only");
  links.forEach((link) => {
    link.classList.toggle("show-admin", visible);
  });
}

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    setAdminNavVisible(false);
    return;
  }

  try {
    const snap = await getDoc(doc(db, "users", user.uid));
    if (!snap.exists()) {
      setAdminNavVisible(false);
      return;
    }

    const data = snap.data() || {};
    const isAdmin = data.isAdmin === true || String(data.role || "").toLowerCase() === "admin";
    setAdminNavVisible(isAdmin);
  } catch (error) {
    console.error("Failed to resolve admin sidebar visibility:", error);
    setAdminNavVisible(false);
  }
});
