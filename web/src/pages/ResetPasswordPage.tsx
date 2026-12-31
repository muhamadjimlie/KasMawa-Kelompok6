import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch, errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Field, SubmitButton } from '../components/Field';
import { focusFirstError } from '../form';
import { PERAN_LABEL, type AccountSummary } from '../types';

export function ResetPasswordPage() {
  const { akun } = useAuth();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [targetAkunId, setTargetAkunId] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const targetRef = useRef<HTMLSelectElement>(null);
  const oldRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ data: AccountSummary[] }>('/accounts');
        setAccounts(res.data.filter((a) => a.peran !== 'BENDAHARA'));
      } catch (err) {
        setFormError(errorMessage(err));
      }
    })();
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setNotice(null);
    const nextErrors: Record<string, string | undefined> = {};
    if (!targetAkunId) nextErrors.targetAkunId = 'Pilih akun yang akan diatur ulang';
    if (!oldPassword) nextErrors.oldPassword = 'Kata sandi Bendahara wajib diisi';
    if (newPassword.length < 8) nextErrors.newPassword = 'Kata sandi baru minimal 8 karakter';
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Konfirmasi kata sandi tidak cocok';
    }
    setErrors(nextErrors);
    focusFirstError(nextErrors, {
      targetAkunId: targetRef.current,
      oldPassword: oldRef.current,
      newPassword: newRef.current,
      confirmPassword: confirmRef.current,
    });
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      await apiFetch<void>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({
          oldPassword,
          newPassword,
          targetAkunId: Number(targetAkunId),
        }),
      });
      setNotice(
        'Kata sandi akun target berhasil diatur ulang. Seluruh sesi akun tersebut telah dicabut.',
      );
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setFormError(errorMessage(err));
      oldRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Atur ulang kata sandi anggota</h1>
        <p className="text-sm text-slate-600">
          Diakses oleh Bendahara ({akun?.email}) untuk Ketua atau Anggota yang lupa kata sandi.
        </p>
      </div>

      <section
        aria-labelledby="reset-form-title"
        className="rounded-lg border border-slate-300 bg-white p-5"
      >
        <h2 id="reset-form-title" className="text-base font-semibold text-slate-900">
          Atur ulang kata sandi
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Seluruh sesi aktif akun yang dipilih akan dicabut setelah perubahan.
        </p>
        {formError && (
          <p
            role="alert"
            className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {formError}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mt-3 rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900"
          >
            {notice}
          </p>
        )}
        <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-4 space-y-4">
          <div className="space-y-1">
            <label htmlFor="reset-target" className="block text-sm font-medium text-slate-800">
              Akun yang diatur ulang
            </label>
            <select
              id="reset-target"
              ref={targetRef}
              value={targetAkunId}
              aria-invalid={errors.targetAkunId ? true : undefined}
              aria-describedby={errors.targetAkunId ? 'reset-target-error' : undefined}
              onChange={(e) => setTargetAkunId(e.target.value)}
              className="w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            >
              <option value="">Pilih akun…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.email} ({PERAN_LABEL[a.peran]})
                </option>
              ))}
            </select>
            {errors.targetAkunId && (
              <p id="reset-target-error" role="alert" className="text-sm font-medium text-red-700">
                {errors.targetAkunId}
              </p>
            )}
          </div>
          <Field
            id="reset-old"
            name="oldPassword"
            type="password"
            label="Kata sandi Bendahara saat ini"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            error={errors.oldPassword}
            inputRef={oldRef}
            required
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              id="reset-new"
              name="newPassword"
              type="password"
              label="Kata sandi baru untuk akun target"
              hint="Minimal 8 karakter"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={errors.newPassword}
              inputRef={newRef}
              required
            />
            <Field
              id="reset-confirm"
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
          <div className="flex flex-wrap gap-2">
            <SubmitButton busy={busy}>Atur ulang kata sandi</SubmitButton>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="rounded-md border border-slate-400 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
            >
              Kembali
            </button>
          </div>
        </form>
      </section>
      <Link to="/members" className="inline-block text-sm font-semibold text-brand-700 underline">
        Kembali ke Data Anggota
      </Link>
    </div>
  );
}
