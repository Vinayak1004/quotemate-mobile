import { Global, Module } from '@nestjs/common';
import { NumberingService } from './numbering.service';
import { PdfRenderService } from './pdf-render.service';
import { PdfTemplatesController } from './pdf-templates.controller';
import { UploadsModule } from '../uploads/uploads.module';

@Global()
@Module({
  imports: [UploadsModule],
  controllers: [PdfTemplatesController],
  providers: [NumberingService, PdfRenderService],
  exports: [NumberingService, PdfRenderService],
})
export class DocumentsModule {}
