// app/(screens)/_layout.js
import { Stack } from "expo-router";
import { T } from "../../src/styles/tokens";
import { useTranslation } from "../../src/hooks/i18n/index.js";

export default function ScreensLayout() {
  const { t } = useTranslation();

  // Titres de l'en-tête 
  return (
    <Stack screenOptions={{
      headerStyle: { backgroundColor: T.surface },
      headerTintColor: T.brand,
      headerTitleStyle: { fontWeight: "700", color: T.text },
      headerBackTitle: t("common.back"),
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