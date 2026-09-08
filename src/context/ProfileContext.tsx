import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PatioProfile } from '../types';

const STORAGE_KEY = '@patio_profile';

interface ProfileContextType {
  profile: PatioProfile | null;
  loading: boolean;
  saveProfile: (data: Partial<PatioProfile>) => Promise<void>;
  resetProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<PatioProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLocalProfile();
  }, []);

  const loadLocalProfile = async () => {
    try {
      const json = await AsyncStorage.getItem(STORAGE_KEY);
      if (json) {
        setProfile(JSON.parse(json));
      }
    } catch (e) {
      console.error('Error reading profile from storage:', e);
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async (data: Partial<PatioProfile>) => {
    try {
      const updated: PatioProfile = {
        alias: profile?.alias || '',
        avatarId: profile?.avatarId || 'pato-clasico',
        campusId: profile?.campusId || 'fuentenueva',
        faculty: profile?.faculty || '',
        createdAt: profile?.createdAt || new Date().toISOString(),
        onboardingCompleted: profile?.onboardingCompleted ?? false,
        ...data,
      };

      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setProfile(updated);
    } catch (e) {
      console.error('Error saving profile:', e);
    }
  };

  const resetProfile = async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      setProfile(null);
    } catch (e) {
      console.error('Error resetting profile:', e);
    }
  };

  return (
    <ProfileContext.Provider value={{ profile, loading, saveProfile, resetProfile }}>
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfile must be used within a ProfileProvider');
  }
  return context;
};
