/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'stueckliste'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.stueckliste.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.stueckliste.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.stueckliste.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.stueckliste              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   stueckliste: titel, komponist, epoche, schwierigkeit  ·  ← abstimmung (list + contextual +)
 *   teilnahme: vorname, nachname, stimmlage  ·  ← abstimmung (list + contextual +)
 *   abstimmung: teilnahme, stueck, antwort  ·  → teilnahme · → stueckliste
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Stueckliste, Teilnahme, Abstimmung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichAbstimmung } from '@/lib/enrich';
import type { EnrichedAbstimmung } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { StuecklisteDialog, type StuecklisteDialogDefaults } from '@/components/dialogs/StuecklisteDialog';
import { StuecklisteDetails } from '@/components/details/StuecklisteDetails';
import { TeilnahmeDialog, type TeilnahmeDialogDefaults } from '@/components/dialogs/TeilnahmeDialog';
import { TeilnahmeDetails } from '@/components/details/TeilnahmeDetails';
import { AbstimmungDialog, type AbstimmungDialogDefaults } from '@/components/dialogs/AbstimmungDialog';
import { AbstimmungDetails } from '@/components/details/AbstimmungDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf } from '@/lib/journey/rules';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'stueckliste'; record: Stueckliste }
  | { type: 'teilnahme'; record: Teilnahme }
  | { type: 'abstimmung'; record: EnrichedAbstimmung };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  stueckliste: EntityCrudApi<Stueckliste, StuecklisteDialogDefaults>;
  teilnahme: EntityCrudApi<Teilnahme, TeilnahmeDialogDefaults>;
  abstimmung: EntityCrudApi<Abstimmung, AbstimmungDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { stueckliste: Stueckliste[]; teilnahme: Teilnahme[]; abstimmung: EnrichedAbstimmung[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [stuecklisteDialog, setStuecklisteDialog] = useState<{ defaults?: StuecklisteDialogDefaults; editing?: Stueckliste } | null>(null);
  const [teilnahmeDialog, setTeilnahmeDialog] = useState<{ defaults?: TeilnahmeDialogDefaults; editing?: Teilnahme } | null>(null);
  const [abstimmungDialog, setAbstimmungDialog] = useState<{ defaults?: AbstimmungDialogDefaults; editing?: Abstimmung } | null>(null);
  const enrichedAbstimmung = useMemo(() => enrichAbstimmung(data.abstimmung, { teilnahmeMap: data.teilnahmeMap, stuecklisteMap: data.stuecklisteMap }), [data.abstimmung, data.teilnahmeMap, data.stuecklisteMap]);

  function detailStueckliste(record: Stueckliste, push = false) {
    const item: OverlayItem = { type: 'stueckliste', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitStueckliste(fields: Stueckliste['fields']) {
    const editing = stuecklisteDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setStueckliste(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateStuecklisteEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('stueckliste')} — ${t('crud_updated')}`, async () => {
        data.setStueckliste(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateStuecklisteEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('stueckliste', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createStuecklisteEntry(fields);
      undoToast(`${appLabel('stueckliste')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('stueckliste', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailTeilnahme(record: Teilnahme, push = false) {
    const item: OverlayItem = { type: 'teilnahme', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitTeilnahme(fields: Teilnahme['fields']) {
    const editing = teilnahmeDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setTeilnahme(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateTeilnahmeEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('teilnahme')} — ${t('crud_updated')}`, async () => {
        data.setTeilnahme(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateTeilnahmeEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('teilnahme', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createTeilnahmeEntry(fields);
      undoToast(`${appLabel('teilnahme')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('teilnahme', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailAbstimmung(record: Abstimmung, push = false) {
    const rec = enrichedAbstimmung.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'abstimmung', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitAbstimmung(fields: Abstimmung['fields']) {
    const editing = abstimmungDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setAbstimmung(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateAbstimmungEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('abstimmung')} — ${t('crud_updated')}`, async () => {
        data.setAbstimmung(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateAbstimmungEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('abstimmung', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createAbstimmungEntry(fields);
      undoToast(`${appLabel('abstimmung')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('abstimmung', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <StuecklisteDialog
        open={stuecklisteDialog !== null}
        onClose={() => setStuecklisteDialog(null)}
        onSubmit={submitStueckliste}
        defaultValues={stuecklisteDialog?.defaults}
        recordId={stuecklisteDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Stueckliste']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Stueckliste']}
      />
      <TeilnahmeDialog
        open={teilnahmeDialog !== null}
        onClose={() => setTeilnahmeDialog(null)}
        onSubmit={submitTeilnahme}
        defaultValues={teilnahmeDialog?.defaults}
        recordId={teilnahmeDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Teilnahme']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Teilnahme']}
      />
      <AbstimmungDialog
        open={abstimmungDialog !== null}
        onClose={() => setAbstimmungDialog(null)}
        onSubmit={submitAbstimmung}
        defaultValues={abstimmungDialog?.defaults}
        recordId={abstimmungDialog?.editing?.record_id}
        teilnahmeList={data.teilnahme}
        stuecklisteList={data.stueckliste}
        enablePhotoScan={AI_PHOTO_SCAN['Abstimmung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Abstimmung']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'stueckliste') {
            return (
              <>
                <RecordHeader title={displayNameOf('stueckliste', top.record.fields as Record<string, unknown>) || appLabel('stueckliste')} subtitle={undefined} />
                <StuecklisteDetails
                  record={top.record}
                  abstimmungList={data.abstimmung}
                  onOpenAbstimmung={(r) => detailAbstimmung(r, true)}
                  onAddAbstimmung={perms.canWrite('abstimmung') ? () => setAbstimmungDialog({ defaults: { stueck: createRecordUrl(APP_IDS.STUECKLISTE, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'teilnahme') {
            return (
              <>
                <RecordHeader title={displayNameOf('teilnahme', top.record.fields as Record<string, unknown>) || appLabel('teilnahme')} subtitle={undefined} />
                <TeilnahmeDetails
                  record={top.record}
                  abstimmungList={data.abstimmung}
                  onOpenAbstimmung={(r) => detailAbstimmung(r, true)}
                  onAddAbstimmung={perms.canWrite('abstimmung') ? () => setAbstimmungDialog({ defaults: { teilnahme: createRecordUrl(APP_IDS.TEILNAHME, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'abstimmung') {
            return (
              <>
                <RecordHeader title={displayNameOf('abstimmung', top.record.fields as Record<string, unknown>) || appLabel('abstimmung')} subtitle={undefined} />
                <AbstimmungDetails
                  record={top.record}
                  teilnahmeList={data.teilnahme}
                  onOpenTeilnahme={(r) => detailTeilnahme(r, true)}
                  stuecklisteList={data.stueckliste}
                  onOpenStueckliste={(r) => detailStueckliste(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'stueckliste') return perms.canWrite('stueckliste');
          if (top.type === 'teilnahme') return perms.canWrite('teilnahme');
          if (top.type === 'abstimmung') return perms.canWrite('abstimmung');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'stueckliste') setStuecklisteDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'teilnahme') setTeilnahmeDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'abstimmung') setAbstimmungDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    stueckliste: {
      openCreate: (defaults?: StuecklisteDialogDefaults) => (perms.canWrite('stueckliste') ? setStuecklisteDialog({ defaults }) : refuse()),
      openEdit: (record: Stueckliste) => (perms.canWrite('stueckliste') ? setStuecklisteDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Stueckliste) => detailStueckliste(record, false),
      canWrite: perms.canWrite('stueckliste'),
    },
    teilnahme: {
      openCreate: (defaults?: TeilnahmeDialogDefaults) => (perms.canWrite('teilnahme') ? setTeilnahmeDialog({ defaults }) : refuse()),
      openEdit: (record: Teilnahme) => (perms.canWrite('teilnahme') ? setTeilnahmeDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Teilnahme) => detailTeilnahme(record, false),
      canWrite: perms.canWrite('teilnahme'),
    },
    abstimmung: {
      openCreate: (defaults?: AbstimmungDialogDefaults) => (perms.canWrite('abstimmung') ? setAbstimmungDialog({ defaults }) : refuse()),
      openEdit: (record: Abstimmung) => (perms.canWrite('abstimmung') ? setAbstimmungDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Abstimmung) => detailAbstimmung(record, false),
      canWrite: perms.canWrite('abstimmung'),
    },
    enriched: { stueckliste: data.stueckliste, teilnahme: data.teilnahme, abstimmung: enrichedAbstimmung },
  };
}
