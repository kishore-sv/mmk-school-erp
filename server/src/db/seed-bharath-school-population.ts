/**
 * Seeds Bharath School with students, parents, teachers, and assignments.
 * Run: `bun src/db/seed-bharath-school-population.ts`
 */
import { and, asc, count, eq, ilike } from "drizzle-orm"

import { loadEnv } from "../config/env"
import { hashPassword } from "../features/platform/auth/password"
import { hashInitialParentPasswordFromChildDob } from "../features/school/parents/parent-credentials"
import { formatPortalLoginUsername } from "../features/school/portal/portal-login-username"
import { hashInitialStudentPassword } from "../features/school/students/student-credentials"
import { normalizeTeacherLoginUsername } from "../features/school/teachers/teacher-credentials"
import { getDb } from "./index"
import {
  academicYears,
  classTeacherAssignments,
  grades,
  guardianRelationships,
  parentAccounts,
  parentProfiles,
  schoolParentCounters,
  schoolPortalLoginCounters,
  schoolStaffCounters,
  schoolStudentCounters,
  schools,
  sections,
  staffAccounts,
  staffProfiles,
  studentAccounts,
  studentEnrollments,
  students,
  subjects,
  teacherSectionAssignments,
  teacherSubjectAssignments,
} from "./schema"

loadEnv()

const SCHOOL_CODE = "BHARATH-SCHOOL"
const STUDENTS_PER_SECTION = 30
const EXPECTED_STUDENT_COUNT = 10 * STUDENTS_PER_SECTION
const EXPECTED_TEACHER_COUNT = 16
const TEACHER_PORTAL_PASSWORD = "Reset@2009"

const SUBJECT_TEACHER_SEED = [
  { subjectCode: "english", emailLocal: "bharathschool.english", firstName: "Anita", lastName: "Iyer" },
  { subjectCode: "hindi", emailLocal: "bharathschool.hindi", firstName: "Rahul", lastName: "Sharma" },
  { subjectCode: "maths", emailLocal: "bharathschool.maths", firstName: "Deepak", lastName: "Menon" },
  { subjectCode: "science", emailLocal: "bharathschool.science", firstName: "Sneha", lastName: "Reddy" },
  { subjectCode: "social-science", emailLocal: "bharathschool.social", firstName: "Manoj", lastName: "Das" },
  { subjectCode: "kannada", emailLocal: "bharathschool.kannada", firstName: "Geetha", lastName: "Rao" },
] as const

const CLASS_TEACHER_FIRST = [
  "Malathi",
  "Chandra",
  "Uma",
  "Kiran",
  "Nalini",
  "Vijay",
  "Padma",
  "Arun",
  "Rekha",
  "Satish",
] as const

const CLASS_TEACHER_LAST = [
  "Krishnan",
  "Babu",
  "Nair",
  "Pillai",
  "Sundaram",
  "Gopal",
  "Varma",
  "Joshi",
  "Naidu",
  "Desai",
] as const

type Placement = {
  gradeId: string
  gradeCode: string
  gradeOrder: number
  sectionId: string
}

const UNSPLASH_PORTRAITS = [
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1519345182560-3f2917c472ef?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1539571696357-5a90c93a233e?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1607746882042-944635dfe10e?w=256&h=256&fit=crop&crop=faces",
  "https://images.unsplash.com/photo-1619895862022-09114b41f16f?w=256&h=256&fit=crop&crop=faces",
] as const

const MALE_FIRST = [
  "Arjun",
  "Karthik",
  "Vikram",
  "Sanjay",
  "Pranav",
  "Rohit",
  "Aditya",
  "Naveen",
  "Harish",
  "Ganesh",
  "Suresh",
  "Dinesh",
  "Ramesh",
  "Kumar",
  "Senthil",
] as const

const FEMALE_FIRST = [
  "Priya",
  "Divya",
  "Lakshmi",
  "Meena",
  "Anitha",
  "Kavya",
  "Nithya",
  "Swathi",
  "Deepa",
  "Pooja",
  "Sangeetha",
  "Revathi",
  "Shalini",
  "Janani",
  "Harini",
] as const

const LAST_NAMES = [
  "Rajendran",
  "Subramanian",
  "Venkatesh",
  "Murugan",
  "Krishnan",
  "Selvam",
  "Pandian",
  "Ramachandran",
  "Balaji",
  "Shanmugam",
] as const

type Tx = Pick<ReturnType<typeof getDb>, "select" | "insert" | "update">

function portraitUrl(index: number): string {
  return UNSPLASH_PORTRAITS[index % UNSPLASH_PORTRAITS.length]!
}

function displayName(first: string, middle: string | null, last: string) {
  return [first, middle, last].filter(Boolean).join(" ")
}

function studentDobForGrade(gradeOrder: number, roll: number): string {
  const birthYear = 2026 - (5 + gradeOrder)
  const month = ((roll * 7 + gradeOrder) % 12) + 1
  const day = ((roll * 3 + gradeOrder) % 27) + 1
  return `${birthYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function rollLabel(roll: number): string {
  return String(roll).padStart(2, "0")
}

async function reserveCounter(
  tx: Tx,
  table: typeof schoolStudentCounters | typeof schoolParentCounters | typeof schoolPortalLoginCounters,
  schoolId: string,
  count: number,
): Promise<number> {
  const [row] = await tx.select().from(table).where(eq(table.schoolId, schoolId)).limit(1)
  let start: number
  if (!row) {
    start = 1
    await tx.insert(table).values({ schoolId, nextNumber: start + count })
  } else {
    start = row.nextNumber
    await tx
      .update(table)
      .set({ nextNumber: start + count })
      .where(eq(table.schoolId, schoolId))
  }
  return start
}

type ParentRecord = {
  id: string
  phone: string
  fullName: string
}

async function upsertParentByPhone(
  tx: Tx,
  schoolId: string,
  parentNumber: string,
  data: {
    fullName: string
    firstName: string
    lastName: string
    gender: "male" | "female"
    phone: string
    email: string
    occupation: string
    photoIndex: number
  },
  phoneCache: Map<string, string>,
): Promise<ParentRecord> {
  const cached = phoneCache.get(data.phone)
  if (cached) {
    return { id: cached, phone: data.phone, fullName: data.fullName }
  }
  const [existing] = await tx
    .select({ id: parentProfiles.id, fullName: parentProfiles.fullName })
    .from(parentProfiles)
    .where(and(eq(parentProfiles.schoolId, schoolId), eq(parentProfiles.phone, data.phone)))
    .limit(1)
  if (existing) {
    phoneCache.set(data.phone, existing.id)
    return { id: existing.id, phone: data.phone, fullName: existing.fullName }
  }
  const [created] = await tx
    .insert(parentProfiles)
    .values({
      schoolId,
      parentNumber,
      firstName: data.firstName,
      lastName: data.lastName,
      fullName: data.fullName,
      gender: data.gender,
      dateOfBirth: "1985-06-15",
      photoObjectKey: portraitUrl(data.photoIndex),
      phone: data.phone,
      phoneAlt: null,
      email: data.email,
      occupation: data.occupation,
      addressLine1: "12 Bharath Nagar Main Road",
      addressLine2: "Near Town Bus Stand",
      city: "Coimbatore",
      state: "Tamil Nadu",
      postalCode: "641001",
      country: "India",
    })
    .returning({ id: parentProfiles.id })
  phoneCache.set(data.phone, created!.id)
  return { id: created!.id, phone: data.phone, fullName: data.fullName }
}

function usesSiblingParents(gradeCode: string, roll: number) {
  return roll === 1 && (gradeCode === "9" || gradeCode === "10")
}

function usesFiveChildFamily(gradeCode: string, roll: number) {
  return roll === STUDENTS_PER_SECTION && ["1", "2", "3", "4", "5"].includes(gradeCode)
}

const SIBLING_PARENTS = {
  fatherPhone: "9900100901",
  motherPhone: "9900100902",
  fatherName: "Ravi Kumar",
  motherName: "Priya Ravi",
} as const

const FIVE_CHILD_PARENTS = {
  fatherPhone: "9900100501",
  motherPhone: "9900100502",
  fatherName: "Murugan Selvam",
  motherName: "Kamala Murugan",
} as const

/** Kamala Murugan's five children (roll 30, grades 1–5) — real demo photos, not Unsplash. */
const FIVE_CHILD_FAMILY_STUDENTS: Record<
  string,
  { firstName: string; middleName: string | null; lastName: string; gender: "male" | "female"; photoUrl: string }
> = {
  "1": {
    firstName: "Mohan",
    middleName: null,
    lastName: "A",
    gender: "male",
    photoUrl:
      "https://university-student-photos.s3.ap-south-1.amazonaws.com/064/student_photos/20231CSE0273.jpg",
  },
  "2": {
    firstName: "Hematha",
    middleName: null,
    lastName: "Meka",
    gender: "female",
    photoUrl:
      "https://university-student-photos.s3.ap-south-1.amazonaws.com/064/student_photos/20231CSE0225.jpg",
  },
  "3": {
    firstName: "Yeshwanth",
    middleName: null,
    lastName: "Meka",
    gender: "male",
    photoUrl:
      "https://university-student-photos.s3.ap-south-1.amazonaws.com/064/student_photos/20231CSE0223.jpg",
  },
  "4": {
    firstName: "Mahesha",
    middleName: "B",
    lastName: "R",
    gender: "female",
    photoUrl:
      "https://university-student-photos.s3.ap-south-1.amazonaws.com/064/student_photos/20231IST0103.jpg",
  },
  "5": {
    firstName: "Nikhil",
    middleName: null,
    lastName: "Kumar",
    gender: "male",
    photoUrl:
      "https://university-student-photos.s3.ap-south-1.amazonaws.com/064/student_photos/20231IST0081.jpg",
  },
}

async function loadPlacements(schoolId: string, activeYearId: string): Promise<Placement[]> {
  const db = getDb()
  const gradeRows = await db
    .select()
    .from(grades)
    .where(eq(grades.schoolId, schoolId))
    .orderBy(asc(grades.displayOrder))

  const placements: Placement[] = []
  for (const grade of gradeRows) {
    const [section] = await db
      .select()
      .from(sections)
      .where(
        and(
          eq(sections.schoolId, schoolId),
          eq(sections.gradeId, grade.id),
          eq(sections.academicYearId, activeYearId),
        ),
      )
      .limit(1)
    if (!section) {
      throw new Error(`No section found for grade ${grade.code} in the active academic year.`)
    }
    placements.push({
      gradeId: grade.id,
      gradeCode: grade.code,
      gradeOrder: grade.displayOrder,
      sectionId: section.id,
    })
  }
  return placements
}

async function seedTeachers(
  school: typeof schools.$inferSelect,
  activeYearId: string,
  placements: Placement[],
) {
  const db = getDb()
  const [{ value: existingStaff }] = await db
    .select({ value: count() })
    .from(staffProfiles)
    .where(eq(staffProfiles.schoolId, school.id))

  if (existingStaff >= EXPECTED_TEACHER_COUNT) {
    console.log(
      `Bharath school already has ${existingStaff} teachers (expected ${EXPECTED_TEACHER_COUNT}). Skipping teacher seed.`,
    )
    return
  }
  if (existingStaff > 0) {
    throw new Error(
      `Bharath school has ${existingStaff} teachers but seed expects 0 or a full run (${EXPECTED_TEACHER_COUNT}).`,
    )
  }

  const subjectRows = await db.select().from(subjects).where(eq(subjects.schoolId, school.id))
  if (subjectRows.length < 6) {
    throw new Error("Bharath school needs 6 subjects configured before teacher seed.")
  }

  const subjectByCode = new Map(subjectRows.map((row) => [row.code, row]))
  for (const item of SUBJECT_TEACHER_SEED) {
    if (!subjectByCode.has(item.subjectCode)) {
      throw new Error(`Subject ${item.subjectCode} was not found for Bharath school.`)
    }
  }

  const teacherPasswordHash = await hashPassword(TEACHER_PORTAL_PASSWORD)
  const joiningDate = "2024-06-01"
  let staffSeq = 1

  await db.transaction(async (tx) => {
    const staffCounterStart = await reserveCounter(tx, schoolStaffCounters, school.id, EXPECTED_TEACHER_COUNT)

    for (let index = 0; index < SUBJECT_TEACHER_SEED.length; index++) {
      const item = SUBJECT_TEACHER_SEED[index]!
      const subject = subjectByCode.get(item.subjectCode)!
      const staffNumber = `T-${String(staffCounterStart + staffSeq - 1).padStart(6, "0")}`
      staffSeq += 1
      const workEmail = `${item.emailLocal}@gmail.com`
      const display = `${item.firstName} ${item.lastName}`

      const [staff] = await tx
        .insert(staffProfiles)
        .values({
          schoolId: school.id,
          employeeId: staffNumber,
          staffNumber,
          firstName: item.firstName,
          lastName: item.lastName,
          displayName: display,
          dateOfBirth: "1988-03-20",
          gender: index % 2 === 0 ? "female" : "male",
          photoObjectKey: portraitUrl(70 + index),
          personalEmail: workEmail,
          personalPhone: `9876500${String(100 + index).padStart(3, "0")}`,
          designation: `${subject.name} Teacher`,
          employmentType: "full_time",
          employmentStatus: "active",
          joiningDate,
          workEmail,
          workPhone: "9876510000",
          qualification: "B.Ed",
          specialization: subject.name,
          yearsExperience: 6 + index,
          addressLine1: "45 Bharath School Staff Quarters",
          city: "Coimbatore",
          state: "Tamil Nadu",
          postalCode: "641035",
          country: "India",
        })
        .returning({ id: staffProfiles.id })

      for (const placement of placements) {
        await tx.insert(teacherSubjectAssignments).values({
          schoolId: school.id,
          staffId: staff!.id,
          academicYearId: activeYearId,
          subjectId: subject.id,
          gradeId: placement.gradeId,
          sectionId: placement.sectionId,
          isPrimary: true,
          status: "active",
        })
      }

      await tx.insert(staffAccounts).values({
        schoolId: school.id,
        staffId: staff!.id,
        loginUsername: normalizeTeacherLoginUsername(workEmail),
        passwordHash: teacherPasswordHash,
        mustChangePassword: false,
        status: "active",
      })
    }

    for (let index = 0; index < placements.length; index++) {
      const placement = placements[index]!
      const firstName = CLASS_TEACHER_FIRST[index]!
      const lastName = CLASS_TEACHER_LAST[index]!
      const staffNumber = `T-${String(staffCounterStart + staffSeq - 1).padStart(6, "0")}`
      staffSeq += 1
      const workEmail = `bharathschool.ct${placement.gradeCode}@gmail.com`
      const display = `${firstName} ${lastName}`

      const [staff] = await tx
        .insert(staffProfiles)
        .values({
          schoolId: school.id,
          employeeId: staffNumber,
          staffNumber,
          firstName,
          lastName,
          displayName: display,
          dateOfBirth: "1986-07-10",
          gender: index % 2 === 0 ? "female" : "male",
          photoObjectKey: portraitUrl(90 + index),
          personalEmail: workEmail,
          personalPhone: `9876600${String(100 + index).padStart(3, "0")}`,
          designation: "Class Teacher",
          employmentType: "full_time",
          employmentStatus: "active",
          joiningDate,
          workEmail,
          workPhone: "9876510100",
          qualification: "M.Ed",
          specialization: `Grade ${placement.gradeCode}`,
          yearsExperience: 8 + index,
          addressLine1: "45 Bharath School Staff Quarters",
          city: "Coimbatore",
          state: "Tamil Nadu",
          postalCode: "641035",
          country: "India",
        })
        .returning({ id: staffProfiles.id })

      await tx.insert(teacherSectionAssignments).values({
        schoolId: school.id,
        staffId: staff!.id,
        academicYearId: activeYearId,
        gradeId: placement.gradeId,
        sectionId: placement.sectionId,
        status: "active",
      })

      await tx.insert(classTeacherAssignments).values({
        schoolId: school.id,
        staffId: staff!.id,
        academicYearId: activeYearId,
        gradeId: placement.gradeId,
        sectionId: placement.sectionId,
        status: "active",
      })

      await tx.insert(staffAccounts).values({
        schoolId: school.id,
        staffId: staff!.id,
        loginUsername: normalizeTeacherLoginUsername(workEmail),
        passwordHash: teacherPasswordHash,
        mustChangePassword: false,
        status: "active",
      })
    }
  })

  console.log(`Teachers seeded: ${SUBJECT_TEACHER_SEED.length} subject + ${placements.length} class teachers.`)
  console.log(`Teacher portal login: work Gmail address, password ${TEACHER_PORTAL_PASSWORD}`)
}

async function main() {
  const db = getDb()
  const [school] = await db.select().from(schools).where(ilike(schools.schoolCode, SCHOOL_CODE)).limit(1)
  if (!school) {
    throw new Error(`School ${SCHOOL_CODE} was not found. Create it first.`)
  }

  const [activeYear] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.status, "active")))
    .limit(1)
  if (!activeYear) {
    throw new Error("Activate an academic year for Bharath school before seeding.")
  }

  const placements = await loadPlacements(school.id, activeYear.id)

  const [{ value: existingStudents }] = await db
    .select({ value: count() })
    .from(students)
    .where(eq(students.schoolId, school.id))

  const phoneCache = new Map<string, string>()
  let totalStudents = 0
  let totalParents = 0
  const studentIds: string[] = []
  const primaryParentByStudent = new Map<string, { parentId: string; childDob: string }>()

  if (existingStudents >= EXPECTED_STUDENT_COUNT) {
    console.log(
      `Bharath school already has ${existingStudents} students (expected ${EXPECTED_STUDENT_COUNT}). Skipping student seed.`,
    )
  } else if (existingStudents > 0) {
    throw new Error(
      `Bharath school has ${existingStudents} students but seed expects 0 or a full run. Remove partial data or adjust the script.`,
    )
  } else {
  for (const placement of placements) {
    await db.transaction(async (tx) => {
      const studentsInSection = STUDENTS_PER_SECTION
      const guardiansPerStudent = 2
      const parentSlots = studentsInSection * guardiansPerStudent
      const studentCounterStart = await reserveCounter(tx, schoolStudentCounters, school.id, studentsInSection)
      const parentCounterStart = await reserveCounter(tx, schoolParentCounters, school.id, parentSlots)
      const portalCounterStart = await reserveCounter(
        tx,
        schoolPortalLoginCounters,
        school.id,
        studentsInSection,
      )

      let parentSeq = parentCounterStart
      let portalSeq = portalCounterStart

      for (let roll = 1; roll <= STUDENTS_PER_SECTION; roll++) {
        const studentIndex = totalStudents + roll
        const isFemale = studentIndex % 3 === 0
        const fiveChild = usesFiveChildFamily(placement.gradeCode, roll)
          ? FIVE_CHILD_FAMILY_STUDENTS[placement.gradeCode]
          : undefined
        const firstName = fiveChild
          ? fiveChild.firstName
          : isFemale
            ? FEMALE_FIRST[(studentIndex + placement.gradeOrder) % FEMALE_FIRST.length]!
            : MALE_FIRST[(studentIndex + placement.gradeOrder) % MALE_FIRST.length]!
        const lastName = fiveChild
          ? fiveChild.lastName
          : LAST_NAMES[(studentIndex * 3 + placement.gradeOrder) % LAST_NAMES.length]!
        const middleName = fiveChild ? fiveChild.middleName : roll % 5 === 0 ? "Kumar" : null
        const dob = studentDobForGrade(placement.gradeOrder, roll)
        const studentNumber = `S-${String(studentCounterStart + roll - 1).padStart(6, "0")}`
        const gender = fiveChild ? fiveChild.gender : isFemale ? "female" : "male"
        const bloodGroups = ["A+", "B+", "O+", "AB+", "A-", "O-"] as const

        const [student] = await tx
          .insert(students)
          .values({
            schoolId: school.id,
            studentNumber,
            admissionNumber: `ADM-${placement.gradeCode}-${rollLabel(roll)}`,
            firstName,
            middleName,
            lastName,
            displayName: displayName(firstName, middleName, lastName),
            dateOfBirth: dob,
            gender,
            bloodGroup: bloodGroups[studentIndex % bloodGroups.length],
            photoObjectKey: fiveChild ? fiveChild.photoUrl : portraitUrl(studentIndex),
            nationality: "Indian",
            motherTongue: "Tamil",
            previousSchool: placement.gradeOrder > 1 ? "Bharath Primary Wing" : null,
            addressLine1: `${roll} Bharath Nagar ${placement.gradeCode}th Street`,
            addressLine2: "Saravanampatti",
            city: "Coimbatore",
            state: "Tamil Nadu",
            postalCode: "641035",
            country: "India",
            casteCategory: "BC",
            community: "General",
          })
          .returning({ id: students.id })

        await tx.insert(studentEnrollments).values({
          schoolId: school.id,
          studentId: student!.id,
          academicYearId: activeYear.id,
          gradeId: placement.gradeId,
          sectionId: placement.sectionId,
          rollNumber: rollLabel(roll),
        })

        const loginUsername = formatPortalLoginUsername(school.schoolCode, portalSeq)
        portalSeq += 1
        const passwordHash = await hashInitialStudentPassword(dob)
        await tx.insert(studentAccounts).values({
          schoolId: school.id,
          studentId: student!.id,
          loginUsername,
          passwordHash,
          mustChangePassword: true,
          status: "active",
        })

        studentIds.push(student!.id)

        let fatherPhone: string
        let motherPhone: string
        let fatherName: string
        let motherName: string
        let fatherPhoto = studentIndex + 40
        let motherPhoto = studentIndex + 55

        if (usesSiblingParents(placement.gradeCode, roll)) {
          fatherPhone = SIBLING_PARENTS.fatherPhone
          motherPhone = SIBLING_PARENTS.motherPhone
          fatherName = SIBLING_PARENTS.fatherName
          motherName = SIBLING_PARENTS.motherName
          fatherPhoto = 2
          motherPhoto = 3
        } else if (usesFiveChildFamily(placement.gradeCode, roll)) {
          fatherPhone = FIVE_CHILD_PARENTS.fatherPhone
          motherPhone = FIVE_CHILD_PARENTS.motherPhone
          fatherName = FIVE_CHILD_PARENTS.fatherName
          motherName = FIVE_CHILD_PARENTS.motherName
          fatherPhoto = 10
          motherPhoto = 11
        } else {
          const phoneBase = 9100000000 + placement.gradeOrder * 100 + roll * 2
          fatherPhone = String(phoneBase)
          motherPhone = String(phoneBase + 1)
          fatherName = `${lastName} ${firstName === isFemale ? "Raj" : firstName}'s Father`
          motherName = `${lastName} ${firstName}'s Mother`
        }

        const fatherParentNumber = `P-${String(parentSeq).padStart(6, "0")}`
        parentSeq += 1
        const motherParentNumber = `P-${String(parentSeq).padStart(6, "0")}`
        parentSeq += 1

        const father = await upsertParentByPhone(
          tx,
          school.id,
          fatherParentNumber,
          {
            fullName: fatherName,
            firstName: fatherName.split(" ")[0]!,
            lastName: lastName,
            gender: "male",
            phone: fatherPhone,
            email: `parent.f.${placement.gradeCode}.${roll}@bharath-school.local`,
            occupation: "Business",
            photoIndex: fatherPhoto,
          },
          phoneCache,
        )

        const mother = await upsertParentByPhone(
          tx,
          school.id,
          motherParentNumber,
          {
            fullName: motherName,
            firstName: motherName.split(" ")[0]!,
            lastName: lastName,
            gender: "female",
            phone: motherPhone,
            email: `parent.m.${placement.gradeCode}.${roll}@bharath-school.local`,
            occupation: "Homemaker",
            photoIndex: motherPhoto,
          },
          phoneCache,
        )

        await tx.insert(guardianRelationships).values([
          {
            schoolId: school.id,
            studentId: student!.id,
            parentProfileId: father.id,
            relationshipType: "father",
            isPrimary: true,
            isEmergencyContact: true,
          },
          {
            schoolId: school.id,
            studentId: student!.id,
            parentProfileId: mother.id,
            relationshipType: "mother",
            isPrimary: false,
            isEmergencyContact: true,
          },
        ])

        primaryParentByStudent.set(student!.id, { parentId: father.id, childDob: dob })
      }
    })

    totalStudents += STUDENTS_PER_SECTION
    console.log(`Seeded grade ${placement.gradeCode} section (${STUDENTS_PER_SECTION} students).`)
  }

  totalParents = phoneCache.size

  await db.transaction(async (tx) => {
    const parentIds = [...new Set(phoneCache.values())]
    const portalStart = await reserveCounter(tx, schoolPortalLoginCounters, school.id, parentIds.length)
    let portalSeq = portalStart

    for (const parentId of parentIds) {
      const [existingAccount] = await tx
        .select({ id: parentAccounts.id })
        .from(parentAccounts)
        .where(and(eq(parentAccounts.schoolId, school.id), eq(parentAccounts.parentProfileId, parentId)))
        .limit(1)
      if (existingAccount) {
        continue
      }

      const [link] = await tx
        .select({ studentId: guardianRelationships.studentId })
        .from(guardianRelationships)
        .where(
          and(
            eq(guardianRelationships.schoolId, school.id),
            eq(guardianRelationships.parentProfileId, parentId),
            eq(guardianRelationships.isPrimary, true),
            eq(guardianRelationships.status, "active"),
          ),
        )
        .limit(1)

      let childDob = "2012-08-15"
      if (link) {
        const primary = primaryParentByStudent.get(link.studentId)
        if (primary?.childDob) {
          childDob = primary.childDob
        } else {
          const [studentRow] = await tx
            .select({ dateOfBirth: students.dateOfBirth })
            .from(students)
            .where(eq(students.id, link.studentId))
            .limit(1)
          childDob = studentRow?.dateOfBirth ?? childDob
        }
      }

      const loginUsername = formatPortalLoginUsername(school.schoolCode, portalSeq)
      portalSeq += 1
      const passwordHash = await hashInitialParentPasswordFromChildDob(childDob)
      await tx.insert(parentAccounts).values({
        schoolId: school.id,
        parentProfileId: parentId,
        loginUsername,
        passwordHash,
        mustChangePassword: true,
        status: "active",
      })
    }
  })

  const siblingFatherLinks = await db
    .select({ count: count() })
    .from(guardianRelationships)
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, school.id),
        eq(parentProfiles.phone, SIBLING_PARENTS.fatherPhone),
      ),
    )

  const fiveChildFatherLinks = await db
    .select({ count: count() })
    .from(guardianRelationships)
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .where(
      and(
        eq(guardianRelationships.schoolId, school.id),
        eq(parentProfiles.phone, FIVE_CHILD_PARENTS.fatherPhone),
      ),
    )

  console.log(`Done. Students: ${totalStudents}, unique parents: ${totalParents}.`)
  console.log(`Sibling family (grades 9 & 10 roll 01) — father links: ${siblingFatherLinks[0]?.count ?? 0}`)
  console.log(`Five-child family (grades 1–5 roll ${STUDENTS_PER_SECTION}) — father links: ${fiveChildFatherLinks[0]?.count ?? 0}`)
  }

  await seedTeachers(school, activeYear.id, placements)
}

await main()