import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export enum SituacaoRespostaDto {
  ACEITO = 'ACEITO',
  RECUSADO = 'RECUSADO',
  NAO_ATENDIDO = 'NAO_ATENDIDO',
  EXPIRADO = 'EXPIRADO',
  CANCELADO = 'CANCELADO',
}

export class ResponderTentativaDto {
  @ApiProperty({ enum: SituacaoRespostaDto })
  @IsEnum(SituacaoRespostaDto)
  situacao!: SituacaoRespostaDto;

  @ApiPropertyOptional({ example: 'Sem capacidade operacional no momento.' })
  @IsOptional()
  @IsString()
  motivoRecusa?: string;

  @ApiPropertyOptional({ example: 'Contato feito por telefone.' })
  @IsOptional()
  @IsString()
  respostaObservacao?: string;
}
