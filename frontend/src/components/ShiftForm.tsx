import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api } from '../api';
import { localInputToIso, toLocalInputValue } from '../dates';
import type { Shift, ShiftInput, TeamMember } from '../types';

interface Props {
  initial: Shift | null;
  onSubmit: (data: ShiftInput) => Promise<void>;
  onCancel: () => void;
}

interface FormValues {
  employeeId: string;
  memberName: string;
  role: string;
  email: string;
  phone: string;
  startsAt: string;
  endsAt: string;
}

const NEW_EMPLOYEE = '__new__';

const employeeFields: {
  name: keyof Pick<FormValues, 'employeeId' | 'memberName' | 'role' | 'email' | 'phone'>;
  label: string;
  type: string;
  required?: boolean;
}[] = [
  { name: 'employeeId', label: 'Employee ID', type: 'text', required: true },
  { name: 'memberName', label: 'Name', type: 'text', required: true },
  { name: 'role', label: 'Role', type: 'text', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'phone', label: 'Phone', type: 'tel', required: true },
];

const dateFields: { name: 'startsAt' | 'endsAt'; label: string }[] = [
  { name: 'startsAt', label: 'Starts' },
  { name: 'endsAt', label: 'Ends' },
];

function initialValues(initial: Shift | null): FormValues {
  if (!initial) {
    return { memberName: '', employeeId: '', role: '', email: '', phone: '', startsAt: '', endsAt: '' };
  }
  return {
    memberName: initial.memberName,
    employeeId: initial.employeeId,
    role: initial.role,
    email: initial.email,
    phone: initial.phone,
    startsAt: toLocalInputValue(initial.startsAt),
    endsAt: toLocalInputValue(initial.endsAt),
  };
}

export default function ShiftForm({ initial, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<FormValues>(() => initialValues(initial));
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(initial?.employeeId ?? '');
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<{ field: string; message: string }[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api.shifts.members()
      .then((result) => {
        if (!cancelled) setMembers(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setMembersError(err instanceof ApiError ? err.message : 'Could not load employees');
        }
      })
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleEmployeeChange = (employeeId: string) => {
    setSelectedEmployeeId(employeeId);

    if (employeeId === NEW_EMPLOYEE || employeeId === '') {
      setValues((current) => ({
        ...current,
        employeeId: '',
        memberName: '',
        role: '',
        email: '',
        phone: '',
      }));
      return;
    }

    const member = members.find((item) => item.employeeId === employeeId);
    if (member) {
      setValues((current) => ({
        ...current,
        employeeId: member.employeeId,
        memberName: member.memberName,
        role: member.role,
        email: member.email,
        phone: member.phone,
      }));
    }
  };

  const selectedMember = members.find((member) => member.employeeId === selectedEmployeeId);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setDetails([]);
    setSaving(true);
    try {
      await onSubmit({
        ...values,
        isNewEmployee: selectedEmployeeId === NEW_EMPLOYEE,
        startsAt: localInputToIso(values.startsAt),
        endsAt: localInputToIso(values.endsAt),
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setDetails(err.details ?? []);
      } else {
        setError('Could not reach the server');
      }
      setSaving(false);
    }
  };

  return (
    <div className="overlay">
      <form className="modal" onSubmit={handleSubmit}>
        <h2>{initial ? 'Edit shift' : 'Add shift'}</h2>

        <label>
          Employee
          <select
            value={selectedEmployeeId}
            onChange={(e) => handleEmployeeChange(e.target.value)}
            required
            disabled={membersLoading}
          >
            <option value="" disabled>
              {membersLoading ? 'Loading employees…' : 'Select an employee'}
            </option>
            {members.map((member) => (
              <option key={member.employeeId} value={member.employeeId}>
                {member.memberName} ({member.employeeId})
              </option>
            ))}
            <option value={NEW_EMPLOYEE}>Add a new employee</option>
          </select>
        </label>

        {membersError && <p className="error">{membersError}</p>}

        {selectedEmployeeId === NEW_EMPLOYEE ? (
          employeeFields.map((f) => (
            <label key={f.name}>
              {f.label}
              <input
                type={f.type}
                value={values[f.name]}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                required={f.required}
              />
            </label>
          ))
        ) : selectedMember ? (
          <div className="selected-member">
            <strong>{selectedMember.memberName}</strong>
            {[selectedMember.role, selectedMember.email, selectedMember.phone]
              .filter(Boolean)
              .join(' · ') && (
              <div>
                {[selectedMember.role, selectedMember.email, selectedMember.phone]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>
        ) : null}

        {dateFields.map((f) => (
          <label key={f.name}>
            {f.label}
            <input
              type="datetime-local"
              value={values[f.name]}
              onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              required
            />
          </label>
        ))}

        {error && <p className="error">{error}</p>}
        {details.length > 0 && (
          <ul className="error">
            {details.map((d, i) => (
              <li key={i}>
                {d.field}: {d.message}
              </li>
            ))}
          </ul>
        )}

        <div className="actions">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}