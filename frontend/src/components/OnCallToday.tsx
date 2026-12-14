import { formatDateTime } from '../dates';
import type { Shift } from '../types';

export default function OnCallToday({ shifts }: { shifts: Shift[] }) {
  return (
    <section className="today">
      <h2>On call now{shifts.length > 0 ? ` · ${shifts.length}` : ''}</h2>
      {shifts.length === 0 ? (
        <p>No one is on call right now.</p>
      ) : (
        shifts.map((s) => (
          <div key={s.id} className="today-person">
            <strong>{s.memberName}</strong>
            <span className="badge">ONCALL</span>
            {s.role && ` · ${s.role}`}
            <div>
              {[s.email, s.phone].filter(Boolean).join(' · ') || 'No contact details'}
            </div>
            <div>
              {formatDateTime(s.startsAt)} – {formatDateTime(s.endsAt)}
            </div>
          </div>
        ))
      )}
    </section>
  );
}