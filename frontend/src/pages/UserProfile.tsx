import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Download,
  CreditCard,
  User as UserIcon,
  XCircle,
  Crown,
  Sparkles,
  Trash2,
  ExternalLink,
  Receipt,
  Coins,
} from 'lucide-react';
import toast from 'react-hot-toast';
import VaultNavbar from '../components/vault/VaultNavbar';
import { useAuth } from '../context/useAuth';
import { API_URL } from '../utils/api';

interface Purchase {
  product_id: string;
  product_name: string;
  amount_paid: number;
  download_count: number;
  purchased_at?: string | null;
  created_at?: string | null;
}

interface SavedDeck {
  deck_id: string;
  title: string;
  theme: string;
  font: string;
  slide_count: number;
  updated_at: string | null;
  deck_data: any;
}

function formatDateSafe(val?: string | null): string {
  if (!val) return 'Recently';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleDateString();
}

export default function UserProfile() {
  const { user, authLoading, profileData, credits, isPro, planTier, proExpiry } = useAuth();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/');
      return;
    }

    const fetchData = async () => {
      try {
        const token = await user.getIdToken();
        const [purchasesRes, decksRes] = await Promise.all([
          fetch(`${API_URL}/api/saas-market/my-purchases`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/pitchking/decks`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        const purchasesJson = await purchasesRes.json();
        const decksJson = await decksRes.json();

        if (purchasesJson.success) setPurchases(purchasesJson.purchases || []);
        if (decksJson.success) setSavedDecks(decksJson.decks || []);
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, authLoading, navigate]);

  const handleDownload = async (productId: string) => {
    try {
      const token = await user?.getIdToken();
      if (!token) return;

      const res = await fetch(`${API_URL}/api/saas-market/download/${productId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success && data.url) {
        window.open(data.url, '_blank', 'noopener,noreferrer');
        setPurchases((prev) =>
          prev.map((p) =>
            p.product_id === productId ? { ...p, download_count: (p.download_count || 0) + 1 } : p
          )
        );
      } else {
        toast.error(data.error || 'Failed to generate download link');
      }
    } catch {
      toast.error('Network error while downloading');
    }
  };

  const handleOpenDeck = (deck: SavedDeck) => {
    navigate('/generator', {
      state: {
        loadedDeck: {
          deck_id: deck.deck_id,
          title: deck.title,
          theme: deck.theme,
          font: deck.font,
          deck_data: deck.deck_data,
        },
      },
    });
  };

  const handleDeleteDeck = async (deckId: string) => {
    if (!user || !confirm('Delete this saved pitch deck?')) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/pitchking/decks/${deckId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSavedDecks((prev) => prev.filter((d) => d.deck_id !== deckId));
        toast.success('Deck deleted.');
      } else {
        toast.error(data.error || 'Failed to delete deck.');
      }
    } catch {
      toast.error('Network error deleting deck.');
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  const transactions = profileData?.transactions || [];

  return (
    <div className="min-h-screen bg-slate-900 text-white font-sans">
      <VaultNavbar />

      <main className="max-w-6xl mx-auto px-6 py-32">
        <div className="mb-12 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black tracking-tight mb-2">My Dashboard</h1>
            <p className="text-slate-400">Manage your credits, saved pitch decks, digital products, and billing.</p>
          </div>
          <Link
            to="/#pricing"
            className="inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-teal-500 to-blue-500 hover:opacity-90 text-white font-bold rounded-xl shadow-lg transition-all w-fit"
          >
            <Coins className="w-4 h-4" /> Buy More Credits
          </Link>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl mb-8 flex items-center gap-3">
            <XCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Profile & Credits Sidebar */}
          <div className="space-y-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6 backdrop-blur-sm"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full flex items-center justify-center text-xl font-bold">
                  {profileData?.name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || <UserIcon />}
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-bold truncate">{profileData?.name || user?.displayName || 'User'}</h2>
                  <p className="text-sm text-slate-400 truncate">{profileData?.email || user?.email}</p>
                  <span
                    className={`mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                      isPro
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {isPro && <Crown className="w-3 h-3" />}
                    {isPro ? `${planTier || 'Pro'} Plan` : 'Free Tier'}
                  </span>
                </div>
              </div>

              {proExpiry && (
                <p className="text-xs text-amber-300/80 mb-5">
                  Pro active until {formatDateSafe(proExpiry)}
                </p>
              )}

              <div className="space-y-6">
                <div>
                  <div className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <CreditCard className="w-4 h-4" /> Vault Credits
                  </div>
                  <div className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
                    {credits.toLocaleString()}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Use across PitchKing, Technical Arch Kit, Dev Portfolio, Lead Magnet & Notion Gen
                  </p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-2 space-y-12">
            {/* Digital Vault (Purchased Products) */}
            <section>
              <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                <Package className="w-6 h-6 text-indigo-400" />
                My Digital Vault
              </h3>

              {purchases.length === 0 ? (
                <div className="bg-slate-800/30 border border-slate-700/30 rounded-2xl p-12 text-center">
                  <Package className="w-12 h-12 text-slate-600 mx-auto mb-4" />
                  <h4 className="text-lg font-bold text-slate-300 mb-2">No products yet</h4>
                  <p className="text-slate-500 mb-6">You haven't purchased any UI kits or templates.</p>
                  <Link
                    to="/market"
                    className="inline-flex items-center justify-center px-6 py-3 bg-indigo-500 hover:bg-indigo-600 text-white font-bold rounded-xl transition-colors"
                  >
                    Browse Marketplace
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {purchases.map((purchase, idx) => (
                    <motion.div
                      key={purchase.product_id + idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.06 }}
                      className="bg-slate-800/80 border border-slate-700 rounded-xl p-5 flex flex-col"
                    >
                      <h4 className="font-bold text-lg mb-1">{purchase.product_name || purchase.product_id}</h4>
                      <p className="text-sm text-slate-400 mb-6">
                        Purchased on {formatDateSafe(purchase.purchased_at || purchase.created_at)}
                      </p>

                      <div className="mt-auto flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500">
                          {purchase.download_count || 0}/5 Downloads Used
                        </span>

                        <button
                          onClick={() => handleDownload(purchase.product_id)}
                          disabled={(purchase.download_count || 0) >= 5}
                          className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-bold rounded-lg transition-colors"
                        >
                          <Download className="w-4 h-4" />
                          Download
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </section>

            {/* Saved PitchKing Decks */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-bold flex items-center gap-3">
                  <Sparkles className="w-6 h-6 text-teal-400" />
                  Saved Pitch Decks
                </h3>
                <Link to="/generator" className="text-sm font-bold text-teal-400 hover:text-teal-300">
                  + Open PitchKing
                </Link>
              </div>

              {savedDecks.length === 0 ? (
                <div className="bg-slate-800/30 border border-slate-700/30 rounded-2xl p-8 text-center">
                  <p className="text-slate-400 text-sm">
                    No cloud-saved pitch decks yet. Open PitchKing Editor and click "Save to Cloud".
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {savedDecks.map((deck) => (
                    <div
                      key={deck.deck_id}
                      className="bg-slate-800/80 border border-slate-700 rounded-xl p-5 flex flex-col justify-between"
                    >
                      <div>
                        <h4 className="font-bold text-lg mb-1 truncate">{deck.title}</h4>
                        <p className="text-xs text-slate-400 mb-4">
                          {deck.slide_count} slides · Theme: {deck.theme} · Updated {formatDateSafe(deck.updated_at)}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => handleOpenDeck(deck)}
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-teal-500/20 hover:bg-teal-500/30 border border-teal-500/30 text-teal-300 text-sm font-bold rounded-lg transition-colors"
                        >
                          <ExternalLink className="w-4 h-4" /> Open Editor
                        </button>
                        <button
                          onClick={() => handleDeleteDeck(deck.deck_id)}
                          className="p-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors"
                          title="Delete Deck"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Billing History */}
            <section>
              <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                <Receipt className="w-6 h-6 text-emerald-400" />
                Billing History
              </h3>

              {transactions.length === 0 ? (
                <div className="bg-slate-800/30 border border-slate-700/30 rounded-2xl p-8 text-center">
                  <p className="text-slate-400 text-sm">No completed transactions yet.</p>
                </div>
              ) : (
                <div className="bg-slate-800/60 border border-slate-700 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-800/90 text-slate-400 text-xs uppercase">
                        <tr>
                          <th className="px-4 py-3">Plan / Item</th>
                          <th className="px-4 py-3">Amount</th>
                          <th className="px-4 py-3">Credits</th>
                          <th className="px-4 py-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-700/50">
                        {transactions.map((t) => (
                          <tr key={t.order_id} className="hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-semibold text-white capitalize">
                              {t.plan_tier || t.type || 'Order'}
                            </td>
                            <td className="px-4 py-3 text-emerald-400 font-bold">₹{t.amount_inr}</td>
                            <td className="px-4 py-3 text-slate-300">
                              {t.credits_awarded ? `+${t.credits_awarded.toLocaleString()}` : '—'}
                            </td>
                            <td className="px-4 py-3 text-slate-400">{formatDateSafe(t.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
