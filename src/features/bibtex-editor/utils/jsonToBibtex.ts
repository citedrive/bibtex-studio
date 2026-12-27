import type { BibTeXData } from '../types';

function formatValue(value: string | undefined): string {
  return value !== undefined ? `{${value}}` : '';
}

export function jsonToBibtex(input: BibTeXData): string {
  const referenceData = input?.data?.references?.[0];
  if (!referenceData || !referenceData.json) return '';

  const { json: reference, citationKey, entryType } = referenceData;


  const fields = Object.entries(reference)
    .filter(([key, value]) =>
      value !== undefined && !['citationKey', 'entryType', 'type'].includes(key)
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `  ${key} = ${formatValue(value)}`)
    .join(',\n');

  return `@${entryType}{${citationKey || 'MISSING_KEY'},\n${fields}\n}`;
} 