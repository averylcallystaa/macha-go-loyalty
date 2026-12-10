export interface AppSettings {
  id: number;
  card_title: string;
  card_subtitle: string;
  logo_url: string;
  bg_color: string;
  card_color: string;
  primary_text_color: string;
  stamp_icon: 'whisk' | 'leaf' | 'cup' | 'sakura' | 'star';
  stamp_bg_color: string;
  stamp_target: number;
  reward_name: string;
  reward_description: string;
  reward_image_url: string;
  stamp_animation_style: 'ink-press' | 'gentle-pop' | 'bloom';
  welcome_message: string;
  welcome_subtitle: string;
  cta_button_text: string;
  permanent_qr_url: string;
}

export interface CustomerProfile {
  id: string;
  membership_id: string;
  full_name: string;
  whatsapp_number: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  last_activity_at?: string;
}

export interface LoyaltyCard {
  id: string;
  customer_id: string;
  current_stamps: number;
  lifetime_stamps: number;
  rewards_redeemed_count: number;
  updated_at: string;
}

export interface PurchaseSubmission {
  id: string;
  customer_id: string;
  purchase_platform: string;
  purchase_date: string;
  evidence_path: string;
  image_sha256?: string;
  notes?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  ai_status: 'verified' | 'flagged' | 'unconfigured' | 'error';
  ocr_merchant?: string | null;
  ocr_transaction_date?: string | null;
  ocr_products?: string | null;
  ocr_amount?: string | null;
  ocr_order_id?: string | null;
  ocr_confidence?: number | null;
  ocr_raw_json?: Record<string, any> | null;
  reviewed_by?: string | null;
  created_at: string;
  customers?: {
    full_name: string;
    whatsapp_number: string;
    membership_id: string;
  };
}

export interface RewardItem {
  id: string;
  name: string;
  description: string;
  required_stamps: number;
  image_url?: string | null;
  is_active: boolean;
  valid_from?: string | null;
  valid_until?: string | null;
  created_at: string;
}

export interface RewardRedemption {
  id: string;
  customer_id: string;
  reward_id?: string | null;
  reward_name: string;
  stamps_used: number;
  redemption_code: string;
  status: 'issued' | 'fulfilled';
  redeemed_at: string;
  customers?: {
    full_name: string;
    whatsapp_number: string;
  };
}

export interface StampTransaction {
  id: string;
  customer_id: string;
  delta: number;
  previous_balance: number;
  new_balance: number;
  transaction_type: string;
  reason: string;
  performed_by: string;
  created_at: string;
  customers?: {
    full_name: string;
    membership_id: string;
  };
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 1,
  card_title: 'macha.go',
  card_subtitle: 'Ceremonial & Everyday Matcha Club',
  logo_url: '',
  bg_color: '#F2E4CA',
  card_color: '#21472E',
  primary_text_color: '#2C2324',
  stamp_icon: 'whisk',
  stamp_bg_color: '#8EAF68',
  stamp_target: 10,
  reward_name: 'FREE MATCHA',
  reward_description: 'Redeem your stamps for one complimentary matcha drink.',
  reward_image_url: '',
  stamp_animation_style: 'ink-press',
  welcome_message: 'Welcome to macha.go Loyalty Club.',
  welcome_subtitle: 'Every cup brings you closer to something special.',
  cta_button_text: 'Join Loyalty Club',
  permanent_qr_url: '',
};
