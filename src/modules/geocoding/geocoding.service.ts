import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GeocodeAddressDto } from './dto/geocode-address.dto';

type NominatimResult = {
  lat: string;
  lon: string;
  display_name: string;
  importance?: number;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    suburb?: string;
    neighbourhood?: string;
    road?: string;
    house_number?: string;
    postcode?: string;
  };
};

@Injectable()
export class GeocodingService {
  private readonly endpoint = 'https://nominatim.openstreetmap.org/search';

  constructor(private readonly configService: ConfigService) {}

  async geocodeAddress(dto: GeocodeAddressDto) {
    if (!dto.logradouro || !dto.municipio) {
      throw new BadRequestException(
        'Informe logradouro e municipio para buscar coordenadas.',
      );
    }

    const query = this.buildTextQuery(dto);
    const results = await this.searchStructured(dto);
    const fallbackResults = results.length ? results : await this.searchText(query);
    const first = this.chooseBestResult(fallbackResults, dto);

    if (!first) {
      throw new NotFoundException('Endereco nao localizado.');
    }

    return {
      latitude: Number(first.lat),
      longitude: Number(first.lon),
      displayName: first.display_name,
      provider: 'OpenStreetMap Nominatim',
      query,
      precision: results.length ? 'structured' : 'text-fallback',
    };
  }

  private async searchStructured(dto: GeocodeAddressDto) {
    const street = [dto.numero, dto.logradouro].filter(Boolean).join(' ');
    const url = this.baseUrl();
    url.searchParams.set('street', street);
    url.searchParams.set('city', dto.municipio);
    url.searchParams.set('state', dto.uf ?? 'SP');
    url.searchParams.set('country', 'Brasil');

    if (dto.cep) {
      url.searchParams.set('postalcode', dto.cep.replace(/\D/g, ''));
    }

    return this.fetchResults(url);
  }

  private async searchText(query: string) {
    const url = this.baseUrl();
    url.searchParams.set('q', query);
    return this.fetchResults(url);
  }

  private baseUrl() {
    const url = new URL(this.endpoint);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('limit', '5');
    url.searchParams.set('countrycodes', 'br');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('dedupe', '1');
    return url;
  }

  private async fetchResults(url: URL): Promise<NominatimResult[]> {
    const response = await fetch(url, {
      headers: {
        'User-Agent':
          this.configService.get<string>('GEOCODING_USER_AGENT') ??
          'patios-acionamentos-api/0.1 contato-detran-sp',
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new BadRequestException('Servico de geocodificacao indisponivel.');
    }

    return (await response.json()) as NominatimResult[];
  }

  private buildTextQuery(dto: GeocodeAddressDto) {
    return [
      [dto.logradouro, dto.numero].filter(Boolean).join(', '),
      dto.bairro,
      dto.municipio,
      dto.uf ?? 'SP',
      dto.cep,
      'Brasil',
    ]
      .filter(Boolean)
      .join(', ');
  }

  private chooseBestResult(
    results: NominatimResult[],
    dto: GeocodeAddressDto,
  ): NominatimResult | undefined {
    const municipio = this.normalize(dto.municipio);
    const numero = this.normalize(dto.numero);
    const bairro = this.normalize(dto.bairro);

    const scored = results.map((result) => {
      const address = result.address ?? {};
      const candidateMunicipio = this.normalize(
        address.city ??
          address.town ??
          address.village ??
          address.municipality ??
          address.county ??
          '',
      );
      const display = this.normalize(result.display_name);
      const candidateBairro = this.normalize(
        address.suburb ?? address.neighbourhood ?? '',
      );
      const candidateNumber = this.normalize(address.house_number);

      let score = 0;

      if (candidateMunicipio === municipio) score += 100;
      else if (!candidateMunicipio && display.includes(municipio)) score += 60;
      else score -= 100;

      if (numero && candidateNumber === numero) score += 25;
      if (bairro && candidateBairro.includes(bairro)) score += 20;
      if (dto.cep && address.postcode?.replace(/\D/g, '') === dto.cep.replace(/\D/g, '')) {
        score += 30;
      }

      score += Math.round((result.importance ?? 0) * 10);

      return { result, score };
    });

    const best = scored.sort((a, b) => b.score - a.score)[0];

    if (!best || best.score < 0) {
      return undefined;
    }

    const bestAddress = best.result.address ?? {};
    const bestMunicipio = this.normalize(
      bestAddress.city ??
        bestAddress.town ??
        bestAddress.village ??
        bestAddress.municipality ??
        bestAddress.county ??
        '',
    );

    if (municipio && bestMunicipio && bestMunicipio !== municipio) {
      return undefined;
    }

    return best.result;
  }

  private normalize(value?: string) {
    return (value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
}
