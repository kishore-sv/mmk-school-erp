import { FeatureTabGate } from "../../../components/navigation/feature-tab-gate"
import { TimetableScreen } from "../../../components/timetable/timetable-screen"

export default function TeacherTimetableTab() {
  return (
    <FeatureTabGate role="teacher" href="/(teacher)/(tabs)/timetable" title="Timetable">
      <TimetableScreen title="Timetable" role="teacher" subtitle="Your teaching schedule for the week." />
    </FeatureTabGate>
  )
}
