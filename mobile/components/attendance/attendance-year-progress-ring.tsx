import { Text, View } from "react-native"
import Svg, { Circle } from "react-native-svg"

import { PRIMARY_COLOR } from "../../lib/theme-colors"

const SIZE = 128
const STROKE = 10
const RADIUS = (SIZE - STROKE) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function AttendanceYearProgressRing({ percent }: { percent: number }) {
  const clamped = Math.min(100, Math.max(0, percent))
  const offset = CIRCUMFERENCE * (1 - clamped / 100)

  return (
    <View className="items-center" style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke="#e5e7eb"
          strokeWidth={STROKE}
          fill="none"
        />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={PRIMARY_COLOR}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeDashoffset={offset}
          rotation={-90}
          origin={`${SIZE / 2}, ${SIZE / 2}`}
        />
      </Svg>
      <View className="flex-1 items-center justify-center" style={{ width: SIZE, height: SIZE }}>
        <Text className="text-2xl font-semibold tabular-nums text-foreground">{clamped}%</Text>
      </View>
    </View>
  )
}