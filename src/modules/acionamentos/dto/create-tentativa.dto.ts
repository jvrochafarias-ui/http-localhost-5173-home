import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNumber, IsOptional, Min } from 'class-validator';

export enum CriterioAcionamentoDto {
  CONVENIO = 'CONVENIO',
  ACT = 'ACT',
  RAIO = 'RAIO',
}

export class CreateTentativaDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  idPatio!: number;

  @ApiProperty({ enum: CriterioAcionamentoDto })
  @IsEnum(CriterioAcionamentoDto)
  criterioAplicado!: CriterioAcionamentoDto;

  @ApiPropertyOptional({ example: 8.42 })
  @IsOptional()
  @IsNumber()
  distanciaKm?: number;
}
