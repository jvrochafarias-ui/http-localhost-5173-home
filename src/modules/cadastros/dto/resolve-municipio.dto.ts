import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ResolveMunicipioDto {
  @ApiProperty({ example: 'Rua Boa Vista' })
  @IsString()
  @IsNotEmpty()
  logradouro!: string;

  @ApiPropertyOptional({ example: '209' })
  @IsOptional()
  @IsString()
  numero?: string;

  @ApiPropertyOptional({ example: 'Centro' })
  @IsOptional()
  @IsString()
  bairro?: string;
}
