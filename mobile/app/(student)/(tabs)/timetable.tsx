import { FeatureTabGate } from "../../../components/navigation/feature-tab-gate"
import { TimetableScreen } from "../../../components/timetable/timetable-screen"

export default function StudentTimetableTab() {
  return (
    <FeatureTabGate role="student" href="/(student)/(tabs)/timetable" title="Timetable">
      <TimetableScreen title="Timetable" role="student" subtitle="Your class schedule for the week." />
    </FeatureTabGate>
  )
}
