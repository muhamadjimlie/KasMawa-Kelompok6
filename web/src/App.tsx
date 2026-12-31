import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { BootScreen, RequireAuth, RequireBendahara, RequireMenu } from './components/RouteGuards';
import { Shell } from './components/Shell';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { LoginPage } from './pages/LoginPage';
import { MembersPage } from './pages/MembersPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<BootScreen />}>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<Shell />}>
                <Route index element={<Navigate to="/members" replace />} />
                <Route element={<RequireMenu menu="DATA_ANGGOTA" />}>
                  <Route path="/members" element={<MembersPage />} />
                </Route>
                <Route element={<RequireMenu menu="PENGATURAN_AKUN" />}>
                  <Route path="/account" element={<AccountSettingsPage />} />
                  <Route element={<RequireBendahara />}>
                    <Route path="/account/reset" element={<ResetPasswordPage />} />
                  </Route>
                </Route>
                <Route element={<RequireMenu menu="PEMASUKAN" />}>
                  <Route
                    path="/incomes"
                    element={<PlaceholderPage title="Pemasukan" phase="Fase 3" />}
                  />
                </Route>
                <Route element={<RequireMenu menu="PENGELUARAN" />}>
                  <Route
                    path="/expenses"
                    element={<PlaceholderPage title="Pengeluaran" phase="Fase 3" />}
                  />
                </Route>
                <Route element={<RequireMenu menu="LAPORAN_KAS" />}>
                  <Route
                    path="/reports"
                    element={<PlaceholderPage title="Laporan Kas" phase="Fase 3" />}
                  />
                </Route>
                <Route element={<RequireMenu menu="DASHBOARD" />}>
                  <Route
                    path="/dashboard"
                    element={<PlaceholderPage title="Dashboard" phase="Fase 4" />}
                  />
                </Route>
                <Route element={<RequireMenu menu="ANGGARAN_BULANAN" />}>
                  <Route
                    path="/budget"
                    element={<PlaceholderPage title="Anggaran Bulanan" phase="Fase 5" />}
                  />
                </Route>
                <Route path="*" element={<Navigate to="/members" replace />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
