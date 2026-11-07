import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { databaseConfig } from './database/database.config';
import { DatosDemoService } from './database/datos-demo.service';
import { SeedService } from './database/seed.service';
import { AuditoriaModule } from './modules/auditoria/auditoria.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogosModule } from './modules/catalogos/catalogos.module';
import { ChecklistsModule } from './modules/checklists/checklists.module';
import { EvaluacionesModule } from './modules/evaluaciones/evaluaciones.module';
import { FincasModule } from './modules/fincas/fincas.module';
import { NotificacionesModule } from './modules/notificaciones/notificaciones.module';
import { RecomendacionesModule } from './modules/recomendaciones/recomendaciones.module';
import { ReportesModule } from './modules/reportes/reportes.module';
import { UsuariosModule } from './modules/usuarios/usuarios.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory: databaseConfig }),
    AuditoriaModule,
    NotificacionesModule,
    AuthModule,
    UsuariosModule,
    CatalogosModule,
    FincasModule,
    ChecklistsModule,
    EvaluacionesModule,
    RecomendacionesModule,
    ReportesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    SeedService,
    DatosDemoService,
  ],
})
export class AppModule {}
