import { formatDateTime } from '../dates';
import type { Shift } from '../types';
import { EditIcon, TrashIcon } from './Icons';

interface Props {
  shifts: Shift[];
  todayIds: Set<number>;
  currentIds: Set<number>;
  onEdit: (shift: Shift) => void;
  onDelete: (shift: Shift) => void;
}

export default function ShiftsTable({ shifts, todayIds, currentIds, onEdit, onDelete }: Props) {
  if (shifts.length === 0) return <p>No shifts yet. Add the first one.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Member</th>
            {/* <th>Employee ID</th>
            <th>Role</th> */}
            <th>Contact</th>
            <th>Starts</th>
            <th>Ends</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {shifts.map((s) => (
            <tr
              key={s.id}
              className={todayIds.has(s.id) || currentIds.has(s.id) ? 'on-call' : ''}
            >
              <td className="nowrap">
                {s.memberName}
                {currentIds.has(s.id) && <span className="badge">ONCALL</span>}
              </td>
              {/* <td className="nowrap">{s.employeeId}</td>
              <td>{s.role}</td> */}
              <td className="nowrap">
                {[s.email, s.phone].filter(Boolean).join(' · ') || '—'}
              </td>
              <td className="nowrap">{formatDateTime(s.startsAt)}</td>
              <td className="nowrap">{formatDateTime(s.endsAt)}</td>
              <td className="row-actions">
                <button className="icon-btn" title="Edit" aria-label="Edit" onClick={() => onEdit(s)}>
                  <EditIcon />
                </button>
                <button className="icon-btn danger" title="Delete" aria-label="Delete" onClick={() => onDelete(s)}>
                  <TrashIcon />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}