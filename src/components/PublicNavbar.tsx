import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, Menu, X, LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getRoleDashboardPath } from '../types';

export function PublicNavbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = location.pathname === '/';
  const isSujets = location.pathname === '/sujets-disponibles';

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Identité USMBA */}
        <Link
          to="/"
          className="flex items-center gap-3 min-w-0 focus-visible:outline-2 focus-visible:outline-[#2563EB] rounded-lg"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#142D4E] text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block font-display text-sm font-bold tracking-tight text-[#142D4E] truncate">
              Université Sidi Mohamed Ben Abdellah
            </span>
            <span className="block text-[11px] font-medium text-slate-500 truncate">
              GCD — Portail du Cycle Doctoral · Fès
            </span>
          </div>
        </Link>

        {/* Menu principal desktop */}
        <nav
          aria-label="Navigation publique"
          className="hidden md:flex items-center gap-1"
        >
          <Link
            to="/"
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              isHome
                ? 'bg-[#EFF6FF] text-[#142D4E] font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#142D4E]'
            }`}
          >
            Accueil
          </Link>
          <Link
            to="/sujets-disponibles"
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              isSujets
                ? 'bg-[#EFF6FF] text-[#142D4E] font-semibold'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#142D4E]'
            }`}
          >
            Sujets disponibles
          </Link>
        </nav>

        {/* Actions droite desktop */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {user ? (
            <>
              <Link
                to={getRoleDashboardPath(user.roleCode)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Mon espace</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-[#142D4E] hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <LogOut className="h-4 w-4" />
                <span>Déconnexion</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/connexion"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#142D4E] hover:border-slate-400 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                Connexion
              </Link>
              <Link
                to="/inscription"
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Créer un compte
              </Link>
            </>
          )}
        </div>

        {/* Bouton menu mobile */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          className="md:hidden rounded-lg border border-slate-200 p-2 text-[#142D4E] hover:bg-slate-50"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Menu mobile */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden space-y-3">
          <nav className="flex flex-col space-y-1">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                isHome ? 'bg-[#EFF6FF] text-[#142D4E] font-semibold' : 'text-slate-700'
              }`}
            >
              Accueil
            </Link>
            <Link
              to="/sujets-disponibles"
              onClick={() => setMobileOpen(false)}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                isSujets ? 'bg-[#EFF6FF] text-[#142D4E] font-semibold' : 'text-slate-700'
              }`}
            >
              Sujets disponibles
            </Link>
          </nav>

          <div className="border-t border-slate-100 pt-3 flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  to={getRoleDashboardPath(user.roleCode)}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Mon espace</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#142D4E]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Déconnexion</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/connexion"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#142D4E]"
                >
                  Connexion
                </Link>
                <Link
                  to="/inscription"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Créer un compte
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
