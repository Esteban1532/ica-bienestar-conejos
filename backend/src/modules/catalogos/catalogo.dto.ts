import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, MinLength } from 'class-validator';
import { TipoCatalogo } from '../../common/enums';

export class CrearEspecieDto {
  @IsString()
  codigo: string;

  @IsString()
  @MinLength(2)
  nombre: string;

  @IsOptional()
  @IsString()
  nombreCientifico?: string;

  @IsOptional()
  @IsBoolean()
  activa?: boolean;
}

export class ActualizarEspecieDto extends PartialType(CrearEspecieDto) {}

export class CrearCatalogoItemDto {
  @IsEnum(TipoCatalogo)
  tipo: TipoCatalogo;

  @IsString()
  codigo: string;

  @IsString()
  nombre: string;

  @IsOptional()
  @IsInt()
  padreId?: number;

  @IsOptional()
  @IsBoolean()
  activo?: boolean;
}

export class ActualizarCatalogoItemDto extends PartialType(CrearCatalogoItemDto) {}
