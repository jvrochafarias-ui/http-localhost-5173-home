import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { CreateOcorrenciaDto } from './dto/create-ocorrencia.dto';
import { UpdateOcorrenciaDto } from './dto/update-ocorrencia.dto';
import { OcorrenciasService } from './ocorrencias.service';

@ApiTags('ocorrencias')
@Controller('ocorrencias')
export class OcorrenciasController {
  constructor(private readonly ocorrenciasService: OcorrenciasService) {}

  @Post()
  @ApiCreatedResponse({ description: 'Ocorrencia criada.' })
  create(@Body() dto: CreateOcorrenciaDto, @CurrentUser() user?: CurrentUser) {
    return this.ocorrenciasService.create(dto, user?.databaseUserId);
  }

  @Get()
  @ApiOkResponse({ description: 'Lista ocorrencias recentes.' })
  findAll() {
    return this.ocorrenciasService.findAll();
  }

  @Get(':id')
  @ApiOkResponse({ description: 'Detalhe da ocorrencia.' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.ocorrenciasService.findOne(id);
  }

  @Patch(':id')
  @ApiOkResponse({ description: 'Ocorrencia atualizada.' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOcorrenciaDto,
    @CurrentUser() user?: CurrentUser,
  ) {
    return this.ocorrenciasService.update(id, dto, user?.databaseUserId);
  }
}
