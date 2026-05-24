import type { PdfTemplate } from '../index';

export const modernTemplate: PdfTemplate = {
  id: 'modern',
  name: 'Modern',
  kind: 'QUOTATION',
  css: `
    body { font-family: 'Inter', 'Helvetica', sans-serif; color: #0f172a; margin: 0; padding: 48px; font-size: 12px; background: #fff; }
    .accent { height: 6px; background: linear-gradient(90deg, #6366f1, #8b5cf6); border-radius: 4px; margin-bottom: 28px; }
    .top { display: flex; justify-content: space-between; }
    .brand { display:flex; align-items: center; gap: 12px; }
    .brand h1 { margin: 0; font-size: 22px; font-weight: 800; }
    .doc-num { font-size: 13px; color: #475569; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin: 32px 0; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; margin-bottom: 6px; }
    table { width: 100%; border-collapse: separate; border-spacing: 0; }
    th { text-align: left; padding: 10px 12px; background: #f1f5f9; font-weight: 600; font-size: 11px; color: #475569; }
    td { padding: 12px; border-bottom: 1px solid #e2e8f0; }
    .num { text-align: right; }
    .totals { width: 320px; margin-left: auto; margin-top: 20px; }
    .totals .row { display:flex; justify-content: space-between; padding: 8px 0; color: #475569; }
    .totals .grand { color: #0f172a; border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 12px; font-weight: 800; font-size: 15px; }
    .pill { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #eef2ff; color: #4f46e5; font-weight: 600; font-size: 10px; letter-spacing: 0.05em; text-transform: uppercase; }
  `,
  html: `
    <div class="accent"></div>
    <div class="top">
      <div class="brand">
        {{#if business.logoUrl}}<img src="{{business.logoUrl}}" style="max-height:48px" />{{/if}}
        <div>
          <h1>{{business.legalName}}</h1>
          <div style="color:#64748b">{{business.email}}</div>
        </div>
      </div>
      <div style="text-align:right">
        <span class="pill">{{title}}</span>
        <div class="doc-num" style="margin-top:10px"><strong>#{{document.number}}</strong></div>
        <div class="doc-num">Issued {{formatDate document.issueDate}}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">Bill To</div>
        <div><strong>{{client.name}}</strong></div>
        {{#if client.email}}<div>{{client.email}}</div>{{/if}}
        {{#if client.billingAddress.line1}}<div>{{client.billingAddress.line1}}</div>{{/if}}
      </div>
      <div>
        {{#if document.validUntil}}<div class="label">Valid until</div><div>{{formatDate document.validUntil}}</div>{{/if}}
        {{#if document.dueDate}}<div class="label">Due</div><div>{{formatDate document.dueDate}}</div>{{/if}}
      </div>
    </div>

    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Total</th></tr></thead>
      <tbody>
        {{#each document.items}}
        <tr>
          <td><strong>{{name}}</strong>{{#if description}}<div style="color:#64748b">{{description}}</div>{{/if}}</td>
          <td class="num">{{quantity}}</td>
          <td class="num">{{formatMoney unitPrice ../document.currency}}</td>
          <td class="num">{{formatMoney lineTotal ../document.currency}}</td>
        </tr>
        {{/each}}
      </tbody>
    </table>

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>{{formatMoney document.subtotal document.currency}}</span></div>
      <div class="row"><span>Tax</span><span>{{formatMoney document.taxTotal document.currency}}</span></div>
      <div class="row grand"><span>Grand total</span><span>{{formatMoney document.grandTotal document.currency}}</span></div>
    </div>
  `,
};
