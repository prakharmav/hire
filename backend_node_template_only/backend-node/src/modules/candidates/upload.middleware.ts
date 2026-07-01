import multer from "multer";
import { AppError } from "../../middleware/errorHandler.js";
import { maxUploadBytes } from "../../middleware/security.js";

const allowedMimeTypes = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain"
]);

export const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxUploadBytes,
    files: 1
  },
  fileFilter(_req, file, cb) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return cb(new AppError(400, "INVALID_FILE_TYPE", "Only PDF, DOCX, and TXT resumes are allowed"));
    }
    return cb(null, true);
  }
});
