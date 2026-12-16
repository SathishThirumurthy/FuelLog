import { Car, Units } from '../types';

export function getUnits(car: Car | undefined): Units {
  const isUS       = car?.country === 'US';
  const isElectric = car?.fuel_type === 'electric';

  const fmtIN = (n: number | null | undefined, d = 0) =>
    n == null || isNaN(n as number) ? '—'
      : (n as number).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
  const fmtUS = (n: number | null | undefined, d = 0) =>
    n == null || isNaN(n as number) ? '—'
      : (n as number).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
  const fmtCurIN = (n: number | null | undefined) =>
    n == null || isNaN(n as number) ? '—' : '₹' + Math.round(n as number).toLocaleString('en-IN');
  const fmtCurUS = (n: number | null | undefined) =>
    n == null || isNaN(n as number) ? '—' : '$' + Math.round(n as number).toLocaleString('en-US');

  if (isElectric && !isUS) return {
    currency: '₹', currencySymbol: '₹', distance: 'km', distLabel: 'KM',
    distFull: 'kilometres driven', fuel: 'kWh', fuelLabel: 'kWh',
    fuelFull: 'kilowatt-hours', energyLabel: 'Energy', fillupWord: 'charges',
    stationWord: 'Charging Station', efficiency: 'km/kWh', effLabel: 'Efficiency',
    effFull: 'km per kWh', effGood: 6, effAvg: 4, costPerDist: 'Cost/km',
    placeholder_km: 'e.g. 45320', placeholder_fuel: 'e.g. 45.2',
    placeholder_price: 'e.g. 8.50', placeholder_svc_km: 'e.g. 45320',
    isElectric: true, fmt: fmtIN, fmtCur: fmtCurIN,
  };

  if (isElectric && isUS) return {
    currency: '$', currencySymbol: '$', distance: 'mi', distLabel: 'Miles',
    distFull: 'miles driven', fuel: 'kWh', fuelLabel: 'kWh',
    fuelFull: 'kilowatt-hours', energyLabel: 'Energy', fillupWord: 'charges',
    stationWord: 'Charging Station', efficiency: 'mi/kWh', effLabel: 'Efficiency',
    effFull: 'miles per kWh', effGood: 4, effAvg: 3, costPerDist: 'Cost/mi',
    placeholder_km: 'e.g. 28450', placeholder_fuel: 'e.g. 45.2',
    placeholder_price: 'e.g. 0.15', placeholder_svc_km: 'e.g. 28450',
    isElectric: true, fmt: fmtUS, fmtCur: fmtCurUS,
  };

  if (isUS) return {
    currency: '$', currencySymbol: '$', distance: 'mi', distLabel: 'Miles',
    distFull: 'miles driven', fuel: 'gal', fuelLabel: 'Gallons',
    fuelFull: 'gallons', energyLabel: 'Fuel', fillupWord: 'fill-ups',
    stationWord: 'Fuel Station', efficiency: 'MPG', effLabel: 'MPG',
    effFull: 'miles per gallon', effGood: 35, effAvg: 25, costPerDist: 'Cost/mi',
    placeholder_km: 'e.g. 28450', placeholder_fuel: 'e.g. 12.5',
    placeholder_price: 'e.g. 3.89', placeholder_svc_km: 'e.g. 28450',
    isElectric: false, fmt: fmtUS, fmtCur: fmtCurUS,
  };

  // Default: Gas — India
  return {
    currency: '₹', currencySymbol: '₹', distance: 'km', distLabel: 'KM',
    distFull: 'kilometres driven', fuel: 'L', fuelLabel: 'Litres',
    fuelFull: 'litres', energyLabel: 'Fuel', fillupWord: 'fill-ups',
    stationWord: 'Fuel Station', efficiency: 'km/L', effLabel: 'Mileage',
    effFull: 'km per litre', effGood: 22, effAvg: 16, costPerDist: 'Cost/km',
    placeholder_km: 'e.g. 45320', placeholder_fuel: 'e.g. 28.50',
    placeholder_price: 'e.g. 91.50', placeholder_svc_km: 'e.g. 45320',
    isElectric: false, fmt: fmtIN, fmtCur: fmtCurIN,
  };
}

export function getEffClass(eff: number | null | undefined, car: Car | undefined): string {
  if (!eff) return '';
  const u = getUnits(car);
  return eff >= u.effGood ? 'eff-good' : eff >= u.effAvg ? 'eff-avg' : 'eff-bad';
}
