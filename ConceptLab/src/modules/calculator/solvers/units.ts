import { formatNumber } from '../format';

export type CategoryId =
  | 'length' | 'mass' | 'temperature' | 'time' | 'speed'
  | 'area' | 'volume' | 'pressure' | 'energy' | 'data';

export interface Unit {
  id: string;
  label: string;
  /** Multiply by this to reach the category's base unit. Unused for temperature. */
  factor: number;
}

export interface Category {
  id: CategoryId;
  label: string;
  base: string;
  units: Unit[];
}

const u = (id: string, label: string, factor: number): Unit => ({ id, label, factor });

export const CATEGORIES: Category[] = [
  { id: 'length', label: 'Length', base: 'm', units: [
    u('mm', 'millimetre', 0.001), u('cm', 'centimetre', 0.01), u('m', 'metre', 1), u('km', 'kilometre', 1000),
    u('in', 'inch', 0.0254), u('ft', 'foot', 0.3048), u('yd', 'yard', 0.9144), u('mi', 'mile', 1609.344),
  ] },
  { id: 'mass', label: 'Mass', base: 'kg', units: [
    u('mg', 'milligram', 1e-6), u('g', 'gram', 0.001), u('kg', 'kilogram', 1), u('t', 'tonne', 1000),
    u('oz', 'ounce', 0.028349523125), u('lb', 'pound', 0.45359237),
  ] },
  { id: 'temperature', label: 'Temperature', base: 'K', units: [
    u('C', 'Celsius', 1), u('F', 'Fahrenheit', 1), u('K', 'Kelvin', 1),
  ] },
  { id: 'time', label: 'Time', base: 's', units: [
    u('ms', 'millisecond', 0.001), u('s', 'second', 1), u('min', 'minute', 60), u('h', 'hour', 3600),
    u('d', 'day', 86400), u('wk', 'week', 604800),
  ] },
  { id: 'speed', label: 'Speed', base: 'm/s', units: [
    u('m/s', 'metre per second', 1), u('km/h', 'kilometre per hour', 1 / 3.6), u('mph', 'mile per hour', 0.44704),
    u('kn', 'knot', 1852 / 3600), u('ft/s', 'foot per second', 0.3048),
  ] },
  { id: 'area', label: 'Area', base: 'm²', units: [
    u('mm²', 'square millimetre', 1e-6), u('cm²', 'square centimetre', 1e-4), u('m²', 'square metre', 1),
    u('km²', 'square kilometre', 1e6), u('ha', 'hectare', 1e4), u('in²', 'square inch', 0.00064516),
    u('ft²', 'square foot', 0.09290304), u('ac', 'acre', 4046.8564224), u('mi²', 'square mile', 2589988.110336),
  ] },
  { id: 'volume', label: 'Volume', base: 'L', units: [
    u('mL', 'millilitre', 0.001), u('L', 'litre', 1), u('m³', 'cubic metre', 1000),
    u('tsp', 'teaspoon (US)', 0.00492892159375), u('tbsp', 'tablespoon (US)', 0.01478676478125),
    u('fl oz', 'fluid ounce (US)', 0.0295735295625), u('cup', 'cup (US)', 0.2365882365), u('gal', 'gallon (US)', 3.785411784),
  ] },
  { id: 'pressure', label: 'Pressure', base: 'Pa', units: [
    u('Pa', 'pascal', 1), u('kPa', 'kilopascal', 1e3), u('bar', 'bar', 1e5), u('atm', 'atmosphere', 101325),
    u('psi', 'pound per square inch', 6894.757293168), u('mmHg', 'millimetre of mercury', 133.322387415),
  ] },
  { id: 'energy', label: 'Energy', base: 'J', units: [
    u('J', 'joule', 1), u('kJ', 'kilojoule', 1e3), u('cal', 'calorie', 4.184), u('kcal', 'kilocalorie', 4184),
    u('Wh', 'watt-hour', 3600), u('kWh', 'kilowatt-hour', 3.6e6), u('eV', 'electronvolt', 1.602176634e-19),
    u('BTU', 'British thermal unit', 1055.05585262),
  ] },
  { id: 'data', label: 'Data storage', base: 'bit', units: [
    u('bit', 'bit', 1), u('B', 'byte', 8),
    u('KB', 'kilobyte (1000 B)', 8e3), u('MB', 'megabyte (1000² B)', 8e6), u('GB', 'gigabyte (1000³ B)', 8e9), u('TB', 'terabyte (1000⁴ B)', 8e12),
    u('KiB', 'kibibyte (1024 B)', 8 * 1024), u('MiB', 'mebibyte (1024² B)', 8 * 1024 ** 2),
    u('GiB', 'gibibyte (1024³ B)', 8 * 1024 ** 3), u('TiB', 'tebibyte (1024⁴ B)', 8 * 1024 ** 4),
  ] },
];

export function getCategory(id: CategoryId): Category {
  const c = CATEGORIES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown category: ${id}`);
  return c;
}

const toKelvin = (v: number, unit: string): number =>
  unit === 'C' ? v + 273.15 : unit === 'F' ? ((v - 32) * 5) / 9 + 273.15 : v;
const fromKelvin = (k: number, unit: string): number =>
  unit === 'C' ? k - 273.15 : unit === 'F' ? ((k - 273.15) * 9) / 5 + 32 : k;

export function convert(value: number, category: CategoryId, from: string, to: string): number {
  if (!Number.isFinite(value)) throw new Error('Enter a valid number');
  const cat = getCategory(category);
  const src = cat.units.find((x) => x.id === from);
  const dst = cat.units.find((x) => x.id === to);
  if (!src || !dst) throw new Error('Unknown unit for this category');

  if (category === 'temperature') {
    const kelvin = toKelvin(value, from);
    if (kelvin < -1e-9) throw new Error('Temperature is below absolute zero');
    return fromKelvin(Math.max(kelvin, 0), to);
  }
  return (value * src.factor) / dst.factor;
}

export const convertFormatted = (value: number, category: CategoryId, from: string, to: string): string =>
  formatNumber(convert(value, category, from, to));
