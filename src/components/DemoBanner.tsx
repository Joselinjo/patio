import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { DEMO_MODE, DEMO_NOTICE_TEXT, DEMO_INFO_URL } from '../config/demo';
import { openZaguan, ZAGUAN_HOME_URL } from '../config/zaguanLinks';

/**
 * Aviso fijo en la web: Patio es un proyecto académico en versión demo.
 * Solo en web, que es donde queda publicada la demo.
 */
export const DemoBanner: React.FC = () => {
  if (!DEMO_MODE || Platform.OS !== 'web') return null;

  const openInfo = () => {
    if (typeof window !== 'undefined') window.open(DEMO_INFO_URL, '_blank');
  };

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>
        {DEMO_NOTICE_TEXT}{' '}
        <Text style={styles.link} onPress={openInfo} accessibilityRole="link">
          Más información
        </Text>
        {'  ·  '}
        <Text style={styles.link} onPress={() => openZaguan(ZAGUAN_HOME_URL)} accessibilityRole="link">
          Eventos en Zaguán
        </Text>
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#1E293B',
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  text: {
    color: '#F1F5F9',
    fontSize: 13,
    textAlign: 'center',
  },
  link: {
    color: '#FDE68A',
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
