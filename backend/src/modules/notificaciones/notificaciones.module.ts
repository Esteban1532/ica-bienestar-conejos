import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MailService } from '../../common/mail/mail.service';
import { Usuario } from '../usuarios/usuario.entity';
import { NotificacionesController } from './notificaciones.controller';
import { Notificacion } from './notificacion.entity';
import { NotificacionesService } from './notificaciones.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Notificacion, Usuario])],
  controllers: [NotificacionesController],
  providers: [NotificacionesService, MailService],
  exports: [NotificacionesService, MailService],
})
export class NotificacionesModule {}
