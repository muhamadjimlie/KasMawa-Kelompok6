import { useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiClientError, errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Field, SubmitButton } from '../components/Field';
import { focusFirstError } from '../form';

export function LoginPage() {
  const { akun, config, configError, booting, login, sessionNotice, setSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const notice = sessionNotice ?? (location.state as { notice?: string } | null)?.notice ?? null;

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  if (booting) return <p className="p-6 text-sm text-slate-700">Memuat KasMawa…</p>;
  if (configError)
    return (
      <p role="alert" className="p-6 text-sm text-red-700">
        {configError}
      </p>
    );
  if (akun) return <Navigate to="/" replace />;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSessionNotice(null);
    const nextErrors: Record<string, string | undefined> = {};
    if (!email.trim()) nextErrors.email = 'Email wajib diisi';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Format email tidak valid';
    }
    if (!password) nextErrors.password = 'Kata sandi wajib diisi';
    setErrors(nextErrors);
    focusFirstError(nextErrors, { email: emailRef.current, password: passwordRef.current });
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setFormError(
        err instanceof ApiClientError && err.status === 401
          ? 'Email atau kata sandi salah'
          : errorMessage(err),
      );
      passwordRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <div className="rounded-xl border border-slate-300 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Masuk ke KasMawa</h1>
        <p className="mt-1 text-sm text-slate-600">
          {config
            ? `${config.product} · ${config.organization.name}`
            : 'Pengelolaan kas organisasi'}
        </p>

        {formError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {formError}
          </div>
        )}
        {notice && (
          <p
            role="status"
            className="mt-4 rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900"
          >
            {notice}
          </p>
        )}

        <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-5 space-y-4">
          <Field
            id="login-email"
            name="email"
            type="email"
            label="Email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            inputRef={emailRef}
            required
          />
          <Field
            id="login-password"
            name="password"
            type="password"
            label="Kata sandi"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            inputRef={passwordRef}
            required
          />
          <SubmitButton busy={busy}>Masuk</SubmitButton>
        </form>

        <details className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <summary className="cursor-pointer font-semibold">Akun awal untuk uji coba</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Bendahara: bendahara@kasmawa.test</li>
            <li>Ketua: ketua@kasmawa.test</li>
            <li>Anggota: anggota@kasmawa.test</li>
          </ul>
          <p className="mt-2">
            Kata sandi awal: <code>KasMawa123!</code> (atau nilai <code>KASMAWA_SEED_PASSWORD</code>{' '}
            saat instalasi). Segera ubah setelah login.
          </p>
        </details>
      </div>
    </div>
  );
}
