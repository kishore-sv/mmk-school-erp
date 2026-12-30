import type { HelpAudience } from "../schema"

export type CategorySeed = {
  slug: string
  title: string
  description: string
  sortOrder: number
  audiences: HelpAudience[]
}

export const PORTAL_AUDIENCES = {
  teacher: ["portal_teacher"] as HelpAudience[],
  student: ["portal_student"] as HelpAudience[],
  parent: ["portal_parent"] as HelpAudience[],
  allPortal: ["portal_teacher", "portal_student", "portal_parent"] as HelpAudience[],
}

export const HELP_CATEGORIES: CategorySeed[] = [
  {
    slug: "getting-started",
    title: "Getting Started",
    description: "First steps in the portal.",
    sortOrder: 10,
    audiences: PORTAL_AUDIENCES.allPortal,
  },
  {
    slug: "academics-examinations",
    title: "Academics & Examinations",
    description: "Timetables, exams, and results.",
    sortOrder: 20,
    audiences: PORTAL_AUDIENCES.allPortal,
  },
  {
    slug: "attendance",
    title: "Attendance",
    description: "Viewing attendance records.",
    sortOrder: 30,
    audiences: PORTAL_AUDIENCES.allPortal,
  },
  {
    slug: "account-profile",
    title: "Account & Profile",
    description: "Passwords, profile, and settings.",
    sortOrder: 40,
    audiences: PORTAL_AUDIENCES.allPortal,
  },
  {
    slug: "technical-help",
    title: "Technical Help",
    description: "Login and device issues.",
    sortOrder: 50,
    audiences: PORTAL_AUDIENCES.allPortal,
  },
  {
    slug: "admin-getting-started",
    title: "Getting Started",
    description: "Introduction to School Admin.",
    sortOrder: 10,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-school-setup",
    title: "School Setup",
    description: "Identity, calendar, and portal settings.",
    sortOrder: 20,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-academic-management",
    title: "Academic Management",
    description: "Classes, sections, subjects, and academic structure.",
    sortOrder: 25,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-student-management",
    title: "Student Management",
    description: "Students, promotion, and enrollment.",
    sortOrder: 30,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-student-import",
    title: "Student Bulk Import",
    description: "CSV and Excel student imports.",
    sortOrder: 40,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-teacher-management",
    title: "Teacher Management",
    description: "Teachers, departments, and assignments.",
    sortOrder: 50,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-teacher-import",
    title: "Teacher Bulk Import",
    description: "Import teachers from spreadsheets.",
    sortOrder: 60,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-parent-management",
    title: "Parent Management",
    description: "Parents and child linking.",
    sortOrder: 70,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-data-export",
    title: "Data Download and Export",
    description: "Export students, teachers, and parents.",
    sortOrder: 80,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-admissions",
    title: "Admission Management",
    description: "Applications, enquiries, and public website.",
    sortOrder: 90,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-timetable",
    title: "Timetable Management",
    description: "Rooms, periods, and schedules.",
    sortOrder: 100,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-attendance",
    title: "Attendance Management",
    description: "Student and staff attendance.",
    sortOrder: 110,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-examinations",
    title: "Examination Management",
    description: "Exams, hall tickets, and timetables.",
    sortOrder: 120,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-report-cards",
    title: "Report Cards",
    description: "Marks entry and publishing.",
    sortOrder: 130,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-learning",
    title: "Learning & Classroom",
    description: "Homework and classroom work.",
    sortOrder: 140,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-fee-management",
    title: "Fee Management",
    description: "Structures, collections, and online payments.",
    sortOrder: 145,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-transport",
    title: "Transport Management",
    description: "Routes, vehicles, and stops.",
    sortOrder: 148,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-communication",
    title: "Notifications and Communication",
    description: "Announcements and notifications.",
    sortOrder: 150,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-reports",
    title: "Reports & Analytics",
    description: "Operational reports and exports.",
    sortOrder: 155,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-security",
    title: "Security and Account Management",
    description: "Roles, passwords, and audit.",
    sortOrder: 160,
    audiences: ["school_admin"],
  },
  {
    slug: "admin-troubleshooting",
    title: "Troubleshooting",
    description: "Common issues and fixes.",
    sortOrder: 170,
    audiences: ["school_admin"],
  },
]