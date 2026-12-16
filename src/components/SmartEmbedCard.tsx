import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Platform,
  Alert,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { detectSmartEmbed } from '../utils/smartEmbeds';

export interface SmartEmbedCardProps {
  url?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const SmartEmbedCard: React.FC<SmartEmbedCardProps> = ({
  url,
  compact = false,
  style,
}) => {
  const embed = detectSmartEmbed(url);
  if (!embed) return null;

  const handleOpen = async () => {
    try {
      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined') {
          window.open(embed.url, '_blank');
          return;
        }
      }
      const supported = await Linking.canOpenURL(embed.url);
      if (supported) {
        await Linking.openURL(embed.url);
      } else {
        Alert.alert('No se pudo abrir el enlace', embed.url);
      }
    } catch {
      Alert.alert('Error', 'No se pudo abrir la aplicación externa.');
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: embed.accentBg, borderColor: `${embed.brandColor}33` },
        compact && styles.cardCompact,
        style,
      ]}
      onPress={handleOpen}
      activeOpacity={0.82}
    >
      <View style={styles.contentRow}>
        <View style={[styles.iconBox, { backgroundColor: embed.brandColor }]}>
          <Ionicons name={embed.icon as any} size={compact ? 14 : 17} color="#FFFFFF" />
        </View>

        <View style={styles.textWrap}>
          <View style={styles.headerRow}>
            <Text style={[styles.brandName, { color: embed.brandColor }]}>{embed.name}</Text>
            <View style={[styles.tagBadge, { backgroundColor: `${embed.brandColor}1A` }]}>
              <Text style={[styles.tagText, { color: embed.brandColor }]}>{embed.tag}</Text>
            </View>
          </View>
          {!compact && (
            <Text style={styles.actionText} numberOfLines={1}>
              {embed.actionText}
            </Text>
          )}
        </View>

        <View style={[styles.actionBtn, { backgroundColor: embed.brandColor }]}>
          <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginVertical: 6,
  },
  cardCompact: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginVertical: 4,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandName: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  tagBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  actionText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '500',
    marginTop: 2,
  },
  actionBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
