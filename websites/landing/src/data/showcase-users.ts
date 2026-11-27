export type ShowcaseUser = {
  id: string
  name: string
  role: string
  school: string
  city: string
  quote: string
}

/** Placeholder roster for the showcase marquee. Replace with verified schools when available. */
export const showcaseUsers: ShowcaseUser[] = [
  {
    id: "1",
    name: "Ananya Reddy",
    role: "School Administrator",
    school: "Greenfield Public School",
    city: "Hyderabad",
    quote: "Attendance and fee reports are on one screen each morning.",
  },
  {
    id: "2",
    name: "Rahul Mehta",
    role: "Principal",
    school: "Lakeview Senior Secondary",
    city: "Pune",
    quote: "Teachers update classwork without chasing paper registers.",
  },
  {
    id: "3",
    name: "Priya Nair",
    role: "Academic Coordinator",
    school: "Sunrise Matriculation",
    city: "Chennai",
    quote: "Timetable changes reflect in the portals the same day.",
  },
  {
    id: "4",
    name: "Vikram Singh",
    role: "Office Manager",
    school: "Heritage Valley School",
    city: "Jaipur",
    quote: "Admissions enquiries stay tied to the application record.",
  },
  {
    id: "5",
    name: "Meera Joshi",
    role: "Parent",
    school: "Hilltop International",
    city: "Bengaluru",
    quote: "I check announcements and fee receipts from my phone.",
  },
  {
    id: "6",
    name: "Arjun Kapoor",
    role: "Teacher",
    school: "Northstar Academy",
    city: "Delhi",
    quote: "Attendance for my sections is a few taps before first period.",
  },
  {
    id: "7",
    name: "Sneha Iyer",
    role: "School Administrator",
    school: "Riverdale Public",
    city: "Kochi",
    quote: "Student records and guardians stay linked in one profile.",
  },
  {
    id: "8",
    name: "Karthik Pillai",
    role: "Principal",
    school: "Coastal Public School",
    city: "Visakhapatnam",
    quote: "Exam schedules and marks are visible to the roles we allow.",
  },
]