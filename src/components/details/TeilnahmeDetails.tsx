import type { Teilnahme, Abstimmung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface TeilnahmeDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Teilnahme;
  /** 1:N „Abstimmung" (teilnahme): VOLLE Liste — der Block filtert auf diesen Record. */
  abstimmungList: Abstimmung[];
  /** Zeilen-Klick → overlay.push auf das Abstimmung-Detail (nie der Edit-Dialog). */
  onOpenAbstimmung: (record: Abstimmung) => void;
  /** Kontextuelles „+": öffnet den Abstimmung-Dialog mit diesem Record vorgesetzt. */
  onAddAbstimmung?: () => void;
}

export function TeilnahmeDetails({
  record,
  abstimmungList,
  onOpenAbstimmung,
  onAddAbstimmung,
}: TeilnahmeDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('teilnahme', 'vorname')} value={record.fields.vorname} format="text" />
        <RecordField label={fieldLabel('teilnahme', 'nachname')} value={record.fields.nachname} format="text" />
        <RecordField label={fieldLabel('teilnahme', 'stimmlage')} value={record.fields.stimmlage} format="pill" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('abstimmung')}
        items={abstimmungList.filter(r => extractRecordId(r.fields.teilnahme) === record.record_id)}
        map={r => ({ name: displayNameOf('abstimmung', r.fields as Record<string, unknown>) || appLabel('abstimmung'), meta: undefined })}
        onOpen={onOpenAbstimmung}
        onAdd={onAddAbstimmung}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.TEILNAHME} recordId={record.record_id} readOnly={!perms.canWrite('teilnahme')} />
    </>
  );
}
