// app/(screens)/mentions-legales.js
//
// Texte IDENTIQUE à src/pages/MentionsLegalesPage.jsx (site) : il est extrait de la même source, et les informations légales
// (éditeur, adresse, e-mail, date...) viennent de src/lib/legal.js. Quand tu modifies legal.js, fais la
// même modification dans la copie du projet web (les deux fichiers doivent rester identiques).

import { ScrollView, View, Text, TouchableOpacity } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "../../src/hooks/i18n/index.js";
import { T } from "../../src/styles/tokens";
import { L } from "../../src/lib/legal.js";

const CONTENT = {
  fr: {
    title: "Mentions Légales",
    updated: `Dernière mise à jour : ${L.fr.updated}`,
    intro: `Les présentes mentions légales s'appliquent au site et à l'application Vimen (« le Service »), accessible à l'adresse vimen.app.`,
    sections: [
      {
        h: "1. Éditeur du site",
        b: `Le Service est édité par ${L.fr.editorLine}.

Adresse : ${L.fr.address}
Email : ${L.fr.email}`,
      },
      {
        h: "2. Directrice de la publication",
        b: `${L.fr.publisher}`,
      },
      {
        h: "3. Hébergement",
        b: `Hébergement du site web (frontend) : Vercel Inc. — 340 S Lemon Ave #4133, Walnut, CA 91789, États-Unis — vercel.com

Hébergement de la base de données : Supabase Inc. — 970 Toa Payoh North #07-04, Singapour (infrastructure hébergée sur AWS, région eu-west-1 — Irlande, Union Européenne) — supabase.com`,
      },
      {
        h: "4. Contact",
        b: `Pour toute question relative au site ou à vos données personnelles : ${L.fr.email}`,
      },
      {
        h: "5. Propriété intellectuelle",
        b: `L'ensemble des contenus présents sur le Service (textes, logos, graphismes, structure) est protégé par le droit d'auteur. Toute reproduction, même partielle, est soumise à autorisation préalable.`,
      },
      {
        h: "6. Données personnelles",
        b: `Le traitement de vos données personnelles est décrit en détail dans notre Politique de confidentialité.`,
      },
      {
        h: "7. Cookies",
        b: `L'utilisation de cookies sur ce site est décrite dans notre bandeau de consentement et notre Politique de confidentialité.`,
      },
      {
        h: "8. Litiges",
        b: `En cas de litige, une solution amiable sera recherchée avant toute action judiciaire. À défaut d'accord amiable, les tribunaux français seront seuls compétents, sous réserve des règles impératives de protection des consommateurs.`,
      },
    ],
  },
  en: {
    title: "Legal Notice",
    updated: `Last updated: ${L.en.updated}`,
    intro: `This legal notice applies to the Vimen website and application ("the Service"), accessible at vimen.app.`,
    sections: [
      {
        h: "1. Site publisher",
        b: `The Service is published by ${L.en.editorLine}.

Address: ${L.en.address}
Email: ${L.en.email}`,
      },
      {
        h: "2. Publication director",
        b: `${L.en.publisher}`,
      },
      {
        h: "3. Hosting",
        b: `Website hosting (frontend): Vercel Inc. — 340 S Lemon Ave #4133, Walnut, CA 91789, United States — vercel.com

Database hosting: Supabase Inc. — 970 Toa Payoh North #07-04, Singapore (infrastructure hosted on AWS, eu-west-1 region — Ireland, European Union) — supabase.com`,
      },
      {
        h: "4. Contact",
        b: `For any question regarding the site or your personal data: ${L.en.email}`,
      },
      {
        h: "5. Intellectual property",
        b: `All content on the Service (text, logos, graphics, structure) is protected by copyright. Any reproduction, even partial, requires prior authorization.`,
      },
      {
        h: "6. Personal data",
        b: `The processing of your personal data is described in detail in our Privacy Policy.`,
      },
      {
        h: "7. Cookies",
        b: `The use of cookies on this site is described in our consent banner and our Privacy Policy.`,
      },
      {
        h: "8. Disputes",
        b: `In the event of a dispute, an amicable solution will be sought before any legal action. Failing an amicable agreement, French courts shall have sole jurisdiction, subject to mandatory consumer protection rules.`,
      },
    ],
  },
};

export default function LegalNoticeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { lang } = useTranslation();
  const c = CONTENT[lang] || CONTENT.fr;

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      {/* L'écran dessine son propre en-tête : on masque celui de la navigation, qui affichait le nom du fichier (ex. « terms-of-service »). */}
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ paddingTop: insets.top + 8, paddingBottom: 12, paddingHorizontal: 20, backgroundColor: T.surface, borderBottomWidth: 1, borderBottomColor: T.border, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ fontSize: 22, color: T.text }}>←</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 17, fontWeight: "800", flex: 1, color: T.text }} numberOfLines={2}>{c.title}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        <Text style={{ fontSize: 12, color: T.hint, marginBottom: 20 }}>{c.updated}</Text>
        <Text style={{ fontSize: 14, color: T.muted, lineHeight: 21, marginBottom: 24 }}>{c.intro}</Text>
        {c.sections.map((s) => (
          <View key={s.h} style={{ marginBottom: 22 }}>
            <Text style={{ fontSize: 15, fontWeight: "800", marginBottom: 8, color: T.text }}>{s.h}</Text>
            <Text selectable style={{ fontSize: 13.5, color: T.text, lineHeight: 20 }}>{s.b}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}