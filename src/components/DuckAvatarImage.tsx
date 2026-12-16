import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DuckAvatar } from '../types';

interface DuckAvatarImageProps {
  avatar?: DuckAvatar;
  size?: number;
  style?: ViewStyle;
  showBorder?: boolean;
}

export const DuckAvatarImage: React.FC<DuckAvatarImageProps> = ({
  avatar,
  size = 40,
  style,
  showBorder = false,
}) => {
  if (!avatar) {
    return (
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: '#F1F5F9',
          },
          style,
        ]}
      >
        <Ionicons name="person-outline" size={size * 0.45} color="#64748B" />
      </View>
    );
  }

  // Dimensiones proporcionales calculadas para garantizar nitidez a cualquier tamaño
  const headSize = Math.round(size * 0.88);
  const eyeSize = Math.max(2, Math.round(headSize * 0.15));
  const eyeOffsetSide = Math.round(headSize * 0.22);
  const eyeTop = Math.round(headSize * 0.28);

  const beakWidth = Math.round(headSize * 0.42);
  const beakHeight = Math.round(headSize * 0.36);
  const beakTop = Math.round(headSize * 0.38);

  const isIncognito = avatar.id === 'pato-incognito';
  const isAcademico = avatar.id === 'pato-academico';
  const isFiestero = avatar.id === 'pato-fiestero';
  const isDeportista = avatar.id === 'pato-deportista';
  const isBohemio = avatar.id === 'pato-bohemio';
  const isZen = avatar.id === 'pato-zen';
  const isCafetero = avatar.id === 'pato-cafetero';
  const isDorado = avatar.id === 'pato-dorado';

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
        },
        showBorder && {
          borderWidth: 1.5,
          borderColor: avatar.bgColor,
          borderRadius: size / 2,
        },
        style,
      ]}
    >
      {/* 1. Cabeza Circular Principal (Estilo Opción 4) */}
      <View
        style={[
          styles.headCircle,
          {
            width: headSize,
            height: headSize,
            borderRadius: headSize / 2,
            backgroundColor: avatar.bgColor,
          },
        ]}
      >
        {/* ================= ACCESORIOS FRONTALES ULTRA-MINIMALISTAS ================= */}

        {/* Pato Dorado VIP: Corona Real Dorada con Rubí */}
        {isDorado && (
          <View
            style={[
              styles.accessoryWrapper,
              {
                top: -Math.round(headSize * 0.22),
                zIndex: 6,
                alignItems: 'center',
              },
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'center',
                gap: 1,
              }}
            >
              {/* Pico izquierdo */}
              <View
                style={{
                  width: Math.round(headSize * 0.12),
                  height: Math.round(headSize * 0.16),
                  backgroundColor: '#F59E0B',
                  borderTopLeftRadius: Math.round(headSize * 0.06),
                  borderTopRightRadius: Math.round(headSize * 0.02),
                  borderWidth: 1,
                  borderColor: '#FEF08A',
                }}
              />
              {/* Pico central (más alto) con gema rubí */}
              <View
                style={{
                  width: Math.round(headSize * 0.16),
                  height: Math.round(headSize * 0.22),
                  backgroundColor: '#F59E0B',
                  borderTopLeftRadius: Math.round(headSize * 0.06),
                  borderTopRightRadius: Math.round(headSize * 0.06),
                  borderWidth: 1,
                  borderColor: '#FEF08A',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: Math.max(2, Math.round(headSize * 0.05)),
                    height: Math.max(2, Math.round(headSize * 0.05)),
                    borderRadius: Math.round(headSize * 0.025),
                    backgroundColor: '#EF4444',
                  }}
                />
              </View>
              {/* Pico derecho */}
              <View
                style={{
                  width: Math.round(headSize * 0.12),
                  height: Math.round(headSize * 0.16),
                  backgroundColor: '#F59E0B',
                  borderTopLeftRadius: Math.round(headSize * 0.02),
                  borderTopRightRadius: Math.round(headSize * 0.06),
                  borderWidth: 1,
                  borderColor: '#FEF08A',
                }}
              />
            </View>
            {/* Base dorada de la corona */}
            <View
              style={{
                width: Math.round(headSize * 0.44),
                height: Math.round(headSize * 0.06),
                backgroundColor: '#D97706',
                borderRadius: 1,
                borderWidth: 0.5,
                borderColor: '#FEF08A',
                marginTop: -1,
              }}
            />
          </View>
        )}

        {/* Pato Académico: Birrete de Graduación */}
        {isAcademico && (
          <View
            style={[
              styles.accessoryWrapper,
              { top: -Math.round(headSize * 0.16) },
            ]}
          >
            {/* Rombo / Base del birrete */}
            <View
              style={{
                width: Math.round(headSize * 0.58),
                height: Math.round(headSize * 0.20),
                backgroundColor: '#0F172A',
                borderRadius: 2,
                transform: [{ rotate: '0deg' }],
              }}
            />
            {/* Borla dorada */}
            <View
              style={{
                position: 'absolute',
                right: Math.round(headSize * 0.06),
                top: Math.round(headSize * 0.08),
                width: Math.max(1.5, headSize * 0.035),
                height: Math.round(headSize * 0.18),
                backgroundColor: '#F59E0B',
                borderRadius: 1,
              }}
            />
          </View>
        )}

        {/* Pato Incógnito: Sombrero Fedora */}
        {isIncognito && (
          <View
            style={[
              styles.accessoryWrapper,
              { top: -Math.round(headSize * 0.15) },
            ]}
          >
            <View
              style={{
                width: Math.round(headSize * 0.36),
                height: Math.round(headSize * 0.14),
                backgroundColor: '#0F172A',
                borderTopLeftRadius: Math.round(headSize * 0.06),
                borderTopRightRadius: Math.round(headSize * 0.06),
              }}
            />
            <View
              style={{
                width: Math.round(headSize * 0.62),
                height: Math.round(headSize * 0.05),
                backgroundColor: '#0F172A',
                borderRadius: 2,
              }}
            />
          </View>
        )}

        {/* Pato Fiestero: Auriculares DJ sobre la cabeza */}
        {isFiestero && (
          <>
            {/* Diadema superior */}
            <View
              style={{
                position: 'absolute',
                top: -Math.round(headSize * 0.06),
                alignSelf: 'center',
                width: Math.round(headSize * 0.88),
                height: Math.round(headSize * 0.42),
                borderTopLeftRadius: Math.round(headSize * 0.44),
                borderTopRightRadius: Math.round(headSize * 0.44),
                borderWidth: Math.max(1.5, headSize * 0.04),
                borderColor: '#FFFFFF',
                borderBottomWidth: 0,
                zIndex: 4,
              }}
            />
            {/* Almohadilla izquierda */}
            <View
              style={{
                position: 'absolute',
                left: -Math.round(headSize * 0.04),
                top: Math.round(headSize * 0.26),
                width: Math.round(headSize * 0.14),
                height: Math.round(headSize * 0.28),
                borderRadius: Math.round(headSize * 0.07),
                backgroundColor: '#C084FC',
                borderWidth: 1,
                borderColor: '#FFFFFF',
                zIndex: 5,
              }}
            />
            {/* Almohadilla derecha */}
            <View
              style={{
                position: 'absolute',
                right: -Math.round(headSize * 0.04),
                top: Math.round(headSize * 0.26),
                width: Math.round(headSize * 0.14),
                height: Math.round(headSize * 0.28),
                borderRadius: Math.round(headSize * 0.07),
                backgroundColor: '#C084FC',
                borderWidth: 1,
                borderColor: '#FFFFFF',
                zIndex: 5,
              }}
            />
          </>
        )}

        {/* Pato Deportista: Cinta / Headband deportiva */}
        {isDeportista && (
          <View
            style={{
              position: 'absolute',
              top: Math.round(headSize * 0.14),
              alignSelf: 'center',
              width: Math.round(headSize * 0.94),
              height: Math.round(headSize * 0.14),
              backgroundColor: '#FFFFFF',
              borderRadius: 2,
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 4,
            }}
          >
            <View
              style={{
                width: '100%',
                height: Math.max(1, headSize * 0.03),
                backgroundColor: '#0F766E',
              }}
            />
          </View>
        )}

        {/* Pato Bohemio: Boina parisina inclinada */}
        {isBohemio && (
          <View
            style={{
              position: 'absolute',
              top: -Math.round(headSize * 0.10),
              right: Math.round(headSize * 0.14),
              width: Math.round(headSize * 0.52),
              height: Math.round(headSize * 0.20),
              backgroundColor: '#9D174D',
              borderRadius: Math.round(headSize * 0.10),
              transform: [{ rotate: '16deg' }],
              borderWidth: 1,
              borderColor: '#F472B6',
              zIndex: 5,
              alignItems: 'center',
            }}
          >
            <View
              style={{
                position: 'absolute',
                top: -2,
                width: 2,
                height: 3,
                backgroundColor: '#9D174D',
              }}
            />
          </View>
        )}

        {/* Pato Zen: Brote verde en la cabeza */}
        {isZen && (
          <View
            style={[
              styles.accessoryWrapper,
              {
                top: -Math.round(headSize * 0.16),
                flexDirection: 'row',
                zIndex: 5,
              },
            ]}
          >
            <View
              style={{
                width: Math.round(headSize * 0.12),
                height: Math.round(headSize * 0.12),
                backgroundColor: '#34D399',
                borderTopLeftRadius: Math.round(headSize * 0.12),
                borderBottomRightRadius: Math.round(headSize * 0.12),
                transform: [{ rotate: '-25deg' }],
              }}
            />
            <View
              style={{
                width: Math.round(headSize * 0.12),
                height: Math.round(headSize * 0.12),
                backgroundColor: '#6EE7B7',
                borderTopRightRadius: Math.round(headSize * 0.12),
                borderBottomLeftRadius: Math.round(headSize * 0.12),
                transform: [{ rotate: '25deg' }],
                marginLeft: -1,
              }}
            />
          </View>
        )}

        {/* Pato Cafetero: Taza pequeña superior */}
        {isCafetero && (
          <View
            style={{
              position: 'absolute',
              top: -Math.round(headSize * 0.10),
              right: Math.round(headSize * 0.16),
              width: Math.round(headSize * 0.28),
              height: Math.round(headSize * 0.22),
              borderRadius: Math.round(headSize * 0.08),
              backgroundColor: '#FDE68A',
              justifyContent: 'center',
              alignItems: 'center',
              zIndex: 5,
              borderWidth: 1,
              borderColor: '#FFFFFF',
            }}
          >
            <Ionicons name="cafe" size={Math.round(headSize * 0.15)} color="#78350F" />
          </View>
        )}

        {/* ================= OJOS FRONTALES ================= */}
        {isIncognito ? (
          /* Gafas oscuras de detective */
          <View
            style={{
              position: 'absolute',
              top: eyeTop - 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              zIndex: 3,
            }}
          >
            <View
              style={{
                width: Math.round(headSize * 0.22),
                height: Math.round(headSize * 0.13),
                backgroundColor: '#0F172A',
                borderRadius: Math.round(headSize * 0.05),
                borderWidth: 1,
                borderColor: '#475569',
              }}
            />
            <View style={{ width: Math.round(headSize * 0.05), height: 1.5, backgroundColor: '#0F172A' }} />
            <View
              style={{
                width: Math.round(headSize * 0.22),
                height: Math.round(headSize * 0.13),
                backgroundColor: '#0F172A',
                borderRadius: Math.round(headSize * 0.05),
                borderWidth: 1,
                borderColor: '#475569',
              }}
            />
          </View>
        ) : isZen ? (
          /* Ojos cerrados sonrientes en arco (^ ^) */
          <View
            style={{
              position: 'absolute',
              top: eyeTop,
              flexDirection: 'row',
              justifyContent: 'space-between',
              width: '100%',
              paddingHorizontal: eyeOffsetSide - 1,
              zIndex: 3,
            }}
          >
            <View
              style={{
                width: eyeSize * 1.3,
                height: eyeSize * 0.7,
                borderTopWidth: Math.max(1.5, headSize * 0.04),
                borderLeftWidth: Math.max(1.5, headSize * 0.04),
                borderRightWidth: Math.max(1.5, headSize * 0.04),
                borderColor: '#FFFFFF',
                borderTopLeftRadius: eyeSize,
                borderTopRightRadius: eyeSize,
              }}
            />
            <View
              style={{
                width: eyeSize * 1.3,
                height: eyeSize * 0.7,
                borderTopWidth: Math.max(1.5, headSize * 0.04),
                borderLeftWidth: Math.max(1.5, headSize * 0.04),
                borderRightWidth: Math.max(1.5, headSize * 0.04),
                borderColor: '#FFFFFF',
                borderTopLeftRadius: eyeSize,
                borderTopRightRadius: eyeSize,
              }}
            />
          </View>
        ) : (
          /* Ojos normales en punto blanco ultra-minimalista (Opción 4) */
          <View
            style={{
              position: 'absolute',
              top: eyeTop,
              flexDirection: 'row',
              justifyContent: 'space-between',
              width: '100%',
              paddingHorizontal: eyeOffsetSide,
              zIndex: 3,
            }}
          >
            <View
              style={{
                width: eyeSize,
                height: eyeSize,
                borderRadius: eyeSize / 2,
                backgroundColor: '#FFFFFF',
              }}
            />
            <View
              style={{
                width: eyeSize,
                height: eyeSize,
                borderRadius: eyeSize / 2,
                backgroundColor: '#FFFFFF',
              }}
            />
          </View>
        )}

        {/* ================= PICO FRONTAL ULTRA-MINIMALISTA ================= */}
        <View
          style={[
            styles.beak,
            {
              position: 'absolute',
              top: beakTop,
              left: Math.round((headSize - beakWidth) / 2),
              width: beakWidth,
              height: beakHeight,
              backgroundColor: '#F59E0B',
              borderTopLeftRadius: Math.round(beakWidth * 0.44),
              borderTopRightRadius: Math.round(beakWidth * 0.44),
              borderBottomLeftRadius: Math.round(beakWidth * 0.36),
              borderBottomRightRadius: Math.round(beakWidth * 0.36),
              borderWidth: Math.max(1, Math.round(headSize * 0.035)),
              borderColor: '#FFFFFF',
              zIndex: 2,
            },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  accessoryWrapper: {
    position: 'absolute',
    alignSelf: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  beak: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 1,
  },
});
