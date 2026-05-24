import { BadRequestException, Body, Controller, Post, UsePipes } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CurrentUser, type AuthUser } from '../../common/decorators/current-user.decorator';
import { S3Service } from './s3.service';

const ALLOWED_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
};

const KIND_LIMITS: Record<string, { maxBytes: number; prefix: string }> = {
  logo:      { maxBytes: 2 * 1024 * 1024,  prefix: 'logos' },
  signature: { maxBytes: 1 * 1024 * 1024,  prefix: 'signatures' },
  avatar:    { maxBytes: 2 * 1024 * 1024,  prefix: 'avatars' },
  attachment:{ maxBytes: 15 * 1024 * 1024, prefix: 'attachments' },
};

const signDto = z.object({
  kind: z.enum(['logo', 'signature', 'avatar', 'attachment']),
  filename: z.string().min(1).max(200),
  contentType: z.string().min(3).max(120),
  size: z.number().int().positive().max(50 * 1024 * 1024),
});

@ApiTags('uploads')
@ApiBearerAuth()
@Controller('uploads')
export class UploadsController {
  constructor(private readonly s3: S3Service) {}

  @Post('sign')
  @UsePipes(new ZodValidationPipe(signDto))
  async sign(@CurrentUser() user: AuthUser, @Body() dto: z.infer<typeof signDto>) {
    const ext = ALLOWED_MIME[dto.contentType];
    if (!ext) throw new BadRequestException({ code: 'UNSUPPORTED_TYPE' });

    const limit = KIND_LIMITS[dto.kind];
    if (dto.size > limit.maxBytes) {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        detail: `max ${Math.round(limit.maxBytes / 1024 / 1024)}MB`,
      });
    }

    const key = `${limit.prefix}/${user.orgId}/${nanoid(16)}.${ext}`;
    const url = await this.s3.presignPut({
      key,
      contentType: dto.contentType,
      expiresIn: 5 * 60,
    });

    return { url, key, publicUrl: this.s3.publicUrl(key), expiresIn: 300 };
  }
}
