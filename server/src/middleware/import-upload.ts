import multer from "multer"

import { IMPORT_MAX_BYTES } from "../lib/spreadsheet/parse-upload"

export const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMPORT_MAX_BYTES, files: 1 },
  fileFilter(_req, file, cb) {
    const name = file.originalname.toLowerCase()
    if (name.endsWith(".csv") || name.endsWith(".xlsx")) {
      cb(null, true)
      return
    }
    cb(new Error("INVALID_FILE_TYPE"))
  },
})