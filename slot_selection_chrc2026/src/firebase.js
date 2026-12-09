import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCFooksb-OkHD1yWKkHbyOYU_upU-bCY-s",
  authDomain: "chrc-slot-booking.firebaseapp.com",
  projectId: "chrc-slot-booking",
  storageBucket: "chrc-slot-booking.firebasestorage.app",
  messagingSenderId: "165376711447",
  appId: "1:165376711447:web:e3e17ee0ac9a1c6e44f552",
  measurementId: "G-V1J3C1EWX6"
};
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
const analytics = getAnalytics(app);
export const auth = getAuth(app);