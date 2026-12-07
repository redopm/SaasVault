import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Info, Loader2, X, Send, Tag, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { loginWithGoogle } from '../../firebase';
import { useAuth } from '../../context/useAuth';
import { processPayment } from '../../utils/payment';
import { API_URL } from '../../utils/api';
import { type CurrencyCode, formatPrice, getSavedCurrency, saveCurrency } from '../../utils/currency';
import { trackEvent } from '../../utils/analytics';

type Plan = {
  name: string;
  monthlyPrice: number | string;
  yearlyPrice: number | string;
  creditsPerMonth: number;
  description: string;
  features: string[];
  popular?: boolean;
  comingSoon?: boolean;
  isOneTime?: boolean;
  disclaimer?: string;
};

export default function PricingSection() {
  const { user, refreshProfile } = useAuth();
  const [isYearly, setIsYearly] = useState(false);
  const [audience, setAudience] = useState<'individual' | 'team'>('individual');
  const [currency, setCurrency] = useState<CurrencyCode>(() => getSavedCurrency());
  const [processingPlan, setProcessingPlan] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
    saveCurrency(next);
  };
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountRate: number;
    label: string;
  } | null>(null);

  // Contact Sales Modal State
  const [salesOpen, setSalesOpen] = useState(false);
  const [salesForm, setSalesForm] = useState({ name: '', email: '', company: '', team_size: '5-20', message: '' });
  const [salesSubmitting, setSalesSubmitting] = useState(false);

  const handleBuy = async (plan: Plan) => {
    if (plan.monthlyPrice === 'Custom') {
      setSalesOpen(true);
      return;
    }

    let currentUser = user;
    if (!currentUser) {
      try {
        currentUser = await loginWithGoogle();
      } catch {
        toast.error('Please login to continue purchase.');
        return;
      }
    }

    if (!currentUser) return;

    setProcessingPlan(plan.name);

    const chargeAmount = plan.isOneTime
      ? Number(plan.monthlyPrice)
      : isYearly
      ? Number(plan.yearlyPrice) * 12
      : Number(plan.monthlyPrice);
    const totalCredits =
      plan.isOneTime || !isYearly ? plan.creditsPerMonth : plan.creditsPerMonth * 12;

    trackEvent('click_buy_now', {
      item_id: plan.name,
      value: chargeAmount,
      currency: 'INR',
      source: 'pricing_section',
    });
    trackEvent('begin_checkout', {
      value: chargeAmount,
      currency: 'INR',
      item_id: plan.name,
    });

    try {
      const token = await currentUser.getIdToken();
      const success = await processPayment(
        chargeAmount,
        token,
        totalCredits,
        {
          name: currentUser.displayName,
          email: currentUser.email,
        },
        appliedCoupon?.code
      );
      if (success) {
        trackEvent('purchase', {
          value: chargeAmount,
          currency: 'INR',
          item_id: plan.name,
        });
        await refreshProfile();
        setPaymentSuccess(true);
        toast.success(`Added ${totalCredits.toLocaleString()} Vault Credits!`);
        setTimeout(() => setPaymentSuccess(false), 5000);
      }
    } catch (e) {
      console.error('Failed to process payment', e);
      toast.error('Payment could not be completed.');
    } finally {
      setProcessingPlan(null);
    }
  };

  const handleSalesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalesSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/contact-sales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(salesForm),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || 'Inquiry submitted!');
        setSalesOpen(false);
        setSalesForm({ name: '', email: '', company: '', team_size: '5-20', message: '' });
      } else {
        toast.error(data.error || 'Please fill in all required fields.');
      }
    } catch {
      toast.error('Network error while submitting inquiry.');
    } finally {
      setSalesSubmitting(false);
    }
  };

  const individualPlans: Plan[] = [
    {
      name: 'Weekend Pass',
      monthlyPrice: 249,
      yearlyPrice: 249,
      creditsPerMonth: 250,
      isOneTime: true,
      description: 'No subscription — instant top-up for one launch or deck.',
      features: [
        '250 AI Vault Credits (One-Time)',
        'Generate Pitch Decks, Portfolios & Diagrams',
        'Zero Recurring Billing',
        'Standard Support',
      ],
      popular: false,
    },
    {
      name: 'Pro',
      monthlyPrice: 699,
      yearlyPrice: 549,
      creditsPerMonth: 1500,
      description: 'Best for founders needing full AI + Prompt Vault power.',
      features: [
        '1,500 AI Vault Credits / month',
        'Unlocks AI Prompt Vault (126+ Prompts)',
        'Advanced Export (PPTX, PDF, ZIP)',
        'Early Access to New Tools',
        'Remove all Watermarks',
        'Priority Support',
      ],
      popular: true,
    },
    {
      name: 'Creator / Agency',
      monthlyPrice: 2499,
      yearlyPrice: 1999,
      creditsPerMonth: 10000,
      description: 'High-volume AI power & full client commercial rights.',
      features: [
        '10,000 AI Vault Credits / month',
        'Unlocks AI Prompt Vault & All AI Tools',
        'Commercial Client License *',
        'Custom Portfolio & Whitepaper Exports',
        'Remove all Watermarks',
      ],
      popular: false,
      disclaimer:
        '* Commercial License allows use in client projects. Resale as standalone template prohibited. Subject to License Terms.',
    },
  ];

  const teamPlans: Plan[] = [
    {
      name: 'Startup',
      monthlyPrice: 1999,
      yearlyPrice: 1599,
      creditsPerMonth: 6000,
      description: 'For small teams moving fast.',
      features: ['Up to 3 Team Members', 'Shared AI Workspace', 'Team Collaboration', 'Priority Support'],
      comingSoon: true,
    },
    {
      name: 'Agency',
      monthlyPrice: 7999,
      yearlyPrice: 6399,
      creditsPerMonth: 25000,
      description: 'For high-volume client work.',
      features: ['Up to 10 Team Members', 'White-label Exports', 'Dedicated Account Manager', 'Custom Branding'],
      comingSoon: true,
    },
    {
      name: 'Enterprise',
      monthlyPrice: 'Custom',
      yearlyPrice: 'Custom',
      creditsPerMonth: 0,
      description: 'For large organizations.',
      features: ['Unlimited Seats', 'API Access to Vault Models', 'SSO Authentication', 'SLA Guarantee'],
      comingSoon: false,
    },
  ];

  const currentPlans = audience === 'individual' ? individualPlans : teamPlans;

  return (
    <div className="relative z-10 max-w-7xl mx-auto px-4 py-32 border-t border-white/10" id="pricing">
      {paymentSuccess && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 bg-gradient-to-r from-teal-500 to-emerald-500 text-white px-8 py-4 rounded-2xl shadow-[0_20px_50px_rgba(20,184,166,0.3)] z-50 flex items-center gap-3 font-bold">
          <Check size={24} className="bg-white/20 rounded-full p-1" />
          Payment Successful! Your credits have been added.
        </div>
      )}

      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight mb-6 drop-shadow-xl">
          One Vault.{' '}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-blue-500">
            Infinite Possibilities.
          </span>
        </h2>
        <p className="text-xl text-slate-300 max-w-2xl mx-auto font-medium">
          Choose a plan that scales with you. Upgrade anytime.
        </p>
      </div>

      {/* Toggles */}
      <div className="flex flex-col items-center gap-8 mb-16">
        <div className="flex bg-white/5 backdrop-blur-xl p-1 rounded-full border border-white/10">
          <button
            onClick={() => setAudience('individual')}
            className={`px-8 py-3 rounded-full text-sm font-bold transition-all ${
              audience === 'individual'
                ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white shadow-lg'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Individual
          </button>
          <button
            onClick={() => setAudience('team')}
            className={`px-8 py-3 rounded-full text-sm font-bold transition-all ${
              audience === 'team'
                ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white shadow-lg'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Team
          </button>
        </div>

        <div className="flex items-center gap-4">
          <span className={`text-sm font-bold ${!isYearly ? 'text-white' : 'text-slate-400'}`}>Monthly</span>
          <button
            onClick={() => setIsYearly(!isYearly)}
            className="w-14 h-7 bg-white/10 rounded-full p-1 relative transition-colors hover:bg-white/20 border border-white/20"
            aria-label="Toggle annual billing"
          >
            <motion.div
              className="w-5 h-5 bg-teal-400 rounded-full shadow-md"
              layout
              animate={{ x: isYearly ? 28 : 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            />
          </button>
          <span className={`text-sm font-bold flex items-center gap-2 ${isYearly ? 'text-white' : 'text-slate-400'}`}>
            Yearly{' '}
            <span className="text-[10px] bg-teal-500/20 text-teal-300 px-2 py-1 rounded-full border border-teal-500/30">
              SAVE 20%
            </span>
          </span>

          <div className="inline-flex bg-white/5 border border-white/10 rounded-full p-1 ml-2">
            {(['INR', 'USD'] as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleCurrencyChange(code)}
                className={`px-3 py-1 rounded-full text-xs font-extrabold transition-all ${
                  currency === code ? 'bg-white text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                {code === 'INR' ? 'INR ₹' : 'USD $'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-slate-500 text-xs mt-4 font-medium uppercase tracking-widest">
          All prices are inclusive of 18% GST · Cards, UPI &amp; Global Payments Accepted
        </p>

        {/* Promo / Coupon Bar */}
        <div className="mt-6 flex flex-col items-center gap-2.5">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md">
            <Tag size={15} className="text-teal-400 ml-1" />
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Promo code (e.g. LAUNCH20)"
              aria-label="Promo code"
              disabled={Boolean(appliedCoupon) || couponLoading}
              className="bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none w-48 px-1 font-mono uppercase"
            />
            {appliedCoupon ? (
              <button
                type="button"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput('');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200 transition-colors"
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                disabled={couponLoading || !couponInput.trim()}
                onClick={async () => {
                  const code = couponInput.trim().toUpperCase();
                  if (!code) return;
                  setCouponLoading(true);
                  try {
                    const res = await fetch(`${API_URL}/api/payment/validate-coupon`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ coupon_code: code, amount: 1000, type: 'credits' }),
                    });
                    const data = await res.json();
                    if (!res.ok || !data.success) {
                      toast.error(data.error || 'Invalid coupon code');
                    } else {
                      const rate = Number(data.discount_amount || 0) / 1000;
                      setAppliedCoupon({
                        code: data.coupon_code || code,
                        discountRate: rate,
                        label: data.label || `${Math.round(rate * 100)}% Off`,
                      });
                      toast.success(`Coupon ${data.coupon_code || code} applied!`);
                    }
                  } catch {
                    toast.error('Unable to validate coupon right now.');
                  } finally {
                    setCouponLoading(false);
                  }
                }}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-blue-500 hover:brightness-110 disabled:opacity-50 text-xs font-bold text-white transition-all"
              >
                {couponLoading ? 'Applying...' : 'Apply'}
              </button>
            )}
          </div>

          {appliedCoupon ? (
            <p className="text-xs font-semibold text-teal-300 flex items-center gap-1.5">
              <Sparkles size={13} />
              Applied <span className="font-mono">{appliedCoupon.code}</span> ({appliedCoupon.label}) — discount reflects at checkout
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setCouponInput('LAUNCH20')}
              className="text-xs text-slate-400 hover:text-teal-300 transition-colors"
            >
              Launch offer: click to use <span className="font-mono font-bold text-teal-400">LAUNCH20</span> for 20% off
            </button>
          )}
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <AnimatePresence mode="wait">
          {currentPlans.map((plan, index) => (
            <motion.div
              key={plan.name + audience}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3, delay: index * 0.1 }}
              className={`relative bg-white/5 backdrop-blur-xl rounded-[2rem] p-8 border ${
                plan.popular ? 'border-teal-500 shadow-[0_0_40px_rgba(20,184,166,0.2)]' : 'border-white/10'
              } flex flex-col overflow-hidden group`}
            >
              {plan.comingSoon && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-20 flex items-center justify-center rounded-[2rem]">
                  <span className="bg-white/10 border border-white/20 text-white px-6 py-2 rounded-full font-bold uppercase tracking-widest text-sm shadow-xl">
                    Coming Soon
                  </span>
                </div>
              )}

              {plan.popular && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-gradient-to-r from-teal-500 to-blue-500 text-white px-4 py-1 rounded-b-xl text-xs font-bold uppercase tracking-wider">
                  Most Popular
                </div>
              )}

              <div className="mb-8 mt-4">
                <h3 className="text-2xl font-bold text-white mb-2">{plan.name}</h3>
                <p className="text-slate-400 text-sm h-10">{plan.description}</p>
              </div>

              <div className="mb-8">
                {(() => {
                  const baseDisplayPrice =
                    plan.monthlyPrice === 'Custom'
                      ? null
                      : plan.isOneTime || !isYearly
                      ? Number(plan.monthlyPrice)
                      : Number(plan.yearlyPrice);
                  const discountedDisplayPrice =
                    baseDisplayPrice !== null && appliedCoupon
                      ? Math.max(0, Math.round(baseDisplayPrice * (1 - appliedCoupon.discountRate)))
                      : baseDisplayPrice;
                  const yearlyTotal =
                    !plan.isOneTime && typeof plan.yearlyPrice === 'number' ? plan.yearlyPrice * 12 : 0;
                  const discountedYearlyTotal = appliedCoupon
                    ? Math.max(0, Math.round(yearlyTotal * (1 - appliedCoupon.discountRate)))
                    : yearlyTotal;

                  return (
                    <>
                      <div className="flex items-end gap-2">
                        {baseDisplayPrice !== null && appliedCoupon && (
                          <span className="text-2xl font-bold text-slate-500 line-through mb-1">
                            {formatPrice(baseDisplayPrice, currency)}
                          </span>
                        )}
                        <span className="text-5xl font-extrabold text-white">
                          {discountedDisplayPrice === null ? 'Custom' : formatPrice(discountedDisplayPrice, currency)}
                        </span>
                        {plan.monthlyPrice !== 'Custom' && (
                          <span className="text-slate-400 font-medium mb-1">
                            {plan.isOneTime ? '/ one-time' : '/ month'}
                          </span>
                        )}
                      </div>
                      {isYearly && !plan.isOneTime && plan.monthlyPrice !== 'Custom' && typeof plan.yearlyPrice === 'number' && (
                        <p className="text-teal-400 text-sm mt-2 font-medium">
                          Billed {formatPrice(discountedYearlyTotal, currency)} annually ({(plan.creditsPerMonth * 12).toLocaleString()} credits)
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

              <div className="flex-1">
                <ul className="space-y-4">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3 text-slate-300 font-medium">
                      <Check size={20} className="text-teal-400 shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {plan.disclaimer && (
                <div className="mt-6 flex items-start gap-2 text-xs text-slate-500 bg-white/5 p-3 rounded-xl border border-white/5">
                  <Info size={14} className="shrink-0 mt-0.5" />
                  <p>{plan.disclaimer}</p>
                </div>
              )}

              <button
                onClick={() => handleBuy(plan)}
                disabled={processingPlan === plan.name}
                className={`mt-8 w-full py-4 rounded-xl font-bold transition-all flex items-center justify-center gap-2 ${
                  plan.popular
                    ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white hover:shadow-[0_0_20px_rgba(20,184,166,0.4)]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                } disabled:opacity-50`}
              >
                {processingPlan === plan.name ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : plan.monthlyPrice === 'Custom' ? (
                  'Contact Sales'
                ) : (
                  'Get Started'
                )}
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <p className="text-center text-xs text-slate-400 mt-6">
        Secured by Razorpay · UPI, Apple Pay &amp; International Cards accepted · Instant activation
      </p>

      {/* Contact Sales Modal */}
      {salesOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-8 shadow-2xl">
            <button
              onClick={() => setSalesOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800"
            >
              <X size={20} />
            </button>
            <h3 className="text-2xl font-black text-white mb-2">Contact Enterprise Sales</h3>
            <p className="text-sm text-slate-400 mb-6">Tell us about your team and custom requirements.</p>
            <form onSubmit={handleSalesSubmit} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Your Name"
                value={salesForm.name}
                onChange={(e) => setSalesForm({ ...salesForm, name: e.target.value })}
                className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
              <input
                type="email"
                required
                placeholder="Work Email"
                value={salesForm.email}
                onChange={(e) => setSalesForm({ ...salesForm, email: e.target.value })}
                className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Company"
                  value={salesForm.company}
                  onChange={(e) => setSalesForm({ ...salesForm, company: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
                />
                <input
                  type="text"
                  placeholder="Team Size"
                  value={salesForm.team_size}
                  onChange={(e) => setSalesForm({ ...salesForm, team_size: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder="How can we help your team?"
                value={salesForm.message}
                onChange={(e) => setSalesForm({ ...salesForm, message: e.target.value })}
                className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white text-sm resize-none"
              />
              <button
                type="submit"
                disabled={salesSubmitting}
                className="w-full py-3.5 bg-gradient-to-r from-teal-500 to-blue-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {salesSubmitting ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                {salesSubmitting ? 'Sending...' : 'Submit Inquiry'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
