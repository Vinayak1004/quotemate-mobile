import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tenantStorage } from '../../prisma/prisma.service';

/**
 * Wraps request handling in the tenant AsyncLocalStorage. Anything the handler
 * does (DB calls, queue jobs, AI calls) will see the current orgId/userId via
 * `tenantStorage.getStore()`. Relies on JwtAuthGuard + OrgContextGuard having
 * populated req.user.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const orgId: string | undefined = req.user?.orgId;
    const userId: string | undefined = req.user?.id;

    return new Observable((subscriber) => {
      tenantStorage.run({ orgId, userId }, () => {
        const sub = next.handle().subscribe({
          next: (v) => subscriber.next(v),
          error: (e) => subscriber.error(e),
          complete: () => subscriber.complete(),
        });
        subscriber.add(() => sub.unsubscribe());
      });
    });
  }
}
