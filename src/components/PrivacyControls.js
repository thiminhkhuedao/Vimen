// src/components/PrivacyControls.js

import { useState } from "react";
import { View, Text, Alert, StyleSheet } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useAuth } from "@clerk/clerk-expo";
import { useRouter } from "expo-router";
import { Btn, Card } from "./UI";
import { T } from "../styles/tokens";
import { useTranslation } from "../hooks/i18n/index.js";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;

export default function PrivacyControls() {
  const { getToken, signOut } = useAuth();
  const router = useRouter();
  const { lang } = useTranslation();
  const L = (fr, en) => (lang === "fr" ? fr : en);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function callFunction(name) {
    const token = await getToken();
    if (!token) throw new Error(L("Session expirée, reconnecte-toi.", "Session expired, please sign in again."));

    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      throw new Error(data.error || `${L("Erreur serveur", "Server error")} (${res.status})`);
    }
    return data;
  }

  async function handleExport() {
    setExporting(true);
    try {
      const data = await callFunction("export-data");
      const fileUri = `${FileSystem.documentDirectory}Vimen-export-${Date.now()}.json`;
      await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(data, null, 2));

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: L("Exporter mes données", "Export my data"),
        });
      } else {
        Alert.alert(L("Export prêt", "Export ready"), `${L("Fichier enregistré", "File saved")} : ${fileUri}`);
      }
    } catch (err) {
      Alert.alert(L("Échec de l'export", "Export failed"), err.message || L("Une erreur est survenue.", "Something went wrong."));
    }
    setExporting(false);
  }

  function confirmDelete() {
    Alert.alert(
      L("Supprimer ton compte ?", "Delete your account?"),
      L("Cette action est irréversible. Toutes tes données (factures, clients, historique) seront définitivement supprimées.",
        "This cannot be undone. All your data (invoices, clients, history) will be permanently deleted."),
      [
        { text: L("Annuler", "Cancel"), style: "cancel" },
        { text: L("Supprimer définitivement", "Delete permanently"), style: "destructive", onPress: handleDelete },
      ]
    );
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await callFunction("delete-account");
      await signOut();
      router.replace("/(auth)/sign-in");
    } catch (err) {
      Alert.alert(L("Échec de la suppression", "Deletion failed"), err.message || L("Une erreur est survenue.", "Something went wrong."));
      setDeleting(false);
    }
  }

  return (
    <Card>
      <View style={styles.row}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>{L("Exporter mes données", "Export my data")}</Text>
          <Text style={styles.subtitle}>{L("Télécharge une copie complète de tes données au format JSON.", "Download a full copy of your data as a JSON file.")}</Text>
        </View>
      </View>
      <Btn onPress={handleExport} disabled={exporting} variant="ghost" style={{ marginTop: 10 }}>
        {exporting ? L("Export en cours…", "Exporting…") : L("Exporter mes données", "Export my data")}
      </Btn>

      <View style={[styles.row, { marginTop: 24 }]}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>{L("Supprimer mon compte", "Delete my account")}</Text>
          <Text style={styles.subtitle}>{L("Supprime définitivement ton compte et toutes tes données associées.", "Permanently delete your account and all associated data.")}</Text>
        </View>
      </View>
      <Btn onPress={confirmDelete} disabled={deleting} variant="danger" style={{ marginTop: 10 }}>
        {deleting ? L("Suppression…", "Deleting…") : L("Supprimer mon compte", "Delete my account")}
      </Btn>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  textBlock: { flex: 1 },
  title: { fontSize: 15, fontWeight: "700", color: T.text },
  subtitle: { fontSize: 13, color: T.muted, marginTop: 4, lineHeight: 18 },
});