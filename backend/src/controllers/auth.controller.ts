import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService, type Session } from '../services/auth.service.js';
import { Public } from '../decorators/auth.decorators.js';
import {
  ConfirmEmailDto,
  EmailDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
} from '../dtos/auth.dto.js';

const COOKIE = 'refresh_token';
const cookieOptions: CookieOptions = {
  httpOnly: true, // o JavaScript da página não lê o refresh token
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};
const readCookie = (request: Request) =>
  (request.cookies as Record<string, string> | undefined)?.[COOKIE];

@ApiTags('auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('confirm-email')
  @HttpCode(200)
  confirmEmail(@Body() dto: ConfirmEmailDto) {
    return this.auth.confirmEmail(dto.email, dto.code);
  }

  @Post('resend-confirmation')
  @HttpCode(200)
  resend(@Body() dto: EmailDto) {
    return this.auth.resendConfirmation(dto.email);
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.send(response, await this.auth.login(dto));
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.send(response, await this.auth.refresh(readCookie(request)));
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.auth.logout(readCookie(request));
    response.clearCookie(COOKIE, cookieOptions);
  }

  @Post('forgot-password')
  @HttpCode(200)
  forgot(@Body() dto: EmailDto) {
    return this.auth.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @HttpCode(200)
  reset(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.password);
  }

  // Access token vai no corpo (fica em memória no front); refresh token, só no cookie.
  private send(response: Response, { refreshToken, ...body }: Session) {
    response.cookie(COOKIE, refreshToken, {
      ...cookieOptions,
      maxAge: this.auth.refreshTtlMs,
    });
    return body;
  }
}
