import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { Public } from '../../common/auth/public.decorator';
import { AuthService } from './auth.service';
import { RequestLoginCodeDto } from './dto/request-login-code.dto';
import { VerifyLoginCodeDto } from './dto/verify-login-code.dto';

@ApiTags('autenticacao')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('request-code')
  @ApiOkResponse({ description: 'Codigo de acesso enviado por e-mail.' })
  requestCode(@Body() dto: RequestLoginCodeDto, @Req() request: Request) {
    return this.authService.requestCode(dto, this.getMeta(request));
  }

  @Public()
  @Post('verify-code')
  @ApiOkResponse({ description: 'Codigo validado e sessao JWT criada.' })
  verifyCode(@Body() dto: VerifyLoginCodeDto, @Req() request: Request) {
    return this.authService.verifyCode(dto, this.getMeta(request));
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Sessao autenticada atual.' })
  me(@CurrentUser() user: CurrentUser) {
    return this.authService.getProfile(user);
  }

  @Post('logout')
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Sessao encerrada.' })
  logout(@CurrentUser() user: CurrentUser, @Req() request: Request) {
    return this.authService.logout(user, this.getMeta(request));
  }

  private getMeta(request: Request) {
    const userAgent = request.headers['user-agent'];

    return {
      ip: request.ip,
      userAgent: Array.isArray(userAgent) ? userAgent.join(' ') : userAgent,
    };
  }
}
