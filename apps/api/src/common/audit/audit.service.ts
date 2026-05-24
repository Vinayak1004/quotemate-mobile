import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { tenantStorage } from '../../prisma/prisma.service';

export interface AuditEvent {
  action: string;      // e.g. "client.create"
  entity: string;      // e.g. "Client"
  entityId: string;
  diff?: Record<string, unknown> | null;
  ip?: string;
  userAgent?: string;
}

/** Fire-and-forget audit logging. Failures are swallowed — never block the request. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  log(event: AuditEvent): void {
    const ctx = tenantStorage.getStore();
    if (!ctx?.orgId) return;
    void this.prisma.auditLog
      .create({
        data: {
          orgId: ctx.orgId,
          actorId: ctx.userId ?? null,
          action: event.action,
          entity: event.entity,
          entityId: event.entityId,
          diff: (event.diff ?? undefined) as Prisma.InputJsonValue | undefined,
          ip: event.ip ?? null,
          userAgent: event.userAgent ?? null,
        },
      })
      .catch(() => undefined);
  }
}
