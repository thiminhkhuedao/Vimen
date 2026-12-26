// app/(screens)/_layout.js
import { Text, TouchableOpacity } from "react-native";
import { Stack, useRouter } from "expo-router";
import { T } from "../../src/styles/tokens";
import { useTranslation } from "../../src/hooks/i18n/index.js";

export default function ScreensLayout() {
  const { t } = useTranslation();
  const router = useRouter();

  // Bouton retour 
  const BackButton = () => (
    <TouchableOpacity
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
      hitSlop={12}
    >
      <Text style={{ color: T.brand, fontSize: 16 }}>‹ {t("common.back")}</Text>
    </TouchableOpacity>
  );

  // Titres de l'en-tête 
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: T.surface },
      headerTintColor: T.brand,
      headerTitleStyle: { fontWeight: "700", color: T.text },
      headerBackVisible: false,
      headerLeft: () => <BackButton />,
    }}>
      <Stack.Screen name="quotes"         options={{ title: t("quotes.title") }}/>
      <Stack.Screen name="payments"       options={{ title: t("payments.title") }}/>
      <Stack.Screen name="reviews"        options={{ title: t("reviews.title") }}/>
      <Stack.Screen name="certifications" options={{ title: t("certifications.title") }}/>
      <Stack.Screen name="referrals"      options={{ title: t("referrals.title") }}/>
      <Stack.Screen name="booking"        options={{ title: t("booking.title") }}/>
    </Stack>
  );
}