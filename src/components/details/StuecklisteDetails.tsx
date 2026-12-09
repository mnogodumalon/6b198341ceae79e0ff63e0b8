import type { Stueckliste, Abstimmung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface StuecklisteDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Stueckliste;
  /** 1:N „Abstimmung" (stueck): VOLLE Liste — der Block filtert auf diesen Record. */
  abstimmungList: Abstimmung[];
  /** Zeilen-Klick → overlay.push auf das Abstimmung-Detail (nie der Edit-Dialog). */
  onOpenAbstimmung: (record: Abstimmung) => void;
  /** Kontextuelles „+": öffnet den Abstimmung-Dialog mit diesem Record vorgesetzt. */
  onAddAbstimmung?: () => void;
}

export function StuecklisteDetails({
  record,
  abstimmungList,
  onOpenAbstimmung,
  onAddAbstimmung,
}: StuecklisteDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('stueckliste', 'titel')} value={record.fields.titel} format="text" />
        <RecordField label={fieldLabel('stueckliste', 'komponist')} value={record.fields.komponist} format="text" />
        <RecordField label={fieldLabel('stueckliste', 'epoche')} value={record.fields.epoche} format="pill" />
        <RecordField label={fieldLabel('stueckliste', 'schwierigkeit')} value={record.fields.schwierigkeit} format="pill" />
      </RecordSection>

      <SatelliteSection
        title={appLabel('abstimmung')}
        items={abstimmungList.filter(r => extractRecordId(r.fields.stueck) === record.record_id)}
        map={r => ({ name: displayNameOf('abstimmung', r.fields as Record<string, unknown>) || appLabel('abstimmung'), meta: undefined })}
        onOpen={onOpenAbstimmung}
        onAdd={onAddAbstimmung}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.STUECKLISTE} recordId={record.record_id} readOnly={!perms.canWrite('stueckliste')} />
    </>
  );
}
