import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Loader2,
  Layout,
  Briefcase,
  CheckSquare,
  MonitorSmartphone,
  Store,
  Star,
  Zap,
  ArrowRight,
  Cpu,
  BookOpen,
  Activity,
  Bitcoin,
  Smartphone,
  Layers,
  TrendingUp,
  Mail,
  Clock,
} from 'lucide-react';
import VaultNavbar from '../../components/vault/VaultNavbar';
import SEOHead from '../../components/seo/SEOHead';
import { API_URL } from '../../utils/api';
import toast from 'react-hot-toast';

interface Product {
  id: string;
  name: string;
  description: string;
  price_inr: number;
  category?: string;
  hours_saved?: string;
  features: string[];
  tech_stack?: string[];
  file_size_label?: string;
  preview_image?: string;
  isComingSoon: boolean;
}

const PRODUCT_CONFIG: Record<
  string,
  { icon: React.ReactNode; accent: string; glow: string; badge: string; featured?: boolean }
> = {
  ecommerce_ui_kit: {
    icon: <Store size={28} strokeWidth={2.5} className="text-orange-400" />,
    accent:
      'from-orange-500/25 via-rose-500/15 to-transparent border-orange-500/30 hover:border-orange-500/60 hover:shadow-[0_0_50px_rgba(249,115,22,0.2)]',
    glow: 'bg-orange-500/15',
    badge: 'text-orange-300 bg-orange-500/20 border border-orange-500/40',
    featured: true,
  },
  saas_dashboard_ui_kit: {
    icon: <Layout size={28} strokeWidth={2.5} className="text-purple-400" />,
    accent:
      'from-purple-500/20 via-indigo-500/10 to-transparent border-purple-500/30 hover:border-purple-500/60 hover:shadow-[0_0_50px_rgba(168,85,247,0.2)]',
    glow: 'bg-purple-500/15',
    badge: 'text-purple-300 bg-purple-500/20 border border-purple-500/40',
  },
  agency_onboarding_kit: {
    icon: <Briefcase size={28} strokeWidth={2.5} className="text-amber-400" />,
    accent:
      'from-amber-500/20 via-orange-500/10 to-transparent border-amber-500/30 hover:border-amber-500/60 hover:shadow-[0_0_50px_rgba(245,158,11,0.2)]',
    glow: 'bg-amber-500/15',
    badge: 'text-amber-300 bg-amber-500/20 border border-amber-500/40',
  },
  fullstack_saas_boilerplate: {
    icon: <Layers size={28} strokeWidth={2.5} className="text-teal-400" />,
    accent:
      'from-teal-500/25 via-cyan-500/15 to-transparent border-teal-500/40 hover:border-teal-400/70 hover:shadow-[0_0_50px_rgba(20,184,166,0.25)]',
    glow: 'bg-teal-500/15',
    badge: 'text-teal-200 bg-teal-500/25 border border-teal-400/50',
    featured: true,
  },
  saas_financial_model_kit: {
    icon: <TrendingUp size={28} strokeWidth={2.5} className="text-emerald-400" />,
    accent:
      'from-emerald-500/25 via-teal-500/10 to-transparent border-emerald-500/35 hover:border-emerald-400/65 hover:shadow-[0_0_50px_rgba(16,185,129,0.22)]',
    glow: 'bg-emerald-500/15',
    badge: 'text-emerald-200 bg-emerald-500/25 border border-emerald-400/50',
    featured: true,
  },
  saas_email_automation_kit: {
    icon: <Mail size={28} strokeWidth={2.5} className="text-indigo-400" />,
    accent:
      'from-indigo-500/20 via-blue-500/10 to-transparent border-indigo-500/30 hover:border-indigo-400/60 hover:shadow-[0_0_50px_rgba(99,102,241,0.2)]',
    glow: 'bg-indigo-500/15',
    badge: 'text-indigo-300 bg-indigo-500/20 border border-indigo-400/40',
  },
  ux_audit_checklist: {
    icon: <CheckSquare size={28} strokeWidth={2.5} className="text-emerald-400" />,
    accent: 'from-emerald-500/10 to-transparent border-white/10',
    glow: 'bg-emerald-500/10',
    badge: 'text-emerald-300 bg-emerald-500/20',
  },
  landing_kit_saas: {
    icon: <MonitorSmartphone size={28} strokeWidth={2.5} className="text-teal-400" />,
    accent: 'from-teal-500/10 to-transparent border-white/10',
    glow: 'bg-teal-500/10',
    badge: 'text-teal-300 bg-teal-500/20',
  },
  landing_kit_ai: {
    icon: <Cpu size={28} strokeWidth={2.5} className="text-purple-400" />,
    accent: 'from-purple-500/10 to-transparent border-white/10',
    glow: 'bg-purple-500/10',
    badge: 'text-purple-300 bg-purple-500/20',
  },
  landing_kit_agency: {
    icon: <Briefcase size={28} strokeWidth={2.5} className="text-amber-400" />,
    accent: 'from-amber-500/10 to-transparent border-white/10',
    glow: 'bg-amber-500/10',
    badge: 'text-amber-300 bg-amber-500/20',
  },
  landing_kit_ecommerce: {
    icon: <Store size={28} strokeWidth={2.5} className="text-orange-400" />,
    accent: 'from-orange-500/10 to-transparent border-white/10',
    glow: 'bg-orange-500/10',
    badge: 'text-orange-300 bg-orange-500/20',
  },
  landing_kit_edtech: {
    icon: <BookOpen size={28} strokeWidth={2.5} className="text-blue-400" />,
    accent: 'from-blue-500/10 to-transparent border-white/10',
    glow: 'bg-blue-500/10',
    badge: 'text-blue-300 bg-blue-500/20',
  },
  landing_kit_mobile: {
    icon: <Smartphone size={28} strokeWidth={2.5} className="text-rose-400" />,
    accent: 'from-rose-500/10 to-transparent border-white/10',
    glow: 'bg-rose-500/10',
    badge: 'text-rose-300 bg-rose-500/20',
  },
  landing_kit_health: {
    icon: <Activity size={28} strokeWidth={2.5} className="text-emerald-400" />,
    accent: 'from-emerald-500/10 to-transparent border-white/10',
    glow: 'bg-emerald-500/10',
    badge: 'text-emerald-300 bg-emerald-500/20',
  },
  landing_kit_fintech: {
    icon: <Bitcoin size={28} strokeWidth={2.5} className="text-yellow-400" />,
    accent: 'from-yellow-500/10 to-transparent border-white/10',
    glow: 'bg-yellow-500/10',
    badge: 'text-yellow-300 bg-yellow-500/20',
  },
};

const getConfig = (id: string) =>
  PRODUCT_CONFIG[id] ?? {
    icon: <ShoppingBag size={28} strokeWidth={2.5} className="text-teal-400" />,
    accent: 'from-teal-500/10 to-transparent border-white/10',
    glow: 'bg-teal-500/10',
    badge: 'text-teal-300 bg-teal-500/20',
    featured: false,
  };

const CATEGORY_TABS = [
  { id: 'all', label: 'All Kits' },
  { id: 'boilerplates_ui', label: 'Boilerplates & UI' },
  { id: 'finance_email', label: 'Finance & Email' },
  { id: 'agency_ops', label: 'Agency & Ops' },
  { id: 'landing_kits', label: 'Landing Kits' },
];

export default function MarketHome() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${API_URL}/api/saas-market/products`);
      const data = await res.json();
      if (data.success) {
        const prods: Product[] = Object.entries(data.products).map(([id, p]: [string, any]) => ({ id, ...p }));
        prods.sort((a, b) => {
          if (!a.isComingSoon && b.isComingSoon) return -1;
          if (a.isComingSoon && !b.isComingSoon) return 1;
          return 0;
        });
        setProducts(prods);
      } else {
        toast.error('Failed to load store products');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  const liveCount = products.filter((p) => !p.isComingSoon).length;
  const filteredProducts =
    selectedCategory === 'all'
      ? products
      : products.filter((p) => p.category === selectedCategory);

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans selection:bg-teal-500/30 pb-24">
      <SEOHead
        title="SaaS Vault Store | Production React UI Kits, Landing Pages & CRO Checklists"
        description="Browse production-ready Tailwind CSS dashboard UI kits, deployable SaaS landing pages, and UX conversion checklists built for global indie hackers and SaaS founders."
        path="/market"
        keywords="SaaS UI Kit, Tailwind CSS Dashboard Template, React E-commerce Dashboard, Micro-SaaS Landing Page Kit, UX Audit Checklist, Startup Templates"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'SaaS Vault Store',
          url: 'https://tools.ikkish.in/market',
          description: 'Curated marketplace of React/Tailwind UI kits and HTML5 landing page templates for SaaS founders.',
        }}
      />
      <VaultNavbar />

      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950" />
        <div
          className="absolute top-0 left-1/4 w-[600px] h-[400px] rounded-full opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse, rgba(249,115,22,0.15), transparent 60%)' }}
        />
        <div
          className="absolute top-0 right-1/4 w-[600px] h-[400px] rounded-full opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse, rgba(139,92,246,0.12), transparent 60%)' }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-28 md:pt-36">
        <div className="text-center mb-16">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 bg-white/5 border border-white/10 px-4 py-2 rounded-full mb-6 text-sm font-bold text-slate-300 backdrop-blur-sm"
          >
            <Zap size={14} className="text-amber-400 fill-amber-400" />
            <span>
              {liveCount} Production Kit{liveCount !== 1 ? 's' : ''} Ready for Instant Download
            </span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tight mb-5 leading-none"
          >
            SaaS Vault <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">Store</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-8"
          >
            Inspect live previews, source file manifests, and ship your SaaS in hours instead of weeks.
          </motion.p>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                  selectedCategory === tab.id
                    ? 'bg-gradient-to-r from-teal-500 to-emerald-500 text-slate-950 border-teal-400 shadow-lg shadow-teal-500/20'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Loader2 className="animate-spin text-teal-400" size={44} />
            <p className="text-slate-500 font-medium">Loading products...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((product, i) => {
              const cfg = getConfig(product.id);
              return (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="relative group"
                >
                  {cfg.featured && !product.isComingSoon && (
                    <div className="absolute -top-3 left-6 z-20 flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-rose-500 text-white text-[11px] font-black uppercase tracking-widest px-3.5 py-1.5 rounded-full shadow-lg shadow-orange-500/30">
                      <Star size={10} className="fill-white" /> New Launch
                    </div>
                  )}

                  <Link to={`/product/${product.id}`} className="block h-full">
                    <div
                      className={`relative h-full bg-gradient-to-b ${cfg.accent} border rounded-3xl overflow-hidden backdrop-blur-sm transition-all duration-300 flex flex-col ${
                        product.isComingSoon ? 'opacity-60 cursor-not-allowed' : ''
                      }`}
                    >
                      {/* Real Product Preview Screenshot */}
                      {product.preview_image && !product.isComingSoon ? (
                        <div className="relative aspect-[16/9] w-full bg-slate-900 overflow-hidden border-b border-white/10">
                          <img
                            src={product.preview_image}
                            alt={`${product.name} preview`}
                            loading="lazy"
                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
                          <span className={`absolute bottom-3 right-3 px-3 py-1 text-xs font-black rounded-full backdrop-blur-md ${cfg.badge}`}>
                            ₹{product.price_inr}
                          </span>
                        </div>
                      ) : (
                        <div className="p-7 pb-0">
                          <div className={`w-14 h-14 rounded-2xl ${cfg.glow} border border-white/10 flex items-center justify-center mb-4`}>
                            {cfg.icon}
                          </div>
                        </div>
                      )}

                      <div className="p-7 flex flex-col flex-1">
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-[10px] font-black tracking-[0.15em] text-slate-400 uppercase">
                            {product.file_size_label || 'Digital Product'}
                          </span>
                          {product.hours_saved && !product.isComingSoon && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-bold text-teal-300 bg-teal-500/10 border border-teal-500/20 rounded-full">
                              <Clock size={10} /> {product.hours_saved}
                            </span>
                          )}
                          {product.isComingSoon && (
                            <span className="px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-300 bg-amber-500/20 border border-amber-500/30 rounded-full">
                              Coming Soon
                            </span>
                          )}
                        </div>

                        <h3 className="text-xl font-black mb-2 tracking-tight leading-tight group-hover:text-white transition-colors">
                          {product.name}
                        </h3>

                        <p className="text-slate-400 text-sm leading-relaxed mb-5 flex-grow">{product.description}</p>

                        {product.tech_stack && product.tech_stack.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-5">
                            {product.tech_stack.map((tag, ti) => (
                              <span
                                key={ti}
                                className="text-[10px] font-bold text-slate-300 bg-white/5 border border-white/10 px-2.5 py-1 rounded-full"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                          <span
                            className={`inline-flex items-center gap-2 text-sm font-black transition-colors ${
                              product.isComingSoon ? 'text-slate-600' : 'text-slate-300 group-hover:text-white'
                            }`}
                          >
                            {product.isComingSoon ? 'In Development' : 'Inspect Preview & Files'}
                            <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                          </span>
                          {!product.isComingSoon && (
                            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
                              Live ●
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
