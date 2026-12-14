import { pool } from './db/pool';

export interface User {
  id: number;
  email: string;
  passwordHash: string;
}

export const usersRepo = {
  findByEmail: async (email: string): Promise<User | undefined> => {
    const { rows } = await pool.query(
      'SELECT id, email, password_hash AS "passwordHash" FROM users WHERE lower(email) = lower($1)',
      [email]
    );
    return rows[0] as User | undefined;
  },
};