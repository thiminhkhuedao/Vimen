// app/(tabs)/more.js — "More" tab linking to all extra screens
import { View, Text, TouchableOpacity, ScrollView, Alert } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "../../src/hooks/i18n/index.js";

import { useAuth } from "@clerk/clerk-expo";
import { useProfile } from "../../src/hooks/useProfile";
import { useAvatarUrl } from "../../src/lib/avatarStore";
import { getProfessionLabel } from "../../src/lib/professions.js";
import { T, SS } from "../../src/styles/tokens";
import { Avatar } from "../../src/components/UI";

function getSections(t) {
  return [
    {
      title: t("more.sections.businessTools"),
      items: [
        { label:t("more.items.quotes.label"),      desc:t("more.items.quotes.desc"),      route:"/(screens)/quotes"    },
        { label:t("more.items.payments.label"),    desc:t("more.items.payments.desc"),    route:"/(screens)/payments"  },
        { label:t("more.items.marketplace.label"), desc:t("more.items.marketplace.desc"), route:"/(tabs)/marketplace"  },
      ],
    },
    {
      title: t("more.sections.growth"),
      items: [
        { label:t("more.items.reviews.label"),   desc:t("more.items.reviews.desc"),   route:"/(screens)/reviews"   },
        { label:t("more.items.referrals.label"), desc:t("more.items.referrals.desc"), route:"/(screens)/referrals" },
        { label:t("more.items.booking.label"),   desc:t("more.items.booking.desc"),   route:"/(screens)/booking"   },
      ],
    },
    {
      title: t("more.sections.compliance"),
      items: [
        { label:t("more.items.certifications.label"), desc:t("more.items.certifications.desc"), route:"/(screens)/certifications" },
      ],
    },
    {
      // Sans cette entrée, l'écran Réglages (masqué de la barre d'onglets)
      // n'était accessible depuis nulle part dans l'app — y compris l'export
      // et la suppression de compte.
      title: t("more.sections.account"),
      items: [
        { label:t("more.items.settings.label"), desc:t("more.items.settings.desc"), route:"/(tabs)/settings" },
      ],
    },
  ];
}

export default function MoreScreen() {
  const { t }     = useTranslation();
  const insets    = useSafeAreaInsets();
  const router    = useRouter();
  const { signOut } = useAuth();
  const { profile } = useProfile();
  const avatarUrl = useAvatarUrl(profile?.avatar_url, profile?.id);

  // navigate() change d'onglet proprement ; push() ouvrait une nouvelle copie
  // de (tabs) qui redémarrait sur le dashboard.
  const go = (route) => (router.navigate ? router.navigate(route) : router.push(route));

  // Déconnexion : on attend que la session soit fermée, puis on renvoie explicitement vers l'écran de connexion.
  // Avant, le bouton appelait signOut() directement : aucune erreur n'était affichée et aucune navigation n'était faite.
  const doSignOut = async () => {
    try {
      await signOut();
    } catch (err) {
      console.error("[signOut] échec :", err);
      Alert.alert(t("more.signOut.button"), String(err?.errors?.[0]?.longMessage || err?.message || err));
      return;
    }
    router.replace("/(auth)/sign-in");
  };

  const SECTIONS = getSections(t);

  return (
    <View style={{ flex:1, backgroundColor:T.bg }}>
      <View style={{ backgroundColor:T.surface, paddingTop:insets.top+8, paddingBottom:16, paddingHorizontal:20, borderBottomWidth:1, borderBottomColor:T.border }}>
        <Text style={{ fontSize:22, fontWeight:"900", color:T.text, letterSpacing:-0.5 }}>{t("more.title")}</Text>
        {profile && (
          <View style={[SS.row, { marginTop:14, gap:12 }]}>
            <Avatar name={profile.name || "?"} size={44} src={avatarUrl}/>
            <View>
              <Text style={{ fontSize:15, fontWeight:"700" }}>{profile.name}</Text>
              <Text style={{ fontSize:13, color:T.muted }}>{getProfessionLabel(profile.trade, t)}</Text>
            </View>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={{ padding:16, paddingBottom:insets.bottom+90 }}>
        {SECTIONS.map(section=>(
          <View key={section.title} style={{ marginBottom:20 }}>
            <Text style={{ fontSize:11, fontWeight:"700", color:T.muted, textTransform:"uppercase", letterSpacing:0.8, marginBottom:8, marginLeft:4 }}>
              {section.title}
            </Text>
            <View style={{ backgroundColor:T.surface, borderRadius:T.r.lg, borderWidth:1, borderColor:T.border, overflow:"hidden" }}>
              {section.items.map((item, idx)=>(
                <TouchableOpacity key={item.label} onPress={()=>go(item.route)}
                  activeOpacity={0.7}
                  style={{ flexDirection:"row", alignItems:"center", padding:16, borderBottomWidth:idx<section.items.length-1?1:0, borderBottomColor:T.border }}>
                  <View style={{ flex:1 }}>
                    <Text style={{ fontSize:15, fontWeight:"600", color:T.text }}>{item.label}</Text>
                    <Text style={{ fontSize:12, color:T.muted, marginTop:1 }}>{item.desc}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        {/* Sign out */}
        <TouchableOpacity onPress={()=>Alert.alert(t("more.signOut.confirmTitle"),"",[ {text:t("more.signOut.cancel"),style:"cancel"}, {text:t("more.signOut.confirm"),style:"destructive",onPress:doSignOut} ])}
          style={{ backgroundColor:T.redBg, borderRadius:T.r.lg, padding:16, alignItems:"center", borderWidth:1, borderColor:`${T.red}30` }}>
          <Text style={{ color:T.red, fontWeight:"700", fontSize:15 }}>{t("more.signOut.button")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}