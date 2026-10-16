import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';

export class CrearEvaluacionDto {
  @IsInt()
  fincaId: number;

  @IsInt()
  especieId: number;

  @IsDateString()
  fechaVisita: string;
}

export class RespuestaDto {
  @IsInt()
  preguntaId: number;

  /** string | number | string[] según el tipo de pregunta. */
  @IsOptional()
  valor?: unknown;

  @IsOptional()
  @IsString()
  observacion?: string;
}

/** RF16 - Guardado parcial de una o varias respuestas. */
export class GuardarRespuestasDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RespuestaDto)
  respuestas: RespuestaDto[];

  @IsOptional()
  @IsInt()
  seccionActual?: number;

  @IsOptional()
  @IsString()
  observacionGeneral?: string;
}

export class CambioEstadoDto {
  @IsIn(['validar', 'devolver', 'cerrar'])
  accion: 'validar' | 'devolver' | 'cerrar';

  @IsOptional()
  @IsString()
  observacion?: string;
}

export interface FiltroEvaluaciones {
  fincaId?: number;
  especieId?: number;
  estado?: string;
  nivel?: string;
  municipioId?: number;
  desde?: string;
  hasta?: string;
}
