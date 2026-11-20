import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  Users,
  CalendarCheck,
  GraduationCap,
  RefreshCw,
  Bell,
  Shield,
  UserCircle,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Compass,
  ChevronRight as BreadcrumbChevron,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { getRoleDashboardPath, ROLE_LABELS, type NotificationItem, type RoleCode } from '../types';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: RoleCode[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Tableau de bord',
    icon: LayoutDashboard,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/sujets',
    label: 'Sujets de thèse',
    icon: BookOpen,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/candidatures',
    label: 'Candidatures',
    icon: FileText,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/commission',
    label: 'Présélection & Jurys',
    icon: CalendarCheck,
    roles: ['COMMISSION', 'DIRECTEUR_THESE', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/entretiens',
    label: 'Entretiens & Résultats',
    icon: CalendarCheck,
    roles: ['CANDIDAT'],
  },
  {
    to: '/inscriptions',
    label: 'Inscriptions',
    icon: GraduationCap,
    roles: ['CANDIDAT', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/reinscriptions',
    label: 'Réinscriptions',
    icon: RefreshCw,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/administration',
    label: 'Administration',
    icon: Shield,
    roles: ['ADMIN', 'DIRECTEUR_CED'],
  },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: Bell,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/profil',
    label: 'Mon profil',
    icon: UserCircle,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
  {
    to: '/demo-tp',
    label: 'Parcours TP',
    icon: Compass,
    roles: ['CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Tableau de bord',
  '/espace-candidat': 'Tableau de bord — Candidat / Doctorant',
  '/espace-directeur': 'Tableau de bord — Directeur de thèse',
  '/espace-commission': 'Tableau de bord — Commission scientifique',
  '/espace-laboratoire': 'Tableau de bord — Directeur de laboratoire',
  '/espace-ced': 'Tableau de bord — Directeur du CED',
  '/espace-administration': 'Tableau de bord — Administrateur',
  '/sujets': 'Sujets de thèse',
  '/candidatures': 'Candidatures',
  '/commission': 'Commission — Présélection & Entretiens',
  '/entretiens': 'Convocations & Résultats',
  '/inscriptions': 'Inscriptions administratives',
  '/reinscriptions': 'Réinscriptions annuelles',
  '/administration': 'Administration & Référentiels',
  '/notifications': 'Centre de notifications',
  '/profil': 'Mon profil institutionnel',
  '/demo-tp': 'Guide de démonstration TP',
};

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, unreadNotifications, authMode, authConfig, logout, refreshMe } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<NotificationItem[]>([]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifDropdownOpen(false);
  }, [location.pathname]);

  const loadRecentNotifs = async () => {
    try {
      const { data } = await api.get<{ notifications: NotificationItem[] }>('/notifications');
      setRecentNotifs(data.notifications.slice(0, 5));
    } catch {
      // Ignore
    }
  };

  const toggleNotifDropdown = () => {
    const next = !notifDropdownOpen;
    setNotifDropdownOpen(next);
    if (next) {
      loadRecentNotifs();
    }
  };

  const handleMarkRead = async (n: NotificationItem) => {
    if (!n.lue) {
      await api.patch(`/notifications/${n.id}/lue`);
      await refreshMe();
    }
    setNotifDropdownOpen(false);
    navigate(n.lien || '/notifications');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/connexion');
  };

  if (!user) return null;

  const dashboardPath = getRoleDashboardPath(user.roleCode);
  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(user.roleCode)) return false;
    if (item.to === '/demo-tp' && !authConfig?.demoModeEnabled) return false;
    return true;
  }).map((item) => (item.to === '/dashboard' ? { ...item, to: dashboardPath } : item));

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Espace GCD';
  const initials = `${user.prenom.charAt(0)}${user.nom.charAt(0)}`.toUpperCase();

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#1E293B]">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#142D4E] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'w-[76px]' : 'w-[260px]'}`}
      >
        {/* Logo GCD */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link to={dashboardPath} className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] font-display text-sm font-bold text-white">
              GCD
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-display text-sm font-bold tracking-tight text-white truncate">
                  GCD · USMBA
                </span>
                <span className="block text-[11px] text-slate-300 truncate">
                  Cycle Doctoral
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-md p-1.5 text-slate-300 hover:bg-white/10"
            aria-label="Fermer le menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.to === '/notifications' && unreadNotifications > 0 && (
                  <span className="ml-auto font-mono text-xs font-semibold tabular-nums text-blue-200">
                    {unreadNotifications}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom logout */}
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Déconnexion</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Fil d'Ariane" className="flex items-center gap-2 text-sm min-w-0">
              <Link
                to={dashboardPath}
                className="text-slate-500 hover:text-[#142D4E] whitespace-nowrap hidden sm:inline"
              >
                GCD USMBA
              </Link>
              <BreadcrumbChevron className="w-4 h-4 text-slate-400 hidden sm:inline shrink-0" />
              <span className="font-semibold text-[#142D4E] truncate">{currentTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {authMode === 'demo' && (
              <Link
                to="/demo-tp"
                className="hidden md:inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 whitespace-nowrap hover:bg-amber-100"
              >
                Mode Démonstration TP
              </Link>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={toggleNotifDropdown}
                className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#142D4E]"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[#2563EB] px-1 font-mono text-[11px] font-semibold text-white tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-40">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-[#142D4E]">Notifications récentes</span>
                    <Link
                      to="/notifications"
                      onClick={() => setNotifDropdownOpen(false)}
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Tout voir
                    </Link>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {recentNotifs.length === 0 ? (
                      <p className="p-4 text-sm text-slate-500 text-center">
                        Aucune notification pour le moment.
                      </p>
                    ) : (
                      recentNotifs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleMarkRead(n)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.lue ? 'bg-[#EFF6FF]/60' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#142D4E] truncate">
                              {n.titre}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                              {new Date(n.createdAt).toLocaleDateString('fr-FR')}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Summary */}
            <Link
              to="/profil"
              className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:bg-slate-50"
            >
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={`${user.prenom} ${user.nom}`}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded-md object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#142D4E] font-display text-xs font-semibold text-white">
                  {initials}
                </div>
              )}
              <div className="hidden sm:block text-left min-w-0 max-w-[170px]">
                <p className="text-xs font-semibold text-[#142D4E] truncate">
                  {user.prenom} {user.nom}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {user.estDoctorant && user.roleCode === 'CANDIDAT'
                    ? 'Doctorant inscrit'
                    : ROLE_LABELS[user.roleCode]}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              title="Se déconnecter"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Quitter</span>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
