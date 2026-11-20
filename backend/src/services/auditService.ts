import { newId } from '../storage/localStore.ts';
import type { GcdDatabaseState, JournalAuditRecord } from '../types/domain.ts';

export function appendAuditLog(
  draft: GcdDatabaseState,
  entry: {
    acteurId?: string | null;
    acteurEmail: string;
    acteurRole: string;
    action: string;
    entite: string;
    entiteId: string;
    details?: string;
    ipAddress?: string;
  }
): JournalAuditRecord {
  const record: JournalAuditRecord = {
    id: newId('aud'),
    acteurId: entry.acteurId ?? null,
    acteurEmail: entry.acteurEmail,
    acteurRole: entry.acteurRole,
    action: entry.action,
    entite: entry.entite,
    entiteId: entry.entiteId,
    details: entry.details ?? null,
    ipAddress: entry.ipAddress ?? null,
    createdAt: new Date().toISOString(),
  };
  draft.journauxAudit.unshift(record);
  if (draft.journauxAudit.length > 500) {
    draft.journauxAudit.length = 500;
  }
  return record;
}
