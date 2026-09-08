import React, { useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProfileProvider, useProfile } from './src/context/ProfileContext';
import { AuthProvider } from './src/context/AuthContext';
import { FeedScreen } from './src/screens/FeedScreen';
import { PlansAndChatsScreen } from './src/screens/PlansAndChatsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RadarScreen } from './src/screens/RadarScreen';
import { CreateBurstModal } from './src/components/CreateBurstModal';
import { StudentRegistrationModal } from './src/components/StudentRegistrationModal';
import { StudentLoginModal } from './src/components/StudentLoginModal';
import { DUCK_AVATARS } from './src/constants/avatars';
import { CAMPUSES } from './src/constants/campuses';
import { THEME } from './src/theme/theme';

type MainTab = 'feed' | 'plans' | 'chats' | 'radar' | 'profile';

function MainApp() {
  const [currentTab, setCurrentTab] = useState<MainTab>('feed');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Desglose por campus en Feed y Radar (Web Sidebar)
  const [isFeedCampusesOpen, setIsFeedCampusesOpen] = useState(false);
  const [isRadarCampusesOpen, setIsRadarCampusesOpen] = useState(false);
  const [selectedFeedCampus, setSelectedFeedCampus] = useState<string>('all');
  const [selectedRadarCampus, setSelectedRadarCampus] = useState<string>('all');

  const { profile } = useProfile();
  const { width } = useWindowDimensions();

  const isWeb = Platform.OS === 'web';
  const isCompactSidebar = isWeb && width < 900;
  const isVerified = Boolean(profile?.isUgrVerified);
  const myAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];

  return (
    <View style={[styles.appContainer, isWeb && styles.appContainerWeb]}>
      {/* ================= WEB SIDEBAR (Barra de navegación a la izquierda en Web) ================= */}
      {isWeb && (
        <View style={[styles.webSidebar, isCompactSidebar && styles.webSidebarCompact]}>
          {/* Web Brand Header */}
          <View style={[styles.webSidebarHeader, isCompactSidebar && styles.webSidebarHeaderCompact]}>
            <View style={styles.webBrandWrap}>
              <Image source={require('./assets/icon.png')} style={styles.webBrandLogo} resizeMode="contain" />
              {!isCompactSidebar && (
                <View style={styles.webBrandTextWrap}>
                  <Text style={styles.webBrandTitle}>Patio</Text>
                  <Text style={styles.webBrandSubtitle}>Campus Universitario</Text>
                </View>
              )}
            </View>
          </View>

          {/* Web Navigation Menu */}
          <ScrollView
            style={styles.webNavScroll}
            contentContainerStyle={styles.webNavList}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. Feed del Campus (Con Desglose por Facultades) */}
            {/* 1. Feed del Campus (Con Desglose por Campus) */}
            <View style={styles.webNavItemWrap}>
              <TouchableOpacity
                style={[
                  styles.webNavItem,
                  currentTab === 'feed' && styles.webNavItemActive,
                  isCompactSidebar && styles.webNavItemCompact,
                ]}
                onPress={() => {
                  setCurrentTab('feed');
                  if (!isCompactSidebar) {
                    setIsFeedCampusesOpen((prev) => !prev);
                  }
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
                {!isCompactSidebar && (
                  <View style={styles.webNavLabelRow}>
                    <Text style={[styles.webNavLabel, currentTab === 'feed' && styles.webNavLabelActive]}>
                      Feed del Campus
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
                )}
                {currentTab === 'feed' && !isCompactSidebar && <View style={styles.webActiveIndicator} />}
              </TouchableOpacity>

              {/* Submenú desglose por campus para Feed */}
              {!isCompactSidebar && isFeedCampusesOpen && (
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
                    <View style={[styles.webSubMenuDot, { backgroundColor: '#64748B' }]} />
                    <View style={styles.webSubMenuTextCol}>
                      <Text
                        style={[
                          styles.webSubMenuText,
                          currentTab === 'feed' && selectedFeedCampus === 'all' && styles.webSubMenuTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        Todo el Campus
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
                        <View style={[styles.webSubMenuDot, { backgroundColor: campus.color }]} />
                        <View style={styles.webSubMenuTextCol}>
                          <Text
                            style={[styles.webSubMenuText, isSelected && styles.webSubMenuTextActive]}
                            numberOfLines={1}
                          >
                            Campus {campus.name}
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

            {/* 2. Planes & Quedadas */}
            <TouchableOpacity
              style={[
                styles.webNavItem,
                currentTab === 'plans' && styles.webNavItemActive,
                isCompactSidebar && styles.webNavItemCompact,
              ]}
              onPress={() => setCurrentTab('plans')}
              activeOpacity={0.7}
            >
              <View style={styles.webNavIconWrap}>
                <Ionicons
                  name={currentTab === 'plans' ? 'calendar' : 'calendar-outline'}
                  size={24}
                  color={currentTab === 'plans' ? THEME.colors.primary : '#64748B'}
                />
              </View>
              {!isCompactSidebar && (
                <Text style={[styles.webNavLabel, currentTab === 'plans' && styles.webNavLabelActive]}>
                  Planes & Quedadas
                </Text>
              )}
              {currentTab === 'plans' && !isCompactSidebar && <View style={styles.webActiveIndicator} />}
            </TouchableOpacity>

            {/* 3. Mensajes Privados (Sección dedicada en Web) */}
            <TouchableOpacity
              style={[
                styles.webNavItem,
                currentTab === 'chats' && styles.webNavItemActive,
                isCompactSidebar && styles.webNavItemCompact,
              ]}
              onPress={() => setCurrentTab('chats')}
              activeOpacity={0.7}
            >
              <View style={styles.webNavIconWrap}>
                <Ionicons
                  name={currentTab === 'chats' ? 'chatbubbles' : 'chatbubbles-outline'}
                  size={24}
                  color={currentTab === 'chats' ? THEME.colors.primary : '#64748B'}
                />
              </View>
              {!isCompactSidebar && (
                <View style={styles.webNavLabelRow}>
                  <Text style={[styles.webNavLabel, currentTab === 'chats' && styles.webNavLabelActive]}>
                    Tus Mensajes Privados
                  </Text>
                  {!isVerified && (
                    <View style={styles.webLockPill}>
                      <Text style={styles.webLockPillText}>🔒</Text>
                    </View>
                  )}
                </View>
              )}
              {currentTab === 'chats' && !isCompactSidebar && <View style={styles.webActiveIndicator} />}
            </TouchableOpacity>

            {/* 4. Aforos de Salas (Con Desglose por Campus) */}
            <View style={styles.webNavItemWrap}>
              <TouchableOpacity
                style={[
                  styles.webNavItem,
                  currentTab === 'radar' && styles.webNavItemActive,
                  isCompactSidebar && styles.webNavItemCompact,
                ]}
                onPress={() => {
                  setCurrentTab('radar');
                  if (!isCompactSidebar) {
                    setIsRadarCampusesOpen((prev) => !prev);
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={styles.webNavIconWrap}>
                  <Ionicons
                    name={currentTab === 'radar' ? 'library' : 'library-outline'}
                    size={24}
                    color={currentTab === 'radar' ? THEME.colors.primary : '#64748B'}
                  />
                </View>
                {!isCompactSidebar && (
                  <View style={styles.webNavLabelRow}>
                    <Text style={[styles.webNavLabel, currentTab === 'radar' && styles.webNavLabelActive]}>
                      Aforos de Salas
                    </Text>
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        setIsRadarCampusesOpen((prev) => !prev);
                      }}
                      style={styles.webChevronBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name={isRadarCampusesOpen ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={currentTab === 'radar' ? THEME.colors.primary : '#94A3B8'}
                      />
                    </TouchableOpacity>
                  </View>
                )}
                {currentTab === 'radar' && !isCompactSidebar && <View style={styles.webActiveIndicator} />}
              </TouchableOpacity>

              {/* Submenú desglose por campus para Radar */}
              {!isCompactSidebar && isRadarCampusesOpen && (
                <View style={styles.webSubMenu}>
                  <TouchableOpacity
                    style={[
                      styles.webSubMenuItem,
                      currentTab === 'radar' && selectedRadarCampus === 'all' && styles.webSubMenuItemActive,
                    ]}
                    onPress={() => {
                      setSelectedRadarCampus('all');
                      setCurrentTab('radar');
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.webSubMenuDot, { backgroundColor: '#64748B' }]} />
                    <View style={styles.webSubMenuTextCol}>
                      <Text
                        style={[
                          styles.webSubMenuText,
                          currentTab === 'radar' && selectedRadarCampus === 'all' && styles.webSubMenuTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        Todas las Salas
                      </Text>
                      <Text style={styles.webSubMenuSubtitle} numberOfLines={1}>
                        Ocupación global
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {CAMPUSES.map((campus) => {
                    const isSelected = currentTab === 'radar' && selectedRadarCampus === campus.id;
                    return (
                      <TouchableOpacity
                        key={campus.id}
                        style={[styles.webSubMenuItem, isSelected && styles.webSubMenuItemActive]}
                        onPress={() => {
                          setSelectedRadarCampus(campus.id);
                          setCurrentTab('radar');
                        }}
                        activeOpacity={0.7}
                      >
                        <View style={[styles.webSubMenuDot, { backgroundColor: campus.color }]} />
                        <View style={styles.webSubMenuTextCol}>
                          <Text
                            style={[styles.webSubMenuText, isSelected && styles.webSubMenuTextActive]}
                            numberOfLines={1}
                          >
                            Campus {campus.name}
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
          </ScrollView>

          {/* Web Twitter-Style Post Button (Lanzar Ráfaga encima del perfil) */}
          <View style={[styles.webPostBtnWrap, isCompactSidebar && styles.webPostBtnWrapCompact]}>
            <TouchableOpacity
              style={[styles.webPostBtn, isCompactSidebar && styles.webPostBtnCompact]}
              onPress={() => {
                if (!isVerified) {
                  setShowVerifyModal(true);
                } else {
                  setShowCreateModal(true);
                }
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="add" size={22} color="#FFFFFF" />
              {!isCompactSidebar && (
                <Text style={styles.webPostBtnText}>Lanzar Ráfaga 🦆</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Web Sidebar Footer: Profile Card (Al pulsar aquí se accede al perfil completo de Mi Pato) */}
          <View style={styles.webSidebarFooter}>
            <TouchableOpacity
              style={[
                styles.webProfileCard,
                isCompactSidebar && styles.webProfileCardCompact,
                currentTab === 'profile' && styles.webProfileCardActive,
              ]}
              onPress={() => setCurrentTab('profile')}
              activeOpacity={0.75}
            >
              <View style={[styles.webProfileAvatar, { backgroundColor: isVerified ? myAvatar.bgColor : '#F1F5F9' }]}>
                <Text style={{ fontSize: isCompactSidebar ? 22 : 18 }}>{isVerified ? myAvatar.emoji : '🦆'}</Text>
              </View>
              {!isCompactSidebar && (
                <View style={styles.webProfileInfo}>
                  <Text style={[styles.webProfileAlias, currentTab === 'profile' && { color: THEME.colors.primary }]} numberOfLines={1}>
                    {isVerified ? `@${profile?.alias || 'pato'}` : 'Modo Invitado'}
                  </Text>
                  <Text style={styles.webProfileRole} numberOfLines={1}>
                    {isVerified ? 'Mi Perfil • Verificado' : 'Solo lectura • Mi Pato'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {!isCompactSidebar && !isVerified && (
              <TouchableOpacity
                style={styles.webQuickLoginBtn}
                onPress={() => setShowLoginModal(true)}
                activeOpacity={0.75}
              >
                <Ionicons name="log-in-outline" size={15} color={THEME.colors.primary} />
                <Text style={styles.webQuickLoginText}>Iniciar sesión</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* ================= MAIN CONTENT SCREEN ================= */}
      <View style={[styles.screenContainer, isWeb && styles.screenContainerWeb]}>
        <View style={[styles.contentWrap, isWeb && styles.contentWrapWeb]}>
          {currentTab === 'feed' && (
            <FeedScreen
              selectedCampusFilter={selectedFeedCampus}
              onSelectCampusFilter={setSelectedFeedCampus}
              onNavigateToRadar={() => setCurrentTab('radar')}
            />
          )}
          {currentTab === 'plans' && <PlansAndChatsScreen initialMode="attending" />}
          {currentTab === 'chats' && <PlansAndChatsScreen initialMode="chats" />}
          {currentTab === 'radar' && (
            <RadarScreen
              selectedCampusFilter={selectedRadarCampus}
              onSelectCampusFilter={setSelectedRadarCampus}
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

      <StudentRegistrationModal
        visible={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
        onOpenLogin={() => {
          setShowVerifyModal(false);
          setShowLoginModal(true);
        }}
        reason="publish"
      />

      <StudentLoginModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onOpenRegister={() => {
          setShowLoginModal(false);
          setShowVerifyModal(true);
        }}
      />

      {/* ================= MOBILE BOTTOM NAVIGATION (Solo en iOS / Mobile) ================= */}
      {!isWeb && (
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
  appContainerWeb: {
    flexDirection: 'row',
    height: '100vh' as any,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  screenContainer: {
    flex: 1,
  },
  screenContainerWeb: {
    flex: 1,
    height: '100%',
    backgroundColor: '#FFFFFF',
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
  centerContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Web Sidebar Styles */
  webSidebar: {
    width: 260,
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
    paddingVertical: 20,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    zIndex: 10,
  },
  webSidebarCompact: {
    width: 76,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  webSidebarHeader: {
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 16,
  },
  webSidebarHeaderCompact: {
    alignItems: 'center',
    paddingBottom: 16,
  },
  webBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  webBrandLogo: {
    width: 38,
    height: 38,
    borderRadius: 10,
  },
  webBrandTextWrap: {
    flex: 1,
  },
  webBrandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: THEME.colors.primary,
    letterSpacing: -0.5,
  },
  webBrandSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: -1,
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
  webPostBtnWrap: {
    paddingTop: 12,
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
