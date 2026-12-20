// app/_layout.js 
import { useEffect, useState } from "react";
import { Stack, useRouter, useSegments, useRootNavigationState } from "expo-router";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ClerkProvider, ClerkLoaded, useAuth } from "@clerk/clerk-expo";
import * as SecureStore from "expo-secure-store";
import * as Sentry from "@sentry/react-native";
import { setClerkTokenGetter } from "../src/lib/supabase";
import { useProfile } from "../src/hooks/useProfile";
import { usePushNotifications } from "../src/hooks/usePushNotifications";
import { ErrorBoundary } from "../src/components/ErrorBoundary";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { configureStorage } from "../src/hooks/i18n/index.js";
import { loadWelcomeSeen, peekWelcomeSeen } from "../src/lib/welcome";


Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: !__DEV__, 
  tracesSampleRate: 0.1,
});

configureStorage(AsyncStorage);

const tokenCache = {
  async getToken(key) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      try { await SecureStore.deleteItemAsync(key); } catch { /* ignore */ }
      return null;
    }
  },
  async saveToken(key, value) {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // ignore
    }
  },
  async clearToken(key) {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // ignore
    }
  },
};

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!publishableKey) {
  console.warn(
    "[Vimen] Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY — add it to your .env"
  );
}

function ClerkToSupabaseBridge() {
  const { getToken } = useAuth();

  useEffect(() => {
    setClerkTokenGetter(() => getToken());
  }, [getToken]);

  return null;
}

function PushNotificationRegistrar() {
  const { profile } = useProfile();
  usePushNotifications(profile?.id);
  return null;
}

// Ne charge le profil et l'enregistrement des notifications que quand Clerk est prêt ET qu'une session existe :
// avant, ces appels partaient dès le lancement, même sans session valide.
function SignedInServices() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded || !isSignedIn) return null;
  return <PushNotificationRegistrar />;
}

// ── Garde d'authentification ─────────────────────────────────────────
// Avant, seul app/index.js redirigeait selon l'état de connexion, et
// seulement au démarrage : après "Se déconnecter" (ou si la session était
// révoquée), l'utilisateur restait sur le même écran avec un profil vide.
// Cette garde surveille l'état en permanence : hors connexion on est renvoyé
// vers l'écran de connexion, et dès qu'on se connecte vers l'app.
// Les pages légales restent accessibles sans compte (liens de l'inscription).
const PUBLIC_SCREENS = ["privacy-policy", "terms-of-service"];

// welcomeSeen : true / false une fois lu sur l'appareil, null tant qu'il n'est pas connu.
// Au premier lancement après connexion (false), on passe par l'écran de bienvenue.
function redirectTarget(isLoaded, isSignedIn, segments, welcomeSeen) {
  if (!isLoaded) return null;
  const inAuth = segments[0] === "(auth)";
  const inWelcome = segments[0] === "welcome";
  const inPublic = segments[0] === "(screens)" && PUBLIC_SCREENS.includes(segments[1]);
  if (!isSignedIn && !inAuth && !inPublic) return "/(auth)/sign-in";
  if (isSignedIn && welcomeSeen === false && !inWelcome) return "/welcome";
  if (isSignedIn && inAuth) return "/(tabs)";
  return null;
}

function AuthGate() {
  const { isLoaded, isSignedIn } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navReady = !!useRootNavigationState()?.key; // évite de naviguer avant que la navigation soit prête
  const [welcomeLoaded, setWelcomeLoaded] = useState(false);
  const where = segments.join("/");

  // Lit une fois, au moment de la connexion, si la bienvenue a déjà été vue.
  useEffect(() => {
    if (isSignedIn) loadWelcomeSeen().then(() => setWelcomeLoaded(true));
  }, [isSignedIn]);

  useEffect(() => {
    if (!navReady) return;
    const target = redirectTarget(isLoaded, isSignedIn, segments, peekWelcomeSeen());
    if (target) router.replace(target);
  }, [navReady, isLoaded, isSignedIn, where, welcomeLoaded]);

  return null;
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <SafeAreaProvider>
            {/* ClerkLoaded : rien ne s'affiche avant que Clerk ait fini de se charger (évite de lire une session pas encore prête) */}
            <ClerkLoaded>
              <ClerkToSupabaseBridge />
              <SignedInServices />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="(screens)" />
                <Stack.Screen name="welcome" />
              </Stack>
              <AuthGate />
            </ClerkLoaded>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </ClerkProvider>
    </ErrorBoundary>
  );
}