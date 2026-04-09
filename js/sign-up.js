import {
  auth,
  db,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  doc,
  setDoc,
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  linkWithCredential
} from "./firebase.js";

const form = document.getElementById("signup-form");
const messageBox = document.getElementById("message");
const googleBtn = document.getElementById("googleBtn");
const anonBtn = document.getElementById("anonBtn");

function showMessage(text, type = "error") {
  messageBox.textContent = text;
  messageBox.className = `message ${type}`;
  messageBox.style.display = "block";
  setTimeout(() => {
    messageBox.style.display = "none";
  }, 2500);
}

async function upsertUser(user, extra = {}) {
  await setDoc(
    doc(db, "users", user.uid),
    {
      username: user.displayName || extra.username || "NoName",
      email: user.email || extra.email || null,
      createdAt: new Date(),
      ...extra
    },
    { merge: true }
  );
}

async function redirectHome(message) {
  showMessage(message, "success");
  setTimeout(() => {
    window.location.href = "home.html";
  }, 1800);
}

async function resolveGoogleCollision(error) {
  if (error.code !== "auth/account-exists-with-different-credential") {
    showMessage(error.message, "error");
    return;
  }

  const email = error.customData?.email;
  const pendingCredential = GoogleAuthProvider.credentialFromError(error);
  if (!email || !pendingCredential) {
    showMessage("Account exists already. Sign in with the original method first.", "error");
    return;
  }

  let methods = [];
  try {
    methods = await fetchSignInMethodsForEmail(auth, email);
  } catch (lookupErr) {
    console.error("Provider lookup failed:", lookupErr.message);
  }

  if (methods.includes("password") || (methods.length === 0 && document.getElementById("password")?.value?.trim())) {
    const password = (document.getElementById("password")?.value || "").trim();
    if (!password) {
      showMessage("Enter your existing account password, then press Google again.", "error");
      return;
    }

    try {
      const emailLogin = await signInWithEmailAndPassword(auth, email, password);
      await linkWithCredential(emailLogin.user, pendingCredential);
      await upsertUser(emailLogin.user);
      await redirectHome("Account linked successfully. Redirecting...");
      return;
    } catch {
      showMessage("Password is incorrect for this email.", "error");
      return;
    }
  }

  if (methods.length === 0) {
    showMessage("Enter your existing email/password, log in once, then use Google.", "error");
    return;
  }

  showMessage("This email already uses another sign-in method.", "error");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  const username = document.getElementById("username").value;

  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await upsertUser(credential.user, { username, email });
    await redirectHome("Signup successful! Redirecting...");
  } catch (error) {
    console.error("Error signing up:", error.message);
    showMessage(error.message, "error");
  }
});

googleBtn.addEventListener("click", async () => {
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    await upsertUser(result.user);
    await redirectHome("Google signup successful! Redirecting...");
  } catch (error) {
    if (error.code !== "auth/account-exists-with-different-credential") {
      console.error("Google signup error:", error.message);
    }
    await resolveGoogleCollision(error);
  }
});

anonBtn.addEventListener("click", async () => {
  try {
    const result = await signInAnonymously(auth);
    await upsertUser(result.user, {
      username: "Anonymous",
      email: null,
      isAnonymous: true
    });
    await redirectHome("Signed in anonymously! Redirecting...");
  } catch (error) {
    console.error("Anonymous signup error:", error.message);
    showMessage(error.message, "error");
  }
});

