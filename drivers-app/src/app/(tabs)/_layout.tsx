import { Redirect, Tabs } from "expo-router"

import { TabBarIcon } from "@/components/tab-bar-icon"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { usePortalTabBarStyle } from "@/lib/portal-tab-bar-style"
import { portalTabScreenOptions } from "@/lib/stack-screen-options"
import { PRIMARY_COLOR } from "@/lib/theme-colors"

export default function DriverTabsLayout() {
  const { boot } = useDriverDashboard()
  const { tabBarStyle } = usePortalTabBarStyle()

  if (boot === "signed-out") {
    return <Redirect href="/(auth)/login" />
  }

  return (
    <Tabs
      screenOptions={{
        ...portalTabScreenOptions,
        tabBarActiveTintColor: PRIMARY_COLOR,
        tabBarInactiveTintColor: "#737373",
        tabBarStyle,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon color={color} focused={focused} outline="home-outline" filled="home" />
          ),
        }}
      />
      <Tabs.Screen
        name="tracking"
        options={{
          title: "Tracking",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon color={color} focused={focused} outline="map-outline" filled="map" />
          ),
        }}
      />
      <Tabs.Screen
        name="my-trips"
        options={{
          title: "My trips",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon color={color} focused={focused} outline="list-outline" filled="list" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon color={color} focused={focused} outline="person-outline" filled="person" />
          ),
        }}
      />
    </Tabs>
  )
}