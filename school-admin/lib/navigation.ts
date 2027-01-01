import type { Icon } from "@tabler/icons-react"
import {
  IconBell,
  IconBook,
  IconBus,
  IconCash,
  IconChartBar,
  IconClipboardCheck,
  IconLayoutDashboard,
  IconSchool,
  IconSettings,
  IconUsers,
  IconUsersGroup,
  IconUserPlus,
  IconChalkboard,
  IconClock,
  IconPresentation,
  IconShieldLock,
  IconHeadset,
} from "@tabler/icons-react"

export type NavItem = { title: string; href: string; description: string }
export type NavSection = {
  title: string
  href: string
  description: string
  icon: Icon
  items: NavItem[]
}

export const navigation: NavSection[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: IconLayoutDashboard,
    description: "Setup progress, daily operations, and alerts for your school.",
    items: [],
  },
  {
    title: "School Setup",
    href: "/school-setup",
    icon: IconSchool,
    description: "School identity, contact details, branding, and the defaults other modules will use.",
    items: [
      { title: "School profile", href: "/school-setup/profile", description: "Name, contact details, address, description, logo, banner, principal signature, and school seal for this school." },
      { title: "Academic years", href: "/school-setup/academic-years", description: "Create academic years, set date ranges, and choose which year is active for daily work." },
      { title: "Working days", href: "/school-setup/working-days", description: "Set the default weekly working pattern for the school." },
      { title: "School calendar", href: "/school-setup/calendar", description: "Manage holidays and events. Indian national holidays can be applied by default." },
      {
        title: "Help & Support",
        href: "/school-setup/help-support",
        description: "Contact email and phone shown to students, parents, and teachers in their Help & Support page.",
      },
    ],
  },
  {
    title: "Academic Management",
    href: "/academic-management",
    icon: IconBook,
    description: "Grades, sections for the active year, the subject catalogue, and school-wide grading rules.",
    items: [
      {
        title: "Classes and sections",
        href: "/academic-management/classes",
        description: "Define school-wide grades (classes) and year-specific sections; copy sections from the previous year when setting up a new one.",
      },
      {
        title: "Subjects",
        href: "/academic-management/subjects",
        description: "Maintain the subject catalogue with codes, categories, and default mark limits.",
      },
      {
        title: "Grading",
        href: "/academic-management/grading",
        description: "Set the pass percentage and letter-grade bands used on reports.",
      },
    ],
  },
  {
    title: "Student Management",
    href: "/student-management",
    icon: IconUsers,
    description: "Student profiles, class placement, parents/guardians, documents, and movement between classes.",
    items: [
      {
        title: "Student directory",
        href: "/student-management/directory",
        description: "Search and filter enrolled students, add new registrations, and open individual profiles.",
      },
      {
        title: "Promotion",
        href: "/student-management/promotion",
        description: "Promote a full class section into the next academic year and the next class (for example, Class 1 Section A → Class 2 Section B).",
      },
      {
        title: "Enrollment",
        href: "/student-management/enrollment",
        description:
          "Enroll accepted admission applications into student records with class placement-manual confirmation, no auto-enroll on accept.",
      },
    ],
  },
  {
    title: "Admission Management",
    href: "/admission-management",
    icon: IconUserPlus,
    description: "Enquiries and applications from first contact through review and student creation.",
    items: [
      {
        title: "Dashboard",
        href: "/admission-management/dashboard",
        description:
          "Real-time admission overview: applications, funnel, trends, enquiries, payments, enrollment, and recent activity.",
      },
      {
        title: "Applications",
        href: "/admission-management/applications",
        description:
          "Review submitted applications, documents, corrections, and decisions. Correction deadlines never auto-reject applications.",
      },
      {
        title: "Enquiries",
        href: "/admission-management/enquiries",
        description: "Parent portal queries and public contact enquiries-kept in separate channels.",
      },
      {
        title: "Public website",
        href: "/admission-management/website",
        description:
          "Draft and publish the standardized public school website: branding, pages, media, navigation, SEO, and publish.",
      },
      {
        title: "Admissions portal",
        href: "/admission-management/admissions-portal",
        description: "Application form, admission cycles, custom domains, and portal operational settings.",
      },
    ],
  },
  {
    title: "Teacher Management",
    href: "/teacher-management",
    icon: IconChalkboard,
    description: "Teachers, departments, academic assignments, and portal access.",
    items: [
      {
        title: "Departments",
        href: "/teacher-management/departments",
        description: "Create departments, assign heads, and archive unused units.",
      },
      {
        title: "Teachers directory",
        href: "/teacher-management/directory",
        description: "Search and filter teachers, add new staff, and open individual profiles.",
      },
    ],
  },
  {
    title: "Parent Management",
    href: "/parent-management",
    icon: IconUsersGroup,
    description: "Guardian profiles and the relationships that connect families to students.",
    items: [
      {
        title: "Parent directory",
        href: "/parent-management/directory",
        description: "Search parents and guardians, add records, and manage student links.",
      },
    ],
  },
  {
    title: "Timetable Management",
    href: "/timetable-management",
    icon: IconClock,
    description: "Class, section, and teacher timetables built from periods and rooms.",
    items: [
      {
        title: "Rooms",
        href: "/timetable-management/rooms",
        description: "Classrooms used when scheduling periods on the timetable.",
      },
      {
        title: "Timetable",
        href: "/timetable-management",
        description: "Weekly section and teacher timetables, periods, and bell schedule - use tabs to switch views.",
      },
    ],
  },
  {
    title: "Attendance Management",
    href: "/attendance-management",
    icon: IconClipboardCheck,
    description: "Daily student and teacher attendance, including full-day, half-day, late, and leave marks.",
    items: [
      {
        title: "Student attendance",
        href: "/attendance-management/students",
        description: "Mark daily attendance by class and section, including full or half day present.",
      },
      {
        title: "Teacher attendance",
        href: "/attendance-management/teachers",
        description: "Mark daily teacher attendance, including full or half day present.",
      },
    ],
  },
  {
    title: "Examinations",
    href: "/examination-assessment",
    icon: IconPresentation,
    description: "Exam setup, marks entry, verification, grading, and report cards.",
    items: [
      {
        title: "Examinations",
        href: "/examination-assessment/examinations",
        description:
          "Configure class-wise exam patterns, schedule examinations, open marks entry, review submissions, and publish results - use tabs on this page.",
      },
      {
        title: "Exam Timetable & Hall Tickets",
        href: "/examination-assessment/timetable-hall-tickets",
        description: "Build and publish class exam timetables, generate hall ticket PDFs, and manage PDF display settings.",
      },
      {
        title: "Report cards",
        href: "/examination-assessment/report-cards",
        description: "Preview student report cards, class result summaries, and report card presentation settings.",
      },
    ],
  },
  {
    title: "Learning & Classroom",
    href: "/learning-classroom",
    icon: IconChalkboard,
    description: "Digital diary, homework, and assignments.",
    items: [
      { title: "Homework", href: "/learning-classroom/homework", description: "Homework and assignments will be managed here." },
    ],
  },
  {
    title: "Fee Management",
    href: "/fee-management",
    icon: IconCash,
    description: "Fee heads, class structures, student assignments, collections, concessions, receipts, and payment providers.",
    items: [
      {
        title: "Structures",
        href: "/fee-management/structures",
        description:
          "Manage fee heads, build class-wise structures, assign fees to students, and configure Paytm for online payments.",
      },
      {
        title: "Collections",
        href: "/fee-management/collections",
        description: "Review dues, record offline payments, browse payment history, and view academic year collection totals.",
      },
    ],
  },
  {
    title: "Transport Management",
    href: "/transport-management",
    icon: IconBus,
    description: "Register vehicles, plan routes, and configure morning and afternoon stop schedules.",
    items: [
      { title: "Vehicles", href: "/transport-management/vehicles", description: "Register buses and vans, track capacity, and see route assignments." },
      { title: "Routes", href: "/transport-management/routes", description: "Create routes, assign vehicles and drivers, and manage ordered stops with arrival times." },
      {
        title: "Grade-wise Bus Students",
        href: "/transport-management/grade-wise-bus-students",
        description: "Assign school transport routes and vehicles to students by academic year, grade and section.",
      },
      {
        title: "Bus tracking",
        href: "/transport-management/bus-tracking",
        description: "Monitor live trips and stop-wise progress for school vehicles.",
      },
    ],
  },
  {
    title: "Communication",
    href: "/notifications-communication",
    icon: IconBell,
    description: "Announcements and audience-specific messages. Delivery channels are not enabled in this milestone.",
    items: [
      { title: "Announcements", href: "/notifications-communication/announcements", description: "Create and publish announcements for teachers, parents, and students." },
      {
        title: "Platform announcements",
        href: "/notifications-communication/platform-announcements",
        description: "Announcements published by platform administration for your school.",
      },
      {
        title: "Notifications",
        href: "/notifications-communication/notifications",
        description: "In-app notifications with real-time delivery when you are signed in.",
      },
    ],
  },
  {
    title: "Reports & Analytics",
    href: "/reports-analytics",
    icon: IconChartBar,
    description: "Operational reports for students, attendance, exams, admissions, staff, fees, and transport.",
    items: [
      {
        title: "Report catalogue",
        href: "/reports-analytics/catalogue",
        description:
          "Operational reports for Indian schools: filters, export formats (CSV, Excel, PDF), audience, and links to the module screens that hold the data today.",
      },
      {
        title: "School Analytics",
        href: "/reports-analytics/analytics",
        description: "Monitor school performance, student activity and academic operations.",
      },
    ],
  },
  {
    title: "Admins",
    href: "/admins",
    icon: IconShieldLock,
    description: "School administrator accounts, custom roles, and page-level access permissions.",
    items: [
      {
        title: "Roles & permissions",
        href: "/admins/roles-permissions",
        description: "Define custom roles and configure page-level read, write, and sensitive action permissions.",
      },
      {
        title: "Admin directory",
        href: "/admins",
        description: "Create and manage school administrator accounts, roles, activation, and credentials.",
      },
    ],
  },
  {
    title: "Settings & Permissions",
    href: "/settings-permissions",
    icon: IconSettings,
    description: "School users, roles, security preferences, and audit history. Multi-factor authentication is not enabled yet.",
    items: [
      { title: "Security", href: "/settings-permissions/security", description: "Change your password, review session timeouts, and sign out other browsers. Multi-factor authentication is not enabled yet." },
      {
        title: "Payment gateways",
        href: "/settings-permissions/payment-gateways",
        description: "Configure Paytm or Razorpay, verify credentials, and choose the active gateway for new online payments.",
      },
      { title: "Audit", href: "/settings-permissions/audit", description: "Searchable school audit history for administrators, with before and after snapshots." },
    ],
  },
  {
    title: "Support",
    href: "/support/tickets",
    icon: IconHeadset,
    description: "MMK product help, documentation, and support tickets.",
    items: [
      {
        title: "Help & Documentation",
        href: "/help",
        description: "Find guides, instructions and answers to help you manage your school efficiently.",
      },
      {
        title: "Support Tickets",
        href: "/support/tickets",
        description: "Report an issue or contact the MMK support team. Track submitted tickets and their progress.",
      },
    ],
  },
]

/** Sidebar layout: each group renders as its own block with spacing between groups. */
export type SidebarNavGroup = {
  label?: string
  sectionHrefs: string[]
}

export const sidebarNavGroups: SidebarNavGroup[] = [
  { sectionHrefs: ["/dashboard"] },
  { label: "School", sectionHrefs: ["/school-setup"] },
  {
    label: "Academics & students",
    sectionHrefs: ["/academic-management", "/student-management", "/admission-management"],
  },
  { label: "People", sectionHrefs: ["/teacher-management", "/parent-management"] },
  {
    label: "Operations",
    sectionHrefs: [
      "/timetable-management",
      "/attendance-management",
      "/examination-assessment",
      "/learning-classroom",
    ],
  },
  { label: "Fees & transport", sectionHrefs: ["/fee-management", "/transport-management"] },
  {
    label: "Communication",
    sectionHrefs: ["/notifications-communication"],
  },
  { label: "Administration", sectionHrefs: ["/reports-analytics", "/settings-permissions", "/admins"] },
  { label: "Support", sectionHrefs: ["/support/tickets"] },
]

const navigationByHref = new Map(navigation.map((section) => [section.href, section]))

export function navigationSection(href: string): NavSection | undefined {
  return navigationByHref.get(href)
}

export function findSection(pathname: string): { section: NavSection; item?: NavItem } | null {
  const match = navigation.find((section) => pathname === section.href || pathname.startsWith(`${section.href}/`))
  if (!match) {
    return null
  }
  const item = match.items.find((entry) => entry.href === pathname)
  return { section: match, item }
}
