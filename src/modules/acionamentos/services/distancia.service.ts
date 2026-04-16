import { Injectable } from '@nestjs/common';

export type Coordinates = {
  latitude?: number | null;
  longitude?: number | null;
};

@Injectable()
export class DistanciaService {
  calculateKm(origin: Coordinates, destination: Coordinates): number | null {
    if (
      origin.latitude == null ||
      origin.longitude == null ||
      destination.latitude == null ||
      destination.longitude == null
    ) {
      return null;
    }

    const earthRadiusKm = 6371;
    const dLat = this.toRadians(destination.latitude - origin.latitude);
    const dLon = this.toRadians(destination.longitude - origin.longitude);
    const lat1 = this.toRadians(origin.latitude);
    const lat2 = this.toRadians(destination.latitude);

    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Number((earthRadiusKm * c).toFixed(3));
  }

  private toRadians(value: number): number {
    return (value * Math.PI) / 180;
  }
}
