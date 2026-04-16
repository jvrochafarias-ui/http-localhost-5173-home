import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum OrigemOcorrenciaDto {
  COPOM = 'COPOM',
  MANUAL = 'MANUAL',
  INTEGRACAO = 'INTEGRACAO',
}

export class CreateEnderecoOcorrenciaDto {
  @ApiProperty({ example: 'Av. do Estado' })
  @IsString()
  @IsNotEmpty()
  logradouro!: string;

  @ApiPropertyOptional({ example: '900' })
  @IsOptional()
  @IsString()
  numero?: string;

  @ApiPropertyOptional({ example: 'Bom Retiro' })
  @IsOptional()
  @IsString()
  bairro?: string;

  @ApiPropertyOptional({ example: 'Proximo ao acesso principal' })
  @IsOptional()
  @IsString()
  complemento?: string;

  @ApiPropertyOptional({ example: '01135000' })
  @IsOptional()
  @IsString()
  cep?: string;
}

export class CreateOcorrenciaDto {
  @ApiProperty({ example: 'COPOM-2026-0415-0098' })
  @IsString()
  @IsNotEmpty()
  numeroOcorrencia!: string;

  @ApiProperty({ enum: OrigemOcorrenciaDto, example: OrigemOcorrenciaDto.COPOM })
  @IsEnum(OrigemOcorrenciaDto)
  origem!: OrigemOcorrenciaDto;

  @ApiProperty({ example: '2026-04-15T18:30:00.000Z' })
  @IsString()
  dataHoraOcorrencia!: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  idMunicipioOcorrencia!: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt()
  idBatalhaoResponsavel?: number;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  idEndereco?: number;

  @ApiPropertyOptional({ type: CreateEnderecoOcorrenciaDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateEnderecoOcorrenciaDto)
  endereco?: CreateEnderecoOcorrenciaDto;

  @ApiPropertyOptional({ example: -23.5329 })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({ example: -46.6333 })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ example: 'Veiculo em situacao de recolha.' })
  @IsOptional()
  @IsString()
  descricao?: string;
}
