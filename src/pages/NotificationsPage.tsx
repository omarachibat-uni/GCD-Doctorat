import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState } from '../components/EmptyState';
import type { NotificationItem } from '../types';

export function NotificationsPage() {
  const { refreshMe } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const loadNotifs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ notifications: NotificationItem[] }>('/notifications');
      setNotifications(data.notifications);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs]);

  const handleMarkAllRead = async () => {
    await api.post('/notifications/tout-lire');
    showToast('Toutes les notifications ont été marquées comme lues.', 'success');
    await Promise.all([loadNotifs(), refreshMe()]);
  };

  const handleOpen = async (n: NotificationItem) => {
    if (!n.lue) {
      await api.patch(`/notifications/${n.id}/lue`);
      await refreshMe();
    }
    navigate(n.lien || '/dashboard');
  };

  const list = filter === 'unread' ? notifications.filter((n) => !n.lue) : notifications;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142D4E]">Centre de notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Alertes temps réel concernant vos sujets, candidatures, entretiens et réinscriptions.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                filter === 'all' ? 'bg-white text-[#142D4E] shadow-sm' : 'text-slate-600'
              }`}
            >
              Toutes ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                filter === 'unread' ? 'bg-white text-[#142D4E] shadow-sm' : 'text-slate-600'
              }`}
            >
              Non lues ({notifications.filter((n) => !n.lue).length})
            </button>
          </div>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4 text-[#2563EB]" />
            <span>Tout marquer lu</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Aucune notification"
          description="Vous êtes à jour : aucune alerte ne correspond au filtre sélectionné."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {list.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpen(n)}
              className={`w-full text-left px-6 py-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                !n.lue ? 'bg-[#EFF6FF]/50' : ''
              }`}
            >
              <div>
                <p className={`text-sm ${!n.lue ? 'font-semibold text-[#142D4E]' : 'font-medium text-slate-800'}`}>
                  {n.titre}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {new Date(n.createdAt).toLocaleString('fr-FR')}
                </span>
                <span className="text-xs font-medium text-[#2563EB]">
                  {n.lue ? 'Lu' : 'Nouveau'}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
