import type { PdfTemplate } from '../index';

export const receiptTemplate: PdfTemplate = {
  id: 'receipt',
  name: 'Receipt',
  kind: 'RECEIPT',
  css: `
    * { box-sizing: border-box; }
    body { font-family: 'Helvetica', 'Arial', sans-serif; color: #1f2937; margin: 0; padding: 48px; font-size: 12px; background: #fff; }
    .stamp { display: inline-block; padding: 4px 12px; background: #16a34a; color: #fff; font-size: 10px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; border-radius: 4px; }
    h1 { font-size: 30px; margin: 16px 0 4px; font-weight: 700; }
    .subtitle { color: #6b7280; font-size: 13px; margin-bottom: 32px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #16a34a; padding-bottom: 16px; margin-bottom: 24px; }
    .meta { text-align: right; font-size: 12px; color: #4b5563; }
    .meta div { margin-bottom: 4px; }
    .meta strong { color: #111827; }
    .amount-card { background: linear-gradient(135deg, #16a34a, #15803d); color: #fff; padding: 24px; border-radius: 10px; margin-bottom: 24px; text-align: center; }
    .amount-card .label { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; opacity: 0.9; margin-bottom: 4px; }
    .amount-card .value { font-size: 36px; font-weight: 700; }
    .parties { display: flex; gap: 32px; margin-bottom: 24px; }
    .party { flex: 1; background: #f9fafb; padding: 16px; border-radius: 8px; border: 1px solid #e5e7eb; }
    .party h3 { font-size: 10px; text-transform: uppercase; color: #6b7280; margin: 0 0 8px; letter-spacing: 1px; }
    .details { margin-top: 24px; }
    .details table { width: 100%; border-collapse: collapse; }
    .details td { padding: 10px 0; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
    .details td:first-child { color: #6b7280; width: 35%; }
    .details td:last-child { color: #111827; font-weight: 500; text-align: right; }
    .notes { margin-top: 24px; padding: 16px; background: #f9fafb; border-left: 4px solid #16a34a; border-radius: 4px; }
    .notes h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #6b7280; letter-spacing: 1px; }
    .footer { margin-top: 48px; font-size: 10px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; padding-top: 16px; }
  `,
  html: `
    <div class="head">
      <div>
        <span class="stamp">Paid</span>
        <h1>{{title}}</h1>
        <div class="subtitle">Payment confirmation</div>
      </div>
      <div class="meta">
        <div>Receipt <strong>#{{document.number}}</strong></div>
        <div>Date <strong>{{formatDate document.paidAt}}</strong></div>
        {{#if document.invoiceNumber}}<div>Invoice <strong>#{{document.invoiceNumber}}</strong></div>{{/if}}
      </div>
    </div>

    <div class="amount-card">
      <div class="label">Amount Received</div>
      <div class="value">{{formatMoney document.amount document.currency}}</div>
    </div>

    <div class="parties">
      <div class="party">
        <h3>Received By</h3>
        <div><strong>{{business.legalName}}</strong></div>
        {{#if business.email}}<div>{{business.email}}</div>{{/if}}
        {{#if business.addressLine1}}<div>{{business.addressLine1}}</div>{{/if}}
        {{#if business.taxId}}<div>Tax ID: {{business.taxId}}</div>{{/if}}
      </div>
      <div class="party">
        <h3>From</h3>
        <div><strong>{{client.name}}</strong></div>
        {{#if client.email}}<div>{{client.email}}</div>{{/if}}
      </div>
    </div>

    <div class="details">
      <table>
        <tr><td>Payment Method</td><td>{{document.method}}</td></tr>
        {{#if document.reference}}<tr><td>Reference</td><td>{{document.reference}}</td></tr>{{/if}}
        {{#if document.invoiceTotal}}<tr><td>Invoice Total</td><td>{{formatMoney document.invoiceTotal document.currency}}</td></tr>{{/if}}
        {{#if document.invoiceBalance}}<tr><td>Remaining Balance</td><td>{{formatMoney document.invoiceBalance document.currency}}</td></tr>{{/if}}
      </table>
    </div>

    {{#if document.notes}}<div class="notes"><h4>Notes</h4><div>{{document.notes}}</div></div>{{/if}}

    <div class="footer">Thank you for your payment · {{business.legalName}}</div>
  `,
};
