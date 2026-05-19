import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CadastrosService } from './cadastros.service';
import { RequireRoles } from '../../common/auth/roles.decorator';
import { GeocodeEnderecosDto } from './dto/geocode-enderecos.dto';
import { ResolveMunicipioDto } from './dto/resolve-municipio.dto';
import { CreatePatioDto } from './dto/create-patio.dto';
import { UpdatePatioDto } from './dto/update-patio.dto';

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
  patios(@Query('search') search?: string) {
    return this.cadastrosService.patios(search);
  }

  @Post('patios')
  @RequireRoles('admin')
  @ApiCreatedResponse({ description: 'Cria um novo patio.' })
  createPatio(@Body() dto: CreatePatioDto) {
    return this.cadastrosService.createPatio(dto);
  }

  @Patch('patios/:id')
  @RequireRoles('admin')
  @ApiOkResponse({ description: 'Atualiza um patio existente.' })
  updatePatio(@Param('id') id: string, @Body() dto: UpdatePatioDto) {
    return this.cadastrosService.updatePatio(Number(id), dto);
  }

  @Delete('patios/:id')
  @RequireRoles('admin')
  @ApiOkResponse({ description: 'Remove um patio do banco.' })
  deletePatio(@Param('id') id: string) {
    return this.cadastrosService.deletePatio(Number(id));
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
