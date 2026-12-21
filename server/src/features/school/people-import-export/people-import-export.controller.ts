import type { RequestHandler } from "express"
import { ApiError } from "../../platform/errors"
import {
  countParentExport,
  countStudentExport,
  countTeacherExport,
  exportParents,
  exportStudents,
  exportTeachers,
  PARENT_EXPORT_FIELDS,
  STUDENT_EXPORT_FIELDS,
  TEACHER_EXPORT_FIELDS,
} from "./export.service"
import {
  buildImportErrorReportCsv,
  confirmStudentImport,
  confirmTeacherImport,
  getImportBatchStatus,
  listImportBatchRows,
  previewStudentImport,
  previewTeacherImport,
} from "./import.service"
import {
  importBatchQuerySchema,
  importConfirmSchema,
  parentExportRequestSchema,
  studentExportRequestSchema,
  teacherExportRequestSchema,
} from "./people-import-export.schemas"
import { studentTemplateCsv, studentTemplateXlsx, teacherTemplateCsv, teacherTemplateXlsx } from "./templates"

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.header("user-agent")?.slice(0, 512) ?? null,
    correlationId: req.requestId,
  }
}

function canSeePortal(req: Parameters<RequestHandler>[0], action: string): boolean {
  const perms = req.schoolAdminPermissions
  if (!perms) {
    return false
  }
  if (perms.isSuperAdmin) {
    return true
  }
  return perms.actions.has(action)
}

function sendFile(res: Parameters<RequestHandler>[1], buffer: Buffer, filename: string, contentType: string) {
  res.setHeader("Content-Type", contentType)
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)
  res.status(200).send(buffer)
}

export const studentTemplateCsvHandler: RequestHandler = (_req, res) => {
  sendFile(res, studentTemplateCsv(), "student-import-template.csv", "text/csv; charset=utf-8")
}

export const studentTemplateXlsxHandler: RequestHandler = async (_req, res, next) => {
  try {
    const buffer = await studentTemplateXlsx()
    sendFile(
      res,
      buffer,
      "student-import-template.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
  } catch (error) {
    next(error)
  }
}

export const teacherTemplateCsvHandler: RequestHandler = (_req, res) => {
  sendFile(res, teacherTemplateCsv(), "teacher-import-template.csv", "text/csv; charset=utf-8")
}

export const teacherTemplateXlsxHandler: RequestHandler = async (_req, res, next) => {
  try {
    const buffer = await teacherTemplateXlsx()
    sendFile(
      res,
      buffer,
      "teacher-import-template.xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
  } catch (error) {
    next(error)
  }
}

export const previewStudentImportHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const file = req.file
    if (!file) {
      throw new ApiError(400, "VALIDATION_ERROR", "Choose a file to upload.")
    }
    res.status(200).json(
      await previewStudentImport(req.school, req.schoolAdmin.id, {
        buffer: file.buffer,
        originalname: file.originalname,
        mimetype: file.mimetype,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export const previewTeacherImportHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const file = req.file
    if (!file) {
      throw new ApiError(400, "VALIDATION_ERROR", "Choose a file to upload.")
    }
    res.status(200).json(
      await previewTeacherImport(req.school, req.schoolAdmin.id, {
        buffer: file.buffer,
        originalname: file.originalname,
        mimetype: file.mimetype,
      }),
    )
  } catch (error) {
    next(error)
  }
}

export const listStudentImportRows: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const query = importBatchQuerySchema.parse(req.query)
    res.status(200).json(await listImportBatchRows(req.school.id, batchId!, "student", query.page, query.pageSize))
  } catch (error) {
    next(error)
  }
}

export const listTeacherImportRows: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const query = importBatchQuerySchema.parse(req.query)
    res.status(200).json(await listImportBatchRows(req.school.id, batchId!, "teacher", query.page, query.pageSize))
  } catch (error) {
    next(error)
  }
}

export const studentImportStatus: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    res.status(200).json(await getImportBatchStatus(req.school.id, batchId!, "student"))
  } catch (error) {
    next(error)
  }
}

export const teacherImportStatus: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    res.status(200).json(await getImportBatchStatus(req.school.id, batchId!, "teacher"))
  } catch (error) {
    next(error)
  }
}

export const confirmStudentImportHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const body = importConfirmSchema.parse(req.body)
    res.status(202).json(
      await confirmStudentImport(req.school, req.schoolAdmin.id, batchId!, body.idempotencyKey, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const confirmTeacherImportHandler: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const body = importConfirmSchema.parse(req.body)
    res.status(202).json(
      await confirmTeacherImport(req.school, req.schoolAdmin.id, batchId!, body.idempotencyKey, meta(req)),
    )
  } catch (error) {
    next(error)
  }
}

export const studentImportErrorsCsv: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const buffer = await buildImportErrorReportCsv(req.school.id, batchId!, "student")
    sendFile(res, buffer, "student-import-errors.csv", "text/csv; charset=utf-8")
  } catch (error) {
    next(error)
  }
}

export const teacherImportErrorsCsv: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const batchId = [req.params.batchId].flat()[0]
    const buffer = await buildImportErrorReportCsv(req.school.id, batchId!, "teacher")
    sendFile(res, buffer, "teacher-import-errors.csv", "text/csv; charset=utf-8")
  } catch (error) {
    next(error)
  }
}

export const studentExportFields: RequestHandler = (_req, res) => {
  res.status(200).json({ fields: STUDENT_EXPORT_FIELDS })
}

export const teacherExportFields: RequestHandler = (_req, res) => {
  res.status(200).json({ fields: TEACHER_EXPORT_FIELDS })
}

export const parentExportFields: RequestHandler = (_req, res) => {
  res.status(200).json({ fields: PARENT_EXPORT_FIELDS })
}

export const studentExportCount: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = studentExportRequestSchema.pick({ filters: true }).parse(req.body)
    res.status(200).json({ count: await countStudentExport(req.school, body.filters ?? {}) })
  } catch (error) {
    next(error)
  }
}

export const teacherExportCount: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = teacherExportRequestSchema.pick({ filters: true }).parse(req.body)
    res.status(200).json({ count: await countTeacherExport(req.school, body.filters ?? {}) })
  } catch (error) {
    next(error)
  }
}

export const parentExportCount: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school) {
      throw new ApiError(404, "NOT_FOUND", "Not found.")
    }
    const body = parentExportRequestSchema.pick({ filters: true }).parse(req.body)
    res.status(200).json({ count: await countParentExport(req.school, body.filters ?? {}) })
  } catch (error) {
    next(error)
  }
}

export const studentExportDownload: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = studentExportRequestSchema.parse(req.body)
    const file = await exportStudents(
      req.school,
      req.schoolAdmin.id,
      body.filters ?? {},
      body.columns,
      body.format,
      canSeePortal(req, "student.portal_account"),
      meta(req),
    )
    sendFile(res, file.buffer, file.filename, file.contentType)
  } catch (error) {
    next(error)
  }
}

export const teacherExportDownload: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = teacherExportRequestSchema.parse(req.body)
    const file = await exportTeachers(
      req.school,
      req.schoolAdmin.id,
      body.filters ?? {},
      body.columns,
      body.format,
      canSeePortal(req, "teacher.portal_account"),
      meta(req),
    )
    sendFile(res, file.buffer, file.filename, file.contentType)
  } catch (error) {
    next(error)
  }
}

export const parentExportDownload: RequestHandler = async (req, res, next) => {
  try {
    if (!req.school || !req.schoolAdmin) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
    }
    const body = parentExportRequestSchema.parse(req.body)
    const file = await exportParents(
      req.school,
      req.schoolAdmin.id,
      body.filters ?? {},
      body.columns,
      body.format,
      canSeePortal(req, "parent.portal_account"),
      meta(req),
    )
    sendFile(res, file.buffer, file.filename, file.contentType)
  } catch (error) {
    next(error)
  }
}