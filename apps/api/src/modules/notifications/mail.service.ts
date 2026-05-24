import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';
import { AppConfig } from '../../config/configuration';

interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private transporter!: Transporter;

  constructor(private readonly config: AppConfig) {}

  onModuleInit() {
    const smtp = this.config.smtp;
    this.transporter = createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass! } : undefined,
    });
  }

  async send(args: SendArgs) {
    try {
      const info = await this.transporter.sendMail({
        from: this.config.smtp.from,
        to: args.to,
        subject: args.subject,
        html: args.html,
        text: args.text ?? this.htmlToText(args.html),
      });
      this.logger.debug(`mail sent: ${info.messageId}`);
    } catch (e) {
      this.logger.error(`mail send failed: ${(e as Error).message}`);
      throw e;
    }
  }

  // ─── Templates ──────────────────────────────────────────
  async sendEmailVerification(to: string, link: string) {
    await this.send({
      to,
      subject: 'Verify your QuoteMate email',
      html: this.layout(
        'Confirm your email',
        `<p>Welcome to QuoteMate. Click below to confirm your email address.</p>
         ${this.button('Verify email', link)}
         <p style="color:#64748b;font-size:12px">Link expires in 24 hours.</p>`,
      ),
    });
  }

  async sendPasswordReset(to: string, name: string, link: string) {
    await this.send({
      to,
      subject: 'Reset your QuoteMate password',
      html: this.layout(
        'Reset your password',
        `<p>Hi ${this.escape(name)},</p>
         <p>Click below to reset your password. If you didn't request this, ignore this email.</p>
         ${this.button('Reset password', link)}
         <p style="color:#64748b;font-size:12px">Link expires in 1 hour.</p>`,
      ),
    });
  }

  async sendInvitation(to: string, orgName: string, inviterName: string, link: string) {
    await this.send({
      to,
      subject: `${inviterName} invited you to ${orgName} on QuoteMate`,
      html: this.layout(
        `Join ${this.escape(orgName)}`,
        `<p>${this.escape(inviterName)} invited you to collaborate on QuoteMate.</p>
         ${this.button('Accept invitation', link)}
         <p style="color:#64748b;font-size:12px">Invitation expires in 7 days.</p>`,
      ),
    });
  }

  // ─── Layout ──────────────────────────────────────────────
  private layout(title: string, body: string) {
    return `<!doctype html><html><body style="font-family:Inter,Helvetica,sans-serif;background:#f8fafc;padding:32px;color:#0f172a">
      <table width="560" align="center" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;padding:32px;border:1px solid #e2e8f0">
        <tr><td><strong style="font-size:18px">QuoteMate</strong></td></tr>
        <tr><td style="padding-top:16px"><h1 style="margin:0 0 12px;font-size:22px">${title}</h1>${body}</td></tr>
        <tr><td style="padding-top:24px;color:#94a3b8;font-size:11px">© ${new Date().getFullYear()} QuoteMate</td></tr>
      </table></body></html>`;
  }

  private button(label: string, href: string) {
    return `<p><a href="${href}" style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${label}</a></p>
            <p style="color:#64748b;font-size:12px;word-break:break-all">Or copy this link: ${href}</p>`;
  }

  private escape(s: string) {
    return s.replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!));
  }

  private htmlToText(html: string) {
    return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  }
}
