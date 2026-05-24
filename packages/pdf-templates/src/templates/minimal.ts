import type { PdfTemplate } from '../index';

export const minimalTemplate: PdfTemplate = {
  id: 'minimal',
  name: 'Minimal',
  kind: 'INVOICE',
  css: `
    * { box-sizing: border-box; }
    body { font-family: 'Helvetica', 'Arial', sans-serif; color: #111; margin: 0; padding: 48px; font-size: 12px; }
    .head { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 36px; }
    .title { font-size: 32px; font-weight: 300; letter-spacing: 4px; text-transform: uppercase; }
    .num { color: #555; font-size: 12px; text-align: right; }
    .num strong { display: block; font-size: 14px; color: #111; margin-bottom: 2px; }
    .dates { display: flex; gap: 32px; margin-bottom: 24px; font-size: 11px; color: #555; }
    .dates strong { display: block; font-size: 13px; color: #111; }
    .parties { display: flex; justify-content: space-between; margin-bottom: 32px; gap: 48px; }
    .party { flex: 1; }
    .party h3 { font-size: 10px; text-transform: uppercase; letter-spacing: 1.5px; color: #888; margin: 0 0 8px; }
    .party div { line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; }
    thead th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #888; padding: 8px 4px; border-bottom: 1px solid #111; }
    tbody td { padding: 12px 4px; border-bottom: 1px solid #eee; vertical-align: top; }
    .num-col { text-align: right; }
    .totals { margin-top: 24px; margin-left: auto; width: 280px; }
    .totals .row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12px; color: #555; }
    .totals .grand { border-top: 1px solid #111; padding-top: 10px; margin-top: 10px; font-size: 14px; color: #111; font-weight: 600; }
    .notes { margin-top: 40px; font-size: 11px; color: #555; line-height: 1.6; }
    .notes h4 { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin: 0 0 6px; }
    .footer { margin-top: 60px; font-size: 10px; color: #aaa; text-align: center; letter-spacing: 1px; text-transform: uppercase; }
  `,
  html: `
    <div class="head">
      <div class="title">{{title}}</div>
      <div class="num">
        <strong>#{{document.number}}</strong>
      </div>
    </div>

    <div class="dates">
      <div>Issued<strong>{{formatDate document.issueDate}}</strong></div>
      {{#if document.validUntil}}<div>Valid Until<strong>{{formatDate document.validUntil}}</strong></div>{{/if}}
      {{#if document.dueDate}}<div>Due<strong>{{formatDate document.dueDate}}</strong></div>{{/if}}
    </div>

    <div class="parties">
      <div class="party">
        <h3>From</h3>
        <div><strong>{{business.legalName}}</strong></div>
        {{#if business.addressLine1}}<div>{{business.addressLine1}}</div>{{/if}}
        {{#if business.city}}<div>{{business.city}}{{#if business.state}}, {{business.state}}{{/if}} {{business.postalCode}}</div>{{/if}}
        {{#if business.email}}<div>{{business.email}}</div>{{/if}}
      </div>
      <div class="party">
        <h3>To</h3>
        <div><strong>{{client.name}}</strong></div>
        {{#if client.email}}<div>{{client.email}}</div>{{/if}}
        {{#if client.billingAddress.line1}}<div>{{client.billingAddress.line1}}</div>{{/if}}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th class="num-col">Qty</th>
          <th class="num-col">Unit</th>
          <th class="num-col">Amount</th>
        </tr>
      </thead>
      <tbody>
        {{#each document.items}}
        <tr>
          <td>
            <strong>{{name}}</strong>
            {{#if description}}<div style="color:#888; font-size:11px; margin-top:2px">{{description}}</div>{{/if}}
          </td>
          <td class="num-col">{{quantity}}</td>
          <td class="num-col">{{formatMoney unitPrice ../document.currency}}</td>
          <td class="num-col">{{formatMoney lineTotal ../document.currency}}</td>
        </tr>
        {{/each}}
      </tbody>
    </table>

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>{{formatMoney document.subtotal document.currency}}</span></div>
      {{#if document.discountTotal}}<div class="row"><span>Discount</span><span>−{{formatMoney document.discountTotal document.currency}}</span></div>{{/if}}
      <div class="row"><span>Tax</span><span>{{formatMoney document.taxTotal document.currency}}</span></div>
      <div class="row grand"><span>Total</span><span>{{formatMoney document.grandTotal document.currency}}</span></div>
    </div>

    {{#if document.notes}}<div class="notes"><h4>Notes</h4><div>{{document.notes}}</div></div>{{/if}}
    {{#if document.termsConditions}}<div class="notes"><h4>Terms</h4><div>{{document.termsConditions}}</div></div>{{/if}}

    <div class="footer">{{business.legalName}}</div>
  `,
};
