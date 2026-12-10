import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ZodError } from 'zod';

/**
 * Global exception filter that maps validation failures onto precise,
 * field-addressable 400 responses.
 *
 * Handles:
 *   • ZodError — validates the failing path(s) and flattens issues
 *   • BadRequestException with array message (class-validator)
 *   • Decimal/precision errors (Prisma Decimal overflow, big.js)
 */
@Catch()
export class PrecisionValidationFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrecisionValidationFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx    = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request  = ctx.getRequest<Request>();

    // ── Zod validation errors ────────────────────────────────────────────────
    if (exception instanceof ZodError) {
      response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Validation failed',
        error: 'Bad Request',
        path: request.url,
        issues: exception.issues.map((issue) => ({
          path:  issue.path.join('.'),
          code:  issue.code,
          message: issue.message,
        })),
      });
      return;
    }

    // ── class-validator array errors (BadRequestException from ValidationPipe) ─
    if (exception instanceof BadRequestException) {
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null && Array.isArray((body as Record<string, unknown>).message)) {
        response.status(HttpStatus.BAD_REQUEST).json({
          ...(body as Record<string, unknown>),
          path: request.url,
        });
        return;
      }
      response.status(exception.getStatus()).json(body);
      return;
    }

    // ── Decimal / precision overflow ─────────────────────────────────────────
    const message = exception instanceof Error ? exception.message : String(exception);
    if (/decimal|precision|arithmetic|overflow/i.test(message)) {
      this.logger.error(`[${request.method} ${request.url}] ${message}`, exception instanceof Error ? exception.stack : undefined);
      response.status(HttpStatus.UNPROCESSABLE_ENTITY).json({
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        message: 'Decimal precision validation failed',
        path: request.url,
      });
      return;
    }

    // ── Everything else ───────────────────────────────────────────────────────
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status >= 500) {
        this.logger.error(
          `[${request.method} ${request.url}] ${message}`,
          exception instanceof Error ? exception.stack : undefined,
        );
        response.status(status).json({
          statusCode: status,
          message: status === HttpStatus.INTERNAL_SERVER_ERROR ? 'Internal server error' : message,
          path: request.url,
        });
        return;
      }
      response.status(status).json(exception.getResponse());
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      path: request.url,
    });
  }
}
