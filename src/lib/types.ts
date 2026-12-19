export interface LatLng {
  lat: number;
  lng: number;
}

export interface RouteResult {
  distanceKm: number;
  geometry: LatLng[];
}

export interface Governorate {
  name: string;
  nameAr: string;
}

export interface Place {
  id: string;
  name: string;
  nameAr: string;
  governorate: string;
  governorateAr: string;
  lat: number;
  lng: number;
  localityCount: number;
}

export interface Locality {
  name: string;
  nameAr: string;
  postalCode: string;
  lat: number;
  lng: number;
  delegation: string;
  governorate: string;
}

export interface MunicipalityData {
  governorates: Governorate[];
  places: Place[];
  localities: Locality[];
}

export type StationPowerKw = 22 | 50 | 150;

export interface Station {
  id: string;
  name: string;
  governorate: string;
  delegation: string;
  locality: string;
  lat: number;
  lng: number;
  powerKw: StationPowerKw;
}

export interface Car {
  label: string;
  chemistry: string;
  capacityKwh: number;
  consumptionKwhPer100Km: number;
  defaultSoc: number;
  reservePercent: number;
}

export interface CorridorStation extends Station {
  progressKm: number;
  lateralKm: number;
}

export interface PlannedTrip {
  from: Place;
  to: Place;
  route: RouteResult;
  corridor: CorridorStation[];
}

export interface AppData {
  municipalities: MunicipalityData;
  stations: Station[];
  car: Car;
}

export interface RawLocality {
  Name: string;
  NameAr: string;
  Value: string;
  PostalCode: string;
  Latitude: number;
  Longitude: number;
}

export interface RawGovernorate {
  Name: string;
  NameAr: string;
  Value: string;
  Delegations: RawLocality[];
}
