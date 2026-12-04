import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { submissionProgressLabel } from "../../lib/marks-display"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import { fetchTeacherMarksQueue } from "../../services/portal/marks-api"
import type { TeacherMarksQueueItem } from "../../types/marks"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, ScreenState } from "../states/screen-state"
import { PortalRefreshControl } from "../ui/portal-refresh-control"
import { MarksWorkflowBadge } from "./marks-workflow-badge"

function AssignmentRow({ item, onPress }: { item: TeacherMarksQueueItem; onPress: () => void }) {
  const classLabel = `${item.gradeName} ${item.sectionName}`.trim()
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 active:opacity-90"
    >
      <View className="min-w-0 flex-1 gap-1">
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {item.subjectName}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {item.examinationName}
          {classLabel ? ` · ${classLabel}` : ""}
        </Text>
        <View className="mt-1 flex-row flex-wrap items-center gap-2">
          <Text className="text-xs text-muted-foreground">{submissionProgressLabel(item.enteredStudents, item.eligibleStudents)}</Text>
          <MarksWorkflowBadge value={item.submissionStatus} compact />
          {item.editable ? (
            <View className="rounded-md bg-primary/10 px-1.5 py-0.5">
              <Text className="text-[10px] font-medium text-primary">Open for entry</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#737373" />
    </Pressable>
  )
}

export function TeacherMarksQueueScreen({ showBack }: { showBack?: boolean }) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, ready } = useAuth()
  const [items, setItems] = useState<TeacherMarksQueueItem[]>([])
  const [academicYearName, setAcademicYearName] = useState("")
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!user) {
        setLoading(false)
        return
      }
      const token = getAccessToken()
      if (!token) {
        setLoading(false)
        return
      }
      if (!opts?.silent) setLoading(true)
      setError(null)
      try {
        const result = await fetchTeacherMarksQueue(user.schoolCode, token)
        setItems(result.items)
        setAcademicYearName(result.academicYearName)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Marks assignments could not be loaded.")
        setItems([])
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user, getAccessToken],
  )

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Marks & progress" showBack={showBack} />
      {error && !loading && items.length === 0 ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.submissionId}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: insets.bottom + 24,
            flexGrow: 1,
            gap: 12,
          }}
          refreshControl={
            <PortalRefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true)
                void load({ silent: true })
              }}
            />
          }
          ListHeaderComponent={
            <View className="mb-1 gap-1">
              <Text className="text-sm text-muted-foreground">
                Enter marks for subjects assigned to you while marks entry is open for the active academic year.
                {academicYearName ? ` · ${academicYearName}` : ""}
              </Text>
            </View>
          }
          ListEmptyComponent={
            loading ? (
              <View className="items-center py-16">
                <ActivityIndicator color={PRIMARY_COLOR} />
              </View>
            ) : (
              <ScreenState
                title="No marks assignments"
                description="When the school opens marks entry on an examination and you are the subject teacher, your assignments will appear here."
              />
            )
          }
          renderItem={({ item }) => (
            <AssignmentRow
              item={item}
              onPress={() =>
                router.push({
                  pathname: "/(teacher)/marks/[submissionId]",
                  params: { submissionId: item.submissionId },
                })
              }
            />
          )}
        />
      )}
    </View>
  )
}