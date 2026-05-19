import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

export enum PatioStatus {
  ATIVO = 'ATIVO',
  INATIVO = 'INATIVO',
  SUSPENSO = 'SUSPENSO',
}

export class CreatePatioDto {
  @ApiProperty({ example: 'Patio Novo' })
  @IsString()
  @IsNotEmpty()
  nome_patio: string;

  @ApiProperty({ example: 1 })
  @IsNotEmpty()
  id_municipio: number;

  @ApiProperty({ example: '12345678000199' })
  @IsString()
  @Matches(/^[0-9]{14}$/, { message: 'CNPJ deve ter 14 digitos numericos.' })
  cnpj: string;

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

  @ApiProperty({ example: true })
  @IsBoolean()
  convenio: boolean;

  @ApiProperty({ enum: PatioStatus, example: PatioStatus.ATIVO })
  @IsEnum(PatioStatus)
  status: PatioStatus;
}
