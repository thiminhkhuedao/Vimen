// src/components/LanguageSwitch.js


import { View, Text, TouchableOpacity } from "react-native";
import { useTranslation } from "../hooks/i18n/index.js";
import { T } from "../styles/tokens";

const FALLBACK = [{ code: "fr", nativeLabel: "Français" }, { code: "en", nativeLabel: "English" }];

export default function LanguageSwitch({ style }) {
  const { lang, setLanguage, languages } = useTranslation();
  const list = Array.isArray(languages) && languages.length ? languages : FALLBACK;

  return (
    <View
      style={[{
        flexDirection: "row", padding: 2, borderRadius: 999,
        borderWidth: 1, borderColor: T.border, backgroundColor: T.surface,
      }, style]}
    >
      {list.map((l) => {
        const active = lang === l.code;
        return (
          <TouchableOpacity
            key={l.code}
            onPress={() => setLanguage(l.code)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={l.nativeLabel || l.code}
            accessibilityState={{ selected: active }}
            style={{
              paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999,
              backgroundColor: active ? T.brand : "transparent",
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#fff" : T.muted }}>
              {String(l.code).toUpperCase()}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}