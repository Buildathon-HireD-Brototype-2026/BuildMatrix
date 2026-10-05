import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { MESSAGES } from '../constants/messages';

export interface ResponseEnvelope<T> {
  success: boolean;
  data: T;
  message: string;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ResponseEnvelope<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ResponseEnvelope<T>> {
    return next.handle().pipe(
      map((res) => {
        if (res && typeof res === 'object' && ('data' in res || 'message' in res)) {
          return {
            success: true,
            message: res.message || MESSAGES.SUCCESS.OPERATION_SUCCESSFUL,
            data: res.data !== undefined ? res.data : res,
          };
        }

        return {
          success: true,
          message: MESSAGES.SUCCESS.OPERATION_SUCCESSFUL,
          data: res,
        };
      }),
    );
  }
}
