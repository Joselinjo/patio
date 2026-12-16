import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeFirestore } from 'firebase/firestore';
import {
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver,
  getReactNativePersistence,
  getAuth,
  Auth,
} from 'firebase/auth';
import ReactNativeAsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyB27v5nyFcMBe66MBdVjKPI_f9N13Qtb4A',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'zaguan-3a02a.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'zaguan-3a02a',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'zaguan-3a02a.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '948710858191',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:948710858191:web:7bc6d1ee15d6a14cb6c6ba',
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Base de datos oficial 'zaguan' de Cloud Firestore compartida con Zaguán
export const firestore = initializeFirestore(
  firebaseApp,
  {
    ignoreUndefinedProperties: true,
  },
  'zaguan'
);

let _auth: Auth;
if (Platform.OS === 'web') {
  try {
    _auth = initializeAuth(firebaseApp, {
      persistence: [browserLocalPersistence, indexedDBLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch (_e) {
    _auth = getAuth(firebaseApp);
  }
} else {
  try {
    _auth = initializeAuth(firebaseApp, {
      persistence: getReactNativePersistence(ReactNativeAsyncStorage),
    });
  } catch (_e) {
    _auth = getAuth(firebaseApp);
  }
}

export const auth = _auth;

