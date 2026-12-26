// app/(screens)/referrals.js
import { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, Share, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "../../src/hooks/i18n/index.js";
import { useProfile } from "../../src/hooks/useProfile";
import { getReferrals } from "../../src/lib/db";
import { Card, Btn, Badge, EmptyState, Spinner } from "../../src/components/UI";
import { T, SS, fmtDate } from "../../src/styles/tokens";

const STATUS_COLOR = { pending:"gray", signed_up:"blue", qualified:"amber", rewarded:"green" };

export default function ReferralsScreen() {
  const { t }        = useTranslation();
  const insets      = useSafeAreaInsets();
  const { profile } = useProfile();
  const [referrals, setReferrals] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const myCode = `TRD-${(profile?.name||"USER").replace(/\s/g,"").slice(0,4).toUpperCase()}${(profile?.id||"0000").slice(0,4).toUpperCase()}`;
  const referralUrl = `https://Vimen.app/signup?ref=${myCode}`;

  const load = useCallback(async (refresh=false) => {
    if (!profile?.id) return;
    if (refresh) setRefreshing(true); else setLoading(true);
    const { data } = await getReferrals(profile.id);
    setReferrals(data??[]);
    if (refresh) setRefreshing(false); else setLoading(false);
  }, [profile?.id]);

  useEffect(() => { load(); }, [load]);

  async function shareLink() {
    await Share.share({ message: `Vimen : ${referralUrl}` });
  }

  if (loading) return <Spinner/>;

  return (
    <View style={{ flex:1, backgroundColor:T.bg }}>
      <ScrollView contentContainerStyle={{ padding:16, paddingBottom:insets.bottom+90 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)} tintColor={T.brand}/>}>

        {/* Share card */}
        <Card style={{ marginBottom:14 }}>
          <Text style={{ fontSize:15, fontWeight:"700", marginBottom:6 }}>{t("referrals.linkCard.title")}</Text>
          <View style={{ backgroundColor:T.surface2, borderRadius:T.r.md, padding:12, marginBottom:12 }}>
            <Text style={{ fontSize:12, color:T.muted, fontFamily:"monospace" }} numberOfLines={1}>{referralUrl}</Text>
          </View>
          <Btn style={{ justifyContent:"center" }} onPress={shareLink}>{t("referrals.screen.linkCard.shareLinkBtn")}</Btn>
        </Card>

        {/* Referrals list */}
        <Text style={{ fontSize:12, fontWeight:"700", color:T.muted, textTransform:"uppercase", letterSpacing:0.5, marginBottom:10 }}>{t("referrals.screen.yourReferralsCount", { count: referrals.length })}</Text>
        {referrals.length===0
          ? <EmptyState message={t("referrals.screen.emptyMessage")} action={<Btn size="sm" onPress={shareLink}>{t("referrals.table.referFirst")}</Btn>}/>
          : referrals.map(r=>(
              <Card key={r.id} style={{ marginBottom:8 }}>
                <View style={SS.spaceBetween}>
                  <View style={{ flex:1 }}>
                    <Text style={{ fontSize:14, fontWeight:"700" }}>{r.referred_name||r.referred_email||"—"}</Text>
                    <Text style={{ fontSize:12, color:T.muted, marginTop:2 }}>{r.referred_email}</Text>
                    <Text style={{ fontSize:11, color:T.hint, marginTop:2 }}>{t("referrals.screen.codeLabel", { code: r.referral_code })}</Text>
                  </View>
                  <View style={{ alignItems:"flex-end", gap:6 }}>
                    <Badge color={STATUS_COLOR[r.status]||"gray"}>{t(`referrals.status.${r.status}`)}</Badge>
                  </View>
                </View>
              </Card>
            ))
        }
      </ScrollView>
    </View>
  );
}