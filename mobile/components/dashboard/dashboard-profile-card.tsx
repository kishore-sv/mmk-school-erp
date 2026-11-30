import { Text, View } from "react-native"
import { LinearGradient } from "expo-linear-gradient"

import type { PortalRole, PortalUser } from "../../types/portal"
import { PhotoAvatar } from "../ui/photo-avatar"
import { parentAvatarGradientColors } from "../../utils/parent-avatar-gradient"

function roleLabel(role: PortalRole): string {
  if (role === "teacher") return "Teacher"
  if (role === "student") return "Student"
  return "Parent"
}

export function DashboardProfileCard({ user }: { user: PortalUser }) {
  const schoolName = user.schoolName
  const child = user.selectedStudent

  if (user.role === "parent") {
    const parentInitial = (user.displayName.trim().charAt(0) || "P").toUpperCase()
    const [from, to] = parentAvatarGradientColors(user.entityId)
    const childClass =
      child && [child.classLabel, child.sectionLabel].filter(Boolean).join(" · ")

    return (
      <View className="rounded-2xl border border-border bg-background p-4">
        <View className="flex-row items-center gap-3">
          <LinearGradient
            colors={[from, to]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text className="text-xl font-semibold text-white">{parentInitial}</Text>
          </LinearGradient>
          <View className="min-w-0 flex-1">
            <Text className="text-sm text-muted-foreground">{schoolName}</Text>
            <Text className="text-xl font-semibold text-foreground" numberOfLines={2}>
              {user.displayName}
            </Text>
            <Text className="mt-0.5 text-sm text-muted-foreground">{roleLabel(user.role)} account</Text>
          </View>
        </View>

        {child ? (
          <View className="mt-4 flex-row items-center gap-3 border-t border-border pt-4">
            <PhotoAvatar photoUrl={child.photoUrl} name={child.displayName} size={48} />
            <View className="min-w-0 flex-1">
              <Text className="text-xs text-muted-foreground">Viewing child</Text>
              <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
                {child.displayName}
              </Text>
              {childClass ? (
                <Text className="mt-0.5 text-sm text-muted-foreground" numberOfLines={1}>
                  {childClass}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    )
  }

  return (
    <View className="rounded-2xl border border-border bg-background p-4">
      <View className="flex-row items-center gap-3">
        <PhotoAvatar photoUrl={user.profilePhotoUrl} name={user.displayName} size={56} />
        <View className="min-w-0 flex-1">
          <Text className="text-sm text-muted-foreground">{schoolName}</Text>
          <Text className="text-xl font-semibold text-foreground" numberOfLines={2}>
            {user.displayName}
          </Text>
          {user.subtitle ? (
            <Text className="mt-0.5 text-sm text-muted-foreground" numberOfLines={2}>
              {user.subtitle}
            </Text>
          ) : (
            <Text className="mt-0.5 text-sm text-muted-foreground">{roleLabel(user.role)}</Text>
          )}
        </View>
      </View>
    </View>
  )
}