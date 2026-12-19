import multer from "multer";
import { errorHandler } from "../error.js";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_LISTING,
} from "../utils/mediaStorage.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_IMAGES_PER_LISTING,
    fields: 0,
    parts: MAX_IMAGES_PER_LISTING + 1,
  },
  fileFilter: (req, file, cb) => {
    // First line of defence; the controller re-checks the actual bytes.
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      return cb(
        errorHandler(400, "Only JPG, PNG, and WEBP images are allowed"),
      );
    }
    cb(null, true);
  },
});

export const uploadImageMiddleware = (req, res, next) => {
  upload.array("images", MAX_IMAGES_PER_LISTING)(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(
          errorHandler(400, "Each image must be 5 MB or smaller"),
        );
      }

      if (
        err.code === "LIMIT_FILE_COUNT" ||
        err.code === "LIMIT_UNEXPECTED_FILE"
      ) {
        return next(
          errorHandler(
            400,
            `You can upload up to ${MAX_IMAGES_PER_LISTING} images at a time`,
          ),
        );
      }

      return next(errorHandler(400, err.message));
    }

    next(err);
  });
};
