import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { CreateTentativaDto } from './dto/create-tentativa.dto';
import { ResponderTentativaDto } from './dto/responder-tentativa.dto';
import { SelectPatiosDto } from './dto/select-patios.dto';
import { AcionamentoService } from './services/acionamento.service';
import { PatioSelectionService } from './services/patio-selection.service';

@ApiTags('acionamentos')
@Controller()
export class AcionamentosController {
  constructor(
    private readonly patioSelectionService: PatioSelectionService,
    private readonly acionamentoService: AcionamentoService,
  ) {}

  @Get('ocorrencias/:id/patios-elegiveis')
  @ApiOkResponse({ description: 'Seleciona patios elegiveis para uma ocorrencia.' })
  selecionarPatios(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: SelectPatiosDto,
  ) {
    return this.patioSelectionService.selecionarPatios(id, {
      raioKm: Number(query.raioKm ?? 25),
      periodoEquidadeDias: Number(query.periodoEquidadeDias ?? 30),
    });
  }

  @Post('ocorrencias/:id/tentativas')
  @ApiCreatedResponse({ description: 'Cria tentativa de acionamento.' })
  criarTentativa(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateTentativaDto,
    @CurrentUser() user?: CurrentUser,
  ) {
    return this.acionamentoService.criarTentativa(id, dto, user?.databaseUserId);
  }

  @Post('tentativas/:id/resposta')
  @ApiOkResponse({ description: 'Registra resposta do patio.' })
  responderTentativa(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResponderTentativaDto,
    @CurrentUser() user?: CurrentUser,
  ) {
    return this.acionamentoService.responderTentativa(id, dto, user?.databaseUserId);
  }

  @Get('ocorrencias/:id/historico-acionamentos')
  @ApiOkResponse({ description: 'Historico de acionamentos por ocorrencia.' })
  historico(@Param('id', ParseIntPipe) id: number) {
    return this.acionamentoService.historicoPorOcorrencia(id);
  }
}
