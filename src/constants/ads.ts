import { Platform } from 'react-native';

export const ADMOB_CONFIG = {
  // IDs reales de producción creados en la consola de Google AdMob para Patio
  appId: {
    ios: 'ca-app-pub-4019510864953168~8549823213',
    android: 'ca-app-pub-4019510864953168~8549823213',
  },
  bannerAdUnitId: {
    ios: 'ca-app-pub-4019510864953168/6771416698',
    android: 'ca-app-pub-4019510864953168/6771416698',
  },
  // IDs oficiales de Test de Google (imprescindibles en desarrollo para evitar baneo de cuenta por auto-clics)
  testBannerAdUnitId: {
    ios: 'ca-app-pub-3940256099942544/2934735716',
    android: 'ca-app-pub-3940256099942544/6300978111',
  },
};

export const getBannerAdUnitId = (): string => {
  if (__DEV__) {
    return Platform.OS === 'ios'
      ? ADMOB_CONFIG.testBannerAdUnitId.ios
      : ADMOB_CONFIG.testBannerAdUnitId.android;
  }
  return Platform.OS === 'ios'
    ? ADMOB_CONFIG.bannerAdUnitId.ios
    : ADMOB_CONFIG.bannerAdUnitId.android;
};
