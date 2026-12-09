/**
 * useRepertoireAbstimmungPage — the workings of the public page „repertoire-abstimmung“, generated from the plan.
 * (designed page hook — a view `src/pages/public/RepertoireAbstimmungView.tsx` draws what it returns; without one the
 *  generated page `designed/RepertoireAbstimmung` draws it)
 *
 * Alle Sänger öffnen denselben Link, tragen Vorname, Nachname und Stimmlage ein und antworten für jedes Stück der aktuellen Stückliste mit Ja, Nein oder Wenn nötig. Die Seite zeigt je Stück, wie viele mit Ja gestimmt haben, aber nicht wer. Alle Texte sind auf Deutsch.
 *
 * A surface draws what this returns and nothing else: it loads no config, makes no port,
 * reads no link and sends nothing itself.
 *
 *   const page = useRepertoireAbstimmungPage();
 *   switch (page.state) { case 'open': …; case 'sent': …; case 'closed': …; … }
 *
 * States: loading · unavailable (not published, or it could not be read — `retry`) ·
 * missing-link (opened without its record) · empty (nothing to answer yet) · open (the
 * visitor answers) · sent (this device has answered) · closed (the result).
 */
import { useOptionVote, VOTES, type JourneyRecord, type OptionVoteView } from '@/lib/journey';
import type { PublicPageBase } from '@/lib/journey/usePublicPage';
import { frameHeading, frameState, usePageFacts, usePageFrame, usePageLists, type PageList, type PageListDef } from '@/lib/journey/pageFrame';

export const RepertoireAbstimmungSlug = 'repertoire-abstimmung';

export type RepertoireAbstimmungState = 'loading' | 'unavailable' | 'missing-link' | 'empty' | 'open' | 'sent' | 'closed';
export type RepertoireAbstimmungFactKey = never;

export interface RepertoireAbstimmungFact {
  key: RepertoireAbstimmungFactKey;
  /** the field's label in the structure */
  label: string;
  /** the value as text (dates and choices formatted); never empty — an empty field is no fact */
  text: string;
}

export interface RepertoireAbstimmungPage {
  state: RepertoireAbstimmungState;
  /** the link record's name, else the page's own title */
  heading: string;
  /** the page's sentence under the heading (the owner's words, Seitenverwaltung) */
  lead: string;
  /** what the page says about its link record, in the plan's order; only filled fields */
  facts: RepertoireAbstimmungFact[];
  fact(key: RepertoireAbstimmungFactKey): string;
  /** the link record, once read */
  record: JourneyRecord | null;
  /** the vote: options, everybody's answers, the visitor's input and send, what this device sent */
  vote: OptionVoteView;
  /** the lists the page shows beside its main part, by entity — narrowed to the link record and ordered (draw
   *  them where they help the visitor; `text(r, key)` reads a field, a reference by its record's name) */
  lists: Record<string, PageList>;
  retry(): void;
  base: PublicPageBase;
}

const FACTS: Array<{ key: RepertoireAbstimmungFactKey; label: string }> = [];

/** the lists the page shows beside its main part (the plan's display lists) */
const LISTS_READ: PageListDef[] = [];

export function useRepertoireAbstimmungPage(): RepertoireAbstimmungPage {
  // the frame (base, door); the vote reads its link record itself (its parent), the frame says its facts
  const frame = usePageFrame(RepertoireAbstimmungSlug, null);
  const { base } = frame;
  const vote = useOptionVote({ port: base.port, vote: VOTES[RepertoireAbstimmungSlug], parentId: base.linkedId, draftKey: RepertoireAbstimmungSlug });
  const record = vote.parent;
  const { facts, fact } = usePageFacts(record, FACTS);
  const lists = usePageLists(base.port, base.linkedId, LISTS_READ);
  const state: RepertoireAbstimmungState = frameState(base, frame.head)
    ?? (vote.status === 'loading' ? 'loading'
      : vote.status === 'error' ? 'unavailable'
        : vote.status === 'empty' ? 'empty'
          : vote.status === 'closed' ? 'closed'
            : vote.status === 'done' ? 'sent' : 'open');
  return {
    state,
    heading: frameHeading(base, record, null),
    lead: base.description,
    facts,
    fact,
    record,
    vote,
    lists,
    retry: vote.reload,
    base,
  };
}
