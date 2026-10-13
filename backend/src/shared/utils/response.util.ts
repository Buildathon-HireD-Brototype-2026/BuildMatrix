import { MESSAGES } from '../constants/messages';

export interface ApiResponse<T> {
  success: true;
  message: string;
  data: T;
}

export class ResponseUtil {
  static success<T>(data: T, message: string = MESSAGES.SUCCESS.OPERATION_SUCCESSFUL): ApiResponse<T> {
    return {
      success: true,
      message,
      data,
    };
  }
}
