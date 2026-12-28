// src/components/SecuritySettings.js
//
// Nécessite : npx expo install react-native-qr-svg

import { useState, useEffect, useCallback } from "react";
import { View, Text, TextInput, Alert, ActivityIndicator } from "react-native";
import { useUser, useAuth } from "@clerk/clerk-expo";
import { QrCodeSvg } from "react-native-qr-svg";
import { Card, Btn, Sheet, Badge } from "./UI";
import { T, SS } from "../styles/tokens";
import { useTranslation } from "../hooks/i18n/index.js";

// Masqué tant que l'activation ne fonctionne pas
const TWO_FACTOR_ENABLED = false;

export default function SecuritySettings() {
  const { user } = useUser();
  const { lang } = useTranslation();
  const L = (fr, en) => (lang === "fr" ? fr : en);
  const { sessionId: currentSessionId } = useAuth();

  const [totpSheet, setTotpSheet]   = useState(false);
  const [totp,      setTotp]        = useState(null); // TOTPResource en cours d'inscription
  const [code,      setCode]        = useState("");
  const [verifying, setVerifying]   = useState(false);
  const [disabling, setDisabling]   = useState(false);

  const [sessions,  setSessions]    = useState(null);
  const [revokingId,setRevokingId]  = useState(null);

  const twoFactorEnabled = !!user?.twoFactorEnabled;

  const loadSessions = useCallback(async () => {
    if (!user) return;
    try {
      const list = await user.getSessions();
      setSessions(list);
    } catch (err) {
      console.error("[SecuritySettings] getSessions failed:", err);
      setSessions([]);
    }
  }, [user]);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  async function startTotpEnrollment() {
    setTotpSheet(true);
    setCode("");
    try {
      const resource = await user.createTOTP();
      setTotp(resource);
    } catch (err) {
      console.error("[SecuritySettings] createTOTP failed:", err);
      Alert.alert(L("Impossible de démarrer l'activation du 2FA. Réessaie.", "Could not start 2FA setup. Try again."));
      setTotpSheet(false);
    }
  }

  async function verifyCode() {
    if (code.length !== 6) return;
    setVerifying(true);
    try {
      await user.verifyTOTP({ code });
      setVerifying(false);
      setTotpSheet(false);
      setTotp(null);
      Alert.alert(L("2FA activé", "2FA enabled"), L("La double authentification est maintenant active sur ton compte.", "Two-factor authentication is now active."));
    } catch (err) {
      setVerifying(false);
      Alert.alert(L("Code invalide", "Invalid code"), L("Vérifie le code affiché dans ton application d'authentification et réessaie.", "Check the code in your authenticator app and try again."));
    }
  }

  function confirmDisable() {
    Alert.alert(
      L("Désactiver le 2FA ?", "Disable 2FA?"),
      L("Ton compte sera moins protégé : un mot de passe seul suffira pour s'y connecter.", "Your account will be less protected: a password alone will be enough to sign in."),
      [
        { text: "Annuler", style: "cancel" },
        {
          text: L("Désactiver", "Disable"), style: "destructive", onPress: async () => {
            setDisabling(true);
            try {
              await user.disableTOTP();
            } catch (err) {
              Alert.alert(L("Impossible de désactiver le 2FA pour le moment.", "Could not disable 2FA right now."));
            }
            setDisabling(false);
          },
        },
      ]
    );
  }

  function confirmRevoke(session) {
    Alert.alert(
      L("Déconnecter cet appareil ?", "Sign out this device?"),
      `${session.latestActivity?.deviceType || L("Cet appareil", "This device")} ${L("sera immédiatement déconnecté de ton compte.", "will be signed out of your account immediately.")}`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: L("Déconnecter", "Sign out"), style: "destructive", onPress: async () => {
            setRevokingId(session.id);
            try {
              await session.revoke();
              setSessions(prev => prev.filter(s => s.id !== session.id));
            } catch {
              Alert.alert(L("Impossible de déconnecter cet appareil pour le moment.", "Could not sign out this device right now."));
            }
            setRevokingId(null);
          },
        },
      ]
    );
  }

  return (
    <View style={{ gap: 16 }}>
      {TWO_FACTOR_ENABLED && (
        <Card>
          <View style={[SS.spaceBetween, { marginBottom: 6 }]}>
            <Text style={{ fontSize: 15, fontWeight: "700" }}>{L("Double authentification (2FA)", "Two-factor authentication (2FA)")}</Text>
            <Badge color={twoFactorEnabled ? "green" : "gray"}>{twoFactorEnabled ? L("Activé", "On") : L("Désactivé", "Off")}</Badge>
          </View>
          <Text style={{ fontSize: 13, color: T.muted, marginBottom: 16 }}>
            {L("Ajoute une vérification par code à usage unique (via une app comme Google Authenticator) en plus de ton mot de passe.", "Add a one-time code check (with an app such as Google Authenticator) on top of your password.")}
          </Text>
          {twoFactorEnabled ? (
            <Btn variant="danger" onPress={confirmDisable} disabled={disabling}>
              {disabling ? L("Désactivation...", "Disabling...") : L("Désactiver le 2FA", "Disable 2FA")}
            </Btn>
          ) : (
            <Btn onPress={startTotpEnrollment}>{L("Activer le 2FA", "Enable 2FA")}</Btn>
          )}
        </Card>
      )}

      <Card>
        <Text style={{ fontSize: 15, fontWeight: "700", marginBottom: 6 }}>{L("Appareils connectés", "Signed-in devices")}</Text>
        <Text style={{ fontSize: 13, color: T.muted, marginBottom: 16 }}>
          {L("Si tu ne reconnais pas un appareil dans cette liste, déconnecte-le immédiatement.", "If you do not recognise a device in this list, sign it out right away.")}
        </Text>
        {sessions === null ? (
          <ActivityIndicator color={T.brand} />
        ) : sessions.length === 0 ? (
          <Text style={{ fontSize: 13, color: T.muted }}>{L("Aucune session active trouvée.", "No active sessions found.")}</Text>
        ) : (
          sessions.map(s => (
            <View key={s.id} style={[SS.spaceBetween, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: T.border }]}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={{ fontSize: 14, fontWeight: "600" }}>
                  {s.latestActivity?.deviceType || L("Appareil inconnu", "Unknown device")}
                  {s.id === currentSessionId ? L("  (cet appareil)", "  (this device)") : ""}
                </Text>
                <Text style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>
                  {[s.latestActivity?.city, s.latestActivity?.country].filter(Boolean).join(", ") || L("Localisation inconnue", "Unknown location")}
                  {"  ·  "}{L("Actif", "Active")} {s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB") : L("récemment", "recently")}
                </Text>
              </View>
              {s.id !== currentSessionId && (
                <Btn size="sm" variant="danger" onPress={() => confirmRevoke(s)} disabled={revokingId === s.id}>
                  {revokingId === s.id ? "..." : L("Déconnecter", "Sign out")}
                </Btn>
              )}
            </View>
          ))
        )}
      </Card>

      <Sheet visible={totpSheet} onClose={() => { setTotpSheet(false); setTotp(null); }} title={L("Activer le 2FA", "Enable 2FA")} height="70%">
        {!totp ? (
          <ActivityIndicator color={T.brand} />
        ) : (
          <>
            <Text style={{ fontSize: 13, color: T.muted, marginBottom: 16, lineHeight: 20 }}>
              {L("Scanne ce QR code avec Google Authenticator, Authy, ou une app équivalente.", "Scan this QR code with Google Authenticator, Authy or a similar app.")}
            </Text>
            <View style={{ alignItems: "center", marginBottom: 16 }}>
              <QrCodeSvg value={totp.uri} frameSize={200} />
            </View>
            <Text style={{ fontSize: 11, color: T.hint, textAlign: "center", marginBottom: 16 }}>
              {L("Impossible de scanner ? Entre ce code manuellement :", "Cannot scan? Enter this code manually:")} {totp.secret}
            </Text>
            <Text style={{ fontSize: 13, fontWeight: "600", marginBottom: 6 }}>{L("Code à 6 chiffres", "6-digit code")}</Text>
            <TextInput
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
              style={{ borderWidth: 1, borderColor: T.border, borderRadius: 8, padding: 12, fontSize: 20, letterSpacing: 6, textAlign: "center", marginBottom: 16 }}
            />
            <Btn onPress={verifyCode} disabled={code.length !== 6 || verifying}>
              {verifying ? L("Vérification...", "Checking...") : L("Confirmer", "Confirm")}
            </Btn>
          </>
        )}
      </Sheet>
    </View>
  );
}