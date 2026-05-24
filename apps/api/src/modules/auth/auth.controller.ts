import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UsePipes,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  signupDto,
  loginDto,
  forgotPasswordDto,
  resetPasswordDto,
  type SignupDto,
  type LoginDto,
} from '@quotemate/shared-schemas';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { Public } from '../../common/decorators/roles.decorator';
import { AuthService } from './auth.service';
import { AppConfig } from '../../config/configuration';

const REFRESH_COOKIE = 'qm_refresh';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Public()
  @Post('signup')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(signupDto))
  async signup(@Body() dto: SignupDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.signup(dto, this.ctx(req));
    if (result.refreshToken) this.setRefreshCookie(res, result.refreshToken);
    return this.publicResponse(result);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(loginDto))
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto, this.ctx(req));
    if (result.refreshToken) this.setRefreshCookie(res, result.refreshToken);
    return this.publicResponse(result);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = (req.cookies?.[REFRESH_COOKIE] as string) || (req.body?.refreshToken as string);
    if (!raw) {
      res.status(HttpStatus.UNAUTHORIZED);
      return { code: 'NO_REFRESH_TOKEN' };
    }
    const { accessToken, refreshToken } = await this.auth.refresh(raw, this.ctx(req));
    this.setRefreshCookie(res, refreshToken);
    return { accessToken };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = (req.cookies?.[REFRESH_COOKIE] as string) || (req.body?.refreshToken as string);
    await this.auth.logout(raw);
    res.clearCookie(REFRESH_COOKIE, this.cookieOpts());
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.ACCEPTED)
  @UsePipes(new ZodValidationPipe(forgotPasswordDto))
  async forgot(@Body() dto: z.infer<typeof forgotPasswordDto>) {
    await this.auth.forgotPassword(dto.email);
    return { ok: true };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(resetPasswordDto))
  async reset(@Body() dto: z.infer<typeof resetPasswordDto>) {
    await this.auth.resetPassword(dto.token, dto.password);
    return { ok: true };
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verify(@Body() body: { token: string }) {
    await this.auth.verifyEmail(body.token);
    return { ok: true };
  }

  // ─── helpers ─────────────────────────────────────────────
  private ctx(req: Request) {
    return {
      ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.ip,
      userAgent: req.headers['user-agent'],
    };
  }

  private cookieOpts() {
    return {
      httpOnly: true as const,
      sameSite: 'lax' as const,
      secure: this.config.isProd,
      path: '/v1/auth',
    };
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(REFRESH_COOKIE, refreshToken, {
      ...this.cookieOpts(),
      maxAge: 30 * 86_400_000,
    });
  }

  /**
   * Return the response as-is. The refresh token is duplicated in:
   *   1. an httpOnly cookie — used by the web app (more secure).
   *   2. the JSON body — used by mobile / native clients that lack a cookie jar.
   * Both paths revoke on logout.
   */
  private publicResponse<T>(r: T) {
    return r;
  }
}
