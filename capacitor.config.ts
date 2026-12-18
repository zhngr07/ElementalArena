/**
 * Capacitor configuration for wrapping the built Vite web app (dist/) into
 * native Android and iOS landscape builds when packaging outside AI Studio.
 * No incomplete android/ or ios/ directories are committed in this web repo.
 */
const capacitorConfig = {
  appId: 'edu.oqu.elementalarena',
  appName: 'Elemental Arena',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#070b14',
    },
    ScreenOrientation: {
      orientation: 'landscape',
    },
  },
};

export default capacitorConfig;
