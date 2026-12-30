import type { ArticleSeed } from "./types"

const SA: ArticleSeed["audiences"] = ["school_admin"]

function a(
  slug: string,
  categorySlug: string,
  title: string,
  summary: string,
  body: string,
  opts: Partial<ArticleSeed> = {},
): ArticleSeed {
  return {
    slug,
    categorySlug,
    title,
    summary,
    bodyMarkdown: body,
    audiences: SA,
    platforms: "web",
    readingMinutes: opts.readingMinutes ?? 3,
    isFaq: opts.isFaq,
    keywords: opts.keywords,
    prerequisites: opts.prerequisites,
    published: true,
    ...opts,
  }
}

export const ADMIN_HELP_ARTICLES: ArticleSeed[] = [
  // Getting started
  a(
    "admin-intro-mmk-school-admin",
    "admin-getting-started",
    "Introduction to MMK School Admin",
    "What School Admin is for and how modules connect.",
    `MMK School Admin configures your school, manages people, and runs operations: attendance, fees, exams, transport, and communication. Complete **School Setup** and **Academic Management** before daily use. Use **Help & Documentation** for guides; contact **MMK Support** at the bottom for product issues.`,
    { readingMinutes: 4 },
  ),
  a(
    "admin-dashboard-checklist",
    "admin-getting-started",
    "Understanding the dashboard",
    "Setup progress, counts, and alerts on the home screen.",
    `Open **Dashboard** after sign-in. The checklist highlights incomplete setup (profile, academic year, classes). Counts link to student, teacher, and operational modules when configured.`,
  ),
  a(
    "admin-navigating-portal",
    "admin-getting-started",
    "Navigating School Admin",
    "Sidebar modules and breadcrumbs.",
    `Modules group related tasks (for example **Student Management** → **Student directory**). Module roots redirect to the first sub-page. Breadcrumbs show Dashboard → module → page.`,
  ),
  a(
    "admin-roles-permissions-overview",
    "admin-getting-started",
    "User roles and permissions",
    "How RBAC limits what each administrator can open.",
    `Use **Administration** → **Roles & permissions** to define custom roles. Each page requires read or write permission. The super administrator bypasses restrictions. Multi-factor authentication is not enabled yet.`,
  ),
  a(
    "admin-school-setup-checklist",
    "admin-getting-started",
    "School setup checklist",
    "Recommended order after onboarding.",
    `1. School profile and branding\n2. Academic years (activate one)\n3. Working days and school calendar\n4. Classes, sections, subjects, grading\n5. Help & Support contact for portals\n6. People (students, teachers, parents)`,
    { readingMinutes: 4 },
  ),

  // School setup (matches School Setup sidebar: profile → years → working days → calendar → help)
  a(
    "admin-configure-school-profile",
    "admin-school-setup",
    "School profile",
    "Name, contact details, address, description, logo, banner, principal signature, and school seal.",
    `Use **School Setup** → **School profile** to manage your school's identity and branding.

## What you can configure

- School name, contact email and phone, and postal address
- Short description shown on portals where configured
- Logo and banner images for admissions and branding flows
- Principal signature and school seal used on PDFs such as hall tickets and report cards

School code and board are usually fixed after your school is provisioned on MMK.

## Tips

- Upload clear logo and seal images on a plain background for best PDF results.
- Save after each section; image uploads may take a moment on slower connections.`,
    {
      moduleKey: "/school-setup/profile",
      keywords: ["school profile", "logo", "banner", "branding", "seal", "signature"],
      readingMinutes: 5,
    },
  ),
  a(
    "admin-academic-years",
    "admin-school-setup",
    "Academic years",
    "Create academic years, set date ranges, and choose which year is active for daily work.",
    `Open **School Setup** → **Academic years**.

1. Add a year with its start and end dates.
2. **Activate** the year your staff should use for enrollment, timetables, attendance, and fees.
3. When a year closes, deactivate it so new work targets the correct year.

Most modules scope data to the active academic year. Complete this step early in onboarding.`,
    {
      moduleKey: "/school-setup/academic-years",
      keywords: ["academic year", "active year", "terms"],
      readingMinutes: 4,
    },
  ),
  a(
    "admin-shifts-working-days",
    "admin-school-setup",
    "Working days",
    "Set the default weekly working pattern for the school.",
    `Open **School Setup** → **Working days** to choose which weekdays count as instructional days.

Working days feed timetable scheduling and attendance expectations. Align this with your bell schedule and local regulations before building timetables.`,
    {
      moduleKey: "/school-setup/working-days",
      keywords: ["working days", "week", "shifts"],
    },
  ),
  a(
    "admin-school-calendar",
    "admin-school-setup",
    "School calendar",
    "Manage holidays and events. Indian national holidays can be applied by default.",
    `Open **School Setup** → **School calendar** to add holidays and school events.

- Apply Indian national holidays in one action when appropriate for your institution.
- Add local or school-specific closures so attendance and timetable views stay accurate.`,
    {
      moduleKey: "/school-setup/calendar",
      keywords: ["calendar", "holidays", "events"],
    },
  ),
  a(
    "admin-configure-help-support-contact",
    "admin-school-setup",
    "Help & Support",
    "Portal support email and phone shown to families and staff on student, parent, and teacher portals.",
    `Open **School Setup** → **Help & Support**.

Set the email and phone families should use for **your school's** operational questions (separate from MMK product support at the bottom of this Help center).

Enable each channel only after the value is valid. Optionally add office hours and a short message. Use preview to confirm what portals display.`,
    {
      moduleKey: "/school-setup/help-support",
      keywords: ["help", "support", "contact"],
    },
  ),

  // Academic management
  a(
    "admin-classes-sections-subjects",
    "admin-academic-management",
    "Classes, sections, and subjects",
    "Academic structure for enrollment and exams.",
    `**Academic Management** → **Classes and sections** for grades and year-specific sections. **Subjects** maintains the catalogue. Copy sections from the prior year when rolling forward.`,
    { moduleKey: "/academic-management/classes" },
  ),

  // Students
  a(
    "admin-add-student",
    "admin-student-management",
    "How to add a student",
    "Register a new student from the directory.",
    `**Student Management** → **Student directory** → **Add student**. Complete identity, enrollment, parents, and portal account fields. Save to create records and credentials.`,
  ),
  a(
    "admin-student-profile",
    "admin-student-management",
    "View and edit student profiles",
    "Open a student from the directory.",
    `Search or filter the directory, open a row, edit allowed fields, manage guardians, documents, and portal status. Archive when a student leaves.`,
  ),
  a(
    "admin-student-promotion",
    "admin-student-management",
    "Promote students to the next grade",
    "Section-level promotion wizard.",
    `**Promotion** - choose source academic year/section and target class. Review students, adjust targets, confirm promotion into the new year.`,
  ),
  a(
    "admin-student-enrollment",
    "admin-student-management",
    "Enroll admitted applicants",
    "Move accepted applications into student records.",
    `**Enrollment** lists accepted admission applications. Confirm placement manually; the system does not auto-enroll on accept alone.`,
  ),

  // Student import
  a(
    "admin-import-students-excel",
    "admin-student-import",
    "Import students using Excel or CSV",
    "Bulk import from the student directory.",
    `Download template → fill admission, class, parent columns → upload → fix validation → confirm. Each row needs at least one parent/guardian.`,
    { readingMinutes: 6 },
  ),
  a(
    "admin-student-import-templates",
    "admin-student-import",
    "Student import templates",
    "Download CSV or Excel from the bulk import sheet.",
    `Do not rename header rows. Use grade/section names matching **Academic Management** for the import academic year.`,
  ),
  a(
    "admin-student-import-errors",
    "admin-student-import",
    "Student import validation errors",
    "Read the preview and error report.",
    `Errors show per row. Download error report after validation. Fix duplicates, unknown sections, and parent phone format before confirming.`,
    { isFaq: true },
  ),

  // Teachers
  a(
    "admin-add-teacher",
    "admin-teacher-management",
    "How to add a teacher",
    "Create staff and portal access.",
    `**Teacher Management** → **Teachers directory** → **Add teacher**. Complete employment details and portal username. Initial password follows school policy.`,
  ),
  a(
    "admin-teacher-departments",
    "admin-teacher-management",
    "Departments",
    "Organize staff units.",
    `**Departments** - create departments, assign heads, archive unused.`,
  ),
  a(
    "admin-import-teachers",
    "admin-teacher-import",
    "Import teachers using Excel or CSV",
    "Bulk staff import from teacher directory.",
    `Open **Bulk import**, download template, fill required columns, upload, review, confirm. Portal usernames and temporary passwords follow the same rules as single add.`,
    { readingMinutes: 5 },
  ),

  // Parents
  a(
    "admin-parent-directory",
    "admin-parent-management",
    "Parent directory and linking",
    "Guardians and multiple children.",
    `**Parent Management** → **Parent directory**. Add parents, link students, update phones used for portal login. Parent bulk import is not available.`,
  ),
  a(
    "admin-parent-portal-access",
    "admin-parent-management",
    "Parent portal access",
    "Credentials and child visibility.",
    `Parents sign in with phone-based usernames where configured. Link all children to one parent account so the child switcher works.`,
  ),

  // Export
  a(
    "admin-export-students",
    "admin-data-export",
    "Download student data",
    "Export from the student directory.",
    `Open **Download** on the directory, choose CSV or Excel, optional columns and filters.`,
  ),
  a(
    "admin-export-teachers-parents",
    "admin-data-export",
    "Download teacher and parent data",
    "Same pattern on respective directories.",
    `Use export on **Teachers** or **Parents** directory. Parent exports include linked children per school rules.`,
  ),

  // Admissions
  a(
    "admin-admission-applications",
    "admin-admissions",
    "Review admission applications",
    "Applications tab workflow.",
    `**Admission Management** → **Applications** - open submissions, review documents, request corrections, update status. Correction deadlines do not auto-reject.`,
  ),
  a(
    "admin-admission-enquiries",
    "admin-admissions",
    "Admission enquiries",
    "Separate channel from applicant messages.",
    `**Enquiries** handles public and parent queries tracked for staff follow-up.`,
  ),
  a(
    "admin-admission-website",
    "admin-admissions",
    "Public admission website",
    "Draft, preview, and publish marketing pages.",
    `**Public website** and **Admissions portal** builders configure branding, form, cycles, and custom domains.`,
    { readingMinutes: 5 },
  ),

  // Timetable
  a(
    "admin-timetable-rooms-periods",
    "admin-timetable",
    "Rooms, periods, and bell schedule",
    "Infrastructure for scheduling.",
    `Add **Rooms**, configure periods and bell schedule on the timetable page tabs (section, teacher, periods).`,
  ),
  a(
    "admin-timetable-build",
    "admin-timetable",
    "Create and edit timetables",
    "Assign teachers to section periods.",
    `Use timetable tabs to assign subjects and teachers. Resolve conflicts shown by the system before publishing to portals.`,
    { readingMinutes: 5 },
  ),

  // Attendance
  a(
    "admin-student-attendance",
    "admin-attendance",
    "Mark student attendance",
    "School-level student registers.",
    `**Attendance Management** → **Student attendance** - mark by section/date. Teachers can also submit class registers from the teacher portal.`,
  ),
  a(
    "admin-teacher-attendance",
    "admin-attendance",
    "Mark teacher attendance",
    "Staff daily attendance.",
    `**Teacher attendance** records staff presence separately from students.`,
  ),

  // Examinations
  a(
    "admin-create-examination",
    "admin-examinations",
    "Create examinations and schedules",
    "Examination tab workflow.",
    `**Examinations** - define structures, schedule exams, open marks entry, publish results. Use tabs on the examinations page.`,
    { readingMinutes: 6 },
  ),
  a(
    "admin-hall-tickets",
    "admin-examinations",
    "Hall tickets and exam timetables",
    "Publish PDFs to student and parent portals.",
    `**Exam Timetable & Hall Tickets** - build timetable, configure PDF settings, publish hall tickets. Regenerate when schedules change.`,
  ),

  // Report cards
  a(
    "admin-report-cards",
    "admin-report-cards",
    "Generate and publish report cards",
    "Preview class and student reports.",
    `**Report cards** tab - review marks, configure settings, publish so portals show PDFs. Unpublished cards remain hidden.`,
  ),

  // Learning
  a(
    "admin-homework-management",
    "admin-learning",
    "Homework management",
    "School-wide view of homework.",
    `**Learning & Classroom** → **Homework** - oversee assignments; teachers create daily work from the teacher portal.`,
  ),

  // Fees
  a(
    "admin-fee-structures",
    "admin-fee-management",
    "Fee heads and structures",
    "Configure class fee assignments.",
    `**Fee Management** → **Structures** - fee heads, structures, assign to students.`,
  ),
  a(
    "admin-fee-collections",
    "admin-fee-management",
    "Collections and payment providers",
    "Record payments and enable online pay.",
    `**Collections** for dues and receipts. Configure Paytm/Razorpay under **Settings & Permissions** → **Payment gateways** and activate one provider.`,
  ),

  // Transport
  a(
    "admin-transport-routes",
    "admin-transport",
    "Routes and vehicles",
    "Plan transport shown in portals.",
    `Register **Vehicles**, create **Routes** with stops and times. Portals read published routes.`,
  ),

  // Communication
  a(
    "admin-announcements",
    "admin-communication",
    "Publish announcements",
    "Target teachers, parents, or students.",
    `**Communication** → **Announcements** - draft, choose audiences, publish. Platform announcements arrive separately.`,
  ),
  a(
    "admin-notifications-inbox",
    "admin-communication",
    "Notifications inbox",
    "In-app alerts when signed in.",
    `**Notifications** lists delivery for your administrator account.`,
  ),

  // Reports
  a(
    "admin-report-catalogue",
    "admin-reports",
    "Report catalogue",
    "Operational exports and PDFs.",
    `**Reports & Analytics** → **Report catalogue** - filter, choose format, open source modules for live data.`,
  ),

  // Security
  a(
    "admin-security-settings",
    "admin-security",
    "Security and audit",
    "Password, sessions, and audit log.",
    `**Settings & Permissions** → **Security** for password and sessions. **Audit** shows administrative actions with before/after snapshots. MFA is not enabled yet.`,
  ),
  a(
    "admin-admin-directory-rbac",
    "admin-security",
    "Administrator accounts and roles",
    "Delegate access safely.",
    `**Administration** → **Admin directory** and **Roles & permissions**. Grant least privilege per role.`,
  ),

  // Troubleshooting
  a(
    "admin-troubleshoot-import-validation",
    "admin-troubleshooting",
    "CSV or Excel import validation errors",
    "Fix spreadsheet imports.",
    `Fresh template, matching headers, valid grades/sections, unique admission numbers. See student/teacher import guides.`,
    { isFaq: true },
  ),
  a(
    "admin-troubleshoot-portal-login",
    "admin-troubleshooting",
    "Student or parent cannot log in",
    "Credentials and account status.",
    `Verify portal account exists, password not expired, student active. Reset credentials from the profile. Check Help & Support contact is configured for user guidance.`,
  ),
  a(
    "admin-troubleshoot-hall-ticket",
    "admin-troubleshooting",
    "Hall ticket not visible in portal",
    "Publishing checklist.",
    `Confirm exam timetable published, hall ticket batch generated and published, student enrolled in examination scope.`,
  ),
  a(
    "admin-troubleshoot-permission-denied",
    "admin-troubleshooting",
    "Permission denied in School Admin",
    "RBAC denial for an administrator.",
    `An admin lacks read/write on that module. Super admin or a role with permission must grant access under **Roles & permissions**.`,
    { isFaq: true },
  ),
]