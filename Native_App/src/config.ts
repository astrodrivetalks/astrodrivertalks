import { Platform } from 'react-native';

/**
 * App configuration. The React Native CLI has no built-in .env support, so values live here.
 * - iOS simulator reaches your Mac at localhost.
 * - Android emulator reaches your Mac at 10.0.2.2.
 * - A physical device needs your Mac's LAN IP, e.g. http://192.168.1.20:4000
 */
const DEV_HOST =
  Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';

export const config = {
  apiBaseUrl: __DEV__ ? DEV_HOST : 'https://api.astrodrivetalks.com', // production URL: set before release
  // The website: booking and payment continue there until the app has sign-in.
  webBaseUrl: __DEV__
    ? DEV_HOST.replace(':4000', ':3000')
    : 'https://astrodrivetalks.com', // production URL: set before release
  tenantSlug: 'astrodrivetalks',
};
