import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, clearToken, ApiError } from '../api';
import type { Shift, ShiftInput, ShiftsPage } from '../types';
import OnCallToday from '../components/OnCallToday';
import ShiftsTable from '../components/ShiftTable';
import ShiftForm from '../components/ShiftForm';

const PAGE_SIZE = 10;

export default function Board() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [pageData, setPageData] = useState<ShiftsPage | null>(null);
  const [todayShifts, setTodayShifts] = useState<Shift[]>([]);
  const [currentShifts, setCurrentShifts] = useState<Shift[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Shift | null>(null);

  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.shifts.list(page, PAGE_SIZE),
      api.shifts.today(),
      api.shifts.current(),
    ])
      .then(([list, today, current]) => {
        if (cancelled) return;
        // אם מחקנו את השורה האחרונה בעמוד, חוזרים עמוד אחורה
        if (list.data.length === 0 && page > 1) {
          setPage(list.totalPages);
          return;
        }
        setPageData(list);
        setTodayShifts(today);
        setCurrentShifts(current);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'Could not reach the server');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (shift: Shift) => {
    setEditing(shift);
    setFormOpen(true);
  };

  const closeForm = () => setFormOpen(false);

  const handleSubmit = async (data: ShiftInput) => {
    if (editing) await api.shifts.update(editing.id, data);
    else await api.shifts.create(data);
    closeForm();
    reload();
  };

  const handleDelete = async (shift: Shift) => {
    if (!window.confirm(`Delete the shift of ${shift.memberName}?`)) return;
    try {
      await api.shifts.remove(shift.id);
      reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server');
    }
  };

  const logout = () => {
    clearToken();
    navigate('/login', { replace: true });
  };

  const todayIds = new Set(todayShifts.map((s) => s.id));
  const currentIds = new Set(currentShifts.map((s) => s.id));

  return (
    <div className="container">
      <header>
        <h1>On-call roster</h1>
        <button onClick={logout}>Log out</button>
      </header>

      {error && <p className="error">{error}</p>}
      {loading && <p>Loading…</p>}

      <OnCallToday shifts={currentShifts} />

      <div className="toolbar">
        <h2>All shifts</h2>
        <button className="primary" onClick={openAdd}>
          Add shift
        </button>
      </div>

      {pageData && (
        <>
          <ShiftsTable
            shifts={pageData.data}
            todayIds={todayIds}
            currentIds={currentIds}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
          <div className="pagination">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>
              Page {pageData.page} of {pageData.totalPages}
            </span>
            <button disabled={page >= pageData.totalPages} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        </>
      )}

      {formOpen && <ShiftForm initial={editing} onSubmit={handleSubmit} onCancel={closeForm} />}
    </div>
  );
}