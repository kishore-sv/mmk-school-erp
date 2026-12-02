import { Tabs } from "expo-router"

import { TabBarIcon } from "../../../components/navigation/tab-bar-icon"
import { stackFade } from "../../../lib/stack-screen-options"

export default function TeacherTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#625DF2",
        tabBarInactiveTintColor: "#737373",
        tabBarStyle: { borderTopColor: "#EBEBEB" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="grid-outline" filled="grid" />,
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
        name="classes"
        options={{
          title: "Classes",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="school-outline" filled="school" />,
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
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused }) => <TabBarIcon focused={focused} outline="settings-outline" filled="settings" />,
        }}
      />
    </Tabs>
  )
}