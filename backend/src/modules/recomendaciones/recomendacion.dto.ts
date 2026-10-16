import { PartialType } from '@nestjs/mapped-types';
import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, MinLength } from 'class-validator';
import { Prioridad } from '../../common/enums';

export class CrearRecomendacionDto {
  @IsString()
  @MinLength(3)
  titulo: string;

  @IsString()
  @MinLength(5)
  texto: string;

  @IsOptional()
  @IsEnum(Prioridad)
  prioridad?: Prioridad;

  @IsOptional()
  @IsString()
  dimension?: string;
}

export class ActualizarRecomendacionDto extends PartialType(CrearRecomendacionDto) {}

export class CrearAccionDto {
  @IsOptional()
  @IsInt()
  recomendacionId?: number;

  @IsString()
  @MinLength(5)
  descripcion: string;

  @IsString()
  responsable: string;

  @IsEnum(Prioridad)
  prioridad: Prioridad;

  @IsDateString()
  plazo: string;
}

export class ActualizarAccionDto extends PartialType(CrearAccionDto) {
  @IsOptional()
  @IsIn(['PENDIENTE', 'EN_CURSO', 'CUMPLIDA'])
  estado?: string;
}
