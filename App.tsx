import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { ProfileProvider, useProfile } from './src/context/ProfileContext';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { FeedScreen } from './src/screens/FeedScreen';
import { THEME } from './src/theme/theme';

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

  return <FeedScreen />;
}

export default function App() {
  return (
    <ProfileProvider>
      <RootNavigator />
    </ProfileProvider>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
