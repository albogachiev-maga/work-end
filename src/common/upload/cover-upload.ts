import { BadRequestException } from '@nestjs/common';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync } from 'fs';
import { unlink } from 'fs/promises';
import { diskStorage } from 'multer';
import { extname, join } from 'path';

export const UPLOAD_ROOT = join(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads');
export const COVERS_DIR = join(UPLOAD_ROOT, 'covers');
export const COVERS_URL_PREFIX = '/uploads/covers';

const ALLOWED: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const maxMb = Number(process.env.MAX_COVER_SIZE_MB ?? 5);

export const coverUploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      if (!existsSync(COVERS_DIR)) mkdirSync(COVERS_DIR, { recursive: true });
      cb(null, COVERS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED[file.mimetype] ?? extname(file.originalname).toLowerCase();
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(new BadRequestException('Допустимы только изображения: jpeg, png, webp, gif'), false);
    }
    cb(null, true);
  },
  limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
};

/** Относительный URL обложки, по которому файл отдаётся статикой. */
export function coverUrl(fileName: string | null): string | null {
  return fileName ? `${COVERS_URL_PREFIX}/${fileName}` : null;
}

/** Безопасно удаляет файл обложки (ошибки игнорируются). */
export async function removeCoverFile(fileName?: string | null): Promise<void> {
  if (!fileName) return;
  try {
    await unlink(join(COVERS_DIR, fileName));
  } catch {
    /* файла может уже не быть */
  }
}
