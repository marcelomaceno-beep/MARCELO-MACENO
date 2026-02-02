
export enum PaymentStatus {
  PENDING = 'Pendente',
  IN_PROGRESS = 'Em Processo',
  PAID = 'Pago'
}

export interface User {
  id: string;
  name: string;
  password?: string;
  role?: string;
}

export interface ServiceTemplate {
  name: string;
  defaultPrice: number;
}

export interface Contractor {
  id: string;
  name: string;
  phone?: string;
  specialty?: string;
  servicePrices?: Record<string, number>; // Tipo de Serviço -> Valor Unitário (Override)
}

export interface ServiceRecord {
  id: string;
  contractorId: string;
  contractorName: string; 
  userId: string;
  userName: string;
  serviceType: string;
  date: string;
  width: number; 
  height: number; 
  area: number; 
  quantity: number; 
  unitValue: number;
  totalValue: number;
  status: PaymentStatus;
  notes: string;
  photos: string[]; 
}

export interface SummaryStats {
  totalSpent: number;
  pendingAmount: number;
  paidAmount: number;
  count: number;
}
