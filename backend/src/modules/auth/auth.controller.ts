import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public, UsuarioActual } from '../../common/decorators';
import { LoginDto, RecuperarDto, RestablecerDto } from './auth.dto';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.service.login(dto.email, dto.password);
  }

  @Public()
  @Post('recuperar')
  @HttpCode(200)
  recuperar(@Body() dto: RecuperarDto) {
    return this.service.solicitarRecuperacion(dto.email);
  }

  @Public()
  @Post('restablecer')
  @HttpCode(200)
  restablecer(@Body() dto: RestablecerDto) {
    return this.service.restablecer(dto.token, dto.password);
  }

  @Get('perfil')
  perfil(@CurrentUser() user: UsuarioActual) {
    return user;
  }
}
