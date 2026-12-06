import { createContext, useContext } from 'react';
import type { User } from 'firebase/auth';

export interface PaymentTransaction {
  order_id: string;
  payment_id: string;
  type: string;
  amount_inr: number;
  credits_awarded: number;
  plan_tier: string;
  status: string;
  created_at: string | null;
}

export interface UserProfileData {
  vault_credits: number;
  name: string;
  email: string;
  isAdmin: boolean;
  isPro: boolean;
  plan_tier: string;
  proExpiry: string | null;
  transactions?: PaymentTransaction[];
}

export interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  credits: number;
  isAdmin: boolean;
  isPro: boolean;
  planTier: string;
  proExpiry: string | null;
  profileData: UserProfileData | null;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  authLoading: true,
  credits: 0,
  isAdmin: false,
  isPro: false,
  planTier: 'free',
  proExpiry: null,
  profileData: null,
  refreshProfile: async () => {},
});

export const useAuth = () => useContext(AuthContext);
