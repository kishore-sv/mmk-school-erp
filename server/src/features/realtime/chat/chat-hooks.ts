import { log } from "../../../utils/logger"
import {
  reconcileClassTeacherAssignment,
  reconcileParentGuardianLinks,
  reconcileStudentChatMembership,
} from "./chat-provisioning.service"

export function scheduleChatReconcile(label: string, fn: () => Promise<void>): void {
  void fn().catch((error) => {
    log("error", "chat reconciliation failed", {
      label,
      message: error instanceof Error ? error.message : String(error),
    })
  })
}

export function afterStudentPlacementChange(input: {
  schoolId: string
  tenantId: string
  studentId: string
}): void {
  scheduleChatReconcile("student-placement", () =>
    reconcileStudentChatMembership({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      studentId: input.studentId,
    }),
  )
}

export function afterParentGuardianChange(input: {
  schoolId: string
  tenantId: string
  parentProfileId: string
}): void {
  scheduleChatReconcile("parent-guardian", () =>
    reconcileParentGuardianLinks({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      parentProfileId: input.parentProfileId,
    }),
  )
}

export function afterClassTeacherAssignmentChange(input: {
  schoolId: string
  tenantId: string
  academicYearId: string
  gradeId: string
  sectionId: string
}): void {
  scheduleChatReconcile("class-teacher", () =>
    reconcileClassTeacherAssignment({
      schoolId: input.schoolId,
      tenantId: input.tenantId,
      academicYearId: input.academicYearId,
      gradeId: input.gradeId,
      sectionId: input.sectionId,
    }),
  )
}