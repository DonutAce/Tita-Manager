import {
  auth,
  db,
  signInWithEmailAndPassword,
  fetchSignInMethodsForEmail,
  GoogleAuthProvider,
  signInWithPopup,
  linkWithCredential,
  doc,
  getDoc
} from "./firebase.js";

const form = document.getElementById("login-form");
const messageBox = document.getElementById("message");
const googleLoginBtn = document.getElementById("googleLoginBtn");

function showMessage(text, type = "error") {
  messageBox.textContent = text;
  messageBox.className = `message ${type}`;
  messageBox.style.display = "block";
  setTimeout(() => {
    messageBox.style.display = "none";
  }, 2500);
}

async function cacheUserData(uid) {
  const userDoc = await getDoc(doc(db, "users", uid));
  if (userDoc.exists()) {
    localStorage.setItem("userData", JSON.stringify(userDoc.data()));
  }
}

async function completeLogin(user, successMessage = "Login successful! Redirecting...") {
  await cacheUserData(user.uid);
  showMessage(successMessage, "success");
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
      showMessage("Enter password, then press Google again to link accounts.", "error");
      return;
    }

    try {
      const emailLogin = await signInWithEmailAndPassword(auth, email, password);
      await linkWithCredential(emailLogin.user, pendingCredential);
      await completeLogin(emailLogin.user, "Account linked successfully. Redirecting...");
      return;
    } catch {
      showMessage("Password is incorrect for this email.", "error");
      return;
    }
  }

  if (methods.length === 0) {
    showMessage("Enter your email and password, log in once, then press Google again.", "error");
    return;
  }

  showMessage("This email already uses another sign-in method.", "error");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    await completeLogin(credential.user);
  } catch (error) {
    console.error("Login error:", error.message);
    showMessage(error.message, "error");
  }
});

googleLoginBtn.addEventListener("click", async () => {
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    await completeLogin(result.user, "Google login successful! Redirecting...");
  } catch (error) {
    if (error.code !== "auth/account-exists-with-different-credential") {
      console.error("Google login error:", error.message);
    }
    await resolveGoogleCollision(error);
  }
});

