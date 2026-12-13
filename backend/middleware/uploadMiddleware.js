import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';

const ALLOWED_MIME_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const createImageUploader = (subfolder) => {
  const uploadDir = path.resolve(process.cwd(), 'uploads', subfolder);
  ensureDir(uploadDir);

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      ensureDir(uploadDir);
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      const ext = ALLOWED_MIME_TYPES.get(file.mimetype) || '.jpg';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  });

  const fileFilter = (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only JPEG, PNG, WebP, or GIF images are allowed.');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1 },
  });
};

export const uploadWasteImage = createImageUploader('waste').single('image');
export const uploadFertilizerImage = createImageUploader('fertilizers').single('image');
