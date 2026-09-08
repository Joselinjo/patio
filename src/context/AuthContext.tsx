import React, { createContext, useContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithCredential,
  GoogleAuthProvider,
  OAuthProvider,
  signOut,
} from 'firebase/auth';
import { auth } from '../config/firebaseSetup';

interface AuthContextType {
  currentUser: User | null;
  isLoggedIn: boolean;
  authLoading: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithApple: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    const cleanEmail = email.trim().toLowerCase();
    await signInWithEmailAndPassword(auth, cleanEmail, pass);
  };

  const loginWithGoogle = async () => {
    if (Platform.OS === 'web') {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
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
        } catch {}
        const response = await GoogleSignin.signIn();
        const idToken = response.data?.idToken || response.idToken;
        if (!idToken) throw new Error('No se pudo obtener el token de Google.');
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
      } catch (err: any) {
        if (err.code === 'SIGN_IN_CANCELLED' || err.code === '12501') return;
        throw err;
      }
    }
  };

  const loginWithApple = async () => {
    if (Platform.OS === 'web') {
      const provider = new OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      await signInWithPopup(auth, provider);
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

        await signInWithCredential(auth, authCredential);
      } catch (err: any) {
        if (err.code === 'ERR_REQUEST_CANCELED' || err.code === '1001') return;
        throw err;
      }
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isLoggedIn: Boolean(currentUser),
        authLoading,
        loginWithEmail,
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
