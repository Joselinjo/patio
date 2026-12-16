import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  OAuthProvider,
  signOut,
  browserPopupRedirectResolver,
} from 'firebase/auth';
import { auth } from '../config/firebaseSetup';
import { DEMO_MODE } from '../config/demo';

const AUTH_USER_KEY = '@patio_auth_user';

interface AuthContextType {
  currentUser: User | null;
  isLoggedIn: boolean;
  authLoading: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<User>;
  registerWithEmail: (email: string, pass: string) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  loginWithApple: () => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [cachedUser, setCachedUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    // Restaurar usuario previo de almacenamiento local
    if (DEMO_MODE) {
      // Demo de solo lectura: se olvida cualquier sesión previa y nunca se mantiene una.
      AsyncStorage.removeItem(AUTH_USER_KEY).catch(() => {});
      const unsubscribeDemo = onAuthStateChanged(auth, (user) => {
        if (user) {
          signOut(auth).catch(() => {});
        }
        setCurrentUser(null);
        setCachedUser(null);
        setAuthLoading(false);
      });
      return () => unsubscribeDemo();
    }

    AsyncStorage.getItem(AUTH_USER_KEY).then((json) => {
      if (json) {
        try {
          const u = JSON.parse(json);
          if (u) setCachedUser(u);
        } catch {}
      }
    }).catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
      if (user) {
        const minimalUser = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        };
        AsyncStorage.setItem(AUTH_USER_KEY, JSON.stringify(minimalUser)).catch(() => {});
        setCachedUser(minimalUser);
      }
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string): Promise<User> => {
    if (DEMO_MODE) throw new Error('Patio está en modo demo: el acceso está cerrado.');
    const cleanEmail = email.trim().toLowerCase();
    const res = await signInWithEmailAndPassword(auth, cleanEmail, pass);
    return res.user;
  };

  const registerWithEmail = async (email: string, pass: string): Promise<User> => {
    if (DEMO_MODE) throw new Error('Patio está en modo demo: el acceso está cerrado.');
    const cleanEmail = email.trim().toLowerCase();
    const res = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
    return res.user;
  };

  const loginWithGoogle = async (): Promise<User> => {
    if (DEMO_MODE) throw new Error('Patio está en modo demo: el acceso está cerrado.');
    if (Platform.OS === 'web') {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      return res.user;
    } else {
      // Native iOS
      try {
        const { GoogleSignin } = require('@react-native-google-signin/google-signin');
        GoogleSignin.configure({
          webClientId: '948710858191-h28ogk9sd8njrc4asi3ipl4kpn0kh5mn.apps.googleusercontent.com',
          iosClientId: '948710858191-h28ogk9sd8njrc4asi3ipl4kpn0kh5mn.apps.googleusercontent.com',
        });
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        try {
          await GoogleSignin.signOut();
        } catch (err) {
          console.warn('Google signOut pre-login cleanup failed:', err);
        }
        const response = await GoogleSignin.signIn();
        const idToken = response.data?.idToken || response.idToken;
        if (!idToken) throw new Error('No se pudo obtener el token de Google.');
        const credential = GoogleAuthProvider.credential(idToken);
        const res = await signInWithCredential(auth, credential);
        return res.user;
      } catch (err: any) {
        if (err.code === 'SIGN_IN_CANCELLED' || err.code === '12501') throw new Error('Operación cancelada');
        throw err;
      }
    }
  };

  const loginWithApple = async (): Promise<User> => {
    if (DEMO_MODE) throw new Error('Patio está en modo demo: el acceso está cerrado.');
    if (Platform.OS === 'web') {
      const provider = new OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      const res = await signInWithPopup(auth, provider, browserPopupRedirectResolver);
      return res.user;
    } else {
      // Native iOS
      try {
        const AppleAuthentication = require('expo-apple-authentication');
        const isAvailable = await AppleAuthentication.isAvailableAsync();
        if (!isAvailable) {
          throw new Error('Iniciar sesión con Apple no está disponible en este dispositivo.');
        }

        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });

        if (!credential.identityToken) {
          throw new Error('No se recibió el token de autenticación de Apple.');
        }

        const provider = new OAuthProvider('apple.com');
        const authCredential = provider.credential({
          idToken: credential.identityToken,
        });

        const res = await signInWithCredential(auth, authCredential);
        return res.user;
      } catch (err: any) {
        if (err.code === 'ERR_REQUEST_CANCELED' || err.code === '1001') throw new Error('Operación cancelada');
        throw err;
      }
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Firebase signOut error:', err);
    }
    setCurrentUser(null);
    setCachedUser(null);
    await AsyncStorage.removeItem(AUTH_USER_KEY).catch(() => {});
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isLoggedIn: Boolean(currentUser || cachedUser),
        authLoading,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        loginWithApple,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
