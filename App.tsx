import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProfileProvider, useProfile } from './src/context/ProfileContext';
import { AuthProvider } from './src/context/AuthContext';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { FeedScreen } from './src/screens/FeedScreen';
import { PlansAndChatsScreen } from './src/screens/PlansAndChatsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { THEME } from './src/theme/theme';

type MainTab = 'feed' | 'plans' | 'profile';

function MainApp() {
  const [currentTab, setCurrentTab] = useState<MainTab>('feed');

  return (
    <View style={styles.appContainer}>
      {/* Screen Container */}
      <View style={styles.screenContainer}>
        {currentTab === 'feed' && <FeedScreen />}
        {currentTab === 'plans' && <PlansAndChatsScreen />}
        {currentTab === 'profile' && <ProfileScreen />}
      </View>

      {/* Modern Universal iOS/Web Bottom Navigation */}
      <SafeAreaView style={styles.bottomNavSafe}>
        <View style={styles.tabBar}>
          {/* Tab 1: El Patio */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => setCurrentTab('feed')}
            activeOpacity={0.7}
          >
            <Ionicons
              name={currentTab === 'feed' ? 'flame' : 'flame-outline'}
              size={23}
              color={currentTab === 'feed' ? THEME.colors.primary : THEME.colors.textMuted}
            />
            <Text style={[styles.tabLabel, currentTab === 'feed' && styles.tabLabelActive]}>
              Feed
            </Text>
          </TouchableOpacity>

          {/* Tab 2: Planes & Chats (Zaguán Sync + Direct Chats) */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => setCurrentTab('plans')}
            activeOpacity={0.7}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name={currentTab === 'plans' ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'}
                size={23}
                color={currentTab === 'plans' ? THEME.colors.primary : THEME.colors.textMuted}
              />
              <View style={styles.plansBadgeDot} />
            </View>
            <Text style={[styles.tabLabel, currentTab === 'plans' && styles.tabLabelActive]}>
              Conexiones
            </Text>
          </TouchableOpacity>

          {/* Tab 3: Mi Pato */}
          <TouchableOpacity
            style={styles.tabItem}
            onPress={() => setCurrentTab('profile')}
            activeOpacity={0.7}
          >
            <Ionicons
              name={currentTab === 'profile' ? 'person' : 'person-outline'}
              size={23}
              color={currentTab === 'profile' ? THEME.colors.primary : THEME.colors.textMuted}
            />
            <Text style={[styles.tabLabel, currentTab === 'profile' && styles.tabLabelActive]}>
              Pato
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </View>
  );
}

function RootNavigator() {
  const { profile, loading } = useProfile();

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
      </View>
    );
  }

  if (!profile || !profile.onboardingCompleted) {
    return <OnboardingScreen />;
  }

  return <MainApp />;
}

export default function App() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <RootNavigator />
      </ProfileProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  screenContainer: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomNavSafe: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: Platform.OS === 'web' ? 62 : 56,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  tabLabelActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  iconWrap: {
    position: 'relative',
  },
  plansBadgeDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: THEME.colors.primary,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});
