import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAih1K4X-Gd4RH_oWA5JvXmZDr1opAWvp0",
  authDomain: "manas--hire.firebaseapp.com",
  projectId: "manas--hire",
  storageBucket: "manas--hire.firebasestorage.app",
  messagingSenderId: "380891533880",
  appId: "1:380891533880:web:ebc62ceeccf891cd124ccd",
  measurementId: "G-ZCWSYGJLFT"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
