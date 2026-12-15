import { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, FlatList, Image, Pressable, Text, TextInput, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { router, useLocalSearchParams, useSegments } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useAuth } from "../../hooks/use-auth"
import {
  fetchClassGroupInfo,
  removeClassGroupMember,
  type ClassGroupInfo,
  type ClassGroupMember,
} from "../../services/chat/chat-api"
import { subscribeChatParticipantsUpdate } from "../../services/chat/chat-realtime"
import { parentAvatarGradientColors } from "../../utils/parent-avatar-gradient"
import { ChatConversationAvatar } from "./chat-conversation-avatar"
import { ActionConfirmModal } from "../ui/action-confirm-modal"
import { ErrorState } from "../states/screen-state"

export function ChatGroupInfoScreen() {
  const insets = useSafeAreaInsets()
  const segments = useSegments()
  const portalRole = segments[0] === "(parent)" ? "parent" : "teacher"
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>()
  const { user, ready, getAccessToken } = useAuth()
  const [group, setGroup] = useState<ClassGroupInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [memberQuery, setMemberQuery] = useState("")
  const [removeTarget, setRemoveTarget] = useState<ClassGroupMember | null>(null)
  const [removeSubmitting, setRemoveSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user || !conversationId) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await fetchClassGroupInfo(user.schoolCode, token, conversationId)
      setGroup(result.group)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load group information.")
      setGroup(null)
    } finally {
      setLoading(false)
    }
  }, [conversationId, getAccessToken, user])

  useEffect(() => {
    if (ready) {
      void load()
    }
  }, [load, ready])

  useEffect(() => {
    if (!conversationId) {
      return
    }
    return subscribeChatParticipantsUpdate((update) => {
      if (update.conversationId === conversationId) {
        void load()
      }
    })
  }, [conversationId, load])

  const members = useMemo(() => {
    if (!group) {
      return []
    }
    const q = memberQuery.trim().toLowerCase()
    if (!q) {
      return group.members
    }
    return group.members.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.studentNames.some((s) => s.toLowerCase().includes(q)),
    )
  }, [group, memberQuery])

  const openRemoveConfirm = (member: ClassGroupMember) => {
    if (!member.parentAccountId) {
      return
    }
    setRemoveTarget(member)
  }

  const handleRemoveMember = async () => {
    if (!removeTarget?.parentAccountId || !user || !conversationId) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setRemoveSubmitting(true)
    try {
      const result = await removeClassGroupMember(
        user.schoolCode,
        token,
        conversationId,
        removeTarget.parentAccountId,
      )
      setGroup(result.group)
      setRemoveTarget(null)
    } catch (e) {
      setRemoveTarget(null)
      setActionError(e instanceof Error ? e.message : "Please try again.")
    } finally {
      setRemoveSubmitting(false)
    }
  }

  const removeMessage = removeTarget
    ? (() => {
        const studentPart =
          removeTarget.studentNames.length > 0
            ? ` (student: ${removeTarget.studentNames.join(", ")})`
            : ""
        return `${removeTarget.displayName}${studentPart} will lose access to this group. Past messages stay in the chat history.`
      })()
    : ""

  const adminNames = group?.administrators.map((a) => a.displayName).join(", ") ?? ""

  return (
    <View className="flex-1 bg-background mb-12">
      <View className="border-b border-border bg-card px-3 pb-3" style={{ paddingTop: insets.top + 8 }}>
        <View className="min-h-12 flex-row items-center gap-2">
          <Pressable onPress={() => router.back()} className="h-11 w-11 items-center justify-center">
            <Ionicons name="chevron-back" size={26} color="#000" />
          </Pressable>
          <Text className="text-lg font-semibold">Group info</Text>
        </View>
      </View>

      {loading && !group ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : error && !group ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : group ? (
        <FlatList
          data={members}
          keyExtractor={(item) => item.staffAccountId ?? item.parentAccountId ?? item.displayName}
          ListHeaderComponent={
            <View className="items-center border-b border-border bg-muted/30 px-4 py-6">
              <ChatConversationAvatar
                avatar={group.avatar}
                size={72}
                gradeName={group.gradeName}
                sectionName={group.sectionName}
              />
              <Text className="mt-3 text-center text-xl font-semibold">{group.title ?? "Class group"}</Text>
              <Text className="text-muted-foreground mt-1 text-center text-sm">
                {[group.academicYearName, group.gradeName, group.sectionName].filter(Boolean).join(" · ")}
              </Text>
              <Text className="text-muted-foreground mt-2 text-xs">
                {group.memberCount} member{group.memberCount === 1 ? "" : "s"}
              </Text>
              <Text className="text-muted-foreground mt-1 text-center text-xs">
                Group admin: <Text className="text-foreground font-medium">{adminNames}</Text>
              </Text>
              {group.canManageMembers ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname:
                        portalRole === "parent"
                          ? "/(parent)/communication/group-add-members"
                          : "/(teacher)/communication/group-add-members",
                      params: { conversationId },
                    })
                  }
                  className="mt-4 w-full flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card py-3"
                >
                  <Ionicons name="person-add-outline" size={20} color="#1447e6" />
                  <Text className="font-medium text-primary">Add member</Text>
                </Pressable>
              ) : null}
              <View className="mt-4 w-full flex-row items-center rounded-xl border border-border bg-card px-3">
                <Ionicons name="search" size={18} color="#6b7280" />
                <TextInput
                  value={memberQuery}
                  onChangeText={setMemberQuery}
                  placeholder="Search members"
                  className="ml-2 flex-1 py-3 text-base"
                />
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <MemberRow member={item} canRemove={group.canManageMembers} onRemove={() => openRemoveConfirm(item)} />
          )}
          ListEmptyComponent={
            <Text className="text-muted-foreground py-8 text-center text-sm">No members match your search.</Text>
          }
        />
      ) : null}

      <ActionConfirmModal
        visible={removeTarget !== null}
        title="Remove member?"
        message={removeMessage}
        confirmLabel="Remove"
        confirmTone="destructive"
        loading={removeSubmitting}
        onCancel={() => {
          if (!removeSubmitting) {
            setRemoveTarget(null)
          }
        }}
        onConfirm={() => void handleRemoveMember()}
      />

      <ActionConfirmModal
        visible={actionError !== null}
        title="Could not remove"
        message={actionError ?? ""}
        confirmLabel="OK"
        confirmTone="primary"
        acknowledgeOnly
        onConfirm={() => setActionError(null)}
        onCancel={() => setActionError(null)}
      />
    </View>
  )
}

function MemberRow({
  member,
  canRemove,
  onRemove,
}: {
  member: ClassGroupMember
  canRemove: boolean
  onRemove: () => void
}) {
  const [from] = parentAvatarGradientColors(member.avatarSeed)
  const isAdmin = member.role === "group_admin"

  return (
    <View className="flex-row items-center gap-3 border-b border-border/60 px-4 py-3">
      {member.photoUrl && !isAdmin ? (
        <Image source={{ uri: member.photoUrl }} className="h-11 w-11 rounded-full" />
      ) : member.photoUrl && isAdmin ? (
        <Image source={{ uri: member.photoUrl }} className="h-11 w-11 rounded-full" />
      ) : (
        <View
          className="h-11 w-11 items-center justify-center rounded-full"
          style={{ backgroundColor: isAdmin ? "#e5e7eb" : from }}
        >
          <Text className={`text-sm font-semibold ${isAdmin ? "text-foreground" : "text-white"}`}>
            {member.displayName.trim().charAt(0).toUpperCase()}
          </Text>
        </View>
      )}
      <View className="min-w-0 flex-1">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-base font-medium">{member.displayName}</Text>
          {isAdmin ? (
            <View className="rounded-full bg-muted px-2 py-0.5">
              <Text className="text-[10px] font-medium">Group admin</Text>
            </View>
          ) : (
            <Text className="text-muted-foreground text-xs">Parent</Text>
          )}
        </View>
        {member.studentNames.length > 0 ? (
          <Text className="text-muted-foreground text-xs">Student: {member.studentNames.join(", ")}</Text>
        ) : null}
      </View>
      {canRemove && member.parentAccountId ? (
        <Pressable onPress={onRemove} hitSlop={8} className="p-2">
          <Ionicons name="person-remove-outline" size={22} color="#dc2626" />
        </Pressable>
      ) : null}
    </View>
  )
}