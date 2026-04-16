import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { GeocodeAddressDto } from './dto/geocode-address.dto';
import { GeocodingService } from './geocoding.service';

@ApiTags('geocoding')
@Controller('geocoding')
export class GeocodingController {
  constructor(private readonly geocodingService: GeocodingService) {}

  @Get('endereco')
  @ApiOkResponse({ description: 'Busca latitude e longitude por endereco.' })
  geocodeAddress(@Query() dto: GeocodeAddressDto) {
    return this.geocodingService.geocodeAddress(dto);
  }
}
