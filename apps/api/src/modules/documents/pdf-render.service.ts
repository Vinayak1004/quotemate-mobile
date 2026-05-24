import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { S3Service } from '../uploads/s3.service';
import { AppConfig } from '../../config/configuration';

export interface RenderRefArgs {
  refType: 'QUOTATION' | 'INVOICE' | 'RECEIPT';
  refId: string;
  templateId?: string;
  data: unknown; // Already-shaped payload for Handlebars
}

export interface RenderedDoc {
  s3Key: string;
  sha256: string;
  bytes: number;
  publicUrl: string;
  signedUrl: string;
}

/**
 * Renders a Handlebars template to PDF via the pdf-worker, then caches the
 * resulting bytes in S3 keyed by content hash. Subsequent renders of the same
 * payload return the cached object — no second round-trip to the worker.
 */
@Injectable()
export class PdfRenderService {
  private readonly logger = new Logger(PdfRenderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly config: AppConfig,
  ) {}

  async render(orgId: string, args: RenderRefArgs): Promise<RenderedDoc> {
    const workerUrl = this.config.pdfWorkerUrl;
    if (!workerUrl) throw new InternalServerErrorException('PDF_WORKER_NOT_CONFIGURED');

    const payload = JSON.stringify({ templateId: args.templateId ?? 'classic', data: args.data });
    const sha256 = createHash('sha256').update(payload).digest('hex');
    const s3Key = `pdfs/${orgId}/${args.refType.toLowerCase()}/${args.refId}/${sha256}.pdf`;

    // Cache lookup
    const cached = await this.prisma.tenantTx(
      (tx) =>
        tx.generatedDocument.findFirst({
          where: { orgId, refType: args.refType, refId: args.refId, sha256 },
        }),
      orgId,
    );

    let bytes = cached?.bytes ?? 0;

    if (!cached) {
      // Render
      const res = await fetch(`${workerUrl}/render`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        this.logger.error(`pdf worker ${res.status}: ${detail.slice(0, 200)}`);
        throw new InternalServerErrorException('PDF_RENDER_FAILED');
      }
      const buf = Buffer.from(await res.arrayBuffer());
      bytes = buf.byteLength;

      // Upload via presigned PUT (we trust S3 directly here since we control bytes)
      const putUrl = await this.s3.presignPut({
        key: s3Key,
        contentType: 'application/pdf',
        expiresIn: 120,
      });
      const upload = await fetch(putUrl, {
        method: 'PUT',
        headers: { 'content-type': 'application/pdf' },
        body: buf,
      });
      if (!upload.ok) throw new InternalServerErrorException('PDF_UPLOAD_FAILED');

      await this.prisma.tenantTx(
        (tx) =>
          tx.generatedDocument.create({
            data: {
              orgId,
              refType: args.refType,
              refId: args.refId,
              templateId: this.systemTemplateUuid(args.templateId ?? 'classic'),
              s3Key,
              sha256,
              bytes,
            },
          }),
        orgId,
      );
    }

    return {
      s3Key,
      sha256,
      bytes,
      publicUrl: this.s3.publicUrl(s3Key),
      signedUrl: await this.s3.presignGet({ key: s3Key, expiresIn: 300 }),
    };
  }

  /**
   * System templates ship as TS objects; their UUID column is virtual. We map
   * names to deterministic UUIDs so the FK can be satisfied even though the
   * DB row may not exist. (Custom org templates have real UUIDs in DB.)
   */
  private systemTemplateUuid(name: string): string {
    // namespaced uuid v5-like derivation isn't crypto-significant — just stable.
    const ns = '00000000-0000-0000-0000-000000000000';
    const h = createHash('sha1').update(ns + name).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
  }
}
