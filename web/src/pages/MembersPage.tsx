import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiClientError, apiFetch, errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Field, SubmitButton } from '../components/Field';
import { focusFirstError } from '../form';
import type { Member, Paged } from '../types';

const PAGE_SIZES = [10, 25, 50];

export function MembersPage() {
  const { akun } = useAuth();
  const canWrite = akun?.peran === 'BENDAHARA';

  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [status, setStatus] = useState<'' | 'true' | 'false'>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nim, setNim] = useState('');
  const [namaAnggota, setNamaAnggota] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [aktif, setAktif] = useState(true);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nimRef = useRef<HTMLInputElement>(null);
  const namaRef = useRef<HTMLInputElement>(null);
  const jabatanRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setListError(null);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (appliedQ) params.set('q', appliedQ);
    if (status) params.set('aktif', status);
    try {
      const result = await apiFetch<Paged<Member>>(`/members?${params.toString()}`);
      setMembers(result.data);
      setTotal(result.meta.total);
    } catch (err) {
      setListError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [appliedQ, status, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setNim('');
    setNamaAnggota('');
    setJabatan('');
    setAktif(true);
    setErrors({});
    setFormError(null);
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
    setTimeout(() => nimRef.current?.focus(), 0);
  };

  const openEdit = (m: Member) => {
    resetForm();
    setEditingId(m.id);
    setNim(m.nim);
    setNamaAnggota(m.namaAnggota);
    setJabatan(m.jabatan);
    setAktif(m.aktif);
    setShowForm(true);
    setTimeout(() => nimRef.current?.focus(), 0);
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: Record<string, string | undefined> = {};
    if (!nim.trim()) nextErrors.nim = 'NIM wajib diisi';
    if (!namaAnggota.trim()) nextErrors.namaAnggota = 'Nama anggota wajib diisi';
    if (!jabatan.trim()) nextErrors.jabatan = 'Jabatan wajib diisi';
    setErrors(nextErrors);
    focusFirstError(nextErrors, {
      nim: nimRef.current,
      namaAnggota: namaRef.current,
      jabatan: jabatanRef.current,
    });
    if (Object.keys(nextErrors).length > 0) return;

    const body = {
      nim: nim.trim(),
      namaAnggota: namaAnggota.trim(),
      jabatan: jabatan.trim(),
      aktif,
    };
    setSaving(true);
    try {
      if (editingId === null) {
        await apiFetch<Member>('/members', { method: 'POST', body: JSON.stringify(body) });
        setNotice('Anggota berhasil ditambahkan.');
      } else {
        await apiFetch<Member>(`/members/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        setNotice('Data anggota berhasil diperbarui.');
      }
      resetForm();
      await load();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CONFLICT') {
        setErrors({ nim: err.message });
        nimRef.current?.focus();
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleAktif = async (m: Member) => {
    setNotice(null);
    try {
      await apiFetch<Member>(`/members/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ aktif: !m.aktif }),
      });
      setNotice(m.aktif ? `${m.namaAnggota} dinonaktifkan.` : `${m.namaAnggota} diaktifkan.`);
      await load();
    } catch (err) {
      setListError(errorMessage(err));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Anggota</h1>
          <p className="text-sm text-slate-600">
            Total {total} anggota · anggota tidak dihapus permanen, hanya dinonaktifkan.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            Tambah anggota
          </button>
        )}
      </div>

      {!canWrite && (
        <p className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700">
          Anda memiliki akses baca. Perubahan data hanya dapat dilakukan Bendahara.
        </p>
      )}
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
        <section
          aria-labelledby="member-form-title"
          className="rounded-lg border border-slate-300 bg-white p-4"
        >
          <h2 id="member-form-title" className="text-base font-semibold text-slate-900">
            {editingId === null ? 'Tambah anggota' : 'Ubah data anggota'}
          </h2>
          {formError && (
            <p role="alert" className="mt-3 text-sm font-medium text-red-700">
              {formError}
            </p>
          )}
          <form onSubmit={(e) => void submitForm(e)} noValidate className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <Field
                id="member-nim"
                name="nim"
                label="NIM"
                value={nim}
                onChange={(e) => setNim(e.target.value)}
                error={errors.nim}
                inputRef={nimRef}
                required
              />
              <Field
                id="member-nama"
                name="namaAnggota"
                label="Nama anggota"
                value={namaAnggota}
                onChange={(e) => setNamaAnggota(e.target.value)}
                error={errors.namaAnggota}
                inputRef={namaRef}
                required
              />
              <Field
                id="member-jabatan"
                name="jabatan"
                label="Jabatan"
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                error={errors.jabatan}
                inputRef={jabatanRef}
                required
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                name="aktif"
                checked={aktif}
                onChange={(e) => setAktif(e.target.checked)}
                className="h-4 w-4 rounded border-slate-400"
              />
              Anggota aktif
            </label>
            <div className="flex flex-wrap gap-2">
              <SubmitButton busy={saving}>
                {editingId === null ? 'Simpan anggota' : 'Simpan perubahan'}
              </SubmitButton>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md border border-slate-400 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                Batal
              </button>
            </div>
          </form>
        </section>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setAppliedQ(q.trim());
        }}
        className="grid items-end gap-3 rounded-lg border border-slate-300 bg-white p-4 md:grid-cols-3"
      >
        <Field
          id="member-search"
          name="q"
          label="Cari NIM atau nama"
          placeholder="Contoh: 10223001"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="space-y-1">
          <label htmlFor="member-status" className="block text-sm font-medium text-slate-800">
            Status
          </label>
          <select
            id="member-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as '' | 'true' | 'false');
              setPage(1);
            }}
            className="w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900"
          >
            <option value="">Semua</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            Cari
          </button>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setAppliedQ('');
              setStatus('');
              setPage(1);
            }}
            className="rounded-md border border-slate-400 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
          >
            Reset
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-slate-300 bg-white">
        {loading ? (
          <p className="p-4 text-sm text-slate-700">Memuat daftar anggota…</p>
        ) : members.length === 0 ? (
          <p className="p-4 text-sm text-slate-700">Tidak ada anggota yang cocok.</p>
        ) : (
          <>
            <table className="hidden w-full border-collapse text-left text-sm md:table">
              <thead className="border-b border-slate-300 bg-slate-100 text-slate-800">
                <tr>
                  <th scope="col" className="px-4 py-2">
                    NIM
                  </th>
                  <th scope="col" className="px-4 py-2">
                    Nama
                  </th>
                  <th scope="col" className="px-4 py-2">
                    Jabatan
                  </th>
                  <th scope="col" className="px-4 py-2">
                    Status
                  </th>
                  {canWrite && (
                    <th scope="col" className="px-4 py-2">
                      Aksi
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-b border-slate-200 last:border-0">
                    <td className="px-4 py-2">{m.nim}</td>
                    <td className="px-4 py-2 font-medium">{m.namaAnggota}</td>
                    <td className="px-4 py-2">{m.jabatan}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          m.aktif ? 'bg-green-100 text-green-900' : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {m.aktif ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="px-4 py-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="rounded border border-slate-400 px-2 py-1 text-xs font-medium text-slate-900 hover:bg-slate-100"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleAktif(m)}
                            className="rounded border border-slate-400 px-2 py-1 text-xs font-medium text-slate-900 hover:bg-slate-100"
                          >
                            {m.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-slate-200 md:hidden">
              {members.map((m) => (
                <li key={m.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{m.namaAnggota}</p>
                      <p className="text-xs text-slate-600">
                        {m.nim} · {m.jabatan}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        m.aktif ? 'bg-green-100 text-green-900' : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {m.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  {canWrite && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        className="rounded border border-slate-400 px-3 py-1 text-xs font-medium text-slate-900"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleAktif(m)}
                        className="rounded border border-slate-400 px-3 py-1 text-xs font-medium text-slate-900"
                      >
                        {m.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700">
        <label className="inline-flex items-center gap-2">
          Baris per halaman
          <select
            aria-label="Baris per halaman"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-md border border-slate-400 bg-white px-2 py-1 text-slate-900"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-md border border-slate-400 px-3 py-1 font-medium text-slate-900 disabled:opacity-50"
          >
            Sebelumnya
          </button>
          <span>
            Halaman {page} dari {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-md border border-slate-400 px-3 py-1 font-medium text-slate-900 disabled:opacity-50"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  );
}
