import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { MESSAGES, ERROR_CODES } from '../constants/messages';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any) {
    if (err || !user) {
      throw err || new UnauthorizedException({
        code: ERROR_CODES.UNAUTHORIZED,
        message: MESSAGES.AUTH.UNAUTHORIZED,
      });
    }
    return user;
  }
}
