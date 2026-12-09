import { useMemo, useState } from 'react';
import { IconPlus, IconMusic, IconUsers, IconMoodEmpty } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import type { Stueckliste } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { useClock, gruss, namen } from '@/lib/polish';
import { tx, appLabel } from '@/i18n';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';
import { RepertoireAbstimmungQr } from '@/components/widgets/JoinQr';
import type { Teilnahme } from '@/types/app';

interface Tally {
  piece: Stueckliste;
  ja: number;
  nein: number;
  wenn: number;
  total: number;
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { stueckliste, teilnahme, abstimmung } = data;
  const crud = useEntityCrud(data);
  const clock = useClock();
  const [onlyEmpty, setOnlyEmpty] = useState(false);

  const tallies = useMemo<Tally[]>(() => {
    const byId = new Map<string, Tally>();
    for (const p of stueckliste) byId.set(p.record_id, { piece: p, ja: 0, nein: 0, wenn: 0, total: 0 });
    for (const a of abstimmung) {
      const id = extractRecordId(a.fields.stueck);
      const t = id ? byId.get(id) : undefined;
      if (!t) continue;
      const k = a.fields.antwort?.key;
      if (k === 'ja') t.ja++;
      else if (k === 'nein') t.nein++;
      else if (k === 'wenn_noetig') t.wenn++;
      else continue;
      t.total++;
    }
    return [...byId.values()].sort(
      (a, b) => b.ja - a.ja || b.wenn - a.wenn || (a.piece.fields.titel ?? '').localeCompare(b.piece.fields.titel ?? ''),
    );
  }, [stueckliste, abstimmung]);

  const noVotes = tallies.filter(t => t.total === 0);
  const visible = onlyEmpty ? noVotes : tallies;
  const maxJa = Math.max(1, ...tallies.map(t => t.ja));
  const leader = tallies[0] && tallies[0].ja > 0 ? tallies[0] : null;

  const singerRows = useMemo<ChartRow<Teilnahme>[]>(
    () => teilnahme.map(t => ({ id: `teilnahme:${t.record_id}`, data: t })),
    [teilnahme],
  );

  const open = (p: Stueckliste) => crud.stueckliste.openDetail(p);
  const addPiece = () => crud.stueckliste.openCreate({});

  const context = (() => {
    if (stueckliste.length === 0) return tx('Noch keine Stücke in der Liste — fang mit dem ersten Kandidaten an.');
    if (teilnahme.length === 0) return tx('Noch hat niemand abgestimmt — teile den Link mit dem Chor.');
    if (leader) return tx`${leader.piece.fields.titel ?? ''} liegt mit ${leader.ja} Ja-Stimmen vorn.`;
    return tx('Es gibt Stimmen, aber noch kein Stück mit einem Ja.');
  })();

  const ranking = (
    <div className="rounded-[27px] bg-card shadow-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-6 pt-5 pb-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{tx('Rangliste der Stücke')}</h2>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />{tx('Ja')}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />{tx('Wenn nötig')}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rose-400" />{tx('Nein')}</span>
          </div>
        </div>
        {onlyEmpty && (
          <Button variant="outline" size="sm" onClick={() => setOnlyEmpty(false)}>{tx('Alle Stücke zeigen')}</Button>
        )}
      </div>
      {visible.length === 0 ? (
        <p className="px-6 pb-6 text-sm text-muted-foreground">{tx('Keine Stücke in dieser Ansicht.')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {visible.map((t, i) => (
            <li key={t.piece.record_id}>
              <button
                type="button"
                onClick={() => open(t.piece)}
                className="w-full text-left px-6 py-3 hover:bg-muted/60 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <span className="w-6 shrink-0 pt-0.5 text-sm font-semibold text-muted-foreground tabular-nums">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="min-w-0 truncate font-medium text-foreground">{t.piece.fields.titel ?? '—'}</span>
                      <span className="shrink-0 text-sm tabular-nums">
                        <b className="text-emerald-700">{t.ja}</b>
                        <span className="text-muted-foreground"> · </span>
                        <span className="text-amber-700">{t.wenn}</span>
                        <span className="text-muted-foreground"> · </span>
                        <span className="text-rose-700">{t.nein}</span>
                      </span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {[t.piece.fields.komponist, t.piece.fields.epoche?.label, t.piece.fields.schwierigkeit?.label].filter(Boolean).join(' · ')}
                    </div>
                    <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted" style={{ width: `${Math.max(8, (t.total / Math.max(1, maxTotal(tallies))) * 100)}%` }}>
                      {t.ja > 0 && <div className="bg-emerald-500" style={{ flexGrow: t.ja }} />}
                      {t.wenn > 0 && <div className="bg-amber-400" style={{ flexGrow: t.wenn }} />}
                      {t.nein > 0 && <div className="bg-rose-400" style={{ flexGrow: t.nein }} />}
                    </div>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{context}</p>
        </div>
        {crud.stueckliste.canWrite && (
          <Button onClick={addPiece} className="w-full sm:w-auto">
            <IconPlus size={16} className="shrink-0" />
            {tx('Stück hinzufügen')}
          </Button>
        )}
      </div>

      <DashboardGrid
        variant="split"
        hero={
          stueckliste.length === 0 ? (
            <HeroBanner
              icon={<IconMusic size={18} />}
              action={{ label: tx('Erstes Stück aufnehmen'), onClick: addPiece }}
            >
              {tx('Die Stückliste ist leer — sobald Stücke drinstehen, erscheinen sie auf der Abstimmungsseite.')}
            </HeroBanner>
          ) : undefined
        }
        kpis={
          stueckliste.length > 0 ? (
            <StatStrip>
              <StatStripItem
                title={tx('Teilnehmer')}
                value={teilnahme.length}
                icon={<IconUsers size={18} className="text-muted-foreground" />}
              />
              <StatStripItem
                title={appLabel('stueckliste')}
                value={stueckliste.length}
                icon={<IconMusic size={18} className="text-muted-foreground" />}
              />
              <StatStripItem
                title={tx('Ohne Stimmen')}
                value={noVotes.length}
                icon={<IconMoodEmpty size={18} className="text-muted-foreground" />}
                tone={noVotes.length > 0 && teilnahme.length > 0 ? 'warning' : 'default'}
                onClick={noVotes.length > 0 ? () => setOnlyEmpty(v => !v) : undefined}
                active={onlyEmpty}
              />
            </StatStrip>
          ) : undefined
        }
        aside={
          <>
            <WorkList
              title={tx('Noch ohne Stimmen')}
              icon={<IconMoodEmpty size={16} />}
              items={noVotes.map(t => ({
                id: t.piece.record_id,
                title: t.piece.fields.titel ?? '—',
                secondLine: (
                  <span className="text-muted-foreground">
                    {[t.piece.fields.komponist, t.piece.fields.epoche?.label].filter(Boolean).join(' · ')}
                  </span>
                ),
              }))}
              onItemClick={id => {
                const t = noVotes.find(x => x.piece.record_id === id);
                if (t) open(t.piece);
              }}
              empty={{
                text: leader
                  ? tx`Jedes Stück hat Stimmen — vorn: ${leader.piece.fields.titel ?? ''}`
                  : tx('Noch keine Stücke in der Liste.'),
              }}
              max={5}
            />
            <ChartWidget<Teilnahme>
              title={tx('Teilnehmer je Stimmlage')}
              rows={singerRows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.stimmlage, label: tx('Stimmlage') }}
            />
            <div className="rounded-[27px] bg-card shadow-lg overflow-hidden p-6 space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{tx('Link für den Chor')}</h2>
              <RepertoireAbstimmungQr size={160} />
            </div>
          </>
        }
        primary={ranking}
      />
      {crud.surfaces}
    </div>
  );
}

function maxTotal(tallies: Tally[]): number {
  return tallies.reduce((m, t) => Math.max(m, t.total), 1);
}
