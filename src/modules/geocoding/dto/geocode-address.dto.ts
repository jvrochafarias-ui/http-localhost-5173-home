import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class GeocodeAddressDto {
  @ApiPropertyOptional({ example: 'Av. do Estado' })
  @IsString()
  logradouro!: string;

  @ApiPropertyOptional({ example: '900' })
  @IsOptional()
  @IsString()
  numero?: string;

  @ApiPropertyOptional({ example: 'Bom Retiro' })
  @IsOptional()
  @IsString()
  bairro?: string;

  @ApiPropertyOptional({ example: 'Sao Paulo' })
  @IsString()
  municipio!: string;

  @ApiPropertyOptional({ example: 'SP' })
  @IsOptional()
  @IsString()
  uf?: string;

  @ApiPropertyOptional({ example: '01135000' })
  @IsOptional()
  @IsString()
  cep?: string;
}
