import type { PoolClient } from 'pg';
import { pool } from './db/pool';
import { Shift, TeamMember } from './types';
import { ShiftInput } from './validation';
import { HttpError } from './error';

type ShiftRow = {
  id: number;
  employeeId: string;
  memberName: string;
  role: string;
  email: string;
  phone: string;
  startsAt: Date;
  endsAt: Date;
};

// pg מחזיר TIMESTAMPTZ כאובייקט Date. ממירים בחזרה לטקסט ISO (UTC)
const toShift = (r: ShiftRow): Shift => ({
  ...r,
  startsAt: r.startsAt.toISOString(),
  endsAt: r.endsAt.toISOString(),
});

const SELECT_SHIFT = `
  SELECT s.id,
         m.employee_id AS "employeeId",
         m.name AS "memberName",
         m.role,
         m.email,
         m.phone,
         s.starts_at AS "startsAt",
         s.ends_at AS "endsAt"
  FROM shifts s
  JOIN team_members m ON m.id = s.member_id`;

async function inTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function resolveMemberId(client: PoolClient, d: ShiftInput): Promise<number> {
  if (!d.isNewEmployee) {
    const { rows } = await client.query<{ id: number }>(
      'SELECT id FROM team_members WHERE employee_id = $1',
      [d.employeeId]
    );
    if (!rows[0]) throw new HttpError(404, 'Employee not found');
    return rows[0].id;
  }

  const existingEmployee = await client.query(
    'SELECT 1 FROM team_members WHERE employee_id = $1',
    [d.employeeId]
  );
  if (existingEmployee.rowCount) {
    throw new HttpError(409, 'Employee ID already exists. Select the existing employee.');
  }

  if (d.email) {
    const existingEmail = await client.query(
      'SELECT 1 FROM team_members WHERE email <> \'\' AND LOWER(email) = LOWER($1)',
      [d.email]
    );
    if (existingEmail.rowCount) {
      throw new HttpError(409, 'Email already belongs to another employee');
    }
  }

  const { rows } = await client.query(
    `INSERT INTO team_members (employee_id, email, name, role, phone)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [d.employeeId, d.email.toLowerCase(), d.memberName, d.role, d.phone]
  );
  return rows[0].id as number;
}

async function getById(id: number): Promise<Shift | undefined> {
  const { rows } = await pool.query<ShiftRow>(`${SELECT_SHIFT} WHERE s.id = $1`, [id]);
  return rows[0] ? toShift(rows[0]) : undefined;
}

async function getPage(page: number, limit: number): Promise<{ data: Shift[]; total: number }> {
  const offset = (page - 1) * limit;
  const [list, count] = await Promise.all([
    pool.query<ShiftRow>(`${SELECT_SHIFT} ORDER BY s.starts_at, s.id LIMIT $1 OFFSET $2`, [limit, offset]),
    pool.query('SELECT COUNT(*) AS count FROM shifts'),
  ]);
  return { data: list.rows.map(toShift), total: Number(count.rows[0].count) };
}

async function getMembers(): Promise<TeamMember[]> {
  const { rows } = await pool.query<TeamMember>(
    `SELECT employee_id AS "employeeId",
            name AS "memberName",
            role,
            email,
            phone
     FROM team_members
     ORDER BY name, employee_id`
  );
  return rows;
}

// משמרות שהתחילו היום לפי שעון ישראל
async function getToday(at: Date): Promise<Shift[]> {
  const { rows } = await pool.query<ShiftRow>(
    `WITH local_day AS (
       SELECT date_trunc('day', $1::timestamptz AT TIME ZONE 'Asia/Jerusalem') AS start_at
     ),
     day_bounds AS (
       SELECT
         start_at AT TIME ZONE 'Asia/Jerusalem' AS day_start,
         (start_at + INTERVAL '1 day') AT TIME ZONE 'Asia/Jerusalem' AS day_end
       FROM local_day
     )
     ${SELECT_SHIFT}
     CROSS JOIN day_bounds
     WHERE s.starts_at >= day_bounds.day_start AND s.starts_at < day_bounds.day_end
     ORDER BY s.starts_at, s.id`,
    [at]
  );
  return rows.map(toShift);
}

async function getCurrentAt(at: Date): Promise<Shift[]> {
  const { rows } = await pool.query<ShiftRow>(
    `${SELECT_SHIFT} WHERE s.starts_at <= $1 AND $1 < s.ends_at ORDER BY s.starts_at, s.id`,
    [at]
  );
  return rows.map(toShift);
}

async function create(data: ShiftInput): Promise<Shift> {
  const id = await inTransaction(async (client) => {
    const memberId = await resolveMemberId(client, data);
    const { rows } = await client.query(
      'INSERT INTO shifts (member_id, starts_at, ends_at) VALUES ($1, $2, $3) RETURNING id',
      [memberId, data.startsAt, data.endsAt]
    );
    return rows[0].id as number;
  });
  return (await getById(id)) as Shift;
}

async function update(id: number, data: ShiftInput): Promise<Shift | undefined> {
  const updatedId = await inTransaction(async (client) => {
    const exists = await client.query('SELECT 1 FROM shifts WHERE id = $1', [id]);
    if (exists.rowCount === 0) return null;
    const memberId = await resolveMemberId(client, data);
    await client.query(
      'UPDATE shifts SET member_id = $1, starts_at = $2, ends_at = $3 WHERE id = $4',
      [memberId, data.startsAt, data.endsAt, id]
    );
    return id;
  });
  return updatedId === null ? undefined : getById(updatedId);
}

async function remove(id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM shifts WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export const shiftsRepo = {
  getPage,
  getMembers,
  getById,
  getToday,
  getCurrentAt,
  create,
  update,
  remove,
};