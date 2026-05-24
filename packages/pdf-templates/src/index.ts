import Handlebars from 'handlebars';
import { classicTemplate } from './templates/classic';
import { modernTemplate } from './templates/modern';
import { minimalTemplate } from './templates/minimal';
import { receiptTemplate } from './templates/receipt';

Handlebars.registerHelper('add', function (a: unknown, b: unknown) {
  return Number(a) + Number(b);
});

Handlebars.registerHelper('formatMoney', function (value: unknown, currency: string) {
  const n = Number(value);
  if (Number.isNaN(n)) return value;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(n);
});

Handlebars.registerHelper('formatDate', function (value: unknown) {
  if (!value) return '';
  const d = new Date(value as string);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
});

export type PdfTemplateKind = 'QUOTATION' | 'INVOICE' | 'RECEIPT';

export interface PdfTemplate {
  id: string;
  name: string;
  kind: PdfTemplateKind;
  html: string;
  css: string;
}

export const SYSTEM_TEMPLATES: PdfTemplate[] = [
  classicTemplate,
  modernTemplate,
  minimalTemplate,
  receiptTemplate,
];

export function render(template: PdfTemplate, data: unknown): string {
  const compiled = Handlebars.compile(template.html, { noEscape: false });
  const body = compiled(data);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${template.css}</style></head><body>${body}</body></html>`;
}
