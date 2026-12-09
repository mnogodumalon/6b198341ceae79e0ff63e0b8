import type { Abstimmung, Teilnahme, Stueckliste } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface AbstimmungDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Abstimmung;
  /** N:1-Ziel „Teilnahme": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  teilnahmeList: Teilnahme[];
  /** Klick auf die Teilnahme-Relation → overlay.push auf dessen Detail. */
  onOpenTeilnahme?: (record: Teilnahme) => void;
  /** N:1-Ziel „Stueckliste": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  stuecklisteList: Stueckliste[];
  /** Klick auf die Stueckliste-Relation → overlay.push auf dessen Detail. */
  onOpenStueckliste?: (record: Stueckliste) => void;
}

export function AbstimmungDetails({
  record,
  teilnahmeList,
  onOpenTeilnahme,
  stuecklisteList,
  onOpenStueckliste,
}: AbstimmungDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const teilnahmeTarget = teilnahmeList.find(r => r.record_id === extractRecordId(record.fields.teilnahme));
  const stueckTarget = stuecklisteList.find(r => r.record_id === extractRecordId(record.fields.stueck));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('abstimmung', 'antwort')} value={record.fields.antwort} format="pill" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={2}>
        <RecordRelation
          label={fieldLabel('abstimmung', 'teilnahme')}
          name={teilnahmeTarget ? (displayNameOf('teilnahme', teilnahmeTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[teilnahmeTarget?.fields.nachname].filter(Boolean).join(' · ') || undefined}
          onClick={teilnahmeTarget && onOpenTeilnahme ? () => onOpenTeilnahme!(teilnahmeTarget!) : undefined}
        />
        <RecordRelation
          label={fieldLabel('abstimmung', 'stueck')}
          name={stueckTarget ? (displayNameOf('stueckliste', stueckTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[stueckTarget?.fields.komponist].filter(Boolean).join(' · ') || undefined}
          onClick={stueckTarget && onOpenStueckliste ? () => onOpenStueckliste!(stueckTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.ABSTIMMUNG} recordId={record.record_id} readOnly={!perms.canWrite('abstimmung')} />
    </>
  );
}
