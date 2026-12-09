import { IconLoader2, IconCheck } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import type { JourneyRecord } from '@/lib/journey';
import { useRepertoireAbstimmungPage } from '@/lib/journey/pages/RepertoireAbstimmung';
import { Bound } from '@/components/blocks/Bound';
import { SuccessCard } from '@/components/blocks/SuccessStep';
import { PublicShell } from '@/components/PublicShell';

export default function RepertoireAbstimmungView() {
  const page = useRepertoireAbstimmungPage();
  const v = page.vote;

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'unavailable') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Seite konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11 min-w-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">{tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}</p>
      </PublicShell>
    );
  }

  const yesCount = (o: JourneyRecord): number => v.counts[o.id]?.[v.yesKey] ?? 0;

  const pieceInfo = (o: JourneyRecord) => {
    const t = v.titleOf(o);
    return (
      <div className="min-w-0">
        <div className="text-base font-semibold leading-tight">{t.title}</div>
        {t.subtitle ? <div className="text-sm text-muted-foreground">{t.subtitle}</div> : null}
      </div>
    );
  };

  const yesBadge = (o: JourneyRecord) => (
    <span className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground" data-vote-tally="">
      {tx`${yesCount(o)} mit Ja`}
    </span>
  );

  const readOnlyList = (
    <ol className="flex flex-col gap-2" data-vote-list="">
      {v.options.map(o => (
        <li key={o.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
          {pieceInfo(o)}
          {yesBadge(o)}
        </li>
      ))}
    </ol>
  );

  let body;
  if (page.state === 'empty') {
    body = <p className="text-sm text-muted-foreground" data-vote-empty="">{tx('Die Stückliste ist noch leer. Schau bald wieder vorbei.')}</p>;
  } else if (page.state === 'closed') {
    body = (
      <div className="flex flex-col gap-4" data-vote-state="closed">
        <p className="text-sm text-muted-foreground">{tx('Die Abstimmung ist beendet. Du musst nichts mehr tun.')}</p>
        {readOnlyList}
      </div>
    );
  } else if (page.state === 'sent') {
    body = (
      <div className="flex flex-col gap-4" data-vote-state="done">
        <SuccessCard success={v.justSent} role="status"
          heading={v.justSent ? tx('Danke — deine Antworten sind gespeichert.') : tx('Du hast schon abgestimmt.')}
          actions={(
            <Button type="button" variant="outline" className="min-h-11 min-w-11" onClick={v.another} data-journey-again="">
              {tx('Weitere Person eintragen')}
            </Button>
          )}>
          {v.mine.slice(v.justSent ? -1 : 0).map((m, i) => (
            <div key={`${m.at}-${i}`} data-vote-mine="">
              <p className="text-sm text-muted-foreground">{m.name}</p>
              <ul className="mt-1 flex flex-col gap-1 text-sm">
                {v.options.filter(o => m.choices[o.id]).map(o => (
                  <li key={o.id} className="flex justify-between gap-3">
                    <span>{v.titleOf(o).title}</span>
                    <span className="font-medium">{v.labelOfChoice(m.choices[o.id])}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </SuccessCard>
        <h2 className="text-base font-semibold">{tx('So haben alle abgestimmt')}</h2>
        {readOnlyList}
      </div>
    );
  } else {
    const counter = v.chosen < v.options.length
      ? tx`${v.chosen} von ${v.options.length} beantwortet`
      : tx('Alles beantwortet');
    let missingSet = false;
    const missingRef = (o: JourneyRecord) => (!v.choices[o.id] && !missingSet ? (missingSet = true, v.firstMissing) : undefined);
    body = (
      <form onSubmit={e => { void v.send(e); }} noValidate className="flex flex-col gap-6" data-vote-state="form">
        <section className="flex flex-col gap-3" aria-label={tx('Über dich')}>
          <h2 className="text-base font-semibold">{tx('1. Wer bist du?')}</h2>
          <div className="grid gap-3 sm:grid-cols-2" data-vote-names="">
            {v.fields.map(k => <Bound key={k} form={v.form} name={k} />)}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">{tx('2. Welche Stücke möchtest du singen?')}</h2>
          <ol className="flex flex-col gap-3" data-vote-list="">
            {v.options.map(o => {
              const missing = v.tried && !v.choices[o.id];
              return (
                <li key={o.id}>
                  <div ref={missingRef(o)} className={`rounded-2xl border bg-card p-4 ${missing ? 'border-destructive' : 'border-border'}`} data-vote-card={o.id}>
                    <div className="flex items-start justify-between gap-3">
                      {pieceInfo(o)}
                      {yesBadge(o)}
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={`${v.titleOf(o).title}: ${tx('deine Antwort')}`}
                      aria-invalid={missing || undefined}
                      data-vote-option={o.id}
                      className="mt-3 grid gap-2"
                      style={{ gridTemplateColumns: `repeat(${v.choiceOptions.length}, minmax(0, 1fr))` }}
                    >
                      {v.choiceOptions.map(c => {
                        const on = v.choices[o.id] === c.key;
                        return (
                          <button
                            key={c.key}
                            type="button"
                            role="radio"
                            data-key={c.key}
                            aria-checked={on}
                            onClick={() => v.choose(o.id, c.key)}
                            className={`flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                              on ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card text-foreground hover:border-foreground/40'
                            }`}
                          >
                            {on ? <IconCheck size={16} stroke={2} aria-hidden="true" className="shrink-0" /> : null}
                            <span>{v.labelOfChoice(c.key)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {v.tried && v.missing.length > 0 ? (
          <p role="alert" className="text-sm text-destructive" data-vote-missing="">
            {tx('Bitte noch beantworten')}: {v.missing.map(o => v.titleOf(o).title).join(' · ')}
          </p>
        ) : null}
        {v.askDouble ? (
          <div role="alertdialog" aria-label={tx('Schon abgestimmt')} className="rounded-xl border border-border bg-muted p-3 text-sm" data-vote-double="">
            <p>{tx`${v.nameNow()} hat schon abgestimmt. Trotzdem noch einmal eintragen?`}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" className="min-h-11 min-w-11" onClick={v.confirmDouble}>{tx('Ja, noch einmal')}</Button>
              <Button type="button" variant="ghost" size="sm" className="min-h-11 min-w-11" onClick={v.cancelDouble}>{tx('Abbrechen')}</Button>
            </div>
          </div>
        ) : null}
        {v.submit.offline ? (
          <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm" data-vote-offline="">
            {tx('Keine Verbindung — deine Eingaben sind gesichert. Sobald das Netz wieder da ist, senden wir sie automatisch.')}
          </p>
        ) : v.submit.limited ? (
          <p role="status" className="rounded-xl bg-muted px-3 py-2 text-sm">{tx('Gerade viele Teilnehmende — wir senden gleich noch einmal.')}</p>
        ) : v.submit.error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{v.submit.error.message}</p>
        ) : null}
        <div
          className="sticky bottom-0 z-20 -mx-6 flex flex-col gap-2 border-t border-border bg-card px-6 pb-3 pt-3 sm:static sm:mx-0 sm:flex-row sm:items-center sm:gap-3 sm:border-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-0"
          data-vote-bar=""
        >
          <Button type="submit" disabled={v.submit.submitting} className="min-h-11 min-w-11 w-full sm:w-auto" data-journey-confirm="">
            {v.submit.submitting ? <IconLoader2 size={16} stroke={1.5} className="mr-2 animate-spin" aria-hidden="true" /> : null}
            {v.submit.submitting ? tx('Wird gesendet …') : tx('Abstimmen')}
          </Button>
          <span className="text-center text-sm text-muted-foreground sm:text-left" aria-live="polite">{counter}</span>
        </div>
      </form>
    );
  }

  return (
    <PublicShell title={page.heading} description={page.lead || undefined}>
      {body}
    </PublicShell>
  );
}
