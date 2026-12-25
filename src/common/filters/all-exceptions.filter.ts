import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { removeCoverFile } from '../upload/cover-upload';

/**
 * Единый формат ошибок:
 * { statusCode, error, message, path, timestamp }
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  private statusName(status: number): string {
    const name = HttpStatus[status] ?? 'Error';
    return name
      .toLowerCase()
      .split('_')
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ');
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    // Multer сохраняет файл до валидации DTO: при любой ошибке убираем «осиротевший» файл
    const uploaded = (req as Request & { file?: Express.Multer.File }).file;
    if (uploaded?.filename) void removeCoverFile(uploaded.filename);

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Внутренняя ошибка сервера';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else {
        const b = body as { message?: string | string[]; error?: string };
        message = b.message ?? exception.message;
        error = b.error ?? this.statusName(status);
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          status = HttpStatus.CONFLICT;
          message = 'Запись с такими уникальными данными уже существует';
          error = 'Conflict';
          break;
        case 'P2025':
          status = HttpStatus.NOT_FOUND;
          message = 'Запись не найдена';
          error = 'Not Found';
          break;
        case 'P2003':
          status = HttpStatus.BAD_REQUEST;
          message = 'Нарушена связь между сущностями';
          error = 'Bad Request';
          break;
        default:
          this.logger.error(`Prisma ${exception.code}: ${exception.message}`);
      }
    } else if (exception instanceof Error) {
      // например, MulterError, ошибки парсинга
      const name = exception.name;
      if (name === 'MulterError') {
        status = HttpStatus.BAD_REQUEST;
        message = exception.message === 'File too large' ? 'Файл слишком большой' : exception.message;
        error = 'Bad Request';
      } else {
        this.logger.error(exception.stack);
      }
    }

    res.status(status).json({
      statusCode: status,
      error,
      message,
      path: req.url,
      timestamp: new Date().toISOString(),
    });
  }
}
