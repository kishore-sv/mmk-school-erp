import { Tabs } from "expo-router"

import { TabBarFontAwesomeIcon, TabBarIcon } from "../../../components/navigation/tab-bar-icon"
import { portalTabScreenOptions, stackFade } from "../../../lib/stack-screen-options"
import { usePortalTabBarStyle } from "../../../lib/portal-tab-bar-style"

export default function TeacherTabsLayout() {
  const { tabBarStyle } = usePortalTabBarStyle()
  return (
    <Tabs
      screenOptions={{
        ...portalTabScreenOptions,
        tabBarActiveTintColor: "#625DF2",
        tabBarInactiveTintColor: "#737373",
        tabBarStyle: { ...tabBarStyle, borderTopColor: "#EBEBEB" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon focused={focused} color={color} outline="grid-outline" filled="grid" />
          ),
        }}
      />
      <Tabs.Screen
        name="timetable"
        options={{
          title: "Timetable",
          tabBarIcon: ({ color }) => <TabBarFontAwesomeIcon name="calendar" color={color} />,
        }}
      />
      <Tabs.Screen
        name="classes"
        options={{
          title: "Classes",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon focused={focused} color={color} outline="school-outline" filled="school" />
          ),
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          ...stackFade,
          title: "Attendance",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon focused={focused} color={color} outline="checkbox-outline" filled="checkbox" />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused, color }) => (
            <TabBarIcon focused={focused} color={color} outline="settings-outline" filled="settings" />
          ),
        }}
      />
    </Tabs>
  )
}