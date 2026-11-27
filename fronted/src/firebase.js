
import { initializeApp } from "@firebase/app";
import { getAuth } from "@firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyB6ArQh9Ui26zT5XmekDUebnm0-_cQ-hOY",
  authDomain: "molvitalha-dae94.firebaseapp.com",
  projectId: "molvitalha-dae94",
  storageBucket: "molvitalha-dae94.firebasestorage.app",
  messagingSenderId: "931585344644",
  appId: "1:931585344644:web:78b3ec2326bae01f3caed1",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export default app;
