import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction) {
    const { method, originalUrl, ip } = req;
    const userAgent = req.get('user-agent') || '';
    const startTime = Date.now();

    res.on('finish', () => {
      const { statusCode } = res;
      const duration = Date.now() - startTime;

      if (statusCode >= 500) {
        this.logger.error(
          `[System Error] ${method} ${originalUrl} ${statusCode} - ${duration}ms | IP: ${ip}`,
        );
      } else if (statusCode >= 400) {
        this.logger.warn(
          `[API Error] ${method} ${originalUrl} ${statusCode} - ${duration}ms | IP: ${ip}`,
        );
      } else {
        this.logger.log(
          `[API Request] ${method} ${originalUrl} ${statusCode} - ${duration}ms`,
        );
      }
    });

    next();
  }
}
