import { Unit } from '@shared/quantity/quantity';
import { TaxRate } from './product-api';

export const UNIT_OPTIONS: readonly { value: Unit; label: string }[] = [
  { value: 'PCS', label: 'sztuki' },
  { value: 'G', label: 'gramy (składnik)' },
  { value: 'ML', label: 'mililitry (składnik)' },
];

export const TAX_OPTIONS: readonly { value: TaxRate; label: string }[] = [
  { value: 'VAT_23', label: '23%' },
  { value: 'VAT_8', label: '8%' },
  { value: 'VAT_5', label: '5%' },
  { value: 'VAT_0', label: '0%' },
  { value: 'EXEMPT', label: 'zwolniony z VAT' },
];

/** "za sztukę", "za 100 g" or "za 100 ml": what a product's cost is given for. */
export function costBase(unit: Unit): string {
  return unit === 'PCS' ? 'za sztukę' : `za 100 ${unit === 'G' ? 'g' : 'ml'}`;
}
