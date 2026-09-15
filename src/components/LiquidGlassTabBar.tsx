import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  PanResponder,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassBlurView } from './GlassBlurView';
import { THEME } from '../theme/theme';

export interface TabItemConfig {
  id: string;
  label: string;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconInactive: keyof typeof Ionicons.glyphMap;
}

interface LiquidGlassTabBarProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
  insetsBottom: number;
}

const TABS: TabItemConfig[] = [
  {
    id: 'feed',
    label: 'Feed',
    iconActive: 'flame',
    iconInactive: 'flame-outline',
  },
  {
    id: 'plans',
    label: 'Explorar',
    iconActive: 'search',
    iconInactive: 'search-outline',
  },
  {
    id: 'my_plans',
    label: 'Mis Planes',
    iconActive: 'bookmark',
    iconInactive: 'bookmark-outline',
  },
  {
    id: 'passport',
    label: 'Pasaporte',
    iconActive: 'ribbon',
    iconInactive: 'ribbon-outline',
  },
  {
    id: 'profile',
    label: 'Pato',
    iconActive: 'person',
    iconInactive: 'person-outline',
  },
];

// Paleta Liquid Glass alineada a la identidad nativa de Patio
const ACTIVE_COLOR = '#8B1A2B'; // Rojo Granada Patio
const INACTIVE_COLOR = '#8E8E93'; // iOS standard muted gray
const CAPSULE_HEIGHT = 54;
const LENS_HEIGHT = 44;
const LENS_VERTICAL_OFFSET = (CAPSULE_HEIGHT - LENS_HEIGHT) / 2; // 5px centrado

// Curva de amortiguación elástica tipo Instagram / iOS (ultrarrápida y sin rebote excesivo)
const SPRING_CONFIG = {
  damping: 28,
  stiffness: 280,
  mass: 0.8,
  useNativeDriver: false,
};

export const LiquidGlassTabBar: React.FC<LiquidGlassTabBarProps> = ({
  currentTab,
  onSelectTab,
  insetsBottom,
}) => {
  const activeIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.id === currentTab)
  );
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  const screenWidth = Dimensions.get('window').width;
  const initialBarWidth = Math.min(340, Math.max(280, screenWidth - 36));
  const [barWidth, setBarWidth] = useState(initialBarWidth);
  const barWidthRef = useRef(initialBarWidth);
  const barPageXRef = useRef((screenWidth - initialBarWidth) / 2);
  const containerRef = useRef<View>(null);

  const slideAnim = useRef(new Animated.Value(activeIndex)).current;
  const barScaleAnim = useRef(new Animated.Value(1)).current;
  const isDraggingRef = useRef(false);

  // Sincronizar posición de la lente con animación suave tipo Instagram
  useEffect(() => {
    if (!isDraggingRef.current) {
      Animated.spring(slideAnim, {
        toValue: activeIndex,
        ...SPRING_CONFIG,
      }).start();
    }
  }, [activeIndex]);

  const tabCount = TABS.length;
  const tabWidth = barWidth / tabCount;
  // Lente de tamaño constante y proporcionado al icono (sin agrandar ni disminuir)
  const lensWidth = Math.max(50, tabWidth - 8);
  const lensOffset = (tabWidth - lensWidth) / 2;

  // Gestor táctil fluido con seguimiento 1:1 directo y expansión orgánica de la barra al deslizar
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 8,
      onMoveShouldSetPanResponderCapture: (_, gestureState) => Math.abs(gestureState.dx) > 8,
      onPanResponderGrant: (e, gestureState) => {
        isDraggingRef.current = true;
        // Al deslizar, la barra entera se agranda un pelín orgánicamente como en Instagram
        Animated.spring(barScaleAnim, {
          toValue: 1.035,
          damping: 20,
          stiffness: 300,
          useNativeDriver: false,
        }).start();

        const tWidth = barWidthRef.current / tabCount;
        if (tWidth > 0) {
          const currentX = gestureState.x0 || e.nativeEvent.pageX;
          const localX = currentX - barPageXRef.current;
          const fingerProgress = (localX - tWidth * 0.5) / tWidth;
          const clamped = Math.max(0, Math.min(tabCount - 1, fingerProgress));
          slideAnim.setValue(clamped);
        }
      },
      onPanResponderMove: (e, gestureState) => {
        const tWidth = barWidthRef.current / tabCount;
        if (tWidth <= 0) return;
        const currentX = gestureState.moveX || e.nativeEvent.pageX;
        const localX = currentX - barPageXRef.current;
        const fingerProgress = (localX - tWidth * 0.5) / tWidth;
        const clamped = Math.max(0, Math.min(tabCount - 1, fingerProgress));
        slideAnim.setValue(clamped);
      },
      onPanResponderRelease: (e, gestureState) => {
        isDraggingRef.current = false;
        // La barra regresa suavemente a su escala base
        Animated.spring(barScaleAnim, {
          toValue: 1.0,
          damping: 24,
          stiffness: 280,
          useNativeDriver: false,
        }).start();

        const tWidth = barWidthRef.current / tabCount;
        const currentX = gestureState.moveX || e.nativeEvent.pageX;
        const localX = currentX - barPageXRef.current;
        const fingerProgress = tWidth > 0 ? (localX - tWidth * 0.5) / tWidth : activeIndexRef.current;
        const targetIndex = Math.max(0, Math.min(tabCount - 1, Math.round(fingerProgress)));

        Animated.spring(slideAnim, {
          toValue: targetIndex,
          ...SPRING_CONFIG,
        }).start();

        if (TABS[targetIndex]) {
          onSelectTab(TABS[targetIndex].id);
        }
      },
      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
        Animated.spring(barScaleAnim, {
          toValue: 1.0,
          damping: 24,
          stiffness: 280,
          useNativeDriver: false,
        }).start();

        Animated.spring(slideAnim, {
          toValue: activeIndexRef.current,
          ...SPRING_CONFIG,
        }).start();
      },
    })
  ).current;

  // Interpolación de la posición horizontal de la lente para las 5 pestañas
  const inputRange = [0, 1, 2, 3, 4];
  const outputRangeTranslateX = [
    0 * tabWidth + lensOffset,
    1 * tabWidth + lensOffset,
    2 * tabWidth + lensOffset,
    3 * tabWidth + lensOffset,
    4 * tabWidth + lensOffset,
  ];

  const translateX = slideAnim.interpolate({
    inputRange,
    outputRange: outputRangeTranslateX,
    extrapolate: 'clamp',
  });

  // El contrarresto óptico exacto: counterTranslateX = -translateX
  const counterTranslateX = Animated.multiply(translateX, -1);

  const handleTabPress = (idx: number, id: string) => {
    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: idx,
        ...SPRING_CONFIG,
      }),
      Animated.sequence([
        Animated.timing(barScaleAnim, {
          toValue: 1.025,
          duration: 90,
          useNativeDriver: false,
        }),
        Animated.spring(barScaleAnim, {
          toValue: 1.0,
          damping: 22,
          stiffness: 280,
          useNativeDriver: false,
        }),
      ]),
    ]).start();
    onSelectTab(id);
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insetsBottom, 14),
        },
      ]}
      pointerEvents="box-none"
    >
      <Animated.View
        ref={containerRef}
        style={[
          styles.pillContainer,
          {
            width: barWidth,
            transform: [{ scale: barScaleAnim }],
          },
        ]}
        onLayout={() => {
          containerRef.current?.measure((_x, _y, _width, _height, pageX) => {
            if (typeof pageX === 'number' && !isNaN(pageX) && pageX >= 0) {
              barPageXRef.current = pageX;
            }
          });
        }}
      >
        {/* 1. Fondo de cápsula de cristal líquido translúcido (Liquid Glass Instagram / iOS) */}
        <GlassBlurView
          intensity={80}
          tint="systemChromeMaterialLight"
          style={styles.capsuleBlurBackground}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - barWidth) > 1) {
              setBarWidth(w);
              barWidthRef.current = w;
            }
            containerRef.current?.measure((_x, _y, _width, _height, pageX) => {
              if (typeof pageX === 'number' && !isNaN(pageX) && pageX >= 0) {
                barPageXRef.current = pageX;
              }
            });
          }}
        >
          {/* Reflejo especular superior continuo de cristal */}
          <View style={styles.specularTopBorder} pointerEvents="none" />
        </GlassBlurView>

        {/* 2. Capa base de pestañas inactivas (solo icono, desvanece suavemente bajo la lente) */}
        <View style={styles.tabRowBase} pointerEvents="none">
          {TABS.map((tab, tabIdx) => {
            const tabOpacity = slideAnim.interpolate({
              inputRange: [tabIdx - 0.5, tabIdx, tabIdx + 0.5],
              outputRange: [1, 0, 1],
              extrapolate: 'clamp',
            });
            return (
              <Animated.View
                key={`base-${tab.id}`}
                style={[
                  styles.tabItem,
                  { width: tabWidth, opacity: tabOpacity },
                ]}
              >
                <Ionicons
                  name={tab.iconInactive}
                  size={23}
                  color={INACTIVE_COLOR}
                />
              </Animated.View>
            );
          })}
        </View>

        {/* 3. LENTE LÍQUIDA INTERACTIVA (Estilo Instagram / Liquid Glass: constante, suave y nítida) */}
        {barWidth > 0 && (
          <Animated.View
            style={[
              styles.liquidLensWrapper,
              {
                width: lensWidth,
                transform: [{ translateX }],
              },
            ]}
            pointerEvents="none"
          >
            {/* Contenedor de recorte óptico */}
            <View style={styles.lensClipContainer}>
              {/* Desenfoque óptico de la lente */}
              <GlassBlurView
                intensity={80}
                tint="systemUltraThinMaterialLight"
                style={styles.lensGlassBackdrop}
              />

              {/* Fila activa contrarrestada: exactamente alineada con la fila base en coordenadas de la cápsula */}
              <Animated.View
                style={[
                  styles.lensCounterRow,
                  {
                    width: barWidth,
                    transform: [{ translateX: counterTranslateX }],
                  },
                ]}
              >
                {TABS.map((tab) => (
                  <View key={`active-${tab.id}`} style={[styles.tabItem, { width: tabWidth }]}>
                    <View style={styles.activeIconContainer}>
                      <Ionicons
                        name={tab.iconActive}
                        size={24}
                        color={ACTIVE_COLOR}
                      />
                    </View>
                  </View>
                ))}
              </Animated.View>

              {/* Menisco y borde de bisel de cristal líquido */}
              <View style={styles.lensBordersOverlay} pointerEvents="none" />
            </View>

            {/* Destello especular superior de la lente */}
            <View style={styles.specularTopGlint} pointerEvents="none" />
          </Animated.View>
        )}

        {/* 4. Capa táctil interactiva: taps directos y gestos de deslizamiento */}
        <View style={styles.touchOverlay} {...panResponder.panHandlers}>
          {TABS.map((tab, idx) => (
            <TouchableOpacity
              key={`touch-${tab.id}`}
              style={[styles.touchTarget, { width: tabWidth }]}
              onPress={() => handleTabPress(idx, tab.id)}
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeIndex === idx }}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 20,
  },
  pillContainer: {
    height: CAPSULE_HEIGHT,
    borderRadius: CAPSULE_HEIGHT / 2,
    position: 'relative',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 12,
  },

  /* Fondo de la cápsula (Liquid Glass) */
  capsuleBlurBackground: {
    ...StyleSheet.absoluteFill,
    borderRadius: CAPSULE_HEIGHT / 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.10,
    shadowRadius: 18,
    elevation: 8,
  },
  specularTopBorder: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },

  /* Capa base (inactiva) */
  tabRowBase: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
  },
  tabItem: {
    height: CAPSULE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Lente líquida (activa) - Tamaño constante, fluida y sin agrandar/disminuir */
  liquidLensWrapper: {
    position: 'absolute',
    left: 0, // Clave: posición base X = 0 para que translateX aplique desde el origen
    top: LENS_VERTICAL_OFFSET,
    height: LENS_HEIGHT,
    borderRadius: LENS_HEIGHT / 2,
    zIndex: 4,
    shadowColor: '#8B1A2B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  lensClipContainer: {
    ...StyleSheet.absoluteFill,
    borderRadius: LENS_HEIGHT / 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.96)',
  },
  lensGlassBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'transparent',
  },
  lensCounterRow: {
    position: 'absolute',
    left: 0,
    top: -LENS_VERTICAL_OFFSET,
    height: CAPSULE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeIconContainer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lensBordersOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: LENS_HEIGHT / 2,
    borderTopWidth: 1.2,
    borderTopColor: 'rgba(255, 255, 255, 0.98)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.35)',
  },

  /* Destellos especulares en lente */
  specularTopGlint: {
    position: 'absolute',
    top: 2,
    left: 14,
    right: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.8,
    shadowRadius: 3,
  },

  /* Capa táctil */
  touchOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 6,
  },
  touchTarget: {
    height: '100%',
  },
});
