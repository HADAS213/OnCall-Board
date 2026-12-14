export interface Shift {
  id: number;
  employeeId: string;
  memberName: string;
  role: string;
  email: string;
  phone: string;
  startsAt: string;
  endsAt: string;
}

export interface TeamMember {
  employeeId: string;
  memberName: string;
  role: string;
  email: string;
  phone: string;
}

export interface ShiftsPage {
  data: Shift[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ShiftInput = Omit<Shift, 'id'> & { isNewEmployee: boolean };