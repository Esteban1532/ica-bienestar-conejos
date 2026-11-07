import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { TipoRespuesta } from '../../common/enums';

export class CrearChecklistDto {
  @IsInt()
  especieId: number;

  @IsString()
  @MinLength(3)
  nombre: string;

  @IsOptional()
  @IsString()
  fuente?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  umbralCertificacion?: number;
}

export class ActualizarChecklistDto extends PartialType(CrearChecklistDto) {}

export class DimensionDto {
  @IsString()
  nombre: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsInt()
  orden?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  peso?: number;
}

export class CriterioDto {
  @IsString()
  nombre: string;

  @IsOptional()
  @IsInt()
  orden?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  peso?: number;
}

export class OpcionDto {
  @IsString()
  valor: string;

  @IsString()
  etiqueta: string;

  @IsNumber()
  @Min(0)
  @Max(1)
  puntaje: number;
}

export class PreguntaDto {
  @IsOptional()
  @IsString()
  codigo?: string;

  @IsString()
  enunciado: string;

  @IsOptional()
  @IsString()
  ayuda?: string;

  @IsEnum(TipoRespuesta)
  tipo: TipoRespuesta;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OpcionDto)
  opciones?: OpcionDto[];

  @IsOptional()
  @IsObject()
  config?: Record<string, number | string | boolean>;

  @IsOptional()
  @IsNumber()
  @Min(0)
  peso?: number;

  @IsOptional()
  @IsBoolean()
  obligatoria?: boolean;

  @IsOptional()
  @IsBoolean()
  critica?: boolean;

  @IsOptional()
  @IsString()
  recomendacion?: string;

  @IsOptional()
  @IsString()
  numeralNorma?: string;

  @IsOptional()
  @IsBoolean()
  referenciaTecnica?: boolean;

  @IsOptional()
  @IsInt()
  orden?: number;
}

export class ActualizarDimensionDto extends PartialType(DimensionDto) {}
export class ActualizarCriterioDto extends PartialType(CriterioDto) {}
export class ActualizarPreguntaDto extends PartialType(PreguntaDto) {}
