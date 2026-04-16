import { Module } from '@nestjs/common';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { GeocodingModule } from '../geocoding/geocoding.module';
import { CadastrosController } from './cadastros.controller';
import { CadastrosService } from './cadastros.service';

@Module({
  imports: [AuditoriaModule, GeocodingModule],
  controllers: [CadastrosController],
  providers: [CadastrosService],
})
export class CadastrosModule {}
