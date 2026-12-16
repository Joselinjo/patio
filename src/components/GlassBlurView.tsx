import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { BlurView, BlurViewProps } from 'expo-blur';

export interface GlassBlurViewProps extends BlurViewProps {
  children?: React.ReactNode;
}

export const GlassBlurView: React.FC<GlassBlurViewProps> = ({
  style,
  intensity = 90,
  tint = 'systemChromeMaterialLight',
  children,
  ...props
}) => {
  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.webGlass,
          style,
        ]}
        {...props}
      >
        {children}
      </View>
    );
  }

  // En iOS y Android nativo, usar directamente el BlurView de expo-blur
  return (
    <BlurView
      intensity={intensity}
      tint={tint}
      style={[styles.nativeBlur, style]}
      {...props}
    >
      {children}
    </BlurView>
  );
};

const styles = StyleSheet.create({
  webGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(25px)',
          WebkitBackdropFilter: 'blur(25px)',
        } as any)
      : {}),
  },
  nativeBlur: {
    backgroundColor: 'transparent',
  },
});


