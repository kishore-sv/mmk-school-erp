import { Pressable, Text, View } from "react-native"
import { LinearGradient } from "expo-linear-gradient"
import { router } from "expo-router"

import type { PortalDashboardProfileCard } from "../../types/portal"
import { PhotoAvatar } from "../ui/photo-avatar"

function joinBullets(...parts: Array<string | null | undefined>) {
  return parts.map((part) => part?.trim()).filter(Boolean).join(" · ")
}

function classProgramLine(
  classLabel: string | null,
  sectionLabel: string | null,
  academicYearName: string | null | undefined,
) {
  const gradeSection = [classLabel, sectionLabel].filter(Boolean).join("-")
  return joinBullets(gradeSection || null, academicYearName)
}

function DetailLine({ text }: { text: string | null | undefined }) {
  if (!text) {
    return null
  }
  return <Text className="text-sm leading-5 text-white/90">{text}</Text>
}

const GRADIENT = ["#7c3aed", "#4f46e5", "#0284c7"] as const

export function DashboardProfileCard({
  card,
  heading,
  onPress,
}: {
  card: PortalDashboardProfileCard
  heading: string
  onPress?: () => void
}) {
  const content = (
    <LinearGradient
      colors={[...GRADIENT]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 16, padding: 16 }}
    >
      <Text className="text-xs font-semibold tracking-widest text-white/75 uppercase">{heading}</Text>

      {card.role === "student" ? (
        <View className="mt-4 flex-row items-start gap-3">
          <View className="rounded-full border-4 border-white/90">
            <PhotoAvatar photoUrl={card.photoUrl} name={card.displayName} size={72} />
          </View>
          <View className="min-w-0 flex-1 gap-1.5">
            <Text className="text-xl font-semibold text-white" numberOfLines={2}>
              {card.displayName}
            </Text>
            <DetailLine
              text={joinBullets(
                card.rollNumber ? `Roll No. ${card.rollNumber}` : null,
                `Student No. ${card.studentNumber}`,
              )}
            />
            <DetailLine text={classProgramLine(card.classLabel, card.sectionLabel, card.academicYearName)} />
            <DetailLine text={`Portal sign-in · ${card.loginUsername}`} />
            {card.guardians.map((guardian) => (
              <DetailLine key={guardian.label} text={`${guardian.label} · ${guardian.name}`} />
            ))}
          </View>
        </View>
      ) : null}

      {card.role === "teacher" ? (
        <View className="mt-4 flex-row items-start gap-3">
          <View className="rounded-full border-4 border-white/90">
            <PhotoAvatar photoUrl={card.photoUrl} name={card.displayName} size={72} />
          </View>
          <View className="min-w-0 flex-1 gap-1.5">
            <Text className="text-xl font-semibold text-white" numberOfLines={2}>
              {card.displayName}
            </Text>
            <DetailLine text={joinBullets(`Staff No. ${card.staffNumber}`, card.designation)} />
            <DetailLine text={card.departmentName} />
            <DetailLine text={joinBullets(card.workEmail, card.workPhone)} />
          </View>
        </View>
      ) : null}

      {card.role === "parent" ? (
        <View className="mt-4 flex-row items-start gap-3">
          <View className="rounded-full border-4 border-white/90">
            <PhotoAvatar photoUrl={card.child.photoUrl} name={card.child.displayName} size={72} />
          </View>
          <View className="min-w-0 flex-1 gap-1.5">
            <Text className="text-xl font-semibold text-white" numberOfLines={2}>
              {card.child.displayName}
            </Text>
            <DetailLine
              text={joinBullets(
                card.child.rollNumber ? `Roll No. ${card.child.rollNumber}` : null,
                `Student No. ${card.child.studentNumber}`,
              )}
            />
            <DetailLine
              text={classProgramLine(card.child.classLabel, card.child.sectionLabel, card.child.academicYearName)}
            />
            <DetailLine text={`Parent · ${card.parentDisplayName}`} />
          </View>
        </View>
      ) : null}
    </LinearGradient>
  )

  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button">
        {content}
      </Pressable>
    )
  }

  return content
}

export function profileRouteForRole(role: PortalDashboardProfileCard["role"]): string {
  if (role === "teacher") return "/(teacher)/profile"
  if (role === "student") return "/(student)/profile"
  return "/(parent)/profile"
}