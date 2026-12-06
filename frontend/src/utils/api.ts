import type { User } from 'firebase/auth';

export const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '' : `http://${window.location.hostname}:10001`);

export async function getAuthHeaders(user: User | null): Promise<Record<string, string>> {
  if (!user) return { 'Content-Type': 'application/json' };
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}
