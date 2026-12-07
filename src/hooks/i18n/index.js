// src/hooks/i18n/index.js 

import { Platform, NativeModules } from "react-native";
import en from "./en.js";
import fr from "./fr.js";

const TRANSLATIONS = { en, fr };
const SUPPORTED    = ["en", "fr"];
const FALLBACK     = "en";
const STORAGE_KEY  = "Vimen_language";

let _current = FALLBACK;

// Web gets a working storage adapter automatically. 
let _storage = (typeof localStorage !== "undefined")
  ? { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) }
  : null;


function deviceLocale() {
  try {
    const settings = NativeModules.SettingsManager?.settings;
    const native = Platform.OS === "ios"
      ? (settings?.AppleLanguages?.[0] || settings?.AppleLocale)
      : NativeModules.I18nManager?.localeIdentifier;
    if (native) return String(native).replace("_", "-");
  } catch { /* on retombe sur Intl */ }
  try { return Intl.DateTimeFormat().resolvedOptions().locale || null; } catch { return null; }
}

function detectLanguage() {
  try {
    if (typeof localStorage !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && SUPPORTED.includes(stored)) return stored;
    }
    const locale = (
      (typeof navigator !== "undefined" && (navigator.language || navigator.languages?.[0])) ||
      deviceLocale() ||
      FALLBACK
    );
    const lang = locale.split("-")[0].toLowerCase();
    return SUPPORTED.includes(lang) ? lang : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

_current = detectLanguage();

// ── Core API ──────────────────────────────────────────

/** Get current language code ("en" | "fr") */
export function getLanguage() {
  return _current;
}

/** Switch language — persists via whatever storage adapter is active. */
export function setLanguage(lang) {
  if (!SUPPORTED.includes(lang)) {
    console.warn(`[i18n] Unsupported language: ${lang}. Supported: ${SUPPORTED.join(", ")}`);
    return;
  }
  _current = lang;
  try {
    const result = _storage?.setItem(STORAGE_KEY, lang);
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch { /* SSR or storage blocked */ }
}


export function configureStorage(adapter) {
  _storage = adapter;
  return loadPersistedLanguage();
}

async function loadPersistedLanguage() {
  if (!_storage) return;
  try {
    const stored = await _storage.getItem(STORAGE_KEY);
    if (stored && SUPPORTED.includes(stored) && stored !== _current) {
      _current = stored;
      _notifyListeners();
    }
  } catch { /* storage unavailable/blocked — keep the OS-locale guess */ }
}

/** All supported language codes */
export const LANGUAGES = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "fr", label: "French",  nativeLabel: "Français" },
];

// ── Translation lookup ────────────────────────────────

/**
 * Translate a dot-notation key with optional interpolation.
 *
 * @param {string} key     
 * @param {object} [vars]  
 * @returns {string}       
 *
 */
export function t(key, vars) {
  const result = lookup(_current, key) ?? lookup(FALLBACK, key) ?? key;
  return interpolate(result, vars);
}

/**
 * Pluralization helper.
 *
 * @param {string} baseKey
 * @param {number} count
 * @param {object} [vars]  
 */
export function tc(baseKey, count, vars) {
  const suffix = count === 1 ? "_one" : "_other";
  return t(`${baseKey}${suffix}`, { count, ...vars });
}

function lookup(lang, key) {
  const dict = TRANSLATIONS[lang];
  if (!dict) return undefined;
  return key.split(".").reduce((obj, k) => (obj && typeof obj === "object" ? obj[k] : undefined), dict);
}

function interpolate(str, vars) {
  if (!vars || typeof str !== "string") return str;
  return str.replace(/\{\{(\w+)\}\}|\{(\w+)\}/g, (match, k1, k2) => {
    const k = k1 ?? k2;
    return vars[k] !== undefined ? String(vars[k]) : match;
  });
}

// ── React hook (web — Vite) ───────────────────────────

import { useState, useEffect, useCallback } from "react";

let _listeners = new Set();

function _notifyListeners() {
  _listeners.forEach(fn => fn(_current));
}

const _originalSetLanguage = setLanguage;
// Wrap setLanguage to notify React listeners
export function useTranslation() {
  const [lang, setLang] = useState(_current);

  useEffect(() => {
    const handler = (newLang) => setLang(newLang);
    _listeners.add(handler);
    return () => _listeners.delete(handler);
  }, []);

  const changeLanguage = useCallback((newLang) => {
    _originalSetLanguage(newLang);
    _notifyListeners();
  }, []);

  // Return t/tc scoped to current lang (reactive)
  const tl = useCallback((key, vars) => {
    const result = lookup(lang, key) ?? lookup(FALLBACK, key) ?? key;
    return interpolate(result, vars);
  }, [lang]);

  const tcl = useCallback((baseKey, count, vars) => {
    const suffix = count === 1 ? "_one" : "_other";
    const result = lookup(lang, `${baseKey}${suffix}`) ?? lookup(FALLBACK, `${baseKey}${suffix}`) ?? baseKey;
    return interpolate(result, { count, ...vars });
  }, [lang]);

  return { t: tl, tc: tcl, lang, setLanguage: changeLanguage, languages: LANGUAGES };
}