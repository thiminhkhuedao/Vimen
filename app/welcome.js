// app/welcome.js
//
// Visite guidée affichée une seule fois, au premier lancement après la
// connexion. Chaque étape est une vraie action : choisir sa photo, compléter
// son profil, ajouter un premier client, partager sa page de réservation.
// Tout est facultatif : on peut passer une étape, ou toute la visite.
//
// La photo réutilise le même circuit que l'écran Réglages : uploadAvatar,
// updateProfile, puis avatarStore pour que la nouvelle image s'affiche partout.
import { useEffect, useRef, useState } from "react";
import {
  View, Text, TouchableOpacity, Animated, Easing, ScrollView, KeyboardAvoidingView,
  Platform, Share, Alert, ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { T } from "../src/styles/tokens";
import { Avatar, Btn, Field, Input, SelectPicker, Card } from "../src/components/UI";
import { useTranslation } from "../src/hooks/i18n/index.js";
import { useProfile } from "../src/hooks/useProfile";
import { setAvatarOverride, useAvatarUrl } from "../src/lib/avatarStore";
import { updateProfile, createClient, uploadAvatar } from "../src/lib/db";
import { VERTICALS } from "../src/lib/professions";
import { markWelcomeSeen } from "../src/lib/welcome";

const TOTAL = 4;
const GREEN = "#22A05A";
const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || "https://vimen.app").replace(/\/+$/, "");

// ── Animations ──────────────────────────────────────────────
// Apparition en fondu avec léger glissement, rejouée à chaque changement d'étape.
function StepView({ stepKey, children }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    a.setValue(0);
    Animated.timing(a, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [stepKey]);
  return (
    <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

// Petit rebond quand une action réussit (photo enregistrée, client ajouté).
function Pop({ trigger, children }) {
  const s = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    s.setValue(0.6);
    Animated.spring(s, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
  }, [trigger]);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

// Pulsation douce qui invite à toucher le bouton.
function Pulse({ children }) {
  const s = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(s, { toValue: 1.14, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(s, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}

function ProgressBar({ step }) {
  const w = useRef(new Animated.Value(step + 1)).current;
  useEffect(() => {
    Animated.timing(w, { toValue: step + 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [step]);
  return (
    <View style={{ height: 5, borderRadius: 3, backgroundColor: T.border, overflow: "hidden" }}>
      <Animated.View style={{ height: 5, borderRadius: 3, backgroundColor: T.brand, width: w.interpolate({ inputRange: [0, TOTAL], outputRange: ["0%", "100%"] }) }} />
    </View>
  );
}

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useProfile();
  const avatarUrl = useAvatarUrl(profile?.avatar_url, profile?.id);

  const [step, setStep] = useState(0);

  // étape 1 : photo
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoPop, setPhotoPop] = useState(0);
  // étape 2 : profil
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  // étape 3 : premier client
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cBusy, setCBusy] = useState(false);
  const [addedClient, setAddedClient] = useState("");
  // étape 4 : partage
  const [copied, setCopied] = useState(false);

  // Préremplit le profil une fois chargé.
  useEffect(() => {
    if (!profile) return;
    setName(profile.name ?? "");
    setTrade(profile.trade ?? "");
    setPhone(profile.phone ?? "");
  }, [profile?.id]);

  const PROFESSION_GROUPS = Object.values(VERTICALS)
    .filter(v => v.id !== "other")
    .map(v => ({ label: `${v.label}`, options: v.professions }))
    .concat([{ label: t("settings.account.otherProfession"), options: [t("settings.account.otherProfession")] }]);

  async function finish(destination = "/(tabs)") {
    await markWelcomeSeen();
    router.replace(destination);
  }
  const next = () => setStep(s => Math.min(TOTAL - 1, s + 1));

  // ── Étape 1 : photo ──
  async function pickPhoto() {
    if (photoBusy || !profile) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert(t("welcome.photoErrorTitle"), t("welcome.photoPermission")); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    setPhotoBusy(true);
    try {
      const { data: url, error } = await uploadAvatar(profile.id, res.assets[0].uri);
      if (error || !url) throw error || new Error("upload");
      const { data, error: saveError } = await updateProfile(profile.clerk_id, { avatar_url: url });
      if (saveError) throw saveError;
      setAvatarOverride(profile.id, data?.avatar_url ?? url);
      setProfile(data ?? { ...profile, avatar_url: url });
      setPhotoPop(n => n + 1);
    } catch (e) {
      Alert.alert(t("welcome.photoErrorTitle"), e?.message === "image_too_large" ? t("welcome.photoTooLarge") : t("welcome.photoErrorMsg"));
    } finally {
      setPhotoBusy(false);
    }
  }

  // ── Étape 2 : profil ──
  async function saveProfile() {
    if (!name.trim()) { Alert.alert(t("welcome.nameRequired")); return; }
    const changes = {};
    if (name.trim() !== (profile.name ?? "")) changes.name = name.trim();
    if (trade !== (profile.trade ?? "")) changes.trade = trade;
    if (phone.trim() !== (profile.phone ?? "")) changes.phone = phone.trim();
    if (Object.keys(changes).length) {
      setSaving(true);
      const { data, error } = await updateProfile(profile.clerk_id, changes);
      setSaving(false);
      if (error) { Alert.alert(t("welcome.saveError")); return; }
      setProfile(data ?? { ...profile, ...changes });
    }
    next();
  }

  // ── Étape 3 : premier client ──
  async function addClient() {
    if (!cName.trim()) { Alert.alert(t("clients.nameRequired")); return; }
    if (cEmail.trim() && !/\S+@\S+\.\S+/.test(cEmail.trim())) { Alert.alert(t("welcome.emailInvalid")); return; }
    setCBusy(true);
    const { error } = await createClient(profile.id, { name: cName.trim(), email: cEmail.trim(), phone: cPhone.trim(), address: "", notes: "" });
    setCBusy(false);
    if (error) { Alert.alert(t("clients.addFailed")); return; }
    setAddedClient(cName.trim());
  }

  // ── Étape 4 : partage ──
  const link = profile?.booking_slug ? `${WEB_URL}/b/${profile.booking_slug}` : null;
  async function shareLink() {
    try { await Share.share({ message: t("welcome.shareMessage", { url: link }) }); } catch { /* fermé par l'utilisateur */ }
  }
  async function copyLink() {
    await Clipboard.setStringAsync(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  if (!profile) {
    return <View style={{ flex: 1, backgroundColor: T.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={T.brand} /></View>;
  }

  const firstName = (profile.name ?? "").trim().split(/\s+/)[0];
  const hasPhoto = !!avatarUrl;

  // Contenu et boutons de chaque étape.
  let title, sub, body, primary, secondary;

  if (step === 0) {
    title = firstName ? t("welcome.hello", { name: firstName }) : t("welcome.helloNoName");
    sub = t("welcome.photoSub");
    body = (
      <View style={{ alignItems: "center", marginTop: 8 }}>
        <TouchableOpacity onPress={pickPhoto} disabled={photoBusy} activeOpacity={0.85}>
          <Pop trigger={photoPop}>
            <Avatar name={profile.name || "?"} size={150} src={avatarUrl} />
          </Pop>
          <View style={{ position: "absolute", right: 2, bottom: 2 }}>
            {photoBusy ? (
              <View style={badge(T.brand)}><ActivityIndicator color="#fff" /></View>
            ) : hasPhoto ? (
              <Pop trigger={photoPop}><View style={badge(GREEN)}><Text style={badgeText}>{"\u2713"}</Text></View></Pop>
            ) : (
              <Pulse><View style={badge(T.brand)}><Text style={badgeText}>+</Text></View></Pulse>
            )}
          </View>
        </TouchableOpacity>
        {hasPhoto && <Text style={{ marginTop: 22, fontSize: 15, fontWeight: "600", color: GREEN }}>{t("welcome.photoDone")}</Text>}
      </View>
    );
    primary = hasPhoto
      ? { label: t("welcome.next"), onPress: next }
      : { label: t("welcome.photoChoose"), onPress: pickPhoto, busy: photoBusy };
    secondary = hasPhoto ? null : { label: t("welcome.skipStep"), onPress: next };
  } else if (step === 1) {
    title = t("welcome.profileTitle");
    sub = t("welcome.profileSub");
    body = (
      <Card>
        <Field label={t("welcome.nameLabel")}><Input value={name} onChangeText={setName} autoCapitalize="words" /></Field>
        <Field label={t("welcome.tradeLabel")}><SelectPicker value={trade} options={PROFESSION_GROUPS} onChange={setTrade} /></Field>
        <Field label={t("welcome.phoneLabel")}><Input value={phone} onChangeText={setPhone} keyboardType="phone-pad" /></Field>
      </Card>
    );
    primary = { label: t("welcome.next"), onPress: saveProfile, busy: saving };
    secondary = { label: t("welcome.skipStep"), onPress: next };
  } else if (step === 2) {
    title = t("welcome.clientTitle");
    sub = t("welcome.clientSub");
    body = addedClient ? (
      <View style={{ alignItems: "center", marginTop: 24 }}>
        <Pop trigger={addedClient}><View style={[badge(GREEN), { width: 84, height: 84, borderRadius: 42 }]}><Text style={[badgeText, { fontSize: 40, lineHeight: 46 }]}>{"\u2713"}</Text></View></Pop>
        <Text style={{ marginTop: 20, fontSize: 16, fontWeight: "600", color: T.text, textAlign: "center" }}>{t("welcome.clientAdded", { name: addedClient })}</Text>
      </View>
    ) : (
      <Card>
        <Field label={t("welcome.clientName")}><Input value={cName} onChangeText={setCName} autoCapitalize="words" /></Field>
        <Field label={t("welcome.clientPhone")}><Input value={cPhone} onChangeText={setCPhone} keyboardType="phone-pad" /></Field>
        <Field label={t("welcome.clientEmail")}><Input value={cEmail} onChangeText={setCEmail} keyboardType="email-address" autoCapitalize="none" /></Field>
      </Card>
    );
    primary = addedClient
      ? { label: t("welcome.next"), onPress: next }
      : { label: t("welcome.clientAdd"), onPress: addClient, busy: cBusy };
    secondary = addedClient ? null : { label: t("welcome.skipStep"), onPress: next };
  } else {
    title = t("welcome.shareTitle");
    sub = t("welcome.shareSub");
    body = link ? (
      <View>
        <View style={{ backgroundColor: T.surface, borderRadius: 999, borderWidth: 1, borderColor: T.border, paddingVertical: 16, paddingHorizontal: 20, alignItems: "center" }}>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: "700", color: T.brand }}>{link.replace(/^https?:\/\//, "")}</Text>
        </View>
        <View style={{ marginTop: 18 }}>
          <Btn onPress={shareLink}>{t("welcome.shareBtn")}</Btn>
          <Btn variant="ghost" onPress={copyLink} style={{ marginTop: 10 }}>{copied ? t("welcome.copied") : t("welcome.copyBtn")}</Btn>
        </View>
      </View>
    ) : (
      <Text style={{ fontSize: 15, color: T.muted, lineHeight: 22 }}>{t("welcome.noLink")}</Text>
    );
    primary = { label: t("welcome.finish"), onPress: () => finish("/(tabs)") };
    secondary = null;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: T.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ paddingTop: insets.top + 14, paddingHorizontal: 24 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <Text style={{ fontSize: 13, fontWeight: "800", color: T.brand, letterSpacing: 0.6 }}>
            {t("welcome.stepOf", { n: step + 1, total: TOTAL }).toUpperCase()}
          </Text>
          <TouchableOpacity onPress={() => finish("/(tabs)")} activeOpacity={0.7} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.06)" }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: T.muted }}>{t("welcome.skip")}</Text>
          </TouchableOpacity>
        </View>
        <ProgressBar step={step} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: insets.bottom + 24 }}
      >
        <StepView stepKey={step}>
          <Text style={{ fontSize: 28, fontWeight: "800", color: T.text, letterSpacing: -0.5 }}>{title}</Text>
          <Text style={{ fontSize: 15.5, color: T.muted, lineHeight: 22, marginTop: 8, marginBottom: 24 }}>{sub}</Text>
          {body}
        </StepView>

        <View style={{ flex: 1, minHeight: 28 }} />
        <Btn onPress={primary.onPress} disabled={primary.busy}>{primary.busy ? "\u2026" : primary.label}</Btn>
        {secondary && (
          <TouchableOpacity onPress={secondary.onPress} style={{ alignItems: "center", padding: 14, marginTop: 4 }}>
            <Text style={{ fontSize: 15, fontWeight: "600", color: T.muted }}>{secondary.label}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const badge = (bg) => ({
  width: 46, height: 46, borderRadius: 23, backgroundColor: bg,
  alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: T.bg,
});
const badgeText = { color: "#fff", fontSize: 26, fontWeight: "800", lineHeight: 30 };