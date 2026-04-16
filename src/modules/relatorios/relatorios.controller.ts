import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { RelatoriosService } from './relatorios.service';

@ApiTags('relatorios')
@Controller('relatorios')
export class RelatoriosController {
  constructor(private readonly relatoriosService: RelatoriosService) {}

  @Get('estatisticas-operacionais')
  @ApiOkResponse({ description: 'Estatisticas operacionais de acionamentos.' })
  estatisticasOperacionais() {
    return this.relatoriosService.estatisticasOperacionais();
  }
}
