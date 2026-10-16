import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class InventarioDto {
  @IsInt()
  especieId: number;

  @IsString()
  categoria: string;

  @IsOptional()
  @IsString()
  rangoEdad?: string;

  @IsInt()
  @Min(0)
  cantidad: number;
}

export class CrearFincaDto {
  @IsString()
  @MinLength(3)
  nombre: string;

  @IsOptional()
  @IsString()
  registroIca?: string;

  @IsString()
  @MinLength(3)
  propietario: string;

  @IsOptional()
  @IsString()
  documentoPropietario?: string;

  @IsOptional()
  @IsString()
  telefono?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsInt()
  departamentoId?: number;

  @IsOptional()
  @IsInt()
  municipioId?: number;

  @IsOptional()
  @IsString()
  vereda?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsLatitude()
  latitud?: number;

  @IsOptional()
  @IsLongitude()
  longitud?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  areaHectareas?: number;

  @IsOptional()
  @IsInt()
  tipoProductorId?: number;

  @IsOptional()
  @IsInt()
  sistemaProductivoId?: number;

  @IsArray()
  @IsInt({ each: true })
  especieIds: number[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InventarioDto)
  inventario?: InventarioDto[];
}

export class ActualizarFincaDto extends PartialType(CrearFincaDto) {}
