import type { Response, NextFunction } from 'express';
import { dbStore } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';

export function listNotifications(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const userId = req.user!.id;
  const list = state.notifications
    .filter((n) => n.destinataireId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    notifications: list,
    unreadCount: list.filter((n) => !n.lue).length,
  });
}

export async function markNotificationRead(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const updated = await dbStore.transaction((draft) => {
      const notif = draft.notifications.find((n) => n.id === req.params.id && n.destinataireId === userId);
      if (!notif) throw new AppError('Notification introuvable.', 404);
      notif.lue = true;
      return notif;
    });
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(req: AuthenticatedRequest, res: Response) {
  const userId = req.user!.id;
  await dbStore.transaction((draft) => {
    for (const n of draft.notifications) {
      if (n.destinataireId === userId) n.lue = true;
    }
  });
  res.json({ ok: true });
}
