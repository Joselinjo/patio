import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  Platform,
  useWindowDimensions,
  Image,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassBlurView } from './src/components/GlassBlurView';
import { LiquidGlassTabBar } from './src/components/LiquidGlassTabBar';
import { ProfileProvider, useProfile } from './src/context/ProfileContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { FeedScreen } from './src/screens/FeedScreen';
import { PlansAndChatsScreen } from './src/screens/PlansAndChatsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { CreateBurstModal } from './src/components/CreateBurstModal';
import { ZaguanUnifiedAuthModal } from './src/components/ZaguanUnifiedAuthModal';
import { DemoBanner } from './src/components/DemoBanner';
import { DEMO_MODE } from './src/config/demo';
import { openZaguan, ZAGUAN_HOME_URL } from './src/config/zaguanLinks';
import { SmartEventModal } from './src/components/SmartEventModal';
import { JoinPrivatePlanModal } from './src/components/JoinPrivatePlanModal';
import { DUCK_AVATARS } from './src/constants/avatars';
import { DuckAvatarImage } from './src/components/DuckAvatarImage';
import { CAMPUSES } from './src/constants/campuses';
import { THEME } from './src/theme/theme';
import { PlannedEvent } from './src/types';
import { resolveSmartEventLink } from './src/services/smartLinkService';
import { saveLocalCreatedPlan, joinPlanByInvitationCode, toggleAttendZaguanSync, isPlanFromPatio, isPostAttendedSync } from './src/services/localPlansService';
import { toggleAttendPlan } from './src/services/postsService';

type MainTab = 'feed' | 'my_plans' | 'passport' | 'profile';

const LAST_TAB_STORAGE_KEY = '@patio_last_tab';

function MainApp() {
  const [currentTab, setCurrentTab] = useState<MainTab>('feed');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  // Restaurar la última pestaña por donde iba el usuario si no hay deep links en URL
  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(LAST_TAB_STORAGE_KEY).then((savedTab) => {
      if (!isMounted || !savedTab) return;
      if (['feed', 'my_plans', 'passport', 'profile'].includes(savedTab)) {
        const hasDeepLink = Platform.OS === 'web' && typeof window !== 'undefined' && (
          window.location?.search?.includes('c=') ||
          window.location?.search?.includes('p=') ||
          window.location?.search?.includes('t=')
        );
        if (!hasDeepLink) {
          setCurrentTab(savedTab as MainTab);
        }
      }
    }).catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Guardar la última pestaña seleccionada
  useEffect(() => {
    AsyncStorage.setItem(LAST_TAB_STORAGE_KEY, currentTab).catch(() => {});
  }, [currentTab]);

  // Desglose por campus en Feed (Web Sidebar)
  const [isFeedCampusesOpen, setIsFeedCampusesOpen] = useState(false);
  const [selectedFeedCampus, setSelectedFeedCampus] = useState<string>('all');

  const { profile, logoutUgr } = useProfile();
  const { logout, currentUser, isLoggedIn } = useAuth();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isWeb = Platform.OS === 'web';
  const isMobile = !isWeb || width < 768;
  const isDesktopWeb = isWeb && !isMobile;

  // Barra lateral estilo Instagram/Linear:
  // - En escritorio: por defecto compacta (SOLO iconos sin texto), se abre fluidamente al pasar el ratón (hover)
  const [isDesktopHovered, setIsDesktopHovered] = useState(false);
  const hoverTimeoutRef = useRef<any>(null);

  const handleSidebarMouseEnter = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsDesktopHovered(true);
  }, []);

  const handleSidebarMouseLeave = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
    }
    // Gracia de 140ms para evitar parpadeos si el cursor cruza bordes rápidamente
    hoverTimeoutRef.current = setTimeout(() => {
      setIsDesktopHovered(false);
    }, 140);
  }, []);

  // - En móvil: oculta por defecto, se abre como drawer con el botón de la esquina superior izquierda
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Inyección de estilos globales para viewport dinámico en web móvil (Samsung Internet, Safari iOS, etc.)
  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const styleId = 'patio-web-viewport-fixes';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.innerHTML = `
          html, body, #root {
            height: 100% !important;
            height: 100dvh !important;
            max-height: 100dvh !important;
            overflow: hidden !important;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  const isUserLoggedIn = Boolean(currentUser || (isLoggedIn && profile?.alias && profile.alias !== 'Invitado'));
  const isVerified = Boolean(isUserLoggedIn && profile?.onboardingCompleted && profile?.alias && profile.alias !== 'Invitado');
  const myAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];

  // Estado para el Enlace Inteligente Universal
  const [smartEvent, setSmartEvent] = useState<PlannedEvent | null>(null);
  const [smartEventMode, setSmartEventMode] = useState<'private' | 'public'>('public');
  const [showSmartEventModal, setShowSmartEventModal] = useState(false);
  const [pendingPlanToJoin, setPendingPlanToJoin] = useState<PlannedEvent | null>(null);
  const [showJoinModal, setShowJoinModal] = useState(false);

  // Referencias para evitar ejecuciones duplicadas de enlaces o reaperturas del modal
  const processedUrlsRef = useRef<Set<string>>(new Set());
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const isUserLoggedInRef = useRef(isUserLoggedIn);
  isUserLoggedInRef.current = isUserLoggedIn;

  // Auto-apuntar al usuario cuando termine de autenticarse y completar su perfil (nickname + pato)
  const handleCompletePendingJoin = (planToJoin?: PlannedEvent | null) => {
    const plan = planToJoin || pendingPlanToJoin;
    if (!plan) return;
    setPendingPlanToJoin(null);
    const isPatio = isPlanFromPatio(plan);
    if (isPatio) {
      saveLocalCreatedPlan({
        ...plan,
        isConfirmedByMe: true,
      }).then(() => {
        if (plan.id && !plan.id.startsWith('init-') && !plan.id.startsWith('zag-')) {
          toggleAttendPlan(plan.id, 1).catch((err) => {
            console.warn('Error syncing attendance increment for pending plan:', err);
          });
        }
        setCurrentTab('my_plans');
      });
    } else {
      toggleAttendZaguanSync(plan.id, true, plan).then(() => {
        setCurrentTab('my_plans');
      });
    }
  };

  // Manejador central de URLs entrantes (Deep Linking en móvil y Query Params en Web)
  useEffect(() => {
    let isMounted = true;

    const handleIncomingUrl = async (rawUrl: string) => {
      if (!rawUrl || !isMounted) return;

      try {
        let queryString = '';
        if (rawUrl.includes('?')) {
          queryString = rawUrl.substring(rawUrl.indexOf('?'));
        }

        const params = queryString ? new URLSearchParams(queryString) : new URLSearchParams();
        const code = params.get('c') || params.get('code') || params.get('joinCode');
        let planId = params.get('p') || params.get('plan') || params.get('event') || params.get('postId') || params.get('id');
        const title = params.get('t') || params.get('title');
        const when = params.get('d') || params.get('when') || params.get('time');
        const where = params.get('l') || params.get('where') || params.get('location');
        const category = params.get('cat') || params.get('category') || (!code ? params.get('c') : undefined);
        const host = params.get('h') || params.get('host') || params.get('author');
        const avatarId = params.get('a') || params.get('avatar');
        const faculty = params.get('f') || params.get('faculty');
        const desc = params.get('desc') || params.get('content');
        const externalUrl = params.get('u') || params.get('url');

        // Si no viene planId por query param, extraer de path o de enlaces (ej: /eventos/XYZ, /evento/XYZ, /p/XYZ, /plan/XYZ)
        if (!planId) {
          const pathMatch = rawUrl.match(/\/(?:eventos|evento|plan|p|e)\/(?:#\/)?([^/?#&]+)/i);
          if (pathMatch) {
            planId = decodeURIComponent(pathMatch[1]);
          }
        }

        // Si planId o externalUrl contiene un enlace a un evento de Zaguán o Patio
        if (planId && (planId.startsWith('http://') || planId.startsWith('https://'))) {
          const urlMatch = planId.match(/\/(?:eventos|evento|plan|p|e)\/(?:#\/)?([^/?#&]+)/i);
          if (urlMatch) {
            planId = decodeURIComponent(urlMatch[1]);
          } else {
            try {
              const parsed = new URL(planId);
              planId = parsed.searchParams.get('p') || parsed.searchParams.get('plan') || parsed.searchParams.get('id') || planId;
            } catch (err) {
              console.warn('Could not parse URL received as planId:', err);
            }
          }
        }

        if (!planId && externalUrl) {
          const urlMatch = externalUrl.match(/\/(?:eventos|evento|plan|p|e)\/(?:#\/)?([^/?#&]+)/i);
          if (urlMatch) {
            planId = decodeURIComponent(urlMatch[1]);
          }
        }

        const planKey = (code || planId || title || '').trim();
        if (!planKey) return;

        // Evitar procesar el mismo enlace simultáneamente
        if (processedUrlsRef.current.has(planKey)) return;
        processedUrlsRef.current.add(planKey);

        // Si el usuario ya está conectado y es un código privado, unirse directamente
        if (code && isUserLoggedInRef.current) {
          const joinRes = await joinPlanByInvitationCode(code, profileRef.current || undefined, { saveLocally: true });
          if (joinRes.success && joinRes.plan) {
            if (isMounted) {
              setSmartEvent(joinRes.plan);
              setSmartEventMode('private');
              setShowSmartEventModal(true);
              if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history?.replaceState) {
                window.history.replaceState({}, document.title, '/');
              }
            }
            return;
          }
        }

        // Resolver el plan (sea público para verlo sin contraseña, o privado para invitar)
        // En modo demo solo se abren planes que existen de verdad: se ignoran el título,
        // la descripción, el anfitrión y el enlace que venga en la URL, para que nadie
        // pueda fabricar un plan falso con texto o enlaces propios en este dominio.
        const resolved = await resolveSmartEventLink(
          DEMO_MODE
            ? { code, planId }
            : {
                code,
                planId,
                title,
                when,
                where,
                category,
                host,
                avatarId,
                faculty,
                desc,
                url: externalUrl,
              }
        );

        if (resolved && isMounted) {
          setSmartEvent(resolved.plan);
          setSmartEventMode(resolved.type);
          setShowSmartEventModal(true);
          // Limpiar la barra de direcciones en Web solo tras haber abierto exitosamente el modal
          if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history?.replaceState) {
            window.history.replaceState({}, document.title, '/');
          }
        } else {
          // Si no se pudo resolver, permitir reintentos liberando la clave
          processedUrlsRef.current.delete(planKey);
        }
      } catch (err) {
        console.warn('Error processing incoming smart link:', err);
        processedUrlsRef.current.clear();
      }
    };

    // 1. Detección en Web en la carga inicial y listeners de navegación (popstate / hashchange)
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.location?.search || (window.location?.pathname && window.location.pathname.length > 1) || window.location?.hash) {
        handleIncomingUrl(window.location.href);
      }

      const onUrlChange = () => {
        if (window.location?.search || (window.location?.pathname && window.location.pathname.length > 1) || window.location?.hash) {
          handleIncomingUrl(window.location.href);
        }
      };

      window.addEventListener('popstate', onUrlChange);
      window.addEventListener('hashchange', onUrlChange);

      const subscription = Linking.addEventListener('url', (event) => {
        if (event?.url) handleIncomingUrl(event.url);
      });

      return () => {
        isMounted = false;
        window.removeEventListener('popstate', onUrlChange);
        window.removeEventListener('hashchange', onUrlChange);
        subscription.remove();
      };
    }

    // 2. Detección en App móvil inicial (iOS / Android nativo exclusivamente)
    Linking.getInitialURL()
      .then((url) => {
        if (url) handleIncomingUrl(url);
      })
      .catch((err) => {
        console.warn('Could not read initial deep link URL:', err);
      });

    // 3. Listener en vivo para cuando se pulsa un enlace con la app ya abierta (móvil)
    const subscription = Linking.addEventListener('url', (event) => {
      if (event?.url) handleIncomingUrl(event.url);
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  // Contenido de navegación expandido (Compartido para Desktop en Hover y Móvil en Drawer)
  const renderExpandedNavContent = (onSelectNav?: () => void) => (
    <>
      <ScrollView
        style={styles.webNavScroll}
        contentContainerStyle={styles.webNavList}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Feed del Campus con desglose */}
        <View style={styles.webNavItemWrap}>
          <TouchableOpacity
            style={[styles.webNavItem, currentTab === 'feed' && styles.webNavItemActive]}
            onPress={() => {
              setCurrentTab('feed');
              setIsFeedCampusesOpen((prev) => !prev);
              if (onSelectNav) onSelectNav();
            }}
            activeOpacity={0.7}
          >
            <View style={styles.webNavIconWrap}>
              <Ionicons
                name={currentTab === 'feed' ? 'flame' : 'flame-outline'}
                size={24}
                color={currentTab === 'feed' ? THEME.colors.primary : '#64748B'}
              />
            </View>
            <View style={styles.webNavLabelRow}>
              <Text style={[styles.webNavLabel, currentTab === 'feed' && styles.webNavLabelActive]}>
                Feed
              </Text>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setIsFeedCampusesOpen((prev) => !prev);
                }}
                style={styles.webChevronBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={isFeedCampusesOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={currentTab === 'feed' ? THEME.colors.primary : '#94A3B8'}
                />
              </TouchableOpacity>
            </View>
            {currentTab === 'feed' && <View style={styles.webActiveIndicator} />}
          </TouchableOpacity>

          {/* Submenú de Campus */}
          {isFeedCampusesOpen && (
            <View style={styles.webSubMenu}>
              <TouchableOpacity
                style={[
                  styles.webSubMenuItem,
                  currentTab === 'feed' && selectedFeedCampus === 'all' && styles.webSubMenuItemActive,
                ]}
                onPress={() => {
                  setSelectedFeedCampus('all');
                  setCurrentTab('feed');
                  if (onSelectNav) onSelectNav();
                }}
                activeOpacity={0.7}
              >
                <Image source={require('./assets/patio-p-crop.png')} style={styles.webSubMenuLogo} resizeMode="contain" />
                <View style={styles.webSubMenuTextCol}>
                  <Text
                    style={[
                      styles.webSubMenuText,
                      currentTab === 'feed' && selectedFeedCampus === 'all' && styles.webSubMenuTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    Todo el Patio
                  </Text>
                  <Text style={styles.webSubMenuSubtitle} numberOfLines={1}>
                    Feed global
                  </Text>
                </View>
              </TouchableOpacity>

              {CAMPUSES.map((campus) => {
                const isSelected = currentTab === 'feed' && selectedFeedCampus === campus.id;
                return (
                  <TouchableOpacity
                    key={campus.id}
                    style={[styles.webSubMenuItem, isSelected && styles.webSubMenuItemActive]}
                    onPress={() => {
                      setSelectedFeedCampus(campus.id);
                      setCurrentTab('feed');
                      if (onSelectNav) onSelectNav();
                    }}
                    activeOpacity={0.7}
                  >
                    <Image source={campus.logo} style={styles.webSubMenuLogo} resizeMode="contain" />
                    <View style={styles.webSubMenuTextCol}>
                      <Text
                        style={[styles.webSubMenuText, isSelected && styles.webSubMenuTextActive]}
                        numberOfLines={1}
                      >
                        {campus.campusName}
                      </Text>
                      <Text style={styles.webSubMenuSubtitle} numberOfLines={1}>
                        {campus.subtitle}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* 2. Mis Planes */}
        <TouchableOpacity
          style={[styles.webNavItem, currentTab === 'my_plans' && styles.webNavItemActive]}
          onPress={() => {
            setCurrentTab('my_plans');
            if (onSelectNav) onSelectNav();
          }}
          activeOpacity={0.7}
        >
          <View style={styles.webNavIconWrap}>
            <Ionicons
              name={currentTab === 'my_plans' ? 'bookmark' : 'bookmark-outline'}
              size={23}
              color={currentTab === 'my_plans' ? THEME.colors.primary : '#64748B'}
            />
          </View>
          <View style={styles.webNavLabelRow}>
            <Text style={[styles.webNavLabel, currentTab === 'my_plans' && styles.webNavLabelActive]}>
              Mis Planes
            </Text>
          </View>
          {currentTab === 'my_plans' && <View style={styles.webActiveIndicator} />}
        </TouchableOpacity>

        {/* 3. Pasaporte */}
        <TouchableOpacity
          style={[styles.webNavItem, currentTab === 'passport' && styles.webNavItemActive]}
          onPress={() => {
            setCurrentTab('passport');
            if (onSelectNav) onSelectNav();
          }}
          activeOpacity={0.7}
        >
          <View style={styles.webNavIconWrap}>
            <Ionicons
              name={currentTab === 'passport' ? 'ribbon' : 'ribbon-outline'}
              size={23}
              color={currentTab === 'passport' ? THEME.colors.primary : '#64748B'}
            />
          </View>
          <View style={styles.webNavLabelRow}>
            <Text style={[styles.webNavLabel, currentTab === 'passport' && styles.webNavLabelActive]}>
              Pasaporte
            </Text>
          </View>
          {currentTab === 'passport' && <View style={styles.webActiveIndicator} />}
        </TouchableOpacity>

        {/* 4. Unirse a un Plan Privado con Código */}
        <TouchableOpacity
          style={styles.webNavItem}
          onPress={() => {
            if (onSelectNav) onSelectNav();
            setShowJoinModal(true);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.webNavIconWrap}>
            <Ionicons
              name="key-outline"
              size={21}
              color="#64748B"
            />
          </View>
          <View style={styles.webNavLabelRow}>
            <Text style={styles.webNavLabel}>
              Unirse
            </Text>
            <View style={styles.webPrivateBadge}>
              <Text style={styles.webPrivateBadgeText}>Amigos</Text>
            </View>
          </View>
        </TouchableOpacity>
      </ScrollView>


      {/* Botón Publicar */}
      <View style={styles.webPostBtnWrap}>
        <TouchableOpacity
          style={styles.webPostBtn}
          onPress={() => {
            if (onSelectNav) onSelectNav();
            if (!isVerified) {
              setAuthModalMode('register');
              setShowAuthModal(true);
            } else {
              setShowCreateModal(true);
            }
          }}
          activeOpacity={0.85}
        >
          <Ionicons name="add-circle" size={20} color="#FFFFFF" />
          <Text style={styles.webPostBtnText}>Publicar</Text>
        </TouchableOpacity>
      </View>

      {/* Footer Perfil */}
      <View style={styles.webSidebarFooter}>
        <TouchableOpacity
          style={[styles.webProfileCard, currentTab === 'profile' && styles.webProfileCardActive]}
          onPress={() => {
            if (onSelectNav) onSelectNav();
            setCurrentTab('profile');
          }}
          activeOpacity={0.75}
        >
          <DuckAvatarImage
            avatar={isVerified ? myAvatar : undefined}
            size={36}
            style={{ marginRight: 10 }}
          />
          <View style={styles.webProfileInfo}>
            <Text style={[styles.webProfileAlias, currentTab === 'profile' && { color: THEME.colors.primary }]} numberOfLines={1}>
              {isVerified ? `@${profile?.alias || 'pato'}` : 'Modo Invitado'}
            </Text>
            <Text style={styles.webProfileRole} numberOfLines={1}>
              {isVerified
                ? (profile?.faculty || 'Mi Perfil')
                : 'Solo lectura • Mi Pato'}
            </Text>
          </View>
        </TouchableOpacity>

        {!isUserLoggedIn && (
          <TouchableOpacity
            style={styles.webQuickLoginBtn}
            onPress={() => {
              if (onSelectNav) onSelectNav();
              if (DEMO_MODE) {
                openZaguan(ZAGUAN_HOME_URL);
                return;
              }
              setAuthModalMode('login');
              setShowAuthModal(true);
            }}
            activeOpacity={0.75}
          >
            <Ionicons name={DEMO_MODE ? 'open-outline' : 'log-in-outline'} size={15} color={THEME.colors.primary} />
            <Text style={styles.webQuickLoginText}>{DEMO_MODE ? 'Eventos en Zaguán' : 'Iniciar sesión'}</Text>
          </TouchableOpacity>
        )}

        {isUserLoggedIn && (
          <TouchableOpacity
            style={styles.webQuickLogoutBtn}
            onPress={async () => {
              if (onSelectNav) onSelectNav();
              try {
                await logoutUgr();
              } catch (err) {
                console.warn('Error clearing local profile on logout:', err);
              }
              try {
                await logout();
              } catch (err) {
                console.warn('Error signing out from Firebase Auth:', err);
              }
            }}
            activeOpacity={0.75}
          >
            <Ionicons name="log-out-outline" size={14} color="#EF4444" />
            <Text style={styles.webQuickLogoutText}>Cerrar sesión</Text>
          </TouchableOpacity>
        )}
      </View>
    </>
  );

  // Menú lateral de escritorio estilo Instagram/Linear (Fluido, acelerado por hardware y sin saltos de layout)
  const renderDesktopSidebar = () => (
    <View style={styles.desktopSidebarInner}>
      {/* Cabecera / Marca Patio */}
      <View style={styles.desktopSidebarHeader}>
        <TouchableOpacity
          style={styles.desktopBrandTouch}
          onPress={() => setCurrentTab('feed')}
          activeOpacity={0.7}
        >
          {!isDesktopHovered ? (
            <View style={styles.desktopBrandIconSlot}>
              <Image
                source={require('./assets/patio-p-crop.png')}
                style={styles.compactBrandIcon}
                resizeMode="contain"
              />
            </View>
          ) : (
            <View style={styles.desktopBrandExpandedSlot}>
              <Image
                source={require('./assets/patio-brand-wordmark.png')}
                style={styles.brandWordmarkLogo}
                resizeMode="contain"
              />
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Lista de navegación principal */}
      <ScrollView
        style={styles.webNavScroll}
        contentContainerStyle={styles.desktopNavList}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Feed del Campus */}
        <View style={styles.webNavItemWrap}>
          <TouchableOpacity
            style={[
              styles.desktopNavItem,
              isDesktopHovered ? styles.desktopNavItemExpanded : styles.desktopNavItemCompact,
              currentTab === 'feed' && styles.desktopNavItemActive,
            ]}
            onPress={() => {
              setCurrentTab('feed');
              if (isDesktopHovered) {
                setIsFeedCampusesOpen((prev) => !prev);
              }
            }}
            activeOpacity={0.7}
          >
            <View style={styles.desktopNavIconSlot}>
              <Ionicons
                name={currentTab === 'feed' ? 'flame' : 'flame-outline'}
                size={24}
                color={currentTab === 'feed' ? THEME.colors.primary : '#64748B'}
              />
            </View>
            <View
              style={[
                styles.sidebarRevealContent,
                styles.desktopNavLabelSlot,
                {
                  opacity: isDesktopHovered ? 1 : 0,
                  transform: [{ translateX: isDesktopHovered ? 0 : -6 }],
                  pointerEvents: isDesktopHovered ? 'auto' : 'none',
                } as any,
              ]}
            >
              <Text
                style={[
                  styles.webNavLabel,
                  currentTab === 'feed' && styles.webNavLabelActive,
                ]}
                numberOfLines={1}
              >
                Feed
              </Text>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation();
                  setIsFeedCampusesOpen((prev) => !prev);
                }}
                style={styles.webChevronBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name={isFeedCampusesOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={currentTab === 'feed' ? THEME.colors.primary : '#94A3B8'}
                />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>

          {/* Submenú de Campus (sólo visible si está desplegado y en hover) */}
          {isFeedCampusesOpen && isDesktopHovered && (
            <View style={styles.webSubMenu}>
              <TouchableOpacity
                style={[
                  styles.webSubMenuItem,
                  currentTab === 'feed' && selectedFeedCampus === 'all' && styles.webSubMenuItemActive,
                ]}
                onPress={() => {
                  setSelectedFeedCampus('all');
                  setCurrentTab('feed');
                }}
                activeOpacity={0.7}
              >
                <Image source={require('./assets/patio-p-crop.png')} style={styles.webSubMenuLogo} resizeMode="contain" />
                <View style={styles.webSubMenuTextCol}>
                  <Text
                    style={[
                      styles.webSubMenuText,
                      currentTab === 'feed' && selectedFeedCampus === 'all' && styles.webSubMenuTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    Todo el Patio
                  </Text>
                  <Text style={styles.webSubMenuSubtitle} numberOfLines={1}>
                    Feed global
                  </Text>
                </View>
              </TouchableOpacity>

              {CAMPUSES.map((campus) => {
                const isSelected = currentTab === 'feed' && selectedFeedCampus === campus.id;
                return (
                  <TouchableOpacity
                    key={campus.id}
                    style={[styles.webSubMenuItem, isSelected && styles.webSubMenuItemActive]}
                    onPress={() => {
                      setSelectedFeedCampus(campus.id);
                      setCurrentTab('feed');
                    }}
                    activeOpacity={0.7}
                  >
                    <Image source={campus.logo} style={styles.webSubMenuLogo} resizeMode="contain" />
                    <View style={styles.webSubMenuTextCol}>
                      <Text
                        style={[styles.webSubMenuText, isSelected && styles.webSubMenuTextActive]}
                        numberOfLines={1}
                      >
                        {campus.campusName}
                      </Text>
                      <Text style={styles.webSubMenuSubtitle} numberOfLines={1}>
                        {campus.subtitle}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* 2. Mis Planes */}
        <TouchableOpacity
          style={[
            styles.desktopNavItem,
            isDesktopHovered ? styles.desktopNavItemExpanded : styles.desktopNavItemCompact,
            currentTab === 'my_plans' && styles.desktopNavItemActive,
          ]}
          onPress={() => setCurrentTab('my_plans')}
          activeOpacity={0.7}
        >
          <View style={styles.desktopNavIconSlot}>
            <Ionicons
              name={currentTab === 'my_plans' ? 'bookmark' : 'bookmark-outline'}
              size={23}
              color={currentTab === 'my_plans' ? THEME.colors.primary : '#64748B'}
            />
          </View>
          <View
            style={[
              styles.sidebarRevealContent,
              styles.desktopNavLabelSlot,
              {
                opacity: isDesktopHovered ? 1 : 0,
                transform: [{ translateX: isDesktopHovered ? 0 : -6 }],
                pointerEvents: isDesktopHovered ? 'auto' : 'none',
              } as any,
            ]}
          >
            <Text
              style={[
                styles.webNavLabel,
                currentTab === 'my_plans' && styles.webNavLabelActive,
              ]}
              numberOfLines={1}
            >
              Mis Planes
            </Text>
          </View>
        </TouchableOpacity>

        {/* 3. Pasaporte */}
        <TouchableOpacity
          style={[
            styles.desktopNavItem,
            isDesktopHovered ? styles.desktopNavItemExpanded : styles.desktopNavItemCompact,
            currentTab === 'passport' && styles.desktopNavItemActive,
          ]}
          onPress={() => setCurrentTab('passport')}
          activeOpacity={0.7}
        >
          <View style={styles.desktopNavIconSlot}>
            <Ionicons
              name={currentTab === 'passport' ? 'ribbon' : 'ribbon-outline'}
              size={23}
              color={currentTab === 'passport' ? THEME.colors.primary : '#64748B'}
            />
          </View>
          <View
            style={[
              styles.sidebarRevealContent,
              styles.desktopNavLabelSlot,
              {
                opacity: isDesktopHovered ? 1 : 0,
                transform: [{ translateX: isDesktopHovered ? 0 : -6 }],
                pointerEvents: isDesktopHovered ? 'auto' : 'none',
              } as any,
            ]}
          >
            <Text
              style={[
                styles.webNavLabel,
                currentTab === 'passport' && styles.webNavLabelActive,
              ]}
              numberOfLines={1}
            >
              Pasaporte
            </Text>
          </View>
        </TouchableOpacity>

        {/* 4. Unirse con contraseña */}
        <TouchableOpacity
          style={[
            styles.desktopNavItem,
            isDesktopHovered ? styles.desktopNavItemExpanded : styles.desktopNavItemCompact,
          ]}
          onPress={() => setShowJoinModal(true)}
          activeOpacity={0.7}
        >
          <View style={styles.desktopNavIconSlot}>
            <Ionicons name="key-outline" size={21} color="#64748B" />
          </View>
          <View
            style={[
              styles.sidebarRevealContent,
              styles.desktopNavLabelSlot,
              {
                opacity: isDesktopHovered ? 1 : 0,
                transform: [{ translateX: isDesktopHovered ? 0 : -6 }],
                pointerEvents: isDesktopHovered ? 'auto' : 'none',
              } as any,
            ]}
          >
            <Text style={styles.webNavLabel} numberOfLines={1}>
              Unirse
            </Text>
            <View style={styles.webPrivateBadge}>
              <Text style={styles.webPrivateBadgeText}>Amigos</Text>
            </View>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* Sección inferior: Banner Promo, Botón Publicar y Perfil */}
      <View style={styles.desktopBottomSection}>

        {/* Botón Publicar */}
        <View style={styles.desktopPostBtnWrap}>
          <TouchableOpacity
            style={[
              styles.desktopPostBtn,
              isDesktopHovered ? styles.desktopPostBtnExpanded : styles.desktopPostBtnCompact,
            ]}
            onPress={() => {
              if (!isVerified) {
                setAuthModalMode('register');
                setShowAuthModal(true);
              } else {
                setShowCreateModal(true);
              }
            }}
            activeOpacity={0.85}
          >
            <View style={styles.desktopPostBtnIconSlot}>
              <Ionicons name="add" size={24} color="#FFFFFF" />
            </View>
            <View
              style={[
                styles.sidebarRevealContent,
                styles.desktopPostBtnLabelSlot,
                {
                  opacity: isDesktopHovered ? 1 : 0,
                  transform: [{ translateX: isDesktopHovered ? 0 : -6 }],
                  pointerEvents: isDesktopHovered ? 'auto' : 'none',
                } as any,
              ]}
            >
              <Text style={styles.webPostBtnText}>Publicar</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Footer Perfil */}
        <View style={styles.desktopSidebarFooter}>
          <TouchableOpacity
            style={[
              styles.desktopProfileCard,
              isDesktopHovered ? styles.desktopProfileCardExpanded : styles.desktopProfileCardCompact,
              currentTab === 'profile' && styles.desktopProfileCardActive,
            ]}
            onPress={() => setCurrentTab('profile')}
            activeOpacity={0.75}
          >
            <View style={styles.desktopProfileAvatarSlot}>
              <DuckAvatarImage
                avatar={isVerified ? myAvatar : undefined}
                size={36}
              />
            </View>
            <View
              style={[
                styles.sidebarRevealContent,
                styles.desktopProfileInfoSlot,
                {
                  opacity: isDesktopHovered ? 1 : 0,
                  transform: [{ translateX: isDesktopHovered ? 0 : -6 }],
                  pointerEvents: isDesktopHovered ? 'auto' : 'none',
                } as any,
              ]}
            >
              <Text style={[styles.webProfileAlias, currentTab === 'profile' && { color: THEME.colors.primary }]} numberOfLines={1}>
                {isVerified ? `@${profile?.alias || 'pato'}` : 'Modo Invitado'}
              </Text>
              <Text style={styles.webProfileRole} numberOfLines={1}>
                {isVerified
                  ? (profile?.faculty || 'Mi Perfil')
                  : 'Solo lectura • Mi Pato'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Iniciar / Cerrar sesión (visible tanto en el modal cerrado como abierto) */}
          <View style={[styles.desktopAuthRow, isDesktopHovered && { width: 226 }]}>
            {!isUserLoggedIn ? (
              <TouchableOpacity
                style={isDesktopHovered ? styles.webQuickLoginBtn : styles.desktopCompactAuthBtn}
                onPress={() => {
                  if (DEMO_MODE) {
                    openZaguan(ZAGUAN_HOME_URL);
                    return;
                  }
                  setAuthModalMode('login');
                  setShowAuthModal(true);
                }}
                activeOpacity={0.75}
                accessibilityLabel={DEMO_MODE ? 'Eventos en Zaguán' : 'Iniciar sesión'}
              >
                <View style={styles.desktopCompactAuthIconSlot}>
                  <Ionicons name={DEMO_MODE ? 'open-outline' : 'log-in-outline'} size={18} color={THEME.colors.primary} />
                </View>
                {isDesktopHovered && (
                  <Text style={styles.webQuickLoginText}>{DEMO_MODE ? 'Eventos en Zaguán' : 'Iniciar sesión'}</Text>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={isDesktopHovered ? styles.webQuickLogoutBtn : [styles.desktopCompactAuthBtn, styles.desktopCompactLogoutBtn]}
                onPress={async () => {
                  try {
                    await logoutUgr();
                  } catch (err) {
                    console.warn('Error clearing local profile on logout:', err);
                  }
                  try {
                    await logout();
                  } catch (err) {
                    console.warn('Error signing out from Firebase Auth on logout:', err);
                  }
                }}
                activeOpacity={0.75}
                accessibilityLabel="Cerrar sesión"
              >
                <View style={styles.desktopCompactAuthIconSlot}>
                  <Ionicons name="log-out-outline" size={18} color="#DC2626" />
                </View>
                {isDesktopHovered && (
                  <Text style={styles.webQuickLogoutText}>Cerrar sesión</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </View>
  );

  return (
    <View
      style={[
        styles.appContainer,
        isWeb && styles.appContainerWeb,
        !isWeb && isMobile && styles.appContainerMobile,
      ]}
    >
      {/* ================= DESKTOP WEB SIDEBAR (Efecto Instagram/Linear: Compacto por defecto, se abre fluidamente al pasar el ratón) ================= */}
      {!isMobile && (
        <View style={styles.desktopSidebarWrapper}>
          <View
            style={[
              styles.desktopSidebar,
              isDesktopHovered ? styles.desktopSidebarExpanded : styles.desktopSidebarCompact,
            ]}
            // @ts-ignore
            onMouseEnter={handleSidebarMouseEnter}
            onMouseLeave={handleSidebarMouseLeave}
          >
            {renderDesktopSidebar()}
          </View>
          {isDesktopHovered && (
            <View
              style={styles.desktopHoverBackdrop}
              // @ts-ignore
              onMouseEnter={handleSidebarMouseLeave}
              // @ts-ignore
              onClick={handleSidebarMouseLeave}
            />
          )}
        </View>
      )}

      {/* ================= DRAWER LATERAL EN MÓVIL (Abierto al pulsar el botón de la esquina izquierda) ================= */}
      {isMobile && isMobileMenuOpen && (
        <>
          <TouchableOpacity
            style={styles.webDrawerBackdrop}
            activeOpacity={1}
            onPress={() => setIsMobileMenuOpen(false)}
          />
          <View style={styles.mobileDrawerContainer}>
            <View style={styles.mobileDrawerHeader}>
              <TouchableOpacity
                style={styles.mobileDrawerCloseBtn}
                onPress={() => setIsMobileMenuOpen(false)}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
              <View style={styles.webBrandWrap}>
                <View style={styles.brandWordmarkCol}>
                  <Image
                    source={require('./assets/patio-brand-wordmark.png')}
                    style={styles.brandWordmarkLogo}
                    resizeMode="contain"
                  />
                </View>
              </View>
            </View>
            {renderExpandedNavContent(() => setIsMobileMenuOpen(false))}
          </View>
        </>
      )}

      {/* ================= MAIN CONTENT SCREEN ================= */}
      <View
        style={[
          styles.screenContainer,
          isDesktopWeb && styles.screenContainerWeb,
          isMobile && styles.screenContainerMobile,
        ]}
      >
        {/* Barra superior móvil: en iOS se elimina por completo ya que la navegación estándar es la barra inferior Liquid Glass */}
        {isMobile && Platform.OS !== 'ios' && (
          <View style={styles.mobileTopBar}>
            <TouchableOpacity
              style={styles.mobileMenuBtn}
              onPress={() => setIsMobileMenuOpen(true)}
              activeOpacity={0.7}
              accessibilityLabel="Abrir menú lateral"
            >
              <Ionicons name="menu" size={26} color="#0F172A" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mobileBrandWrap}
              onPress={() => setCurrentTab('feed')}
              activeOpacity={0.8}
            >
              <View style={styles.mobileBrandLogoRow}>
                <Image source={require('./assets/patio-p-crop.png')} style={styles.mobileBrandSymbolP} resizeMode="contain" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mobileCreateBtn}
              onPress={() => {
                if (!isVerified) {
                  setAuthModalMode('register');
                  setShowAuthModal(true);
                } else {
                  setShowCreateModal(true);
                }
              }}
              activeOpacity={0.8}
              accessibilityLabel="Crear plan"
            >
              <Ionicons name="add" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        <View
          style={[
            styles.contentWrap,
            isDesktopWeb && styles.contentWrapWeb,
            isMobile && styles.contentWrapMobile,
          ]}
        >
          {currentTab === 'feed' && (
            <FeedScreen
              selectedCampusFilter={selectedFeedCampus}
              onSelectCampusFilter={setSelectedFeedCampus}
              onNavigateToPassport={() => setCurrentTab('passport')}
              onNavigateToPlans={() => setCurrentTab('feed')}
            />
          )}
          {currentTab === 'my_plans' && (
            <PlansAndChatsScreen
              initialMode="my_plans"
              onNavigateToPlans={() => setCurrentTab('feed')}
            />
          )}
          {currentTab === 'passport' && (
            <PlansAndChatsScreen
              initialMode="passport"
              onNavigateToPlans={() => setCurrentTab('feed')}
            />
          )}
          {currentTab === 'profile' && <ProfileScreen />}
        </View>
      </View>

      {/* Global Modals triggered from Web Sidebar */}
      <CreateBurstModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={() => {
          if (currentTab !== 'feed') {
            setCurrentTab('feed');
          }
        }}
      />

      {/* Acceso Unificado Zaguán & Patio (Google, Apple, Correo/Contraseña) */}
      <ZaguanUnifiedAuthModal
        visible={showAuthModal}
        onClose={() => {
          setShowAuthModal(false);
          setPendingPlanToJoin(null);
        }}
        initialMode={authModalMode}
        onSuccess={() => {
          setShowAuthModal(false);
          if (pendingPlanToJoin) {
            handleCompletePendingJoin(pendingPlanToJoin);
          }
        }}
      />

      {/* Modal Inteligente de Enlaces para Planes Públicos y Privados */}
      <SmartEventModal
        visible={showSmartEventModal}
        plan={smartEvent}
        mode={smartEventMode}
        isLoggedIn={isUserLoggedIn}
        isAlreadyAttending={smartEvent ? (isPostAttendedSync(smartEvent.id) || Boolean(smartEvent.isConfirmedByMe)) : false}
        onClose={() => {
          setShowSmartEventModal(false);
          setSmartEvent(null);
          processedUrlsRef.current.clear();
        }}
        onJoinSuccess={(plan) => {
          setShowSmartEventModal(false);
          setSmartEvent(null);
          processedUrlsRef.current.clear();
          const isPatio = isPlanFromPatio(plan);
          if (isPatio) {
            saveLocalCreatedPlan({
              ...plan,
              isConfirmedByMe: true,
            }).then(() => {
              if (plan.id && !plan.id.startsWith('init-') && !plan.id.startsWith('zag-')) {
                toggleAttendPlan(plan.id, 1).catch((err) => {
                  console.warn('Error syncing attendance increment for joined plan:', err);
                });
              }
              setCurrentTab('my_plans');
            });
          } else {
            toggleAttendZaguanSync(plan.id, true, plan).then(() => {
              setCurrentTab('my_plans');
            });
          }
        }}
        onRequestAuth={(plan) => {
          setPendingPlanToJoin(plan);
          setAuthModalMode('register');
          setShowAuthModal(true);
          processedUrlsRef.current.clear();
        }}
        onGoToMyPlans={() => {
          setCurrentTab('my_plans');
        }}
      />

      {/* Modal para Unirse a Planes Privados con Código */}
      <JoinPrivatePlanModal
        visible={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        onSuccess={(joinedPlan) => {
          setShowJoinModal(false);
          setCurrentTab('my_plans');
        }}
        onRequestAuth={(pendingPlan) => {
          setShowJoinModal(false);
          if (pendingPlan) setPendingPlanToJoin(pendingPlan);
          setAuthModalMode('register');
          setShowAuthModal(true);
        }}
      />

      {/* ================= MOBILE BOTTOM NAVIGATION (Solo en app móvil nativa, en Web se usa el menú lateral) ================= */}
      {!isWeb && isMobile && (
        Platform.OS === 'ios' ? (
          <LiquidGlassTabBar
            currentTab={currentTab}
            onSelectTab={(tabId) => setCurrentTab(tabId as MainTab)}
            insetsBottom={insets.bottom}
          />
        ) : (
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
                  size={24}
                  color={currentTab === 'feed' ? THEME.colors.primary : THEME.colors.textMuted}
                />
              </TouchableOpacity>

              {/* Tab 2: Mis Planes */}
              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setCurrentTab('my_plans')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={currentTab === 'my_plans' ? 'bookmark' : 'bookmark-outline'}
                  size={24}
                  color={currentTab === 'my_plans' ? THEME.colors.primary : THEME.colors.textMuted}
                />
              </TouchableOpacity>

              {/* Tab 3: Pasaporte */}
              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setCurrentTab('passport')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={currentTab === 'passport' ? 'ribbon' : 'ribbon-outline'}
                  size={24}
                  color={currentTab === 'passport' ? THEME.colors.primary : THEME.colors.textMuted}
                />
              </TouchableOpacity>

              {/* Tab 4: Mi Perfil */}
              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setCurrentTab('profile')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={currentTab === 'profile' ? 'person' : 'person-outline'}
                  size={24}
                  color={currentTab === 'profile' ? THEME.colors.primary : THEME.colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        )
      )}
    </View>
  );
}

function RootNavigator() {
  const { loading } = useProfile();

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
      </View>
    );
  }

  // Acceso directo a Patio en Modo Invitado para cualquier usuario
  return (
    <View style={styles.rootWithBanner}>
      <DemoBanner />
      <MainApp />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ProfileProvider>
          <RootNavigator />
        </ProfileProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create<any>({
  rootWithBanner: {
    flex: 1,
  },
  appContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  appContainerWeb: {
    flexDirection: 'row',
    height: Platform.OS === 'web' ? ('100dvh' as any) : '100%',
    maxHeight: Platform.OS === 'web' ? ('100dvh' as any) : '100%',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  appContainerMobile: {
    flex: 1,
    flexDirection: 'column',
    height: '100%',
    width: '100%',
    backgroundColor: THEME.colors.background,
  },
  screenContainer: {
    flex: 1,
  },
  screenContainerWeb: {
    flex: 1,
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  screenContainerMobile: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: THEME.colors.background,
  },
  contentWrap: {
    flex: 1,
  },
  contentWrapWeb: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  contentWrapMobile: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: THEME.colors.background,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Desktop Instagram/Linear-style Sidebar Styles (Fluid & Hardware Accelerated) */
  desktopSidebarWrapper: {
    width: 72,
    height: '100%',
    maxHeight: Platform.OS === 'web' ? ('100dvh' as any) : '100%',
    position: 'relative',
    zIndex: 100,
  },
  desktopSidebar: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    height: '100%',
    maxHeight: Platform.OS === 'web' ? ('100dvh' as any) : '100%',
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
    overflow: 'hidden',
    zIndex: 100,
    paddingVertical: 20,
    paddingHorizontal: 12,
    // @ts-ignore
    transition: 'width 0.24s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.24s ease',
    // @ts-ignore
    willChange: 'width' as any,
  },
  desktopSidebarCompact: {
    width: 72,
  },
  desktopSidebarExpanded: {
    width: 250,
    ...THEME.shadows.medium,
  },
  desktopSidebarInner: {
    width: 226,
    height: '100%',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  desktopSidebarHeader: {
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  desktopBrandTouch: {
    height: 38,
    justifyContent: 'center',
  },
  desktopBrandIconSlot: {
    width: 48,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopBrandExpandedSlot: {
    height: 38,
    justifyContent: 'center',
    paddingLeft: 4,
  },
  compactBrandIcon: {
    width: 30,
    height: 30,
  },
  sidebarRevealContent: {
    // @ts-ignore
    transition: 'opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
    // @ts-ignore
    willChange: 'opacity, transform' as any,
  },
  desktopNavList: {
    paddingBottom: 16,
    gap: 4,
  },
  desktopNavItem: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    // @ts-ignore
    cursor: 'pointer' as any,
    // @ts-ignore
    transition: 'width 0.22s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.18s ease',
  },
  desktopNavItemCompact: {
    width: 48,
  },
  desktopNavItemExpanded: {
    width: 226,
  },
  desktopNavItemActive: {
    backgroundColor: '#FFF1F2',
  },
  desktopNavIconSlot: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopNavLabelSlot: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 8,
  },
  desktopBottomSection: {
    paddingTop: 8,
  },
  desktopPostBtnWrap: {
    paddingBottom: 12,
  },
  desktopPostBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    // @ts-ignore
    cursor: 'pointer' as any,
    ...THEME.shadows.medium,
    // @ts-ignore
    transition: 'width 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.15s ease, background-color 0.15s ease',
  },
  desktopPostBtnCompact: {
    width: 48,
  },
  desktopPostBtnExpanded: {
    width: 226,
  },
  desktopPostBtnIconSlot: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopPostBtnLabelSlot: {
    flex: 1,
    paddingRight: 16,
    alignItems: 'center',
  },
  desktopSidebarFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  desktopProfileCard: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    // @ts-ignore
    cursor: 'pointer' as any,
    // @ts-ignore
    transition: 'width 0.22s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.18s ease',
  },
  desktopProfileCardCompact: {
    width: 48,
  },
  desktopProfileCardExpanded: {
    width: 226,
  },
  desktopProfileCardActive: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
  },
  desktopProfileAvatarSlot: {
    width: 48,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopProfileInfoSlot: {
    flex: 1,
    paddingRight: 10,
  },
  desktopAuthRow: {
    marginTop: 6,
    width: 48,
  },
  desktopCompactAuthBtn: {
    width: 48,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    // @ts-ignore
    cursor: 'pointer' as any,
  },
  desktopCompactLogoutBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  desktopCompactAuthIconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  desktopHoverBackdrop: {
    position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
    top: 0,
    left: 72,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.04)',
    zIndex: 90,
    // @ts-ignore
    cursor: 'default',
  },
  webDrawerBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    zIndex: 999,
  },
  webSidebarHeader: {
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 16,
  },
  webBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandWordmarkCol: {
    justifyContent: 'center',
  },
  brandWordmarkLogo: {
    height: 35,
    width: 46,
  },
  brandWordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandSymbolP: {
    width: 30,
    height: 30,
    marginRight: -1,
  },
  brandWordSuffix: {
    fontSize: 27,
    fontWeight: '900',
    color: '#8B1A2B',
    letterSpacing: -0.6,
  },
  webBrandSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },

  /* Mobile Top Bar & Drawer Styles */
  mobileTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    zIndex: 40,
  },
  mobileMenuBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mobileBrandLogoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mobileBrandSymbolP: {
    width: 29,
    height: 29,
  },
  mobileBrandWordSuffix: {
    fontSize: 22,
    fontWeight: '900',
    color: '#8B1A2B',
    letterSpacing: -0.5,
  },
  mobileCreateBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.soft,
  },
  mobileTopBarIos: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(226, 232, 240, 0.8)',
    paddingVertical: 9,
    paddingHorizontal: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
  },
  mobileMenuBtnIos: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(241, 245, 249, 0.85)',
    borderWidth: 0.8,
    borderColor: 'rgba(226, 232, 240, 0.7)',
  },
  mobileBrandWordmarkIos: {
    width: 108,
    height: 32,
  },
  mobileIosProfileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(241, 245, 249, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 0.8,
    borderColor: 'rgba(226, 232, 240, 0.8)',
    maxWidth: 130,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
  },
  mobileIosProfileAlias: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    flexShrink: 1,
  },
  mobileDrawerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: 290,
    backgroundColor: '#FFFFFF',
    zIndex: 1000,
    paddingVertical: 20,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    ...THEME.shadows.medium,
  },
  mobileDrawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  mobileDrawerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactAvatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  webNavScroll: {
    flex: 1,
  },
  webNavList: {
    paddingBottom: 16,
    gap: 4,
  },
  webNavItemWrap: {
    marginBottom: 2,
  },
  webChevronBtn: {
    padding: 4,
    marginLeft: 6,
    borderRadius: 6,
  },
  webSubMenu: {
    marginLeft: 22,
    marginTop: 4,
    marginBottom: 8,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: '#E2E8F0',
    gap: 2,
  },
  webSubCampusGroup: {
    marginTop: 8,
  },
  webSubCampusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  webCampusColorBar: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  webSubCampusTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  webSubMenuItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    cursor: 'pointer' as any,
  },
  webSubMenuItemActive: {
    backgroundColor: '#FFF1F2',
  },
  webSubMenuLogo: {
    width: 18,
    height: 18,
    borderRadius: 4,
    marginTop: 1,
    backgroundColor: '#FFFFFF',
  },
  webSubMenuDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 4,
  },
  webSubMenuTextCol: {
    flex: 1,
  },
  webSubMenuText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  webSubMenuTextActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  webSubMenuSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  webNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    position: 'relative',
    cursor: 'pointer' as any,
  },
  webNavItemCompact: {
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  webNavItemActive: {
    backgroundColor: '#FFF1F2',
  },
  webNavIconWrap: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webNavLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
    marginLeft: 10,
  },
  webNavLabelActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  webNavLabelRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  webLockPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  webLockPillText: {
    fontSize: 10,
  },
  webActiveIndicator: {
    position: 'absolute',
    right: 12,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.colors.primary,
  },
  webPrivateBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: '#E2E8F0',
  },
  webPrivateBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  /* Widget Pasaporte & Sellos en el menú lateral */
  passportWidgetCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    marginTop: 10,
    marginBottom: 4,
    cursor: 'pointer' as any,
  },
  passportWidgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passportAvatarWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  passportTextCol: {
    flex: 1,
    minWidth: 0,
  },
  passportTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  passportSubtitle: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  passportProgressTrack: {
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  passportProgressBar: {
    height: '100%',
    backgroundColor: THEME.colors.primary,
    borderRadius: 2,
  },
  /* Banner Descarga App Móvil (Permanente en Web) */
  appPromoCard: {
    position: 'relative',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 11,
    marginTop: 8,
    marginBottom: 6,
    cursor: 'default' as any,
  },
  appPromoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  appPromoIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appPromoTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  appPromoSubtitle: {
    fontSize: 10.5,
    color: '#64748B',
    lineHeight: 14,
    marginTop: 2,
  },
  appPromoBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appPromoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  appPromoBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F172A',
  },

  webPostBtnWrap: {
    paddingTop: 8,
    paddingBottom: 14,
  },
  webPostBtnWrapCompact: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 12,
  },
  webPostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.full,
    paddingVertical: 13,
    paddingHorizontal: 16,
    cursor: 'pointer' as any,
    ...THEME.shadows.medium,
  },
  webPostBtnCompact: {
    width: 48,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  webPostBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  webSidebarFooter: {
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  webProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    cursor: 'pointer' as any,
  },
  webProfileCardActive: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
  },
  webProfileCardCompact: {
    justifyContent: 'center',
    padding: 6,
  },
  webProfileAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webProfileInfo: {
    flex: 1,
    minWidth: 0,
  },
  webProfileAlias: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  webProfileRole: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  webQuickLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    marginTop: 6,
    borderRadius: 8,
    backgroundColor: '#FFF1F2',
  },
  webQuickLoginText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  webQuickLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    marginTop: 6,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  webQuickLogoutText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  webLegalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  webLegalLinkText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
  },
  webLegalLinkDot: {
    fontSize: 10,
    color: '#CBD5E1',
  },

  /* Mobile Bottom Navigation Styles */
  bottomNavSafe: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 56,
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
});
