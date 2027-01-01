import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { View } from "react-native"
import Animated, {
  Easing,
  runOnUI,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  withTiming,
  type SharedValue,
} from "react-native-reanimated"

import type { TransportTrackingScheduleType } from "../../lib/transport-tracking-copy"

const PAGE_ORDER: TransportTrackingScheduleType[] = ["morning_pickup", "afternoon_drop"]
const SCROLL_SYNC_MS = 220

function pageIndexForSchedule(type: TransportTrackingScheduleType): number {
  return type === "morning_pickup" ? 0 : 1
}

export function scheduleTypeForPageIndex(index: number): TransportTrackingScheduleType {
  return PAGE_ORDER[Math.min(1, Math.max(0, index))] ?? "morning_pickup"
}

export function TransportSchedulePager({
  scheduleType,
  onPageChange,
  scrollX,
  pageWidth,
  morningPage,
  afternoonPage,
}: {
  scheduleType: TransportTrackingScheduleType
  onPageChange: (type: TransportTrackingScheduleType) => void
  scrollX: SharedValue<number>
  pageWidth: SharedValue<number>
  morningPage: ReactNode
  afternoonPage: ReactNode
}) {
  const pagerRef = useAnimatedRef<Animated.ScrollView>()
  const [layoutWidth, setLayoutWidth] = useState(0)
  const didInitialScroll = useRef(false)

  const targetOffsetForSchedule = useCallback(
    (type: TransportTrackingScheduleType) => pageIndexForSchedule(type) * layoutWidth,
    [layoutWidth],
  )

  const scrollPagerToSchedule = useCallback(
    (type: TransportTrackingScheduleType, animated: boolean) => {
      if (layoutWidth <= 0) {
        return
      }
      const targetX = targetOffsetForSchedule(type)
      runOnUI(() => {
        "worklet"
        scrollTo(pagerRef, targetX, 0, animated)
      })()
      scrollX.value = animated
        ? withTiming(targetX, { duration: SCROLL_SYNC_MS, easing: Easing.out(Easing.cubic) })
        : targetX
    },
    [layoutWidth, pagerRef, scrollX, targetOffsetForSchedule],
  )

  useEffect(() => {
    pageWidth.value = layoutWidth
  }, [layoutWidth, pageWidth])

  useEffect(() => {
    if (layoutWidth <= 0) {
      return
    }

    const targetX = targetOffsetForSchedule(scheduleType)

    if (!didInitialScroll.current) {
      didInitialScroll.current = true
      scrollPagerToSchedule(scheduleType, false)
      return
    }

    if (Math.abs(scrollX.value - targetX) < 2) {
      return
    }

    scrollPagerToSchedule(scheduleType, true)
  }, [layoutWidth, scheduleType, scrollPagerToSchedule, scrollX, targetOffsetForSchedule])

  const settleOffset = useCallback(
    (offsetX: number) => {
      if (layoutWidth <= 0) {
        return
      }
      const index = Math.round(offsetX / layoutWidth)
      onPageChange(scheduleTypeForPageIndex(index))
    },
    [layoutWidth, onPageChange],
  )

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x
    },
  })

  return (
    <View className="flex-1" onLayout={(event) => setLayoutWidth(event.nativeEvent.layout.width)}>
      {layoutWidth > 0 ? (
        <Animated.ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          bounces={false}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          onMomentumScrollEnd={(event) => settleOffset(event.nativeEvent.contentOffset.x)}
          onScrollEndDrag={(event) => {
            if (Math.abs(event.nativeEvent.velocity?.x ?? 0) < 0.05) {
              settleOffset(event.nativeEvent.contentOffset.x)
            }
          }}
          style={{ flex: 1 }}
        >
          <View style={{ width: layoutWidth, flex: 1 }}>{morningPage}</View>
          <View style={{ width: layoutWidth, flex: 1 }}>{afternoonPage}</View>
        </Animated.ScrollView>
      ) : null}
    </View>
  )
}