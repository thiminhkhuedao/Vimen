// app/(screens)/terms-of-service.js
//
// Texte IDENTIQUE à src/pages/TermsOfServicePage.jsx (site) : il est extrait de la même source, et les informations légales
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
    title: "Conditions Générales d'Utilisation",
    updated: `Dernière mise à jour : ${L.fr.updated}`,
    intro: `Les présentes CGU régissent l'accès et l'utilisation de l'application web et mobile Vimen (« le Service »), éditée par ${L.fr.editorFull}.

En créant un compte ou en utilisant le Service, vous acceptez d'être lié par ces CGU. Si vous n'êtes pas d'accord, n'utilisez pas le Service.`,
    sections: [
      {
        h: "1. Description du Service",
        b: `Vimen est une plateforme permettant aux professionnels indépendants (« Pro ») de gérer leurs clients, rendez-vous, devis, factures et paiements, et de proposer une page de réservation publique à leurs propres clients (« Clients finaux »).`,
      },
      {
        h: "2. Création de compte",
        b: `Vous devez avoir au moins 18 ans et la capacité juridique de contracter. Vous êtes responsable de l'exactitude des informations fournies et de la confidentialité de vos identifiants. Un compte est personnel et ne doit pas être partagé. Nous nous réservons le droit de suspendre ou résilier un compte en cas de violation de ces CGU.`,
      },
      {
        h: "3. Abonnement et facturation",
        b: `Vimen est 100% gratuit : il n'existe aucun abonnement payant, aucun forfait, ni aucune limite sur le nombre de clients, factures, devis ou rendez-vous. Aucune information de carte bancaire n'est requise pour créer un compte ou utiliser le Service.`,
      },
      {
        h: "4. Paiements et versements",
        b: `Actuellement, les paiements de vos clients se font par virement bancaire direct en utilisant l'IBAN que vous affichez sur vos devis et factures — Vimen n'intervient à aucun moment dans ce paiement et ne détient jamais vos fonds. Le paiement en ligne par carte bancaire, via Stripe, notre futur prestataire de paiement, arrivera prochainement ; les présentes CGU seront mises à jour en conséquence à ce moment-là. Vous êtes seul responsable de déclarer et payer les impôts et cotisations applicables à vos revenus.`,
      },
      {
        h: "5. Votre responsabilité concernant les données de vos clients",
        b: `Quand vous enregistrez des informations sur vos propres clients dans Vimen, vous agissez en tant que responsable de traitement au sens du RGPD pour ces données : base légale, information de vos clients, réponse à leurs demandes de droits. Vimen agit comme sous-traitant technique pour l'hébergement, voir notre Politique de confidentialité.`,
      },
      {
        h: "6. Page de réservation publique et devis",
        b: `Vous êtes responsable de l'exactitude des informations affichées sur votre page publique. Les devis signés électroniquement par un Client final constituent un accord entre vous et ce client — Vimen n'est pas partie à cet accord et n'en garantit ni l'exécution ni le contenu.`,
      },
      {
        h: "7. Avis",
        b: `Les avis doivent refléter une expérience réelle — faux avis interdits, y compris sur votre propre profil. Nous pouvons retirer un avis frauduleux, diffamatoire ou contraire à ces CGU. Vous pouvez masquer un avis vous concernant, mais pas en modifier le contenu ni le statut de vérification.`,
      },
      {
        h: "8. Marketplace",
        b: `Les annonces doivent être exactes et légales. Vimen ne garantit pas la conclusion d'une transaction et n'est pas partie aux accords entre utilisateurs. Nous pouvons retirer toute annonce non conforme.`,
      },
      {
        h: "9. Programme de parrainage",
        b: `${L.fr.referral}`,
      },
      {
        h: "10. Utilisation acceptable",
        b: `Interdiction d'utiliser le Service à des fins illégales, de contourner nos mesures de sécurité, d'extraire massivement des données (scraping), de publier du contenu diffamatoire ou portant atteinte à des tiers, ou d'usurper une identité. Toute violation peut entraîner la suspension ou résiliation immédiate du compte.`,
      },
      {
        h: "11. Propriété intellectuelle",
        b: `Le Service, sa marque, son design et son code appartiennent à Vimen. Vous conservez la propriété de votre propre contenu (photos, descriptions, annonces) mais vous nous accordez une licence non-exclusive pour l'afficher dans le cadre du Service.`,
      },
      {
        h: "12. Disponibilité du Service",
        b: `Nous nous efforçons d'assurer une disponibilité continue, sans garantie absolue. Interruptions possibles pour maintenance, mise à jour ou force majeure, avec préavis raisonnable lorsque possible.`,
      },
      {
        h: "13. Limitation de responsabilité",
        b: `Le Service est fourni « en l'état ». Vimen n'est pas responsable des litiges entre un Pro et ses propres Clients finaux. La responsabilité de Vimen, si engagée, est limitée aux seuls dommages directs et prévisibles. Cette limitation ne s'applique pas en cas de faute lourde ou intentionnelle, ni où la loi l'interdit.`,
      },
      {
        h: "14. Résiliation",
        b: `Vous pouvez supprimer votre compte à tout moment depuis Paramètres → Confidentialité & Sécurité. Nous pouvons suspendre ou résilier votre accès en cas de violation de ces CGU ou d'inactivité prolongée (${L.fr.inactivity}), avec notification préalable sauf urgence (fraude, sécurité). Les dispositions sur la propriété intellectuelle, la responsabilité et le droit applicable survivent à la résiliation.`,
      },
      {
        h: "15. Modifications des CGU",
        b: `Nous pouvons modifier ces CGU. En cas de changement substantiel, nous vous en informerons avant leur entrée en vigueur. La poursuite de l'utilisation vaut acceptation des nouvelles CGU.`,
      },
      {
        h: "16. Droit applicable et juridiction",
        b: `Ces CGU sont soumises au droit français. Tout litige relève de la compétence des tribunaux de ${L.fr.court}, sous réserve des règles impératives de protection des consommateurs.`,
      },
      {
        h: "17. Contact",
        b: `${L.fr.editorFull} — ${L.fr.email}`,
      },
    ],
  },
  en: {
    title: "Terms of Service",
    updated: `Last updated: ${L.en.updated}`,
    intro: `These Terms govern access to and use of the Vimen web and mobile application ("the Service"), operated by ${L.en.editorFull}.

By creating an account or using the Service, you agree to be bound by these Terms. If you do not agree, do not use the Service.`,
    sections: [
      {
        h: "1. Description of the Service",
        b: `Vimen is a platform enabling independent professionals ("Pro") to manage their clients, appointments, quotes, invoices, and payments, and to offer a public booking page to their own clients ("End Clients").`,
      },
      {
        h: "2. Account creation",
        b: `You must be at least 18 years old and have the legal capacity to contract. You are responsible for the accuracy of your information and the confidentiality of your credentials. An account is personal and must not be shared. We reserve the right to suspend or terminate an account for violating these Terms.`,
      },
      {
        h: "3. Subscription and billing",
        b: `Vimen is 100% free: there is no paid subscription, no plan, and no limit on the number of clients, invoices, quotes, or bookings. No credit card information is required to create an account or use the Service.`,
      },
      {
        h: "4. Payments and payouts",
        b: `Currently, client payments are made by direct bank transfer using the IBAN you display on your quotes and invoices — Vimen never intervenes in this payment and never holds your funds. Online card payment, via Stripe, our upcoming payment processor, is coming soon; these Terms will be updated accordingly at that time. You are solely responsible for declaring and paying taxes on your income.`,
      },
      {
        h: "5. Your responsibility regarding your clients' data",
        b: `When you record information about your own clients in Vimen, you act as the data controller under GDPR: legal basis, informing your clients, responding to their rights requests. Vimen acts as a technical data processor for hosting, see our Privacy Policy.`,
      },
      {
        h: "6. Public booking page and quotes",
        b: `You are responsible for the accuracy of information on your public page. Quotes electronically signed by an End Client form an agreement between you and that client — Vimen is not a party to it and does not guarantee its performance or content.`,
      },
      {
        h: "7. Reviews",
        b: `Reviews must reflect a genuine experience — fake reviews prohibited, including on your own profile. We may remove fraudulent, defamatory, or non-compliant reviews. You may hide a review about you, but not edit its content or verification status.`,
      },
      {
        h: "8. Marketplace",
        b: `Listings must be accurate and lawful. Vimen does not guarantee a transaction will occur and is not a party to agreements between users. We may remove non-compliant listings.`,
      },
      {
        h: "9. Referral program",
        b: `${L.en.referral}`,
      },
      {
        h: "10. Acceptable use",
        b: `No illegal use, circumventing security measures, scraping, posting defamatory or infringing content, or impersonation. Violations may result in suspension or immediate termination.`,
      },
      {
        h: "11. Intellectual property",
        b: `The Service, its brand, design, and code belong to Vimen. You retain ownership of your own content (photos, descriptions, listings) but grant us a non-exclusive license to display it as part of the Service.`,
      },
      {
        h: "12. Service availability",
        b: `We strive for continuous availability without absolute guarantee. Interruptions possible for maintenance, updates, or force majeure, with reasonable notice when possible.`,
      },
      {
        h: "13. Limitation of liability",
        b: `The Service is provided "as is." Vimen is not liable for disputes between a Pro and their own End Clients. Vimen's liability, where established, is limited to direct and foreseeable damages only. This does not apply to gross or intentional misconduct, or where prohibited by law.`,
      },
      {
        h: "14. Termination",
        b: `You may delete your account anytime from Settings → Privacy & Security. We may suspend or terminate access for violating these Terms or prolonged inactivity (${L.en.inactivity}), with prior notice except in urgent cases (fraud, security). Provisions on IP, liability, and governing law survive termination.`,
      },
      {
        h: "15. Changes to these Terms",
        b: `We may modify these Terms. We'll notify you of material changes before they take effect. Continued use constitutes acceptance of the new Terms.`,
      },
      {
        h: "16. Governing law and jurisdiction",
        b: `These Terms are governed by French law. Disputes fall under the jurisdiction of the courts of ${L.en.court}, subject to mandatory consumer protection rules.`,
      },
      {
        h: "17. Contact",
        b: `${L.en.editorFull} — ${L.en.email}`,
      },
    ],
  },
};

export default function TermsOfServiceScreen() {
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