import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowLeft, Search, Copy, CheckCircle2, Lock, Sparkles, Filter, Bookmark, ExternalLink, SlidersHorizontal } from 'lucide-react';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import SEOHead from '../../components/seo/SEOHead';
import { auth } from '../../firebase';
import { API_URL } from '../../utils/api';
import toast from 'react-hot-toast';

interface Prompt {
  id: string;
  category: string;
  title: string;
  description: string;
  promptText: string;
}

interface LockedPreview {
  id: string;
  category: string;
  title: string;
  description: string;
}

export default function PromptVault() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [freePrompts, setFreePrompts] = useState<Prompt[]>([]);
  const [lockedPreviews, setLockedPreviews] = useState<LockedPreview[]>([]);
  const [totalCount, setTotalCount] = useState(126);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [user, setUser] = useState(auth.currentUser);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [brandVars, setBrandVars] = useState({ productName: '', audience: '', offer: '' });
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('prompt_vault_favs') || '[]');
    } catch {
      return [];
    }
  });
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const itemsPerPage = 30;

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('prompt_vault_favs', JSON.stringify(next));
      return next;
    });
  };

  const personalizeText = (raw: string) => {
    let out = raw;
    if (brandVars.productName.trim()) {
      out = out.replace(/\[(?:YOUR )?(?:PRODUCT|SAAS|STARTUP|COMPANY|BRAND)(?: NAME)?\]/gi, brandVars.productName.trim());
    }
    if (brandVars.audience.trim()) {
      out = out.replace(/\[(?:TARGET )?(?:AUDIENCE|ICP|CUSTOMER|NICHE|INDUSTRY)\]/gi, brandVars.audience.trim());
    }
    if (brandVars.offer.trim()) {
      out = out.replace(/\[(?:OFFER|GOAL|CTA|VALUE PROP)\]/gi, brandVars.offer.trim());
    }
    return out;
  };

  useEffect(() => {
    // Always fetch public freemium preview immediately
    fetch(`${API_URL}/api/prompt-vault/preview`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setFreePrompts(data.free_prompts || []);
          setLockedPreviews(data.locked_previews || []);
          if (data.total_count) setTotalCount(data.total_count);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        fetchPrompts(currentUser);
      } else {
        setLoading(false);
        setHasAccess(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchPrompts = async (currentUser: any) => {
    try {
      const token = await currentUser.getIdToken();
      const res = await fetch(`${API_URL}/api/prompt-vault/prompts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success) {
        setPrompts(data.prompts);
        setHasAccess(true);
      } else {
        setHasAccess(false);
      }
    } catch (error) {
      console.error(error);
      setHasAccess(false);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Prompt copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const categories = ['All', ...Array.from(new Set(prompts.map((p) => p.category)))];

  const filteredPrompts = prompts.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesFav = !onlyFavorites || favorites.includes(p.id);
    return matchesSearch && matchesCategory && matchesFav;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, onlyFavorites]);

  const totalPages = Math.ceil(filteredPrompts.length / itemsPerPage);
  const paginatedPrompts = filteredPrompts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-pink-100 font-inter text-slate-800">
      <SEOHead
        title="AI Prompt Vault | 126+ Battle-Tested ChatGPT & Claude Prompts for Founders"
        description="Try 6 free founder-grade AI prompts right now, and unlock 126+ engineered ChatGPT & Claude prompts for SaaS marketing, SEO, coding, and sales."
        path="/prompt-vault"
        keywords="AI Prompt Vault, SaaS ChatGPT Prompts, Claude Founder Prompts, Marketing Prompts, Coding Prompts, B2B Sales Prompts"
      />

      <VaultNavbar />

      <main className="max-w-6xl mx-auto px-6 py-24">
        <div className="mb-12">
          <Link
            to="/vault"
            className="inline-flex items-center text-sm font-medium text-pink-500 hover:text-pink-700 transition-colors mb-6"
          >
            <ArrowLeft size={16} className="mr-2" /> Back to Vault
          </Link>
          <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight mb-4 flex items-center gap-3">
            <Sparkles className="text-pink-500" size={40} />
            AI Prompt Vault
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mb-6">
            A curated collection of {totalCount}+ expertly engineered AI prompts for SaaS founders, marketers, and engineers.
          </p>

          {/* Variable Auto-Fill Personalizer Bar */}
          <div className="bg-white/85 backdrop-blur-md border border-pink-200 rounded-2xl p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-pink-600 mb-3">
              <SlidersHorizontal size={14} /> Personalize All Prompts Automatically
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={brandVars.productName}
                onChange={(e) => setBrandVars({ ...brandVars, productName: e.target.value })}
                placeholder="Your Product (e.g. FlowMetrics AI)"
                aria-label="Personalize Product Name"
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
              <input
                type="text"
                value={brandVars.audience}
                onChange={(e) => setBrandVars({ ...brandVars, audience: e.target.value })}
                placeholder="Target ICP (e.g. B2B SaaS CTOs)"
                aria-label="Personalize Audience"
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
              <input
                type="text"
                value={brandVars.offer}
                onChange={(e) => setBrandVars({ ...brandVars, offer: e.target.value })}
                placeholder="Core Offer / CTA (e.g. 14-day free trial)"
                aria-label="Personalize Offer"
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
            </div>
          </div>
        </div>

        {loading && (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-pink-500"></div>
          </div>
        )}

        {/* Freemium Preview + Locked Pro Library for non-Pro / Guests */}
        {!loading && !hasAccess && (
          <div className="space-y-12">
            {/* Free Sample Section */}
            {freePrompts.length > 0 && (
              <section>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <div>
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-extrabold uppercase tracking-wider rounded-full">
                      Free Samples ({freePrompts.length} of {totalCount})
                    </span>
                    <h2 className="text-2xl font-black text-slate-900 mt-2">
                      Try These {freePrompts.length} Prompts Free Right Now
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {freePrompts.map((prompt) => (
                    <div
                      key={prompt.id}
                      className="bg-white rounded-3xl p-6 border border-pink-100 shadow-lg flex flex-col"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="inline-block px-3 py-1 bg-pink-100 text-pink-700 text-xs font-bold rounded-full w-fit">
                          {prompt.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(prompt.id)}
                          aria-label="Bookmark prompt"
                          className={`p-1.5 rounded-full transition-colors ${
                            favorites.includes(prompt.id) ? 'text-pink-600 bg-pink-50' : 'text-slate-400 hover:text-pink-500'
                          }`}
                        >
                          <Bookmark size={16} className={favorites.includes(prompt.id) ? 'fill-pink-600' : ''} />
                        </button>
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">{prompt.title}</h3>
                      <p className="text-slate-500 text-sm mb-4 flex-grow">{prompt.description}</p>
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 h-24 overflow-hidden text-xs text-slate-600 font-mono mb-4">
                        {personalizeText(prompt.promptText)}
                      </div>
                      <button
                        onClick={() => setSelectedPrompt(prompt)}
                        className="w-full py-2.5 bg-slate-900 hover:bg-pink-600 text-white rounded-xl font-bold text-sm transition-colors"
                      >
                        View &amp; Copy Free Prompt
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Blurred Locked Pro Preview Grid */}
            <section className="relative rounded-3xl overflow-hidden bg-white/70 backdrop-blur-xl border border-pink-200 p-8 md:p-10 shadow-xl">
              <div className="text-center max-w-xl mx-auto mb-8">
                <div className="w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Lock size={28} className="text-pink-600" />
                </div>
                <h2 className="text-3xl font-black text-slate-900 mb-2">
                  Unlock All {totalCount}+ Pro Prompts
                </h2>
                <p className="text-slate-600 mb-6">
                  Upgrade to Pro or Creator to unlock the complete searchable library across Marketing, SEO, Engineering &amp; Sales.
                </p>
                {!user ? (
                  <button
                    onClick={() => setShowAuthModal(true)}
                    className="px-8 py-3.5 bg-pink-600 hover:bg-pink-700 text-white rounded-full font-bold shadow-lg shadow-pink-500/30 transition-all"
                  >
                    Sign In to Unlock
                  </button>
                ) : (
                  <Link
                    to="/#pricing"
                    className="inline-block px-8 py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-full font-bold shadow-lg transition-all"
                  >
                    Upgrade to Pro &amp; Unlock All {totalCount}
                  </Link>
                )}
              </div>

              {lockedPreviews.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 opacity-75 select-none">
                  {lockedPreviews.slice(0, 6).map((lp) => (
                    <div key={lp.id} className="bg-white p-5 rounded-2xl border border-slate-200 relative overflow-hidden">
                      <span className="text-[10px] font-bold uppercase text-pink-600">{lp.category}</span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{lp.title}</h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{lp.description}</p>
                      <div className="mt-3 h-8 bg-slate-100 rounded blur-[3px]" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Full Pro Vault Content */}
        {!loading && hasAccess && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row gap-4 justify-between items-center bg-white/60 p-4 rounded-2xl border border-pink-100 backdrop-blur-md shadow-sm">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input
                  type="text"
                  placeholder="Search prompts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
                <button
                  type="button"
                  onClick={() => setOnlyFavorites(!onlyFavorites)}
                  className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                    onlyFavorites
                      ? 'bg-pink-600 text-white shadow-md'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-pink-50'
                  }`}
                >
                  <Bookmark size={13} className={onlyFavorites ? 'fill-white' : ''} /> Saved ({favorites.length})
                </button>
                <Filter size={20} className="text-slate-400 mr-1 shrink-0" />
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                      selectedCategory === cat
                        ? 'bg-pink-500 text-white shadow-md shadow-pink-500/20'
                        : 'bg-white text-slate-600 hover:bg-pink-50 border border-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedPrompts.length > 0 ? (
                paginatedPrompts.map((prompt) => (
                  <motion.div
                    key={prompt.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-3xl p-6 border border-pink-100 shadow-xl shadow-pink-500/5 hover:shadow-2xl hover:shadow-pink-500/10 transition-all flex flex-col group relative overflow-hidden"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className="inline-block px-3 py-1 bg-pink-100 text-pink-700 text-xs font-bold rounded-full w-fit">
                        {prompt.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(prompt.id)}
                        aria-label="Bookmark prompt"
                        className={`p-1.5 rounded-full transition-colors ${
                          favorites.includes(prompt.id) ? 'text-pink-600 bg-pink-50' : 'text-slate-400 hover:text-pink-500'
                        }`}
                      >
                        <Bookmark size={16} className={favorites.includes(prompt.id) ? 'fill-pink-600' : ''} />
                      </button>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 mb-2 leading-tight">{prompt.title}</h3>
                    <p className="text-slate-500 text-sm mb-6 flex-grow">{prompt.description}</p>

                    <div className="relative mt-auto">
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-50 to-transparent pointer-events-none h-24 bottom-0"></div>
                      <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 h-32 overflow-hidden text-sm text-slate-600 font-mono relative opacity-70">
                        {personalizeText(prompt.promptText)}
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedPrompt(prompt)}
                      className="mt-4 w-full flex items-center justify-center gap-2 py-3 bg-slate-900 hover:bg-pink-600 text-white rounded-xl font-bold transition-colors"
                    >
                      View Prompt
                    </button>
                  </motion.div>
                ))
              ) : (
                <div className="col-span-full text-center py-20 text-slate-500">No prompts found matching your search.</div>
              )}
            </div>

            {totalPages > 1 && (
              <div className="flex justify-center items-center mt-12 gap-4">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-slate-500 font-medium">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      <AnimatePresence>
        {selectedPrompt && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedPrompt(null)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            ></motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-4xl bg-white rounded-[2rem] shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-white/20"
            >
              <div className="p-6 md:p-8 border-b border-slate-100 flex justify-between items-start bg-gradient-to-b from-pink-50/50 to-white">
                <div>
                  <span className="inline-block px-3 py-1 bg-pink-100 text-pink-700 text-xs font-bold rounded-full mb-3">
                    {selectedPrompt.category}
                  </span>
                  <h3 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight">{selectedPrompt.title}</h3>
                </div>
                <button
                  onClick={() => setSelectedPrompt(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors shrink-0"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>

              <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-slate-50/50">
                <p className="text-slate-600 mb-8 text-lg leading-relaxed">{selectedPrompt.description}</p>
                <div className="bg-[#0f172a] rounded-2xl p-6 md:p-8 text-slate-300 font-mono text-sm leading-relaxed whitespace-pre-wrap shadow-inner overflow-x-auto selection:bg-pink-500/30">
                  {personalizeText(selectedPrompt.promptText)}
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 bg-white flex flex-wrap gap-3">
                <button
                  onClick={() => handleCopy(selectedPrompt.id, personalizeText(selectedPrompt.promptText))}
                  className="flex-1 min-w-[200px] flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white rounded-xl font-bold text-base shadow-lg shadow-pink-500/30 transition-all"
                >
                  {copiedId === selectedPrompt.id ? (
                    <>
                      <CheckCircle2 size={20} className="text-white" /> Copied to Clipboard!
                    </>
                  ) : (
                    <>
                      <Copy size={20} /> Copy Full Prompt
                    </>
                  )}
                </button>
                <a
                  href={`https://chatgpt.com/?q=${encodeURIComponent(personalizeText(selectedPrompt.promptText))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-sm flex items-center gap-1.5"
                >
                  Open in ChatGPT <ExternalLink size={15} />
                </a>
                <a
                  href={`https://claude.ai/new?q=${encodeURIComponent(personalizeText(selectedPrompt.promptText))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-4 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-sm flex items-center gap-1.5"
                >
                  Open in Claude <ExternalLink size={15} />
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} onSuccess={() => setShowAuthModal(false)} />
    </div>
  );
}
