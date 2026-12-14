import bcrypt from 'bcryptjs';
import { pool } from './pool';
import { initDb } from './init';

const members = [
  ['E1001', 'dana@example.com', 'Dana Cohen', 'Backend Engineer', '050-1111111'],
  ['E1002', 'avi@example.com', 'Avi Levi', 'DevOps', '050-2222222'],
  ['E1003', 'noa@example.com', 'Noa Mizrahi', 'Frontend Engineer', '050-3333333'],
  ['E1004', 'yoni@example.com', 'Yoni Katz', 'SRE', '050-4444444'],
  ['E1005', 'maya@example.com', 'Maya Peretz', 'QA Engineer', '050-5555555'],
  ['E1006', 'omer@example.com', 'Omer Ben-David', 'Support Lead', '050-6666666'],
];

// [אינדקס חבר צוות, התחלה, סוף], בשעות יחסית לרגע שבו רץ ה-seed
const shifts: [number, number, number][] = [
  [0, -2, 6],     // דנה: כונן עכשיו
  [1, -4, 4],     // אבי: כונן עכשיו
  [2, -48, -40],
  [3, -30, -22],
  [4, 10, 18],
  [5, 30, 38],
  [0, 50, 58],
  [1, 72, 80],
  [2, 96, 104],
  [3, 120, 128],
  [4, 144, 152],
  [5, 168, 176],
];

async function seed() {
  await initDb();

  if (process.env.SEED_FORCE !== 'true') {
    const existing = await pool.query('SELECT 1 FROM users LIMIT 1');
    if (existing.rowCount) {
      console.log('Database already seeded, skipping.');
      return;
    }
  }
  await pool.query(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    ['admin@example.com', bcrypt.hashSync('Admin123!', 10)]
  );

  await pool.query('TRUNCATE shifts, team_members RESTART IDENTITY CASCADE');
  
  const memberIds: number[] = [];
  for (const [employeeId, email, name, role, phone] of members) {
  const { rows } = await pool.query(
    'INSERT INTO team_members (employee_id, email, name, role, phone) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [employeeId, email, name, role, phone]
  );
  memberIds.push(rows[0].id);
  }


  for (const [m, startHours, endHours] of shifts) {
    await pool.query(
      `INSERT INTO shifts (member_id, starts_at, ends_at)
       VALUES ($1, NOW() + make_interval(hours => $2::int), NOW() + make_interval(hours => $3::int))`,
      [memberIds[m], startHours, endHours]
    );
  }

  console.log('Seed complete. Login: admin@example.com / Admin123!');
}

seed()
  .catch((err) => {
    console.error('Seed failed', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());