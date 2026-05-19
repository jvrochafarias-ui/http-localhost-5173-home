import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CadastrosService } from './cadastros.service';
import { RequireRoles } from '../../common/auth/roles.decorator';
import { GeocodeEnderecosDto } from './dto/geocode-enderecos.dto';
import { ResolveMunicipioDto } from './dto/resolve-municipio.dto';
import { Query } from '@nestjs/common';

@ApiTags('cadastros')
@Controller('cadastros')
export class CadastrosController {
  constructor(private readonly cadastrosService: CadastrosService) {}

  @Get('municipios')
  @ApiOkResponse({ description: 'Lista municipios.' })
  municipios() {
    return this.cadastrosService.municipios();
  }

  @Get('enderecos/resolver-municipio')
  @ApiOkResponse({
    description: 'Resolve o municipio a partir de um endereco ja cadastrado.',
  })
  resolverMunicipio(@Query() query: ResolveMunicipioDto) {
    return this.cadastrosService.resolverMunicipioPorEndereco(query);
  }

  @Get('batalhoes')
  @ApiOkResponse({ description: 'Lista batalhoes.' })
  batalhoes() {
    return this.cadastrosService.batalhoes();
  }

  @Get('patios')
  @ApiOkResponse({ description: 'Lista patios.' })
  patios() {
    return this.cadastrosService.patios();
  }

  @Get('convenios')
  @ApiOkResponse({ description: 'Lista convenios.' })
  convenios() {
    return this.cadastrosService.convenios();
  }

  @Get('act')
  @ApiOkResponse({ description: 'Lista acordos de cooperacao tecnica.' })
  acts() {
    return this.cadastrosService.acts();
  }

  @Post('enderecos/geocodificar')
  @RequireRoles('admin')
  @ApiOkResponse({
    description:
      'Atualiza latitude e longitude dos enderecos usando geocodificacao externa.',
  })
  geocodeEnderecos(@Body() dto: GeocodeEnderecosDto) {
    return this.cadastrosService.geocodeEnderecos(dto);
  }
}
