import { FeatureTabGate } from "../../../components/navigation/feature-tab-gate"
import { TimetableScreen } from "../../../components/timetable/timetable-screen"

export default function ParentTimetableTab() {
  return (
    <FeatureTabGate role="parent" href="/(parent)/(tabs)/timetable" title="Timetable">
      <TimetableScreen title="Timetable" role="parent" subtitle="Timetable for the selected child." />
    </FeatureTabGate>
  )
}
