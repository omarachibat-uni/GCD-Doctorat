import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { HomePage } from './pages/HomePage';
import { PublicSujetsPage } from './pages/PublicSujetsPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SujetsPage } from './pages/SujetsPage';
import { CandidaturesPage } from './pages/CandidaturesPage';
import { CommissionPage } from './pages/CommissionPage';
import { EntretiensPage } from './pages/EntretiensPage';
import { InscriptionsPage } from './pages/InscriptionsPage';
import { ReinscriptionsPage } from './pages/ReinscriptionsPage';
import { AdminPage } from './pages/AdminPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfilPage } from './pages/ProfilPage';
import { GuideDemoPage } from './pages/GuideDemoPage';
import { getRoleDashboardPath, type RoleCode } from './types';

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: RoleCode[];
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Chargement de votre espace GCD...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/connexion" replace />;
  }

  if (roles && !roles.includes(user.roleCode)) {
    return (
      <DashboardLayout>
        <div className="rounded-xl border border-red-200 bg-white p-8 max-w-xl">
          <h1 className="font-display text-xl font-bold text-[#DC2626]">Accès refusé</h1>
          <p className="mt-2 text-sm text-slate-600">
            Votre rôle actuel ({user.roleCode}) ne dispose pas des autorisations requises pour
            accéder à cette section.
          </p>
        </div>
      </DashboardLayout>
    );
  }

  return <DashboardLayout>{children}</DashboardLayout>;
}

function RoleDashboardRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Chargement de votre espace GCD...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/connexion" replace />;
  }

  return <Navigate to={getRoleDashboardPath(user.roleCode)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/sujets-disponibles" element={<PublicSujetsPage />} />
            <Route path="/inscription" element={<RegisterPage />} />
            <Route path="/connexion" element={<LoginPage />} />
            <Route path="/dashboard" element={<RoleDashboardRedirect />} />
            <Route
              path="/espace-candidat"
              element={
                <ProtectedRoute roles={['CANDIDAT']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/espace-directeur"
              element={
                <ProtectedRoute roles={['DIRECTEUR_THESE']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/espace-commission"
              element={
                <ProtectedRoute roles={['COMMISSION']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/espace-laboratoire"
              element={
                <ProtectedRoute roles={['DIRECTEUR_LABO']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/espace-ced"
              element={
                <ProtectedRoute roles={['DIRECTEUR_CED']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/espace-administration"
              element={
                <ProtectedRoute roles={['ADMIN']}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sujets"
              element={
                <ProtectedRoute>
                  <SujetsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/candidatures"
              element={
                <ProtectedRoute>
                  <CandidaturesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/commission"
              element={
                <ProtectedRoute roles={['COMMISSION', 'DIRECTEUR_THESE', 'DIRECTEUR_CED', 'ADMIN']}>
                  <CommissionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/entretiens"
              element={
                <ProtectedRoute>
                  <EntretiensPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inscriptions"
              element={
                <ProtectedRoute roles={['CANDIDAT', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN']}>
                  <InscriptionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reinscriptions"
              element={
                <ProtectedRoute>
                  <ReinscriptionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/administration"
              element={
                <ProtectedRoute roles={['ADMIN', 'DIRECTEUR_CED']}>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profil"
              element={
                <ProtectedRoute>
                  <ProfilPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/demo-tp"
              element={
                <ProtectedRoute>
                  <GuideDemoPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
