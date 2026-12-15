import { z } from "zod"

import { rupeesToPaise } from "../../../lib/money"

const uuid = z.string().uuid()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")

export const feeScopeQuerySchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
})

export const feeHeadCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().min(1).max(40),
  description: z.string().trim().max(2000).optional(),
  category: z
    .enum([
      "tuition",
      "transport",
      "uniform",
      "books",
      "examination",
      "laboratory",
      "admission",
      "activity",
      "other",
    ])
    .optional(),
  defaultMandatory: z.boolean().optional(),
  defaultRecurrence: z.enum(["one_time", "recurring"]).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
})

export const feeHeadUpdateSchema = feeHeadCreateSchema.partial().refine((v) => Object.keys(v).length > 0, {
  message: "No changes were provided.",
})

export const feeHeadListQuerySchema = z.object({
  status: z.enum(["active", "inactive", "archived"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
})

const rupeeAmount = z.union([
  z.string().trim().min(1),
  z.number().nonnegative(),
])

export const feeStructureCreateSchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  effectiveDate: isoDate.optional(),
  paymentMode: z.enum(["one_time", "installments"]).optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
  lateFeePolicy: z.record(z.string(), z.unknown()).optional(),
  items: z
    .array(
      z.object({
        feeHeadId: uuid,
        amountRupees: rupeeAmount,
        mandatory: z.boolean().optional(),
        recurrence: z.enum(["one_time", "recurring"]).optional(),
        description: z.string().trim().max(500).optional(),
        displayOrder: z.number().int().min(0).optional(),
      }),
    )
    .min(1),
  installments: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        amountRupees: rupeeAmount,
        dueDate: isoDate,
        sequence: z.number().int().min(1),
        description: z.string().trim().max(500).optional(),
      }),
    )
    .optional(),
})

export const feeStructureUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    effectiveDate: isoDate.optional().nullable(),
    paymentMode: z.enum(["one_time", "installments"]).optional(),
    status: z.enum(["active", "inactive", "archived"]).optional(),
    lateFeePolicy: z.record(z.string(), z.unknown()).optional().nullable(),
    items: feeStructureCreateSchema.shape.items.optional(),
    installments: feeStructureCreateSchema.shape.installments.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "No changes were provided." })

export const feeStructureCopySchema = z.object({
  sourceAcademicYearId: uuid,
  sourceGradeId: uuid,
  sourceSectionId: uuid,
  destinations: z
    .array(z.object({ academicYearId: uuid, gradeId: uuid, sectionId: uuid }))
    .min(1),
  conflictMode: z.enum(["skip", "replace", "cancel"]).default("skip"),
})

export const feeAssignmentPreviewSchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
  structureId: uuid,
  studentEnrollmentIds: z.array(uuid).min(1).optional(),
  allEnrolled: z.boolean().optional(),
})

export const feeAssignmentCreateSchema = z.object({
  academicYearId: uuid,
  gradeId: uuid,
  sectionId: uuid,
  structureId: uuid,
  studentEnrollmentIds: z.array(uuid).min(1),
  itemOverrides: z
    .record(z.string().uuid(), z.object({ optedIn: z.boolean().optional() }))
    .optional(),
})

export const feeConcessionCreateSchema = z.object({
  concessionType: z.enum(["fixed", "percentage", "waiver"]),
  amountRupees: rupeeAmount.optional(),
  percentage: z.number().int().min(1).max(100).optional(),
  assignmentItemId: uuid.optional(),
  reason: z.string().trim().min(1).max(500),
})

export const feeDuesQuerySchema = z.object({
  academicYearId: uuid.optional(),
  gradeId: uuid.optional(),
  sectionId: uuid.optional(),
  studentId: uuid.optional(),
  paymentStatus: z.enum(["unpaid", "partially_paid", "paid", "overdue", "waived"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
})

export const feeAssignmentListQuerySchema = z.object({
  academicYearId: uuid.optional(),
  gradeId: uuid.optional(),
  sectionId: uuid.optional(),
  studentId: uuid.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
})

export const feePaymentListQuerySchema = z.object({
  academicYearId: uuid.optional(),
  studentId: uuid.optional(),
  status: z
    .enum(["initiated", "pending", "success", "failed", "cancelled", "refunded", "partially_refunded"])
    .optional(),
  paymentMethod: z.enum(["cash", "cheque", "bank_transfer", "other_offline", "online"]).optional(),
  provider: z.enum(["paytm", "phonepe", "cashfree"]).optional(),
  fromDate: isoDate.optional(),
  toDate: isoDate.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
})

export const feeOfflinePaymentSchema = z.object({
  assignmentId: uuid,
  amountRupees: rupeeAmount,
  paymentMethod: z.enum(["cash", "cheque", "bank_transfer", "other_offline"]),
  paymentReference: z.string().trim().max(120).optional(),
  paymentDate: z.string().datetime().optional(),
  remarks: z.string().trim().max(500).optional(),
})

export const feeSummaryQuerySchema = z.object({
  academicYearId: uuid,
  fromDate: isoDate.optional(),
  toDate: isoDate.optional(),
})

export const paytmProviderConfigSchema = z.object({
  merchantId: z.string().trim().min(1).max(120),
  merchantKey: z.string().trim().min(1).max(256).optional(),
  websiteName: z.string().trim().max(80).optional(),
  environment: z.enum(["staging", "production"]).default("staging"),
})

export const razorpayProviderConfigSchema = z.object({
  keyId: z.string().trim().min(1).max(120),
  keySecret: z.string().trim().min(1).max(256).optional(),
  webhookSecret: z.string().trim().min(8).max(256).optional(),
  environment: z.enum(["staging", "production"]).default("staging"),
})

export const providerActivateSchema = z.object({
  active: z.boolean(),
})

export const razorpayPaymentConfirmSchema = z.object({
  feePaymentId: z.string().uuid(),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
})

export const onlinePaymentCreateSchema = z.object({
  assignmentId: uuid,
  amountRupees: rupeeAmount.optional(),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
})

export function parseAmountToPaise(value: string | number): number {
  return rupeesToPaise(value)
}