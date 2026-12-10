// app/(screens)/privacy-policy.js
//
// Texte IDENTIQUE à src/pages/PrivacyPolicyPage.jsx (site) : il est extrait de la même source, et les informations légales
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
    title: "Politique de confidentialité",
    updated: `Dernière mise à jour : ${L.fr.updated}`,
    intro: `Cette politique s'applique à l'application web Vimen et à l'application mobile Vimen (iOS/Android), ci-après « le Service ». Elle décrit quelles données nous collectons, pourquoi, avec qui elles sont partagées, et quels droits vous avez sur elles.

Le responsable de traitement est ${L.fr.editorFull}. Pour toute question, contactez-nous à ${L.fr.privacyEmail}.`,
    sections: [
      {
        h: "1. À qui s'applique cette politique",
        b: `Vimen s'adresse à deux catégories de personnes : les professionnels (« Pro ») qui créent un compte pour gérer clients, rendez-vous, devis et factures ; et les clients des Pros (« Clients finaux ») qui interagissent via une page publique (réservation, devis, avis), souvent sans jamais créer de compte.`,
      },
      {
        h: "2. Données que nous collectons",
        b: `Compte (via Clerk) : nom, email, mot de passe (jamais stocké par nous, géré par Clerk), infos Google si connexion Google.

Profil professionnel : nom, métier, bio, tarif horaire, email et téléphone pro, photo, coordonnées bancaires (IBAN, BIC, titulaire, banque) pour recevoir vos paiements par virement, identifiants Stripe (uniquement si vous connectez un compte, fonctionnalité à venir), préférences de notification, devise, lien de réservation, jeton de notification push.

Données de vos clients : nom, email, téléphone, adresse, notes que vous saisissez vous-même — vous êtes responsable de traitement pour ces données.

Réservations et devis publics : nom, email, téléphone, date/créneau, signature électronique du Client final.

Avis publics, données marketplace, formulaire de contact et parrainage.

Données techniques : adresse IP (limitation de requêtes), navigation standard.`,
      },
      {
        h: "3. Pourquoi nous traitons ces données",
        b: `Exécution du contrat (gérer votre compte, traiter les paiements, permettre les réservations), intérêt légitime (sécurité, prévention des abus, réponse à vos messages), consentement (notifications push), obligation légale (comptabilité).`,
      },
      {
        h: "4. Avec qui nous partageons ces données",
        b: `Clerk (authentification), Supabase (hébergement de la base de données), Vercel (hébergement du site), Stripe (paiement en ligne par carte, fonctionnalité à venir), Resend (envoi d'emails), Cloudflare (protection anti-robots des formulaires), Google (connexion, si utilisée). Nous ne vendons aucune donnée.

Certains de ces prestataires sont basés aux États-Unis ; ces transferts sont encadrés par ${L.fr.transfers}.`,
      },
      {
        h: "5. Connexion avec Google et données Google",
        b: `Vous pouvez créer un compte ou vous connecter avec votre compte Google, via notre prestataire d'authentification Clerk. Dans ce cas, Vimen reçoit de Google uniquement les informations de base de votre profil : votre nom, votre adresse e-mail et votre photo de profil (autorisations « openid », « email » et « profile »). Vimen n'accède ni à votre Gmail, ni à vos contacts, ni à votre agenda, ni à vos fichiers Google Drive, ni à aucune autre donnée de votre compte Google.

Utilisation : Vimen utilise votre nom et votre adresse e-mail pour créer et sécuriser votre compte, vous identifier à chaque connexion et pré-remplir votre profil. La photo de votre compte Google est reçue par notre prestataire d'authentification mais n'est pas utilisée par Vimen. Ces informations ne sont ni vendues, ni utilisées à des fins publicitaires, ni partagées avec d'autres tiers que nos prestataires techniques listés à l'article 4, et ne servent ni à entraîner des modèles d'intelligence artificielle, ni à générer ou analyser des images.

Conformité : l'utilisation et le transfert par Vimen des informations reçues des API Google respectent la politique de données utilisateur des services API de Google (Google API Services User Data Policy), y compris les exigences d'utilisation limitée (Limited Use).

Contrôle : vous pouvez retirer l'accès de Vimen à tout moment depuis les paramètres de votre compte Google (myaccount.google.com/permissions), et supprimer votre compte Vimen ainsi que les données associées depuis Paramètres → Confidentialité & Sécurité, ou en écrivant à ${L.fr.privacyEmail}.`,
      },
      {
        h: "6. Durée de conservation",
        b: `Données de compte : conservées tant que le compte est actif. Données de facturation : conservées 10 ans conformément aux obligations comptables et fiscales françaises. Le reste : le temps nécessaire à la finalité concernée.`,
      },
      {
        h: "7. Sécurité",
        b: `Chiffrement en transit (HTTPS), contrôle d'accès strict en base (chaque Pro n'accède qu'à ses propres données), limitation du nombre de requêtes, mots de passe jamais stockés par nos soins.`,
      },
      {
        h: "8. Vos droits",
        b: `Accès, rectification, effacement, portabilité, opposition, retrait du consentement. Vous pouvez utiliser les boutons « Exporter mes données » et « Supprimer mon compte » dans Paramètres → Confidentialité & Sécurité, ou contacter ${L.fr.privacyEmail}. Vous pouvez aussi saisir la CNIL (www.cnil.fr).`,
      },
      {
        h: "9. Cookies",
        b: `Le Service utilise uniquement des cookies et stockages locaux strictement nécessaires à son fonctionnement (session d'authentification, protection anti-robots, mémorisation de la langue choisie). Aucun cookie publicitaire n'est utilisé.`,
      },
      {
        h: "10. Application mobile",
        b: `L'app demande l'autorisation d'envoyer des notifications push. Elle peut aussi demander l'accès à l'appareil photo et à votre photothèque, uniquement si vous choisissez d'ajouter une photo (par exemple votre photo de profil ou l'image d'un service). Vous pouvez refuser ou modifier ces autorisations à tout moment dans les réglages de votre appareil ; les fonctions concernées restent facultatives.`,
      },
      {
        h: "11. Mineurs",
        b: `Le Service n'est pas destiné aux personnes de moins de 16 ans.`,
      },
      {
        h: "12. Modifications",
        b: `Nous pouvons mettre à jour cette politique. En cas de changement substantiel, nous vous en informerons avant son entrée en vigueur.`,
      },
      {
        h: "13. Contact",
        b: `${L.fr.editorFull} — ${L.fr.privacyEmail}`,
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    updated: `Last updated: ${L.en.updated}`,
    intro: `This policy applies to the Vimen web app and the Vimen mobile app (iOS/Android), referred to as "the Service." It describes what data we collect, why, who we share it with, and what rights you have over it.

The data controller is ${L.en.editorFull}. For any question, contact us at ${L.en.privacyEmail}.`,
    sections: [
      {
        h: "1. Who this policy applies to",
        b: `Vimen serves two categories of people: Professionals ("Pro") who create an account to manage clients, appointments, quotes and invoices; and the Pro's End Clients, who interact via a public page (booking, quote, reviews), often without ever creating an account.`,
      },
      {
        h: "2. Data we collect",
        b: `Account (via Clerk): name, email, password (never stored by us, managed by Clerk), Google info if signing in with Google.

Professional profile: name, trade, bio, hourly rate, professional email and phone, photo, bank details (IBAN, BIC, account holder, bank name) to receive your payments by bank transfer, Stripe identifiers (only if you connect an account, upcoming feature), notification preferences, currency, booking link, push notification token.

Your clients' data: name, email, phone, address, notes you enter yourself — you are the data controller for this data.

Public bookings and quotes: name, email, phone, date/time, End Client's electronic signature.

Public reviews, marketplace data, contact form and referrals.

Technical data: IP address (rate limiting), standard browsing data.`,
      },
      {
        h: "3. Why we process this data",
        b: `Contract performance (managing your account, processing payments, enabling bookings), legitimate interest (security, abuse prevention, replying to your messages), consent (push notifications), legal obligation (accounting).`,
      },
      {
        h: "4. Who we share this data with",
        b: `Clerk (authentication), Supabase (database hosting), Vercel (website hosting), Stripe (online card payments, upcoming feature), Resend (email delivery), Cloudflare (bot protection on forms), Google (sign-in, if used). We do not sell any data.

Some of these providers are based in the United States; these transfers are governed by ${L.en.transfers}.`,
      },
      {
        h: "5. Sign in with Google and Google user data",
        b: `You can create an account or sign in with your Google account, through our authentication provider Clerk. In that case, Vimen receives from Google only the basic information of your profile: your name, your email address and your profile picture (the "openid", "email" and "profile" scopes). Vimen does not access your Gmail, contacts, calendar, Google Drive files, or any other data of your Google account.

Use: Vimen uses your name and email address to create and secure your account, identify you at each sign-in and pre-fill your profile. The picture of your Google account is received by our authentication provider but is not used by Vimen. This information is not sold, not used for advertising, not shared with third parties other than the technical providers listed in section 4, and is not used to train artificial intelligence models or to generate or analyse images.

Compliance: Vimen's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.

Control: you can remove Vimen's access at any time from your Google account settings (myaccount.google.com/permissions), and delete your Vimen account and associated data from Settings → Privacy & Security, or by writing to ${L.en.privacyEmail}.`,
      },
      {
        h: "6. Data retention",
        b: `Account data: kept as long as the account is active. Billing data: kept for 10 years in accordance with French accounting and tax obligations. Everything else: for as long as necessary for its purpose.`,
      },
      {
        h: "7. Security",
        b: `Encryption in transit (HTTPS), strict database access control (each Pro only accesses their own data), rate limiting, passwords never stored by us.`,
      },
      {
        h: "8. Your rights",
        b: `Access, rectification, erasure, portability, objection, withdrawal of consent. Use the "Export my data" and "Delete my account" buttons in Settings → Privacy & Security, or contact ${L.en.privacyEmail}. You may also file a complaint with your local data protection authority (in France, the CNIL — www.cnil.fr).`,
      },
      {
        h: "9. Cookies",
        b: `The Service only uses cookies and local storage that are strictly necessary for its operation (authentication session, bot protection, remembering your chosen language). No advertising cookies are used.`,
      },
      {
        h: "10. Mobile app",
        b: `The app requests permission to send push notifications. It may also ask for access to your camera and photo library, only if you choose to add a photo (for example your profile picture or a service image). You can refuse or change these permissions at any time in your device settings; the related features are optional.`,
      },
      {
        h: "11. Children",
        b: `The Service is not intended for individuals under 16 years of age.`,
      },
      {
        h: "12. Changes",
        b: `We may update this policy. In the event of a material change, we will notify you before it takes effect.`,
      },
      {
        h: "13. Contact",
        b: `${L.en.editorFull} — ${L.en.privacyEmail}`,
      },
    ],
  },
};

export default function PrivacyPolicyScreen() {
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