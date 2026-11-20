import { newId } from '../storage/localStore.ts';
import type { GcdDatabaseState, NotificationRecord, RoleCode } from '../types/domain.ts';

export function pushNotification(
  draft: GcdDatabaseState,
  params: {
    destinataireId: string;
    titre: string;
    message: string;
    type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
    lien: string;
  }
): NotificationRecord {
  const notif: NotificationRecord = {
    id: newId('notif'),
    destinataireId: params.destinataireId,
    titre: params.titre,
    message: params.message,
    type: params.type || 'INFO',
    lien: params.lien,
    lue: false,
    createdAt: new Date().toISOString(),
  };
  draft.notifications.unshift(notif);
  return notif;
}

export function notifyRole(
  draft: GcdDatabaseState,
  roleCode: RoleCode,
  params: {
    titre: string;
    message: string;
    type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
    lien: string;
    laboratoireId?: string | null;
    cedId?: string | null;
  }
) {
  const targets = draft.utilisateurs.filter((u) => {
    if (!u.actif || u.roleCode !== roleCode) return false;
    if (params.laboratoireId && u.laboratoireId && u.laboratoireId !== params.laboratoireId) {
      return false;
    }
    if (params.cedId && u.cedId && u.cedId !== params.cedId) {
      return false;
    }
    return true;
  });

  for (const user of targets) {
    pushNotification(draft, {
      destinataireId: user.id,
      titre: params.titre,
      message: params.message,
      type: params.type,
      lien: params.lien,
    });
  }
}
