// app/_layout.js 
import { useEffect } from "react";
import { Stack } from "expo-router";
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


Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: !__DEV__, // rien envoyé en dev local, seulement en vraie build
  tracesSampleRate: 0.1,
});

configureStorage(AsyncStorage);

// Stockage sécurisé de la session Clerk.
// - getToken : si la valeur est illisible (ex. coffre restauré depuis une autre installation), on la supprime
//   pour repartir d'un état propre au lieu de garder un client Clerk périmé.
// - clearToken : appelé par Clerk à la déconnexion ; son absence laissait d'anciens jetons sur le téléphone.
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
    "[vimen] Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY — add it to your .env"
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
              </Stack>
            </ClerkLoaded>
          </SafeAreaProvider>
        </GestureHandlerRootView>
      </ClerkProvider>
    </ErrorBoundary>
  );
}