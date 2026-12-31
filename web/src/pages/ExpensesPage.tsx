import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiClientError, apiFetch, errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Field, SubmitButton } from '../components/Field';
import { focusFirstError } from '../form';
import { currentMonth, formatRupiah } from '../format';
import type { Expense, Member, Paged } from '../types';

const PAGE_SIZES = [10, 25, 50];

export function ExpensesPage() {
  const { akun } = useAuth();
  const canWrite = akun?.peran === 'BENDAHARA';

  const [month, setMonth] = useState(currentMonth());
  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [rows, setRows] = useState<Expense[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [members, setMembers] = useState<Member[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [tanggal, setTanggal] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [keperluan, setKeperluan] = useState('');
  const [anggotaId, setAnggotaId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const refs = {
    tanggal: useRef<HTMLInputElement>(null),
    jumlah: useRef<HTMLInputElement>(null),
    keperluan: useRef<HTMLInputElement>(null),
    anggotaId: useRef<HTMLSelectElement>(null),
  };

  const load = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const params = new URLSearchParams({ month, page: String(page), pageSize: String(pageSize) });
      if (appliedQ) params.set('q', appliedQ);
      const res = await apiFetch<Paged<Expense>>(`/expenses?${params.toString()}`);
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setListError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [month, appliedQ, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!canWrite) return;
    void apiFetch<Paged<Member>>('/members?aktif=true&pageSize=200')
      .then((res) => setMembers(res.data))
      .catch(() => setMembers([]));
  }, [canWrite]);

  function resetForm() {
    setEditingId(null);
    setTanggal('');
    setJumlah('');
    setKeperluan('');
    setAnggotaId('');
    setFieldErrors({});
    setFormError(null);
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
    setTimeout(() => refs.tanggal.current?.focus(), 0);
  }

  function openEdit(row: Expense) {
    setEditingId(row.id);
    setTanggal(row.tanggalPengeluaran);
    setJumlah(String(row.jumlahPengeluaran));
    setKeperluan(row.keperluan);
    setAnggotaId(String(row.anggotaId));
    setFieldErrors({});
    setFormError(null);
    setShowForm(true);
    setTimeout(() => refs.tanggal.current?.focus(), 0);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    setFormError(null);
    const nextErrors: Record<string, string | undefined> = {};
    if (!tanggal) nextErrors.tanggal = 'Tanggal wajib diisi';
    const jumlahNum = Number(jumlah);
    if (!jumlah || !Number.isInteger(jumlahNum) || jumlahNum <= 0)
      nextErrors.jumlah = 'Jumlah harus bilangan bulat lebih dari 0';
    if (!keperluan.trim()) nextErrors.keperluan = 'Keperluan wajib diisi';
    if (!anggotaId) nextErrors.anggotaId = 'Penanggung jawab wajib dipilih';
    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      focusFirstError(nextErrors, {
        tanggal: refs.tanggal.current,
        jumlah: refs.jumlah.current,
        keperluan: refs.keperluan.current,
        anggotaId: refs.anggotaId.current,
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        tanggalPengeluaran: tanggal,
        jumlahPengeluaran: jumlahNum,
        keperluan: keperluan.trim(),
        anggotaId: Number(anggotaId),
      };
      if (editingId) {
        await apiFetch(`/expenses/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setNotice('Pengeluaran berhasil diperbarui.');
      } else {
        await apiFetch('/expenses', { method: 'POST', body: JSON.stringify(payload) });
        setNotice('Pengeluaran berhasil dicatat.');
      }
      setShowForm(false);
      resetForm();
      await load();
    } catch (err) {
      if (err instanceof ApiClientError) setFormError(err.message);
      else setFormError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete(row: Expense) {
    if (
      !confirm(
        `Hapus pengeluaran ${row.nomorPengeluaran}? Tindakan ini akan menyesuaikan saldo kas.`,
      )
    )
      return;
    setNotice(null);
    setListError(null);
    try {
      await apiFetch(`/expenses/${row.id}`, { method: 'DELETE' });
      setNotice('Pengeluaran dihapus.');
      await load();
    } catch (err) {
      setListError(errorMessage(err));
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pengeluaran</h1>
          <p className="text-sm text-slate-700">
            Catat dan kelola pengeluaran kas. Saldo tidak boleh menjadi negatif.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            + Catat pengeluaran
          </button>
        )}
      </div>

      {notice && (
        <p
          role="status"
          className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-900"
        >
          {notice}
        </p>
      )}
      {listError && (
        <p
          role="alert"
          className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {listError}
        </p>
      )}

      {showForm && canWrite && (
        <form
          onSubmit={onSubmit}
          noValidate
          className="space-y-4 rounded-lg border border-slate-300 bg-white p-4 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Ubah pengeluaran' : 'Catat pengeluaran'}
          </h2>
          {formError && (
            <p
              role="alert"
              className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {formError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Tanggal pengeluaran"
              id="ex-tanggal"
              type="date"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              error={fieldErrors.tanggal}
              inputRef={refs.tanggal}
            />
            <Field
              label="Jumlah (Rp)"
              id="ex-jumlah"
              type="number"
              min={1}
              step={1}
              required
              value={jumlah}
              onChange={(e) => setJumlah(e.target.value)}
              error={fieldErrors.jumlah}
              inputRef={refs.jumlah}
            />
            <Field
              label="Keperluan"
              id="ex-keperluan"
              required
              value={keperluan}
              onChange={(e) => setKeperluan(e.target.value)}
              error={fieldErrors.keperluan}
              inputRef={refs.keperluan}
            />
            <div className="space-y-1">
              <label htmlFor="ex-anggota" className="block text-sm font-medium text-slate-800">
                Penanggung jawab
              </label>
              <select
                id="ex-anggota"
                ref={refs.anggotaId}
                value={anggotaId}
                onChange={(e) => setAnggotaId(e.target.value)}
                aria-invalid={fieldErrors.anggotaId ? true : undefined}
                aria-describedby={fieldErrors.anggotaId ? 'ex-anggota-error' : undefined}
                className={`w-full rounded-md border px-3 py-2 text-base text-slate-900 bg-white ${fieldErrors.anggotaId ? 'border-red-700 bg-red-50' : 'border-slate-400'}`}
              >
                <option value="">— Pilih anggota —</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.namaAnggota} ({m.nim})
                  </option>
                ))}
              </select>
              {fieldErrors.anggotaId && (
                <p id="ex-anggota-error" role="alert" className="text-sm text-red-800">
                  {fieldErrors.anggotaId}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <SubmitButton busy={submitting}>
              {editingId ? 'Simpan perubahan' : 'Simpan pengeluaran'}
            </SubmitButton>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="rounded-md border border-slate-400 px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100"
            >
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="rounded-lg border border-slate-300 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="ex-month" className="block text-sm font-medium text-slate-800">
              Bulan
            </label>
            <input
              id="ex-month"
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
            />
          </div>
          <div className="min-w-[220px] flex-1 space-y-1">
            <label htmlFor="ex-q" className="block text-sm font-medium text-slate-800">
              Cari keperluan
            </label>
            <input
              id="ex-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setPage(1);
                  setAppliedQ(q.trim());
                }
              }}
              className="w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
              placeholder="Ketik lalu Enter / Terapkan"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setAppliedQ(q.trim());
            }}
            className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
          >
            Terapkan
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-300 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-900">
            <tr>
              <th className="px-4 py-3 font-semibold">Nomor</th>
              <th className="px-4 py-3 font-semibold">Tanggal</th>
              <th className="px-4 py-3 font-semibold">Keperluan</th>
              <th className="px-4 py-3 font-semibold">Penanggung jawab</th>
              <th className="px-4 py-3 font-semibold text-right">Jumlah</th>
              {canWrite && <th className="px-4 py-3 font-semibold">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={canWrite ? 6 : 5} className="px-4 py-6 text-center text-slate-700">
                  Memuat data...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={canWrite ? 6 : 5} className="px-4 py-6 text-center text-slate-700">
                  Belum ada pengeluaran untuk filter ini.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2 font-mono text-xs">{row.nomorPengeluaran}</td>
                  <td className="px-4 py-2">{row.tanggalPengeluaran}</td>
                  <td className="px-4 py-2">{row.keperluan}</td>
                  <td className="px-4 py-2">{row.anggota.namaAnggota}</td>
                  <td className="px-4 py-2 text-right font-medium text-red-800">
                    {formatRupiah(row.jumlahPengeluaran)}
                  </td>
                  {canWrite && (
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded border border-slate-400 px-2 py-1 text-xs font-medium text-slate-900 hover:bg-slate-100"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(row)}
                          className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-50"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-800">
        <p>
          Total: <span className="font-semibold">{total}</span> pengeluaran
        </p>
        <div className="flex items-center gap-2">
          <label htmlFor="ex-pagesize" className="font-medium">
            Per halaman
          </label>
          <select
            id="ex-pagesize"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border border-slate-400 bg-white px-2 py-1"
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded border border-slate-400 px-2 py-1 disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <span>
            Halaman {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded border border-slate-400 px-2 py-1 disabled:opacity-50"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
}
