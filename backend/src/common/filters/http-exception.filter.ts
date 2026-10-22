import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message = 'Internal server error';
    let errors: any = null;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const respObj = exceptionResponse as Record<string, any>;
      message = respObj.message || message;
      if (Array.isArray(respObj.message)) {
        errors = respObj.message;
        message = 'Validation failed';
      }
    } else if (exception instanceof Error) {
      // In development or test, we log full detail on server
      this.logger.error(`Unhandled Exception: ${exception.message}`, exception.stack);

      // Sanitize client-facing error message to prevent database/schema information leakage
      if (status >= 500) {
        message = 'An unexpected error occurred. Please try again later.';
      } else {
        message = exception.message;
      }
    }

    // Guard against leaking Prisma error codes or DB queries to client
    if (typeof message === 'string' && (message.includes('prisma') || message.includes('SELECT') || message.includes('WHERE'))) {
      message = 'A database operation could not be completed.';
    }

    this.logger.error(
      `[${request.method}] ${request.url} - Status: ${status} - Error: ${JSON.stringify(message)}`,
    );

    response.status(status).json({
      success: false,
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      message,
      ...(errors ? { errors } : {}),
    });
  }
}
