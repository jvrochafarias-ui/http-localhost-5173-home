import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class GeocodeEnderecosDto {
  @ApiPropertyOptional({
    description:
      'Quando verdadeiro, atualiza apenas enderecos sem latitude ou longitude.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  onlyMissing?: boolean;

  @ApiPropertyOptional({
    description:
      'Limite maximo de enderecos processados nesta execucao. Omitir para processar todos.',
    minimum: 1,
    maximum: 5000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Intervalo entre chamadas ao provedor gratuito de geocodificacao.',
    default: 1100,
    minimum: 1000,
    maximum: 10000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(10000)
  delayMs?: number;
}
