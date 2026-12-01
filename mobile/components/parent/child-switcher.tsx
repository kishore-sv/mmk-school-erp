import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
} from "react"
import { Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"

import type { LinkedChild } from "../../types/portal"
import { useAuth } from "../../hooks/use-auth"
import { PhotoAvatar } from "../ui/photo-avatar"

type ChildSwitcherContextValue = {
  present: () => void
}

const ChildSwitcherContext = createContext<ChildSwitcherContextValue | null>(null)

function childClassSection(child: LinkedChild): string | null {
  const line = [child.classLabel, child.sectionLabel].filter(Boolean).join(" · ")
  return line || null
}

export function ChildSwitcherProvider({ children }: { children: ReactNode }) {
  const { user, selectChild } = useAuth()
  const sheetRef = useRef<BottomSheetModal>(null)
  const linked = user?.linkedChildren ?? []
  const snapPoints = useMemo(() => ["55%"], [])
  const selected = user?.selectedStudent ?? null
  const enabled = user?.role === "parent" && linked.length >= 2

  const present = useCallback(() => {
    sheetRef.current?.present()
  }, [])

  const value = useMemo(() => ({ present }), [present])

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    []
  )

  async function onPick(child: LinkedChild) {
    sheetRef.current?.dismiss()
    if (child.studentId !== selected?.studentId) {
      await selectChild(child.studentId)
    }
  }

  return (
    <ChildSwitcherContext.Provider value={enabled ? value : null}>
      {children}
      {enabled ? (
        <BottomSheetModal
          ref={sheetRef}
          index={0}
          snapPoints={snapPoints}
          enableDynamicSizing={false}
          enablePanDownToClose
          backdropComponent={renderBackdrop}
          backgroundStyle={{ backgroundColor: "#ffffff" }}
          handleIndicatorStyle={{ backgroundColor: "rgba(115, 115, 115, 0.4)" }}
        >
          <View className="border-b border-border px-4 pb-4">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-lg font-semibold text-foreground">Switch child</Text>
                <Text className="mt-1 text-sm text-muted-foreground">Select a child to view their dashboard</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => sheetRef.current?.dismiss()}
                className="h-9 w-9 items-center justify-center rounded-full bg-muted"
              >
                <Ionicons name="close" size={19} color="#737373" />
              </Pressable>
            </View>
          </View>

          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
          >
            {linked.map((child) => {
              const active = child.studentId === selected?.studentId

              return (
                <Pressable
                  key={child.studentId}
                  onPress={() => void onPick(child)}
                  className="mb-2 flex-row items-center rounded-xl border border-border bg-background px-3 py-3.5"
                  style={active ? { borderColor: "#1447e6", borderWidth: 1.5 } : undefined}
                >
                  <View className="mr-3">
                    <PhotoAvatar photoUrl={child.photoUrl} name={child.displayName} />
                  </View>

                  <View className="flex-1">
                    <Text className="text-base font-medium text-foreground">{child.displayName}</Text>
                    <Text className="mt-1 text-sm text-muted-foreground">
                      {childClassSection(child) ?? "Class not set"}
                    </Text>
                  </View>

                  {active ? <Ionicons name="checkmark-circle" size={22} color="#1447e6" /> : null}
                </Pressable>
              )
            })}
          </BottomSheetScrollView>
        </BottomSheetModal>
      ) : null}
    </ChildSwitcherContext.Provider>
  )
}

/** Compact header pill (avatar + name + class · section); opens the switcher sheet when multiple children. */
export function ChildSwitcherChip() {
  const ctx = useContext(ChildSwitcherContext)
  const { user } = useAuth()
  const selected = user?.selectedStudent

  if (user?.role !== "parent" || !selected) {
    return null
  }

  const name = selected.displayName
  const classSection = childClassSection(selected)
  const canSwitch = Boolean(ctx)

  const inner = (
    <>
      <PhotoAvatar photoUrl={selected.photoUrl} name={name} size={32} />
      <View className="min-w-0 flex-1">
        <Text className="text-xs font-semibold leading-4 text-foreground" numberOfLines={1}>
          {name}
        </Text>
        {classSection ? (
          <Text className="text-[10px] font-normal leading-3.5 text-foreground" numberOfLines={1}>
            {classSection}
          </Text>
        ) : null}
      </View>
      {canSwitch ? <Ionicons name="chevron-down" size={14} color="#737373" /> : null}
    </>
  )

  const className =
    "max-w-[168px] flex-row items-center gap-1.5 rounded-full border border-border bg-muted py-1 pl-1 pr-2"

  if (!canSwitch) {
    return <View className={className}>{inner}</View>
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Viewing ${name}. Switch child`}
      onPress={() => ctx?.present()}
      className={className}
    >
      {inner}
    </Pressable>
  )
}