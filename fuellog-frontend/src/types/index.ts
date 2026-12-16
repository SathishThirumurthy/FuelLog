export interface Car {
  id: string;
  name: string;
  purchased?: string;
  sold?: string;
  note?: string;
  country: 'IN' | 'US';
  fuel_type: 'gas' | 'electric';
  active?: boolean;
  reg?: string;
}

export interface FuelEntry {
  id: string;
  date: string;
  km: number;
  fuel: number;
  price: number;
  total_km: number | null;
  mileage: number | null;
  amount: number | null;
  place: string;
}

export interface ServiceEntry {
  id: string;
  date: string;
  km: number | null;
  amount: number | null;
  remarks: string;
}

export interface FuelLogData {
  cars: Car[];
  entries: Record<string, FuelEntry[]>;
  service: Record<string, ServiceEntry[]>;
}

export type Theme = 'dark' | 'light' | 'ocean' | 'forest' | 'sunset';
export type Page = 'dashboard' | 'entries' | 'addEntry' | 'service' | 'reports' | 'cars';

export interface Units {
  currency: string;
  currencySymbol: string;
  distance: string;
  distLabel: string;
  distFull: string;
  fuel: string;
  fuelLabel: string;
  fuelFull: string;
  energyLabel: string;    // 'Fuel' | 'Energy'
  fillupWord: string;     // 'fill-ups' | 'charges'
  stationWord: string;    // 'Fuel Station' | 'Charging Station'
  efficiency: string;
  effLabel: string;
  effFull: string;
  effGood: number;
  effAvg: number;
  costPerDist: string;
  placeholder_km: string;
  placeholder_fuel: string;
  placeholder_price: string;
  placeholder_svc_km: string;
  isElectric: boolean;
  fmt: (n: number | null | undefined, d?: number) => string;
  fmtCur: (n: number | null | undefined) => string;
}

export interface ToastState {
  msg: string;
  isError: boolean;
  show: boolean;
}
