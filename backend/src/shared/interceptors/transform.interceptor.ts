import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { MESSAGES } from '../constants/messages';
import { ApiResponse } from '../utils/response.util';

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiResponse<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((res) => {
        // If response is already formatted with success, message, data
        if (
          res &&
          typeof res === 'object' &&
          'success' in res &&
          'message' in res &&
          'data' in res
        ) {
          return res as ApiResponse<T>;
        }

        // If response object has { message, data }
        if (res && typeof res === 'object' && ('data' in res || 'message' in res)) {
          return {
            success: true,
            message: res.message || MESSAGES.SUCCESS.OPERATION_SUCCESSFUL,
            data: res.data !== undefined ? res.data : res,
          };
        }

        // Default envelope fallback
        return {
          success: true,
          message: MESSAGES.SUCCESS.OPERATION_SUCCESSFUL,
          data: res,
        };
      }),
    );
  }
}
