import { useEffect, useState } from 'react';
import { ArrowBigUp, CheckCircle2, Flame, Loader2, Send, Sparkles } from 'lucide-react';
import { API_URL } from '../../utils/api';
import { trackEvent } from '../../utils/analytics';
import toast from 'react-hot-toast';

interface WishlistIdea {
  id: string;
  title: string;
  description: string;
  category: string;
  votes: number;
}

const VOTED_STORAGE_KEY = 'saasvault_wishlist_voted_ids';

export default function FounderWishlistSection() {
  const [ideas, setIdeas] = useState<WishlistIdea[]>([]);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [votedIds, setVotedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(VOTED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [reqTitle, setReqTitle] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqBudget, setReqBudget] = useState('₹999 ($12)');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOk, setSubmittedOk] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/saas-market/wishlist`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.ideas)) {
          setIdeas(data.ideas);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleVote = async (ideaId: string) => {
    if (votedIds.includes(ideaId) || votingId) return;
    setVotingId(ideaId);
    try {
      const res = await fetch(`${API_URL}/api/saas-market/wishlist/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea_id: ideaId }),
      });
      const data = await res.json();
      if (data.success) {
        setIdeas((prev) =>
          prev
            .map((item) => (item.id === ideaId ? { ...item, votes: data.votes } : item))
            .sort((a, b) => b.votes - a.votes)
        );
        const nextVoted = [...votedIds, ideaId];
        setVotedIds(nextVoted);
        try {
          localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(nextVoted));
        } catch {
          // ignore storage quota errors
        }
        trackEvent('wishlist_vote', { idea_id: ideaId });
        toast.success('Vote counted! We prioritize top-voted kits.');
      } else {
        toast.error(data.error || 'Could not record vote.');
      }
    } catch {
      toast.error('Network error while voting.');
    } finally {
      setVotingId(null);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqTitle.trim().length < 4 || reqDetails.trim().length < 8) {
      toast.error('Please describe the kit title and what files/stack you need.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/saas-market/wishlist/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: reqTitle.trim(),
          details: reqDetails.trim(),
          email: reqEmail.trim(),
          budget: reqBudget,
        }),
      });
      const data = await res.json();
      if (data.success) {
        trackEvent('wishlist_request', { budget: reqBudget });
        setSubmittedOk(true);
        setReqTitle('');
        setReqDetails('');
        toast.success(data.message || 'Custom kit request submitted!');
      } else {
        toast.error(data.error || 'Could not submit request.');
      }
    } catch {
      toast.error('Network error while submitting request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-20 rounded-3xl bg-white/[0.03] border border-white/10 p-6 md:p-10 backdrop-blur-sm">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] font-black uppercase tracking-wider mb-2">
            <Flame size={12} /> Founder Demand Radar
          </span>
          <h2 className="text-2xl md:text-3xl font-black text-white">
            Vote What We Build Next (Or Request a Custom Kit)
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            We only build boilerplates and automation packs founders genuinely need. Upvote the roadmap or tell us your bottleneck below.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Live Upvote Board */}
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="flex items-center gap-2 text-slate-400 py-8">
              <Loader2 className="animate-spin" size={18} /> Loading roadmap votes...
            </div>
          ) : (
            ideas.map((idea) => {
              const hasVoted = votedIds.includes(idea.id);
              return (
                <div
                  key={idea.id}
                  className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900/80 border border-white/10 hover:border-teal-500/35 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/25">
                        {idea.category}
                      </span>
                      <h3 className="text-sm md:text-base font-bold text-white truncate">{idea.title}</h3>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{idea.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVote(idea.id)}
                    disabled={hasVoted || votingId === idea.id}
                    className={`shrink-0 flex flex-col items-center justify-center min-w-[64px] px-3 py-2 rounded-xl border font-black text-xs transition-all ${
                      hasVoted
                        ? 'bg-teal-500/20 border-teal-400/50 text-teal-300 cursor-default'
                        : 'bg-white/5 hover:bg-teal-500/20 border-white/15 hover:border-teal-400/50 text-slate-200'
                    }`}
                  >
                    {votingId === idea.id ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <ArrowBigUp size={18} className={hasVoted ? 'fill-teal-400 text-teal-400' : ''} />
                    )}
                    <span>{idea.votes}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Custom Kit Request Form */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-slate-900/90 border border-white/10">
          <h3 className="text-base font-black text-white mb-1 flex items-center gap-2">
            <Sparkles size={16} className="text-amber-400" /> Request a Specific SaaS / AI Kit
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Stuck wiring a workflow or boilerplate? Tell us what you would happily pay for if it saved 20+ hours.
          </p>

          {submittedOk ? (
            <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
              <CheckCircle2 size={28} className="text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-white">Request Logged!</p>
              <p className="text-xs text-slate-300">
                We review every request weekly and email early-bird 40% launch coupons if we build your kit.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedOk(false)}
                className="mt-2 text-xs font-bold text-teal-300 underline"
              >
                Submit another idea
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitRequest} className="space-y-3">
              <input
                type="text"
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="e.g. WhatsApp + Razorpay Subscription Bot"
                maxLength={120}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
              />
              <textarea
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                placeholder="What stack, integrations, or templates should be inside the ZIP?"
                rows={3}
                maxLength={1000}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 resize-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="email"
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  placeholder="Email (optional, for early discount)"
                  maxLength={150}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
                <select
                  value={reqBudget}
                  onChange={(e) => setReqBudget(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-white/10 text-xs text-white focus:outline-none focus:border-teal-400"
                >
                  <option value="₹499 ($6)">Target price: ₹499 ($6)</option>
                  <option value="₹999 ($12)">Target price: ₹999 ($12)</option>
                  <option value="₹1,999 ($24)">Target price: ₹1,999 ($24)</option>
                  <option value="₹2,999+ ($35+)">Target price: ₹2,999+ ($35+)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 font-black text-xs inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all disabled:opacity-60"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                {submitting ? 'Submitting...' : 'Submit Kit Request'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
