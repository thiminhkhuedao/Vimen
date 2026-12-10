// app/(tabs)/settings.js

import { useState, useEffect } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, Alert, Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@clerk/clerk-expo";
import { useProfile } from "../../src/hooks/useProfile";
import { setAvatarOverride } from "../../src/lib/avatarStore";
import { supabase } from "../../src/lib/supabase";
import { updateProfile, uploadAvatar } from "../../src/lib/db";
import { Card, Btn, Avatar, Field, Input, SelectPicker, Divider } from "../../src/components/UI";
import PrivacyControls from "../../src/components/PrivacyControls";
import SecuritySettings from "../../src/components/SecuritySettings";
import { T, SS } from "../../src/styles/tokens";
import { VERTICALS, getVerticalForProfession, getProfileFields } from "../../src/lib/professions";
import { useTranslation } from "../../src/hooks/i18n/index.js";

// Coordonnées bancaires : chiffrées en base. Si une valeur arrive encore chiffrée
// (« enc:v1:... »), on ne l'affiche pas et on ne la renvoie JAMAIS à la sauvegarde.
const BANK_KEYS = ["bank_account_holder", "iban", "bic", "bank_name", "sort_code", "account_number"];
const clean = (v) => (typeof v === "string" && !v.startsWith("enc:v1:") ? v : "");

// Délai de paiement : on enregistre une valeur NEUTRE (« immediate », « 7 », « 14 »,
// « 30 »), la même que sur le site web, et on la traduit à l'affichage. Avant, on
// enregistrait le texte affiché (« 14 days ») : un compte enregistré en anglais
// restait en anglais dans ses factures, même après un changement de langue.
const TERMS_KEYS = ["immediate", "7", "14", "30"];
// Reconnaît aussi les anciennes valeurs en toutes lettres (« 14 days », « 30 jours »,
// « Due on receipt »...). Une valeur inconnue (ex. « 45 days ») est conservée telle
// quelle, pour ne pas la changer en silence à l'enregistrement.
const normalizeTerms = (v) => {
  const s = String(v ?? "").trim();
  if (!s) return "14";
  const low = s.toLowerCase();
  if (TERMS_KEYS.includes(low)) return low;
  if (/receipt|r[ée]ception|imm[ée]diat/.test(low)) return "immediate";
  const n = low.match(/^(\d+)\s*(days?|jours?|j)?$/)?.[1];
  return n && TERMS_KEYS.includes(n) ? n : s;
};

export default function SettingsScreen() {
  const insets       = useSafeAreaInsets();
  const { profile, setProfile, loading } = useProfile();
  const { t, lang, setLanguage, languages } = useTranslation();
  const { signOut } = useAuth(); // Clerk gère l'auth mobile — Supabase n'y est plus pour rien
  const params = useLocalSearchParams();
  const [tab,    setTab]    = useState(params.tab || "account");
  const [form,   setForm]   = useState({});
  const [saving, setSaving] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const PROFESSION_GROUPS = Object.values(VERTICALS)
    .filter(v => v.id !== "other")
    .map(v => ({ label: v.label, options: v.professions }))
    .concat([{ label: t("settings.account.otherProfession"), options: [t("settings.account.otherProfession")] }]);

  useEffect(() => {
    if (profile) setForm({
      name:            profile.name            ?? "",
      trade:           profile.trade           ?? "",
      email:           profile.email           ?? "",
      phone:           profile.phone           ?? "",
      bio:             profile.bio             ?? "",
      hourly_rate:     String(profile.hourly_rate ?? ""),
      bank_name:       profile.bank_name        ?? "",
      sort_code:       profile.sort_code        ?? "",
      account_number:  profile.account_number   ?? "",
      bank_account_holder: clean(profile.bank_account_holder),
      iban:            clean(profile.iban),
      bic:             clean(profile.bic),
      payment_terms:   normalizeTerms(profile.payment_terms),
      invoice_notes:   profile.invoice_notes    ?? "",
      booking_slug:    profile.booking_slug     ?? "",
      notif_email_booking:    profile.notif_email_booking    ?? true,
      notif_weekly_digest:    profile.notif_weekly_digest    ?? true,
      notif_overdue_reminder: profile.notif_overdue_reminder ?? true,
      extra_fields:    profile.extra_fields     ?? {},
    });
  }, [profile]);

  const fieldsRaw = getProfileFields(form.trade);
  const fields = Array.isArray(fieldsRaw) ? fieldsRaw : [];
  const exFld  = key => val => setForm(p => ({ ...p, extra_fields: { ...p.extra_fields, [key]: val } }));

  async function save() {
    setSaving(true);
    const payload = { ...form, hourly_rate: parseFloat(form.hourly_rate) || 0 };
    // La photo de profil a ses propres boutons (changer / supprimer) : on ne la renvoie JAMAIS avec le formulaire.
    // Sinon l'enregistrement remettait l'ancienne adresse de photo, copiée dans « form » à l'ouverture de l'écran.
    delete payload.avatar_url;
    if (typeof payload.iban === "string") payload.iban = payload.iban.replace(/\s+/g, "").toUpperCase();
    if (typeof payload.bic === "string")  payload.bic  = payload.bic.replace(/\s+/g, "").toUpperCase();
    for (const k of BANK_KEYS) {
      // valeur encore chiffrée côté serveur : on ne la renvoie pas
      if (String(profile?.[k] ?? "").startsWith("enc:v1:")) { delete payload[k]; continue; }
      // champ jamais renseigné et laissé vide : rien à écrire
      if (payload[k] === "" && !profile?.[k]) delete payload[k];
    }
    const { data, error } = await updateProfile(profile.clerk_id, payload);
    setSaving(false);
    if (error) { Alert.alert(t("settings.alerts.saveFailed")); return; }
    setProfile(data);
    Alert.alert(t("settings.alerts.saved"));
  }

  const fld = k => v => setForm(p => ({...p, [k]: v}));
  const tog = k => v => setForm(p => ({...p, [k]: v}));

  // Libellé traduit si la clé existe, sinon texte de secours selon la langue
  const L = (key, fr, en) => { const v = t(key); return typeof v === "string" && v !== key ? v : (lang === "fr" ? fr : en); };

  // ── Photo de profil ──
  async function changePhoto() {
    if (avatarBusy || !profile) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        L("settings.photoPermissionTitle", "Accès aux photos refusé", "Photo access denied"),
        L("settings.photoPermissionBody", "Autorisez l'accès à vos photos dans les réglages de votre téléphone pour choisir une photo de profil.", "Allow access to your photos in your phone settings to choose a profile picture.")
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;

    setAvatarBusy(true);
    const { data: url, error } = await uploadAvatar(profile.id, result.assets[0].uri);
    if (error || !url) {
      setAvatarBusy(false);
      const tooBig = error?.message === "image_too_large";
      Alert.alert(tooBig
        ? L("settings.photoTooLarge", "Photo trop lourde (5 Mo maximum)", "Photo too large (5 MB maximum)")
        : L("settings.photoFailed", "Impossible d'envoyer la photo. Réessayez.", "Couldn't upload the photo. Try again."));
      return;
    }
    const { data, error: saveError } = await updateProfile(profile.clerk_id, { avatar_url: url });
    setAvatarBusy(false);
    if (__DEV__) console.log("[avatar] adresse envoyée :", url, "| adresse relue en base :", data?.avatar_url, "| erreur :", saveError?.message ?? null);
    if (saveError) { Alert.alert(L("settings.photoFailed", "Impossible d'envoyer la photo. Réessayez.", "Couldn't upload the photo. Try again.")); return; }
    setProfile(data);
    setAvatarOverride(profile.id, data?.avatar_url ?? url);
  }

  async function removePhoto() {
    if (avatarBusy || !profile) return;
    setAvatarBusy(true);
    const { data, error } = await updateProfile(profile.clerk_id, { avatar_url: "" });
    setAvatarBusy(false);
    if (error) { Alert.alert(L("settings.saveFailedShort", "Échec de l'enregistrement", "Couldn't save")); return; }
    setProfile(data);
    setAvatarOverride(profile.id, "");
  }

  const TERM_LABELS = {
    immediate: L("settings.termsImmediate", "Payable à réception", "Due on receipt"),
    "7":  L("settings.terms7",  "7 jours",  "7 days"),
    "14": L("settings.terms14", "14 jours", "14 days"),
    "30": L("settings.terms30", "30 jours", "30 days"),
  };
  const TERMS = TERMS_KEYS.map((k) => TERM_LABELS[k]);
  const termsKey = normalizeTerms(form.payment_terms);

  const tabs = [
    ["account",  t("settings.tabs.account")],
    ["payment",  t("settings.tabs.payment")],
    ["notifs",   t("settings.tabs.notifs")],
    ["privacy",  t("settings.tabs.privacy") || "Confidentialité"],
    ["language", t("settings.tabs.language")],
  ];

  const NOTIF_ROWS = [
    ["notif_email_booking",    t("settings.notifs.emailBooking"),    t("settings.notifs.viaResend")],
    ["notif_weekly_digest",    t("settings.notifs.weeklyDigest"),    t("settings.notifs.viaResend")],
    ["notif_overdue_reminder", t("settings.notifs.overdueReminder"), t("settings.notifs.viaResend")],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {/* Header */}
      <View style={{ backgroundColor: T.surface, paddingTop: insets.top + 8, paddingBottom: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: T.border }}>
        <View style={[SS.spaceBetween, { marginBottom: 14 }]}>
          <Text style={{ fontSize: 22, fontWeight: "900", color: T.text, letterSpacing: -0.5 }}>{t("settings.title")}</Text>
          {profile && <Avatar name={profile.name} size={36} src={profile.avatar_url}/>}
        </View>
        {/* Tab bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={SS.row}>
            {tabs.map(([id, label]) => (
              <TouchableOpacity key={id} onPress={() => setTab(id)}
                style={{ paddingHorizontal: 16, paddingVertical: 7, borderRadius: T.r.full, marginRight: 8, backgroundColor: tab === id ? T.brand : T.surface2 }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: tab === id ? "#fff" : T.muted }}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}>

        {/* ── ACCOUNT ── */}
        {tab === "account" && (
          <Card>
            {profile && (
              <View style={[SS.row, { gap: 14, marginBottom: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: T.border }]}>
                <Avatar name={form.name || "?"} size={64} src={profile.avatar_url}/>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700", fontSize: 16 }}>{form.name || t("settings.account.yourName")}</Text>
                  <View style={{ flexDirection: "row", marginTop: 4 }}>
                    <View style={{ backgroundColor: getVerticalForProfession(form.trade).color.bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 12, fontWeight: "600", color: getVerticalForProfession(form.trade).color.text }}>
                        {form.trade || t("settings.account.notSet")}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", gap: 16, marginTop: 8 }}>
                    <TouchableOpacity onPress={changePhoto} disabled={avatarBusy}>
                      <Text style={{ color: T.brand, fontWeight: "600", fontSize: 13, opacity: avatarBusy ? 0.5 : 1 }}>
                        {avatarBusy ? L("settings.photoUploading", "Envoi en cours…", "Uploading…") : L("settings.changePhoto", "Changer la photo", "Change photo")}
                      </Text>
                    </TouchableOpacity>
                    {!!profile.avatar_url && !avatarBusy && (
                      <TouchableOpacity onPress={removePhoto}>
                        <Text style={{ color: T.muted, fontWeight: "600", fontSize: 13 }}>{L("settings.removePhoto", "Supprimer", "Remove")}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            )}
            <Field label={t("settings.account.fullName")}><Input value={form.name ?? ""} onChangeText={fld("name")} autoCapitalize="words"/></Field>
            <Field label={t("settings.account.profession")}><SelectPicker value={form.trade ?? ""} options={PROFESSION_GROUPS} onChange={fld("trade")}/></Field>
            <Field label={t("settings.account.email")}><Input value={form.email ?? ""} onChangeText={fld("email")} keyboardType="email-address" autoCapitalize="none"/></Field>
            <Field label={t("settings.account.phone")}><Input value={form.phone ?? ""} onChangeText={fld("phone")} keyboardType="phone-pad"/></Field>
            <Field label={t("settings.account.bio")}><Input value={form.bio ?? ""} onChangeText={fld("bio")} multiline numberOfLines={3} placeholder={t("settings.account.bioPlaceholder")}/></Field>
            <Field label={t("settings.account.hourlyRate")}><Input value={form.hourly_rate ?? ""} onChangeText={fld("hourly_rate")} keyboardType="decimal-pad"/></Field>
            <Field label={t("settings.account.bookingSlug")}><Input value={form.booking_slug ?? ""} onChangeText={fld("booking_slug")} autoCapitalize="none" placeholder={t("settings.account.bookingSlugPlaceholder")}/></Field>

            {fields.length > 0 && (
              <>
                <Divider/>
                <Text style={{ fontSize: 15, fontWeight: "700", marginBottom: 4 }}>
                  {getVerticalForProfession(form.trade).label} {t("settings.account.detailsSuffix")}
                </Text>
                <Text style={{ fontSize: 12, color: T.muted, marginBottom: 16 }}>
                  {t("settings.account.extraFieldsHint")}
                </Text>
                {fields.map(field => (
                  <VerticalField key={field.key} field={field} value={form.extra_fields[field.key]} onChange={exFld(field.key)} t={t} />
                ))}
                <Divider/>
              </>
            )}

            <Btn onPress={save} disabled={saving} style={{ marginTop: 8 }}>{saving ? t("settings.account.saving") : t("settings.account.save")}</Btn>
          </Card>
        )}

        {/* ── PAYMENT ── */}
        {tab === "payment" && (
          <Card>
            <Text style={{ fontSize: 15, fontWeight: "700", marginBottom: 16 }}>{t("settings.payment.bankDetails")}</Text>
            <Field label={L("settings.payment.holder", "Titulaire du compte", "Account holder")}><Input value={form.bank_account_holder ?? ""} onChangeText={fld("bank_account_holder")} placeholder={L("settings.payment.holderPlaceholder", "Nom du titulaire", "Name on the account")}/></Field>
            <Field label="IBAN"><Input value={form.iban ?? ""} onChangeText={fld("iban")} autoCapitalize="characters" autoCorrect={false} placeholder="FR76 1234 5678 9012 3456 7890 123"/></Field>
            <Field label="BIC"><Input value={form.bic ?? ""} onChangeText={fld("bic")} autoCapitalize="characters" autoCorrect={false} placeholder="BNPAFRPP"/></Field>
            <Field label={t("settings.payment.bankName")}><Input value={form.bank_name ?? ""} onChangeText={fld("bank_name")} placeholder={t("settings.payment.bankNamePlaceholder")}/></Field>
            <View style={[SS.row, { gap: 12 }]}>
              <View style={{ flex: 1 }}><Field label={t("settings.payment.sortCode")}><Input value={form.sort_code ?? ""} onChangeText={fld("sort_code")} placeholder={t("settings.payment.sortCodePlaceholder")}/></Field></View>
              <View style={{ flex: 1 }}><Field label={t("settings.payment.accountNumber")}><Input value={form.account_number ?? ""} onChangeText={fld("account_number")} placeholder={t("settings.payment.accountNumberPlaceholder")} keyboardType="number-pad"/></Field></View>
            </View>
            <Divider/>
            <Text style={{ fontSize: 15, fontWeight: "700", marginBottom: 12 }}>{t("settings.payment.invoiceDefaults")}</Text>
            <Field label={t("settings.payment.paymentTerms")}><SelectPicker value={TERM_LABELS[termsKey] ?? termsKey} options={TERMS} onChange={(label) => setForm(p => ({ ...p, payment_terms: TERMS_KEYS[TERMS.indexOf(label)] ?? p.payment_terms }))}/></Field>
            <Field label={t("settings.payment.invoiceNotes")}><Input value={form.invoice_notes ?? ""} onChangeText={fld("invoice_notes")} multiline numberOfLines={2} placeholder={t("settings.payment.invoiceNotesPlaceholder")}/></Field>
            <Btn onPress={save} disabled={saving} style={{ marginTop: 8 }}>{saving ? t("settings.account.saving") : t("settings.payment.save")}</Btn>
          </Card>
        )}

        {/* ── NOTIFICATIONS ── */}
        {tab === "notifs" && (
          <Card>
            <Text style={{ fontSize: 15, fontWeight: "700", marginBottom: 16 }}>{t("settings.notifs.title")}</Text>
            {NOTIF_ROWS.map(([key, label, sub]) => (
              <View key={key} style={[SS.spaceBetween, { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: T.border }]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: "500" }}>{label}</Text>
                  <Text style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{sub}</Text>
                </View>
                <Switch value={!!form[key]} onValueChange={tog(key)} trackColor={{ false: T.surface3, true: T.brand }} thumbColor="#fff"/>
              </View>
            ))}
            <Btn onPress={save} disabled={saving} style={{ marginTop: 16 }}>{saving ? t("settings.account.saving") : t("settings.notifs.save")}</Btn>
          </Card>
        )}

        {tab === "privacy" && (
          <View style={{ gap: 24 }}>
            <SecuritySettings />
            <View>
              <Text style={{ fontSize:15, fontWeight:"700", marginBottom:6 }}>Tes données personnelles</Text>
              <Text style={{ fontSize:13, color:T.muted, marginBottom:16 }}>
                Exporte une copie de tes données, ou supprime définitivement ton compte.
              </Text>
              <PrivacyControls />
            </View>
          </View>
        )}

        {/* ── LANGUAGE ── */}
        {tab === "language" && (
          <View>
            <Text style={{ fontSize:15, fontWeight:"700", marginBottom:6 }}>{t("settings.language.title")}</Text>
            <Text style={{ fontSize:13, color:T.muted, marginBottom:16 }}>
              {t("settings.language.subtitle")}
            </Text>
            {(Array.isArray(languages) ? languages : []).map(l => (
              <TouchableOpacity key={l.code} onPress={() => setLanguage(l.code)}
                style={{
                  flexDirection:"row", alignItems:"center", justifyContent:"space-between",
                  padding:18, borderRadius:T.r.lg, marginBottom:10,
                  borderWidth:2, borderColor:lang===l.code?T.brand:T.border,
                  backgroundColor:lang===l.code?T.brandLight:T.surface,
                }}>
                <View>
                  <Text style={{ fontSize:16, fontWeight:"700", color:lang===l.code?T.brand:T.text }}>{l.nativeLabel}</Text>
                  <Text style={{ fontSize:13, color:T.muted, marginTop:2 }}>{l.label}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Btn
          variant="danger"
          onPress={() => Alert.alert(
            t("settings.plan.signOutConfirmTitle"),
            t("settings.plan.signOutConfirmMsg"),
            [
              { text: t("settings.plan.cancel"), style: "cancel" },
              { text: t("settings.plan.signOut"), style: "destructive", onPress: signOut },
            ]
          )}
          style={{ marginTop: 24 }}
        >
          {t("settings.plan.signOut")}
        </Btn>
      </ScrollView>
    </View>
  );
}

/* ── VerticalField ───────────────────────────────────── */
function VerticalField({ field, value, onChange, t }) {
  if (field.type === "boolean") {
    return (
      <View style={[SS.spaceBetween, { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.border }]}>
        <View style={{ flex: 1, marginRight: 12 }}>
          <Text style={{ fontSize: 14, fontWeight: "500" }}>{field.label}</Text>
          {field.helpText && <Text style={{ fontSize: 12, color: T.muted, marginTop: 2 }}>{field.helpText}</Text>}
        </View>
        <Switch value={!!value} onValueChange={onChange} trackColor={{ false: T.surface3, true: T.brand }} thumbColor="#fff"/>
      </View>
    );
  }

  if (field.type === "list") {
    const items = Array.isArray(value) ? value : [];
    const addItem    = () => onChange([...items, {}]);
    const removeItem = idx => onChange(items.filter((_, i) => i !== idx));
    const updateItem = (idx, key, val) => onChange(items.map((it, i) => i === idx ? { ...it, [key]: val } : it));

    return (
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 13, fontWeight: "500", color: T.muted, marginBottom: 8 }}>{field.label}</Text>
        {items.map((item, idx) => (
          <View key={idx} style={{ backgroundColor: T.surface2, borderRadius: T.r.md, padding: 10, marginBottom: 8 }}>
            {field.itemFields.map(itf => (
              <Input key={itf.key} value={item[itf.key] ?? ""} placeholder={itf.placeholder}
                onChangeText={v => updateItem(idx, itf.key, v)} style={{ marginBottom: 6 }}/>
            ))}
            <TouchableOpacity onPress={() => removeItem(idx)} style={{ alignSelf: "flex-end" }}>
              <Text style={{ color: T.red, fontSize: 13, fontWeight: "600" }}>{t("settings.vertical.remove")}</Text>
            </TouchableOpacity>
          </View>
        ))}
        <Btn variant="ghost" size="sm" onPress={addItem}>
          {t("settings.vertical.addItem", { item: field.label.toLowerCase().replace(/s$/, "") })}
        </Btn>
      </View>
    );
  }

  // default: text
  return (
    <Field label={field.label}>
      <Input value={value ?? ""} placeholder={field.placeholder} onChangeText={onChange}/>
    </Field>
  );
}