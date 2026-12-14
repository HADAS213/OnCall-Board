export interface Shift {
  id: number;
  employeeId: string;
  memberName: string;
  role: string;
  email: string;
  phone: string;
  startsAt: string; // ISO 8601, UTC
  endsAt: string;   // ISO 8601, UTC
}

export interface TeamMember {
  employeeId: string;
  memberName: string;
  role: string;
  email: string;
  phone: string;
}