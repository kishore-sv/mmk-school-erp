import { Tabs } from "expo-router"

import { TabBarIcon } from "../../../components/navigation/tab-bar-icon"
import { stackFade } from "../../../lib/stack-screen-options"

export default function ParentTabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: "#1447e6", tabBarInactiveTintColor: "#737373" }}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="home-outline" filled="home" />,
        }}
      />
      <Tabs.Screen
        name="timetable"
        options={{
          title: "Timetable",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="calendar-outline" filled="calendar" />,
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          ...stackFade,
          title: "Attendance",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="checkbox-outline" filled="checkbox" />,
        }}
      />
      <Tabs.Screen
        name="fees"
        options={{
          ...stackFade,
          title: "Fees",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="card-outline" filled="card" />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="settings-outline" filled="settings" />,
        }}
      />
    </Tabs>
  )
}