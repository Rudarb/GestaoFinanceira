export type TxType = 'INCOME' | 'EXPENSE';
export interface User { id: string; name: string; email: string }
export interface Account { id: string; name: string; initial_balance: number }
export interface Category { id: string; name: string; type: TxType; color: string }
export interface Transaction {
  id: string; description: string; amount: number; type: TxType; date: string;
  status: 'PENDING' | 'COMPLETED'; category: string | null; account: string | null;
}
export interface Goal { id: string; title: string; target_amount: number; current_amount: number; deadline: string | null }
export interface FlowPoint { d: number; type: TxType; v: number }
export interface CategorySum { name: string; color: string; v: number }
export interface DashboardData {
  balance: number; income: number; expense: number; prevIncome: number; prevExpense: number;
  flow: FlowPoint[]; categories: CategorySum[]; last: Transaction[]; goals: Goal[];
}
export interface AuthResponse { user: User; token: string }
