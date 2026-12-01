// src/components/GoogleAuthSection.js
// Nécessite : npx expo install expo-auth-session expo-crypto expo-web-browser react-native-svg


import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as AuthSession from "expo-auth-session";
import { useSSO } from "@clerk/clerk-expo";
import Svg, { Path } from "react-native-svg";
import { T } from "../styles/tokens";
import { useTranslation } from "../hooks/i18n/index.js";
import { Sheet, Btn, Field, Input } from "./UI";

WebBrowser.maybeCompleteAuthSession();

function useWarmUpBrowser() {
  useEffect(() => {
    if (Platform.OS !== "android") return;
    void WebBrowser.warmUpAsync();
    return () => { void WebBrowser.coolDownAsync(); };
  }, []);
}

function GoogleLogo() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

export default function GoogleAuthSection() {
  const { t } = useTranslation();
  const router = useRouter();
  const { startSSOFlow } = useSSO();

  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState("");
  const [pending, setPending]   = useState(null);
  const [username, setUsername] = useState("");
  const [saving, setSaving]     = useState(false);

  useWarmUpBrowser();

  async function finish(setActive, sessionId) {
    await setActive({ session: sessionId });
    router.replace("/(tabs)");
  }

  const missingMessage = (fields) =>
    t("auth.errors.missingRequirements", { fields: (fields ?? []).join(", ") || t("auth.errors.someFields") });

  async function signInWithGoogle() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { createdSessionId, setActive, signUp } = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl: AuthSession.makeRedirectUri(),
      });

      if (createdSessionId && setActive) {
        await finish(setActive, createdSessionId);
        return;
      }


      if (signUp?.status === "missing_requirements") {
        const missing = signUp.missingFields ?? [];
        if (missing.length > 0 && missing.every(f => f === "username")) {
          setPending({ signUp, setActive });
          setUsername("");
        } else {
          setError(missingMessage(missing));
        }
      }

    } catch (err) {
      setError(err?.errors?.[0]?.longMessage || t("auth.errors.googleFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function submitUsername() {
    const value = username.trim();
    if (!value || !pending) return;
    setSaving(true);
    setError("");
    try {
      const res = await pending.signUp.update({ username: value });
      if (res.status === "complete" && res.createdSessionId) {
        const { setActive } = pending;
        setPending(null);
        await finish(setActive, res.createdSessionId);
      } else {
        setError(missingMessage(res.missingFields));
      }
    } catch (err) {
      setError(err?.errors?.[0]?.longMessage || t("auth.errors.googleFailed"));
    } finally {
      setSaving(false);
    }
  }

  const link = { color: T.brand, fontWeight: "600" };

  return (
    <View style={{ marginTop: 20 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: T.border }} />
        <Text style={{ fontSize: 12, color: T.hint, fontWeight: "600" }}>{t("auth.orDivider")}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: T.border }} />
      </View>

      <TouchableOpacity
        onPress={signInWithGoogle}
        disabled={busy}
        activeOpacity={0.8}
        style={{
          flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
          borderWidth: 1, borderColor: T.borderMed, backgroundColor: T.surface,
          borderRadius: 10, padding: 15, opacity: busy ? 0.6 : 1,
        }}
      >
        {busy ? <ActivityIndicator color={T.brand} /> : <GoogleLogo />}
        <Text style={{ fontSize: 15, fontWeight: "600", color: T.text }}>{t("auth.continueGoogle")}</Text>
      </TouchableOpacity>

      {!!error && !pending && (
        <Text style={{ color: T.red, fontSize: 13, marginTop: 10, textAlign: "center" }}>{error}</Text>
      )}

      {/* Créer un compte via Google vaut acceptation des conditions : on le dit clairement. */}
      <Text style={{ fontSize: 12, color: T.muted, textAlign: "center", marginTop: 12, lineHeight: 18 }}>
        {t("auth.googleTermsPrefix")}{" "}
        <Text style={link} onPress={() => router.push("/(screens)/privacy-policy")}>{t("auth.privacyPolicy")}</Text>
        {" "}{t("auth.agreeAnd")}{" "}
        <Text style={link} onPress={() => router.push("/(screens)/terms-of-service")}>{t("auth.termsOfService")}</Text>
      </Text>

      <Sheet
        visible={!!pending}
        onClose={() => { setPending(null); setError(""); }}
        title={t("auth.chooseUsernameTitle")}
        height="55%"
      >
        <Text style={{ fontSize: 14, color: T.muted, marginBottom: 16, lineHeight: 20 }}>
          {t("auth.chooseUsernameSub")}
        </Text>
        <Field label={t("auth.username")}>
          <Input
            value={username}
            onChangeText={v => setUsername(v.replace(/\s/g, ""))}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
          />
        </Field>
        {!!error && <Text style={{ color: T.red, fontSize: 13, marginBottom: 12 }}>{error}</Text>}
        <Btn onPress={submitUsername} disabled={!username.trim() || saving} style={{ marginTop: 8 }}>
          {saving ? t("auth.verifying") : t("auth.continueBtn")}
        </Btn>
      </Sheet>
    </View>
  );
}