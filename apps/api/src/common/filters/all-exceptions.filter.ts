import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  code?: string;
  errors?: unknown;
  traceId?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const problem = this.toProblem(exception);
    problem.traceId = (req.headers['x-request-id'] as string) ?? undefined;

    if (problem.status >= 500) {
      this.logger.error(`${req.method} ${req.url} → ${problem.status}`, exception as Error);
    }

    res
      .status(problem.status)
      .type('application/problem+json')
      .send(problem);
  }

  private toProblem(err: unknown): ProblemDetails {
    if (err instanceof HttpException) {
      const status = err.getStatus();
      const response = err.getResponse();
      const detail = typeof response === 'string' ? response : (response as { message?: string }).message;
      return {
        type: 'about:blank',
        title: err.name,
        status,
        detail,
        errors: typeof response === 'object' ? response : undefined,
      };
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        return {
          type: 'about:blank',
          title: 'Conflict',
          status: HttpStatus.CONFLICT,
          code: 'UNIQUE_CONSTRAINT',
          detail: `Unique constraint failed on ${(err.meta?.target as string[])?.join(', ')}`,
        };
      }
      if (err.code === 'P2025') {
        return { type: 'about:blank', title: 'Not Found', status: 404, code: 'NOT_FOUND' };
      }
    }
    return {
      type: 'about:blank',
      title: 'Internal Server Error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'An unexpected error occurred',
    };
  }
}
