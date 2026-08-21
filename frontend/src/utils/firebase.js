import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getAuth, 
  signInWithEmailAndPassword as fbSignInWithEmailAndPassword, 
  createUserWithEmailAndPassword as fbCreateUserWithEmailAndPassword, 
  sendPasswordResetEmail as fbSendPasswordResetEmail,
  signInWithPopup as fbSignInWithPopup, 
  GoogleAuthProvider,
  signOut as fbSignOut,
  onAuthStateChanged as fbOnAuthStateChanged
} from "firebase/auth";

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;

const firebaseConfig = {
  apiKey: apiKey || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "inquire-ai-d58a1.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "inquire-ai-d58a1",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "inquire-ai-d58a1.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ""
};

let app = null;
let auth = null;
let googleProvider = null;

if (apiKey) {
  try {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();
  } catch (err) {
    console.warn("Firebase initialization skipped or failed:", err);
  }
}

export { auth, googleProvider };

export const signInWithEmailAndPassword = async (authInstance, email, password) => {
  if (!authInstance) {
    throw new Error("Firebase Auth is not configured. Please use standard email/password login or configure VITE_FIREBASE_API_KEY.");
  }
  return fbSignInWithEmailAndPassword(authInstance, email, password);
};

export const createUserWithEmailAndPassword = async (authInstance, email, password) => {
  if (!authInstance) {
    throw new Error("Firebase Auth is not configured. Falling back to local backend account creation.");
  }
  return fbCreateUserWithEmailAndPassword(authInstance, email, password);
};

export const sendPasswordResetEmail = async (authInstance, email) => {
  if (!authInstance) {
    throw new Error("Firebase Auth is not configured for client reset.");
  }
  return fbSendPasswordResetEmail(authInstance, email);
};

export const signInWithPopup = async (authInstance, provider) => {
  if (!authInstance || !provider) {
    throw new Error("Google Sign-In requires Firebase configuration. Please configure VITE_FIREBASE_API_KEY in frontend/.env.");
  }
  return fbSignInWithPopup(authInstance, provider);
};

export const signOut = async (authInstance) => {
  if (authInstance) {
    try {
      await fbSignOut(authInstance);
    } catch (e) {
      console.warn("Sign out error:", e);
    }
  }
};

export const onAuthStateChanged = (authInstance, callback) => {
  if (!authInstance) return () => {};
  return fbOnAuthStateChanged(authInstance, callback);
};

