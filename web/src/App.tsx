import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { BootScreen, RequireAuth, RequireBendahara, RequireMenu } from './components/RouteGuards';
import { Shell } from './components/Shell';
import { AccountSettingsPage } from './pages/AccountSettingsPage';
import { BudgetPage } from './pages/BudgetPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { IncomesPage } from './pages/IncomesPage';
import { LoginPage } from './pages/LoginPage';
import { MembersPage } from './pages/MembersPage';
import { ReportsPage } from './pages/ReportsPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

function HomeRedirect() {
  const { config } = useAuth();
  const target = config?.menus.includes('DASHBOARD') ? '/dashboard' : '/members';
  return <Navigate to={target} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<BootScreen />}>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<Shell />}>
                <Route index element={<HomeRedirect />} />
                <Route element={<RequireMenu menu="DATA_ANGGOTA" />}>
                  <Route path="/members" element={<MembersPage />} />
                </Route>
                <Route element={<RequireMenu menu="PEMASUKAN" />}>
                  <Route path="/incomes" element={<IncomesPage />} />
                </Route>
                <Route element={<RequireMenu menu="PENGELUARAN" />}>
                  <Route path="/expenses" element={<ExpensesPage />} />
                </Route>
                <Route element={<RequireMenu menu="LAPORAN_KAS" />}>
                  <Route path="/reports" element={<ReportsPage />} />
                </Route>
                <Route element={<RequireMenu menu="PENGATURAN_AKUN" />}>
                  <Route path="/account" element={<AccountSettingsPage />} />
                  <Route element={<RequireBendahara />}>
                    <Route path="/account/reset" element={<ResetPasswordPage />} />
                  </Route>
                </Route>
                <Route element={<RequireMenu menu="DASHBOARD" />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                </Route>
                <Route element={<RequireMenu menu="ANGGARAN_BULANAN" />}>
                  <Route path="/budget" element={<BudgetPage />} />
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
