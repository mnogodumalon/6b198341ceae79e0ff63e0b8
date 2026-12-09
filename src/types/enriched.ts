import type { Abstimmung } from './app';

export type EnrichedAbstimmung = Abstimmung & {
  teilnahmeName: string;
  stueckName: string;
};
