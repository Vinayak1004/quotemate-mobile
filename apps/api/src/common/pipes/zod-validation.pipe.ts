import { BadRequestException, PipeTransform, ArgumentMetadata } from '@nestjs/common';
import { ZodSchema } from 'zod';

export class ZodValidationPipe<T> implements PipeTransform {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown, meta: ArgumentMetadata): T {
    // Only validate @Body() parameters — skip @Param, @Query, custom decorators.
    if (meta.type !== 'body') return value as T;
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        errors: result.error.flatten(),
      });
    }
    return result.data;
  }
}
