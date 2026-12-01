export interface GateStatus {
  initialized: boolean;
  siteGateConfigured: boolean;
  adminClaimed: boolean;
  envGateManaged: boolean;
  envAdminManaged: boolean;
  adminEmail: string;
}

export interface PublicInfo {
  brandName: string;
  quote: string;
  topic: string;
  hotlinePhone: string;
  hotlineHours: string;
  supportEmail: string;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: 'client' | 'admin';
  createdAt: string;
}

export type CaseStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Active Resolution'
  | 'Awaiting Client'
  | 'Resolved';

export type CaseUrgency = 'Standard' | 'Priority' | 'Critical';

export interface CaseItem {
  id: string;
  case_code: string;
  client_id: string;
  title: string;
  category: string;
  urgency: CaseUrgency;
  callback_phone: string;
  description: string;
  desired_outcome: string;
  status: CaseStatus;
  team_note: string;
  created_at: string;
  updated_at: string;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  message_count?: number;
  last_message_at?: string | null;
}

export interface CaseMessage {
  id: string;
  case_id: string;
  sender_id: string;
  sender_role: 'client' | 'admin';
  sender_name: string;
  body: string;
  created_at: string;
}

export interface CallbackRequest {
  id: string;
  name: string;
  phone: string;
  email: string;
  summary: string;
  status: 'Pending' | 'Contacted' | 'Closed';
  created_at: string;
}

export interface AdminRecentMessage {
  id: string;
  case_id: string;
  sender_role: 'client' | 'admin';
  sender_name: string;
  body: string;
  created_at: string;
  case_code: string;
  case_title: string;
  case_status: CaseStatus;
  client_name: string;
}

export interface AdminOverviewData {
  counts: {
    total_cases: number;
    open_cases: number;
    resolved_cases: number;
    pending_callbacks: number;
    total_messages: number;
    total_clients: number;
  };
  recentMessages: AdminRecentMessage[];
}
