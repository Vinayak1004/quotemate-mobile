import Fastify from 'fastify';
import puppeteer, { type Browser } from 'puppeteer';
import { z } from 'zod';
import { render, SYSTEM_TEMPLATES, type PdfTemplate } from '@quotemate/pdf-templates';

const renderRequest = z.object({
  templateId: z.string().optional(),
  template: z
    .object({
      id: z.string(),
      name: z.string(),
      kind: z.enum(['QUOTATION', 'INVOICE', 'RECEIPT']),
      html: z.string(),
      css: z.string(),
    })
    .optional(),
  data: z.unknown(),
  options: z
    .object({
      format: z.enum(['A4', 'Letter']).default('A4'),
      margin: z
        .object({ top: z.string(), right: z.string(), bottom: z.string(), left: z.string() })
        .partial()
        .optional(),
    })
    .default({ format: 'A4' }),
});

let browserPromise: Promise<Browser> | null = null;
const getBrowser = () =>
  (browserPromise ??= puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  }));

const fastify = Fastify({ logger: true });

fastify.get('/health', async () => ({ ok: true }));

fastify.post('/render', async (req, reply) => {
  const parsed = renderRequest.safeParse(req.body);
  if (!parsed.success) {
    reply.code(400);
    return { error: parsed.error.flatten() };
  }
  const { templateId, template, data, options } = parsed.data;

  const tpl: PdfTemplate | undefined =
    template ?? SYSTEM_TEMPLATES.find((t) => t.id === (templateId ?? 'classic'));
  if (!tpl) {
    reply.code(404);
    return { error: 'template not found' };
  }

  const html = render(tpl, data);
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdf = await page.pdf({
      format: options.format,
      printBackground: true,
      margin: { top: '20mm', right: '15mm', bottom: '20mm', left: '15mm', ...options.margin },
    });
    reply.header('content-type', 'application/pdf');
    return reply.send(pdf);
  } finally {
    await page.close();
  }
});

const port = Number(process.env.PORT ?? 5000);
fastify.listen({ host: '0.0.0.0', port }).catch((err) => {
  fastify.log.error(err);
  process.exit(1);
});

const shutdown = async () => {
  if (browserPromise) (await browserPromise).close().catch(() => {});
  await fastify.close();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
