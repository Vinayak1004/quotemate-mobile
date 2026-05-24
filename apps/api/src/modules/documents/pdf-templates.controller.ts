import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

interface TemplateMeta {
  id: string;
  name: string;
  kind: 'QUOTATION' | 'INVOICE' | 'RECEIPT';
}

const TEMPLATES: TemplateMeta[] = [
  { id: 'classic', name: 'Classic', kind: 'QUOTATION' },
  { id: 'modern', name: 'Modern', kind: 'QUOTATION' },
  { id: 'minimal', name: 'Minimal', kind: 'INVOICE' },
  { id: 'receipt', name: 'Receipt', kind: 'RECEIPT' },
];

@ApiTags('pdf-templates')
@ApiBearerAuth()
@Controller('pdf-templates')
export class PdfTemplatesController {
  @Get()
  list() {
    return { data: TEMPLATES };
  }
}
