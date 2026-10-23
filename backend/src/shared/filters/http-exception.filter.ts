import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { MESSAGES, ERROR_CODES } from '../constants/messages';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: string = ERROR_CODES.INTERNAL_SERVER_ERROR;
    let message: string = 'An unexpected error occurred.';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const resObj = exceptionResponse as Record<string, any>;
        message = resObj.message || message;
        code = resObj.code || resObj.error || code;

        if (Array.isArray(resObj.message)) {
          message = resObj.message.join('; ');
          code = ERROR_CODES.VALIDATION_ERROR;
        }
      }

      // Sanitize rate-limiting / ThrottlerException errors
      if (
        status === HttpStatus.TOO_MANY_REQUESTS ||
        (exception as any)?.name === 'ThrottlerException' ||
        (typeof message === 'string' && message.includes('ThrottlerException'))
      ) {
        status = HttpStatus.TOO_MANY_REQUESTS;
        code = ERROR_CODES.RATE_LIMIT_EXCEEDED;
        message = 'Too many requests. Please wait a moment before trying again.';
      }

      if (status >= 400 && status < 500) {
        this.logger.warn(`[API Error ${status}] Code: ${code} | Message: ${message}`);
      }
    } else if (exception && (exception as any).name === 'MulterError') {
      const multerErr = exception as any;
      status = HttpStatus.BAD_REQUEST;
      if (multerErr.code === 'LIMIT_FILE_SIZE') {
        code = ERROR_CODES.FILE_TOO_LARGE;
        message = MESSAGES.DRIVERS.FILE_TOO_LARGE;
      } else {
        code = ERROR_CODES.BAD_REQUEST;
        message = multerErr.message;
      }
      this.logger.warn(`[API Error ${status}] Code: ${code} | Message: ${message}`);
    } else if (exception && (exception as any).name === 'ThrottlerException') {
      status = HttpStatus.TOO_MANY_REQUESTS;
      code = ERROR_CODES.RATE_LIMIT_EXCEEDED;
      message = 'Too many requests. Please wait a moment before trying again.';
      this.logger.warn(`[API Error ${status}] Code: ${code} | Message: ${message}`);
    } else if (exception instanceof Error) {
      message = exception.message;
      this.logger.error(`[Unexpected System Error] ${exception.message}`, exception.stack);
    } else {
      this.logger.error(`[Unexpected System Error] Unknown exception: ${JSON.stringify(exception)}`);
    }

    response.status(status).json({
      success: false,
      error: {
        code,
        message,
      },
    });
  }
}
