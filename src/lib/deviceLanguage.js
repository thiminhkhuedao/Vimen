// src/lib/deviceLanguage.js

import { Platform, NativeModules } from "react-native";

export function getDeviceLanguage() {
  try {
    const settings = NativeModules.SettingsManager?.settings;
    const locale = Platform.OS === "ios"
      ? (settings?.AppleLocale || settings?.AppleLanguages?.[0])
      : NativeModules.I18nManager?.localeIdentifier;
    return String(locale || "").toLowerCase().startsWith("fr") ? "fr" : "en";
  } catch {
    return "en";
  }
}