export type UserRole = 'resident' | 'collector' | 'admin';
export type AccountType = 'household' | 'business';
export type Community = 'Tarkwa' | 'Prestea' | 'Takoradi' | 'Accra' | 'Sekondi' | 'Bogoso';
export type WasteCategory = 'plastic' | 'paper' | 'metal' | 'glass' | 'organic' | 'general' | 'e_waste' | 'mixed';
export type TimeSlot = 'morning' | 'midday' | 'afternoon';
export type RequestStatus = 'pending' | 'approved' | 'assigned' | 'on_the_way' | 'in_progress' | 'collected' | 'completed' | 'cancelled' | 'rejected';
export type ReportCategory = 'illegal_dumping' | 'overflowing_bin' | 'uncollected_waste' | 'dirty_area' | 'blocked_drainage' | 'other';
export type ReportStatus = 'submitted' | 'under_review' | 'assigned' | 'in_progress' | 'resolved' | 'rejected';
export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';
export type PaymentMethod = 'mobile_money' | 'cash' | 'card';
export type NotificationType = 'request' | 'report' | 'payment' | 'announcement';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  community: Community;
  account_type: AccountType;
  role: UserRole;
  is_active: boolean;
  avatar_url: string | null;
  notification_prefs: { request: boolean; report: boolean; payment: boolean };
  created_at: string;
  updated_at: string;
}

export interface WasteCollectionRequest {
  id: string;
  request_reference: string;
  user_id: string;
  collector_id: string | null;
  waste_category: WasteCategory;
  waste_description: string;
  quantity: number;
  address: string;
  community: Community;
  latitude: number | null;
  longitude: number | null;
  preferred_date: string;
  preferred_time_slot: TimeSlot;
  estimated_time: string | null;
  additional_instructions: string | null;
  photo_path: string | null;
  collection_photo_path: string | null;
  status: RequestStatus;
  accepted_at: string | null;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  collector?: { full_name: string; phone: string; avatar_url: string | null } | null;
  customer?: { full_name: string; phone: string } | null;
  payment?: { id: string; amount: number; payment_status: PaymentStatus } | null;
  feedback?: { rating: number; comment: string | null } | null;
}

export interface StatusHistoryEntry {
  id: string;
  request_id?: string;
  report_id?: string;
  status: string;
  note: string | null;
  is_problem?: boolean;
  changed_by: string | null;
  changed_by_profile?: { full_name: string } | null;
  created_at: string;
}

export interface EnvironmentalReport {
  id: string;
  report_reference: string;
  user_id: string;
  category: ReportCategory;
  description: string;
  photo_path: string | null;
  latitude: number | null;
  longitude: number | null;
  address: string;
  community: Community;
  observed_at: string;
  status: ReportStatus;
  assigned_to: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  reporter?: { full_name: string; phone: string } | null;
  assignee?: { full_name: string } | null;
}

export interface RecyclingCenter {
  id: string;
  name: string;
  address: string;
  community: Community;
  latitude: number;
  longitude: number;
  accepted_materials: string[];
  opening_hours: Record<string, { open: string; close: string } | null>;
  phone: string | null;
  email: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  request_id: string;
  amount: number;
  currency: string;
  payment_method: PaymentMethod | null;
  transaction_reference: string | null;
  payment_status: PaymentStatus;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  request?: { request_reference: string; waste_category: WasteCategory; quantity: number } | null;
  customer?: { full_name: string; email: string; phone: string } | null;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type: NotificationType;
  is_read: boolean;
  related_request_id: string | null;
  related_report_id: string | null;
  created_at: string;
}

export interface Feedback {
  id: string;
  user_id: string;
  request_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: string;
  recipients_count: number;
  created_by: string | null;
  created_at: string;
}

export interface SlotAvailability {
  date: string;
  slot: TimeSlot;
  booked: number;
  available: boolean;
}
