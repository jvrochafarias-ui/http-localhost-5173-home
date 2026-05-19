import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Matches } from 'class-validator';
import { PatioStatus } from './create-patio.dto';

export class UpdatePatioDto {
  @ApiPropertyOptional({ example: 'Patio Atualizado' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  nome_patio?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  id_municipio?: number;

  @ApiPropertyOptional({ example: '12345678000199' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{14}$/, { message: 'CNPJ deve ter 14 digitos numericos.' })
  cnpj?: string;

  @ApiPropertyOptional({ example: '(11) 99999-9999' })
  @IsOptional()
  @IsString()
  contato_primario?: string;

  @ApiPropertyOptional({ example: 'patio@detran.sp.gov.br' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  id_municipio_convenio?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  convenio?: boolean;

  @ApiPropertyOptional({ enum: PatioStatus, example: PatioStatus.ATIVO })
  @IsOptional()
  @IsEnum(PatioStatus)
  status?: PatioStatus;
}
