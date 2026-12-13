import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';

import { getTenantContext } from './tenant-context';

// RFC 7807 Problem Details for every HTTP error (SKILL.md §7.3). A failed async
// event goes to the DLQ instead — that path lives in the Kafka relay worker.
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let detail = 'Internal server error.';

    if (exception instanceof ZodError) {
      status = HttpStatus.BAD_REQUEST;
      detail = exception.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      detail =
        typeof body === 'string'
          ? body
          : ((body as { message?: string | string[] }).message?.toString() ?? exception.message);
    } else if (exception instanceof Error) {
      detail = exception.message;
    }

    const title = (HttpStatus[status] as string | undefined) ?? 'Error';
    res.status(status).json({
      type: `https://ovds.dev/problems/${status}`,
      title,
      status,
      detail,
      correlationId: getTenantContext()?.correlationId ?? null,
    });
  }
}
