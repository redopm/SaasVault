import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Loader2,
  CheckCircle2,
  Lock,
  ArrowRight,
  Layout,
  Briefcase,
  CheckSquare,
  Database,
  MonitorSmartphone,
  ShoppingBag,
  Store,
  Cpu,
  BookOpen,
  Activity,
  Bitcoin,
  Smartphone,
  FileCode2,
  Maximize2,
  X,
  Layers,
  TrendingUp,
  Mail,
  Clock,
  Play,
  Crown,
  Bot,
  Workflow,
  ShieldCheck,
  Download,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import SEOHead from '../../components/seo/SEOHead';
import { auth } from '../../firebase';
import { processMarketPayment } from '../../utils/marketPayment';
import { API_URL } from '../../utils/api';
import { type CurrencyCode, formatPrice, getSavedCurrency, saveCurrency } from '../../utils/currency';
import { trackEvent } from '../../utils/analytics';
import toast from 'react-hot-toast';

interface Product {
  id: string;
  name: string;
  description: string;
  price_inr: number;
  category?: string;
  hours_saved?: string;
  demo_url?: string;
  is_bundle?: boolean;
  features: string[];
  tech_stack?: string[];
  file_size_label?: string;
  zip_contents?: string[];
  preview_image?: string;
  isComingSoon: boolean;
}

const getIcon = (id: string) => {
  switch (id) {
    case 'ecommerce_ui_kit':
      return <Store size={42} className="text-orange-400" />;
    case 'saas_dashboard_ui_kit':
      return <Layout size={42} className="text-purple-400" />;
    case 'agency_onboarding_kit':
      return <Briefcase size={42} className="text-amber-400" />;
    case 'fullstack_saas_boilerplate':
      return <Layers size={42} className="text-teal-400" />;
    case 'saas_financial_model_kit':
      return <TrendingUp size={42} className="text-emerald-400" />;
    case 'saas_email_automation_kit':
      return <Mail size={42} className="text-indigo-400" />;
    case 'ai_rag_saas_boilerplate':
      return <Bot size={42} className="text-violet-400" />;
    case 'n8n_ai_automation_pack':
      return <Workflow size={42} className="text-rose-400" />;
    case 'vibe_coding_rules_pack':
      return <ShieldCheck size={42} className="text-cyan-400" />;
    case 'all_access_mega_bundle':
      return <Crown size={42} className="text-amber-400" />;
    case 'ux_audit_checklist':
      return <CheckSquare size={42} className="text-green-400" />;
    case 'ai_prompt_vault':
      return <Database size={42} className="text-indigo-400" />;
    case 'landing_kit_saas':
      return <MonitorSmartphone size={42} className="text-teal-400" />;
    case 'landing_kit_ai':
      return <Cpu size={42} className="text-purple-400" />;
    case 'landing_kit_agency':
      return <Briefcase size={42} className="text-amber-400" />;
    case 'landing_kit_ecommerce':
      return <Store size={42} className="text-orange-400" />;
    case 'landing_kit_edtech':
      return <BookOpen size={42} className="text-blue-400" />;
    case 'landing_kit_mobile':
      return <Smartphone size={42} className="text-rose-400" />;
    case 'landing_kit_health':
      return <Activity size={42} className="text-emerald-400" />;
    case 'landing_kit_fintech':
      return <Bitcoin size={42} className="text-yellow-400" />;
    default:
      return <ShoppingBag size={42} className="text-teal-400" />;
  }
};

const TrustSeals = () => (
  <div className="mt-5 space-y-4">
    <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 shrink-0" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 2L4 6v6c0 5.25 3.5 10.15 8 11.35C16.5 22.15 20 17.25 20 12V6l-8-4z" fill="#10b981" opacity="0.2" />
        <path d="M12 2L4 6v6c0 5.25 3.5 10.15 8 11.35C16.5 22.15 20 17.25 20 12V6l-8-4z" stroke="#10b981" strokeWidth="1.5" fill="none" />
        <path d="M9 12l2 2 4-4" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div>
        <p className="text-sm font-black text-emerald-400 leading-tight">100% Secure Global Checkout</p>
        <p className="text-[11px] text-slate-400">UPI · Apple Pay · International Cards · Razorpay SSL</p>
      </div>
    </div>

    <div className="grid grid-cols-3 gap-2">
      {[
        { label: 'Instant ZIP Download', color: 'text-blue-400' },
        { label: '14-Day Money-Back', color: 'text-amber-400' },
        { label: 'Full Source Code', color: 'text-emerald-400' },
      ].map((badge, i) => (
        <div
          key={i}
          className="flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-xl p-3 text-center"
        >
          <span className={`text-[10px] font-bold ${badge.color} leading-tight`}>{badge.label}</span>
        </div>
      ))}
    </div>
  </div>
);

export default function ProductDetail() {
  const { productId: id } = useParams<{ productId: string }>();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [alreadyPurchased, setAlreadyPurchased] = useState(false);
  const [accessLink, setAccessLink] = useState('');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(() => getSavedCurrency());

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
    saveCurrency(next);
  };

  const fetchProductDetails = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/saas-market/products`);
      const data = await res.json();
      if (data.success && id && data.products[id]) {
        setProduct(data.products[id]);
      } else {
        toast.error('Product not found');
        navigate('/market');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error connecting to server');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  const checkPurchaseHistory = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`${API_URL}/api/saas-market/my-purchases`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        const directPurchase = data.purchases.find((p: any) => p.product_id === id);
        const bundlePurchase = data.purchases.find((p: any) => p.product_id === 'all_access_mega_bundle');
        const purchase = directPurchase || bundlePurchase;
        if (purchase) {
          setAlreadyPurchased(true);
          setAccessLink(
            bundlePurchase && id !== 'all_access_mega_bundle'
              ? 'FIREBASE_STORAGE'
              : purchase.access_link
          );
        }
      }
    } catch (error) {
      console.error('Failed to check purchase history', error);
    }
  }, [id]);

  useEffect(() => {
    fetchProductDetails();
    if (auth.currentUser) {
      checkPurchaseHistory();
    }
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) checkPurchaseHistory();
      else {
        setAlreadyPurchased(false);
        setAccessLink('');
      }
    });
    return () => unsubscribe();
  }, [id, fetchProductDetails, checkPurchaseHistory]);

  const handleBuyNow = async () => {
    if (!product || product.isComingSoon || alreadyPurchased) return;
    trackEvent('click_buy_now', {
      item_id: product.id,
      item_name: product.name,
      value: product.price_inr,
      currency: 'INR',
      source: 'product_detail',
    });
    if (!auth.currentUser) {
      toast.error('Please login to purchase');
      setIsAuthModalOpen(true);
      return;
    }

    trackEvent('begin_checkout', {
      value: product.price_inr,
      currency: 'INR',
      item_id: product.id,
    });
    setIsProcessing(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const result = await processMarketPayment(product.id, token);

      if (result.success && result.link) {
        trackEvent('purchase', {
          value: product.price_inr,
          currency: 'INR',
          item_id: product.id,
        });
        navigate('/purchase-success', {
          state: { link: result.link, productName: product.name, productId: product.id },
        });
      } else if (result.error === 'You have already purchased this product') {
        toast.success('You already own this product!');
        checkPurchaseHistory();
      } else {
        toast.error(result.error || 'Payment failed or cancelled');
      }
    } catch (error) {
      console.error(error);
      toast.error('An unexpected error occurred');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = async () => {
    if (accessLink === 'FIREBASE_STORAGE') {
      setIsProcessing(true);
      try {
        const token = await auth.currentUser?.getIdToken();
        const res = await fetch(`${API_URL}/api/saas-market/download/${product?.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (data.success && data.url) {
          window.open(data.url, '_blank');
        } else {
          toast.error(data.error || 'Failed to generate download link');
        }
      } catch {
        toast.error('Download failed');
      } finally {
        setIsProcessing(false);
      }
    } else {
      window.open(accessLink, '_blank');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex justify-center items-center">
        <Loader2 className="animate-spin text-teal-400" size={48} />
      </div>
    );
  }

  if (!product) return null;

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans selection:bg-teal-500/30 pb-20">
      <SEOHead
        title={`${product.name} | SaaS Vault Store`}
        description={product.description}
        path={`/product/${product.id}`}
        ogImage={product.preview_image || '/og-image.png'}
        type="product"
        keywords={`${product.name}, ${(product.tech_stack || []).join(', ')}, SaaS Template, UI Kit`}
        jsonLd={[
          {
            '@context': 'https://schema.org/',
            '@type': 'Product',
            name: product.name,
            description: product.description,
            image: `https://tools.ikkish.in${product.preview_image || '/og-image.png'}`,
            offers: {
              '@type': 'Offer',
              url: `https://tools.ikkish.in/product/${product.id}`,
              priceCurrency: 'INR',
              price: product.price_inr,
              availability: product.isComingSoon ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://tools.ikkish.in/' },
              { '@type': 'ListItem', position: 2, name: 'Store', item: 'https://tools.ikkish.in/market' },
              { '@type': 'ListItem', position: 3, name: product.name, item: `https://tools.ikkish.in/product/${product.id}` },
            ],
          },
        ]}
      />

      <VaultNavbar />
      <div className="fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-slate-950"></div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 pt-32">
        <button
          onClick={() => navigate('/market')}
          className="text-slate-400 hover:text-white font-bold text-sm mb-8 flex items-center gap-2 transition-colors"
        >
          &larr; Back to Store
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Preview + Features + ZIP Manifest */}
          <div className="lg:col-span-8 space-y-8">
            <div className="bg-white/5 border border-white/10 rounded-[2rem] p-8 md:p-10 backdrop-blur-xl">
              <div className="flex flex-col md:flex-row gap-6 items-start mb-8">
                <div className="w-20 h-20 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shadow-inner shrink-0">
                  {getIcon(product.id)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="text-xs font-bold tracking-widest text-teal-400 uppercase bg-teal-500/10 px-3 py-1 rounded-full border border-teal-500/20">
                      {product.file_size_label || 'Digital Product'}
                    </span>
                    {product.hours_saved && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/25">
                        <Clock size={12} /> {product.hours_saved}
                      </span>
                    )}
                    {product.demo_url && (
                      <Link
                        to={product.demo_url}
                        className="inline-flex items-center gap-1 text-xs font-black text-slate-950 bg-teal-400 hover:bg-teal-300 px-3 py-1 rounded-full transition-colors"
                      >
                        <Play size={11} /> Launch Live Interactive Demo
                      </Link>
                    )}
                    {(product.tech_stack || []).map((t, i) => (
                      <span
                        key={i}
                        className="text-xs font-bold text-slate-300 bg-white/5 px-3 py-1 rounded-full border border-white/10"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                  <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3">{product.name}</h1>
                  <p className="text-lg text-slate-300 leading-relaxed">{product.description}</p>
                </div>
              </div>

              {/* Real Preview Screenshot */}
              {product.preview_image && !product.isComingSoon && (
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Live Rendered Preview
                    </span>
                    <button
                      onClick={() => setLightboxOpen(true)}
                      className="text-xs font-bold text-teal-400 hover:text-teal-300 flex items-center gap-1"
                    >
                      <Maximize2 size={14} /> Enlarge Screenshot
                    </button>
                  </div>
                  <button
                    onClick={() => setLightboxOpen(true)}
                    className="w-full rounded-2xl overflow-hidden border border-white/15 bg-slate-900 shadow-2xl group relative block"
                  >
                    <img
                      src={product.preview_image}
                      alt={`${product.name} screenshot`}
                      className="w-full aspect-[16/9] object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                </div>
              )}

              <hr className="border-white/10 my-8" />

              <h3 className="text-2xl font-bold mb-5">What's Included</h3>
              <ul className="space-y-3 mb-8">
                {product.features?.map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <CheckCircle2 className="text-teal-400 shrink-0 mt-1" size={20} />
                    <span className="text-slate-300 text-base leading-relaxed">{feature}</span>
                  </li>
                ))}
              </ul>

              {product.zip_contents && product.zip_contents.length > 0 && (
                <div className="bg-slate-950/70 border border-white/10 rounded-2xl p-6">
                  <h4 className="text-sm font-black uppercase tracking-wider text-slate-300 mb-4 flex items-center gap-2">
                    <FileCode2 size={16} className="text-teal-400" />
                    Verified Archive Manifest ({product.file_size_label})
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {product.zip_contents.map((file, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 bg-slate-900 border border-white/5 rounded-lg font-mono text-xs text-slate-300 truncate"
                        title={file}
                      >
                        {file}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Checkout Card */}
          <div className="lg:col-span-4">
            <div className="sticky top-28 bg-white/5 border border-white/20 rounded-[2rem] p-8 backdrop-blur-2xl shadow-2xl">
              <div className="mb-8">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-slate-400 font-bold uppercase tracking-widest text-xs">Total Price</span>
                  <div className="inline-flex bg-white/5 border border-white/10 rounded-full p-0.5">
                    {(['INR', 'USD'] as CurrencyCode[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleCurrencyChange(code)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black transition-all ${
                          currency === code ? 'bg-white text-slate-950' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-5xl font-black text-white tracking-tighter">{formatPrice(product.price_inr, currency)}</div>
                <p className="text-sm text-slate-400 mt-2">
                  {currency === 'USD'
                    ? `Apple Pay, International Cards & UPI accepted · Billed via Razorpay (₹${product.price_inr}) · Lifetime access.`
                    : 'UPI, Cards & NetBanking · One-time payment · Lifetime commercial use.'}
                </p>
              </div>

              {!product.isComingSoon && (
                <div className="mb-6 p-4 rounded-2xl bg-teal-500/10 border border-teal-500/20">
                  <p className="text-xs font-black uppercase tracking-wider text-teal-300 mb-1">
                    Why Founders Buy This Kit
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {product.hours_saved ? `${product.hours_saved} — ` : ''}multi-file production source, verified manifest, and ready-to-deploy structure you won&apos;t waste weekends wiring from raw AI prompts.
                  </p>
                </div>
              )}

              {alreadyPurchased ? (
                <div className="space-y-4">
                  <div className="bg-emerald-500/20 border border-emerald-500/30 rounded-xl p-4 text-center">
                    <p className="text-emerald-400 font-bold text-sm mb-1">✓ Already Purchased</p>
                    <p className="text-xs text-slate-300">You have full access to this product.</p>
                  </div>
                  {product.is_bundle ? (
                    <Link
                      to="/market"
                      className="w-full flex items-center justify-center gap-2 py-4 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-all border border-white/20"
                    >
                      Explore All 18 Unlocked Kits <ArrowRight size={18} />
                    </Link>
                  ) : (
                    <button
                      onClick={handleDownload}
                      disabled={isProcessing}
                      className="w-full flex items-center justify-center gap-2 py-4 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl transition-all border border-white/20 disabled:opacity-50"
                    >
                      {isProcessing ? <Loader2 className="animate-spin" size={18} /> : null}
                      Download Product <ArrowRight size={18} />
                    </button>
                  )}
                </div>
              ) : product.isComingSoon ? (
                <button
                  disabled
                  className="w-full flex items-center justify-center gap-2 py-4 bg-slate-800 text-slate-400 font-bold rounded-xl border border-slate-700 cursor-not-allowed"
                >
                  <Lock size={18} />
                  Coming Soon
                </button>
              ) : (
                <button
                  onClick={handleBuyNow}
                  disabled={isProcessing}
                  className="w-full flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white font-black text-lg rounded-xl transition-all shadow-[0_0_30px_rgba(20,184,166,0.3)] hover:shadow-[0_0_50px_rgba(20,184,166,0.5)] disabled:opacity-70"
                >
                  {isProcessing ? <Loader2 className="animate-spin" size={24} /> : <ShoppingCart size={24} />}
                  {isProcessing ? 'Processing...' : 'Buy Now'}
                </button>
              )}

              <TrustSeals />

              <a
                href="/samples/SaasVault_Free_Starter_Sample.zip"
                download="SaasVault_Free_Starter_Sample.zip"
                onClick={() =>
                  trackEvent('download_free_sample', {
                    file: 'SaasVault_Free_Starter_Sample.zip',
                    source: `product_${product.id}`,
                  })
                }
                className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 hover:text-white transition-all"
              >
                <Download size={14} className="text-teal-400" />
                Inspect Quality First: Free Sample .ZIP
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Screenshot Lightbox */}
      {lightboxOpen && product.preview_image && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white"
          >
            <X size={24} />
          </button>
          <img
            src={product.preview_image}
            alt={product.name}
            className="max-w-5xl w-full max-h-[85vh] object-contain rounded-2xl border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          setIsAuthModalOpen(false);
          checkPurchaseHistory();
        }}
      />
    </div>
  );
}
