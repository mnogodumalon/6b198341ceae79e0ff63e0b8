import type { EnrichedAbstimmung } from '@/types/enriched';
import type { Abstimmung, Stueckliste, Teilnahme } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface AbstimmungMaps {
  teilnahmeMap: Map<string, Teilnahme>;
  stuecklisteMap: Map<string, Stueckliste>;
}

export function enrichAbstimmung(
  abstimmung: Abstimmung[],
  maps: AbstimmungMaps
): EnrichedAbstimmung[] {
  return abstimmung.map(r => ({
    ...r,
    teilnahmeName: resolveDisplay(r.fields.teilnahme, maps.teilnahmeMap, 'vorname', 'nachname'),
    stueckName: resolveDisplay(r.fields.stueck, maps.stuecklisteMap, 'titel'),
  }));
}
