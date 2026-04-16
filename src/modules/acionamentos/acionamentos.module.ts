import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { AcionamentosController } from './acionamentos.controller';
import { AcionamentoService } from './services/acionamento.service';
import { DistanciaService } from './services/distancia.service';
import { EquidadeService } from './services/equidade.service';
import { PatioSelectionService } from './services/patio-selection.service';

@Module({
  imports: [AuditoriaModule],
  controllers: [AcionamentosController],
  providers: [
    AcionamentoService,
    DistanciaService,
    EquidadeService,
    PatioSelectionService,
  ],
  exports: [AcionamentoService, PatioSelectionService],
})
export class AcionamentosModule {}
