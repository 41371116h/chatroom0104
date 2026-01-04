import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getDatabase, Database } from 'firebase/database';
import { getStorage, FirebaseStorage } from 'firebase/storage';

// 建立 Firebase 設定的函數（確保在客戶端執行時才讀取環境變數）
const getFirebaseConfig = () => ({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
});

// 初始化 Firebase App
const getFirebaseApp = (): FirebaseApp => {
  if (getApps().length === 0) {
    return initializeApp(getFirebaseConfig());
  }
  return getApp();
};

// 取得 Database 實例
const getFirebaseDatabase = (): Database => {
  const app = getFirebaseApp();
  return getDatabase(app);
};

// 取得 Storage 實例
const getFirebaseStorage = (): FirebaseStorage => {
  const app = getFirebaseApp();
  return getStorage(app);
};

// 匯出函數而非實例
export { getFirebaseApp, getFirebaseDatabase, getFirebaseStorage };
