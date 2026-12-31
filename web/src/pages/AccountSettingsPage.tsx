import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError, apiFetch, errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Field, SubmitButton } from '../components/Field';
import { focusFirstError } from '../form';

export function AccountSettingsPage() {
  const { akun, clearSession, setSessionNotice } = useAuth();
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const oldRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string | undefined> = {};
    if (!oldPassword) nextErrors.oldPassword = 'Kata sandi lama wajib diisi';
    if (newPassword.length < 8) nextErrors.newPassword = 'Kata sandi baru minimal 8 karakter';
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok';
    }
    setErrors(nextErrors);
    focusFirstError(nextErrors, {
      oldPassword: oldRef.current,
      newPassword: newRef.current,
      confirmPassword: confirmRef.current,
    });
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      await apiFetch<void>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ oldPassword, newPassword }),
      });
      // Semua sesi akun telah dicabut server; bersihkan sesi lokal dan minta login ulang.
      setSessionNotice('Kata sandi berhasil diubah. Silakan login dengan kata sandi baru.');
      clearSession();
      navigate('/login', { replace: true });
    } catch (err) {
      setFormError(
        err instanceof ApiClientError && err.code === 'VALIDATION_ERROR'
          ? err.message
          : errorMessage(err),
      );
      oldRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pengaturan akun</h1>
        <p className="text-sm text-slate-600">{akun?.email}</p>
      </div>

      <section
        aria-labelledby="change-password-title"
        className="rounded-lg border border-slate-300 bg-white p-5"
      >
        <h2 id="change-password-title" className="text-base font-semibold text-slate-900">
          Ganti kata sandi sendiri
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Setelah berhasil, seluruh sesi login Anda akan berakhir dan Anda perlu masuk ulang.
        </p>
        {formError && (
          <p
            role="alert"
            className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {formError}
          </p>
        )}
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 space-y-4">
          <Field
            id="password-old"
            name="oldPassword"
            type="password"
            label="Kata sandi lama"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            error={errors.oldPassword}
            inputRef={oldRef}
            required
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              id="password-new"
              name="newPassword"
              type="password"
              label="Kata sandi baru"
              hint="Minimal 8 karakter"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={errors.newPassword}
              inputRef={newRef}
              required
            />
            <Field
              id="password-confirm"
              name="confirmPassword"
              type="password"
              label="Konfirmasi kata sandi baru"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={errors.confirmPassword}
              inputRef={confirmRef}
              required
            />
          </div>
          <SubmitButton busy={busy}>Simpan kata sandi</SubmitButton>
        </form>
      </section>

      {akun?.peran === 'BENDAHARA' && (
        <section
          aria-labelledby="reset-link-title"
          className="rounded-lg border border-slate-300 bg-white p-5"
        >
          <h2 id="reset-link-title" className="text-base font-semibold text-slate-900">
            Atur ulang kata sandi Ketua / Anggota
          </h2>
          <p className="mt-1 text-sm text-slate-700">
            Sebagai Bendahara, Anda dapat mereset kata sandi akun Ketua atau Anggota yang lupa kata
            sandi.
          </p>
          <Link
            to="/account/reset"
            className="mt-3 inline-block rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            Buka pengaturan ulang
          </Link>
        </section>
      )}
    </div>
  );
}
