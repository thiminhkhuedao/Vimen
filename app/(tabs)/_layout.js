// app/(tabs)/_layout.js
import { Tabs } from "expo-router";
import { View, Text, Platform, useWindowDimensions } from "react-native";
import { useTranslation } from "../../src/hooks/i18n/index.js";

const BRAND = "#E8500A";
const MUTED = "#6B6460";


function TabLabel({ labelKey, focused, width }) {
  const { t } = useTranslation();
  return (
    <View style={{ width, alignItems: "center", justifyContent: "center", paddingTop: 10 }}>
      <Text
        numberOfLines={1}
        allowFontScaling={false}
        style={{ fontSize: 11, color: focused ? BRAND : MUTED, fontWeight: focused ? "700" : "500" }}
      >
        {t(labelKey)}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { width: screenWidth } = useWindowDimensions();
  const itemWidth = Math.floor(screenWidth / 5); // 5 onglets visibles (Marketplace et Réglages sont masqués)
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarShowLabel: false,
      tabBarIconStyle: { width: itemWidth },
      tabBarStyle: {
        backgroundColor: "#fff",
        borderTopWidth: 1,
        borderTopColor: "rgba(0,0,0,0.08)",
        height: Platform.OS === "ios" ? 85 : 68,
        paddingBottom: Platform.OS === "ios" ? 24 : 8,
      },
    }}>
      <Tabs.Screen name="index"       options={{ tabBarIcon: ({ focused }) => <TabLabel width={itemWidth} labelKey="nav.home"      focused={focused}/> }}/>
      <Tabs.Screen name="jobs"        options={{ tabBarIcon: ({ focused }) => <TabLabel width={itemWidth} labelKey="nav.jobs"      focused={focused}/> }}/>
      <Tabs.Screen name="clients"     options={{ tabBarIcon: ({ focused }) => <TabLabel width={itemWidth} labelKey="nav.clients"   focused={focused}/> }}/>
      <Tabs.Screen name="invoices"    options={{ tabBarIcon: ({ focused }) => <TabLabel width={itemWidth} labelKey="nav.invoices"  focused={focused}/> }}/>
      <Tabs.Screen name="more"        options={{ tabBarIcon: ({ focused }) => <TabLabel width={itemWidth} labelKey="nav.more"      focused={focused}/> }}/>
      <Tabs.Screen name="marketplace" options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }}/>
      <Tabs.Screen name="settings"    options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }}/>
    </Tabs>
  );
}