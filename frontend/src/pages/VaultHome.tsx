import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Briefcase,
  Layout,
  FileText,
  Code,
  Settings,
  ChevronDown,
  ShoppingCart,
  Loader2,
  CheckSquare,
  Database,
  MonitorSmartphone,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Cpu,
  Layers,
  TrendingUp,
  Mail,
  Bot,
  Workflow,
  ShieldCheck,
  Download,
} from 'lucide-react';
import SEOHead from '../components/seo/SEOHead';
import PricingSection from '../components/vault/PricingSection';
import VaultNavbar from '../components/vault/VaultNavbar';
import { auth } from '../firebase';
import { processMarketPayment } from '../utils/marketPayment';
import { trackEvent } from '../utils/analytics';
import toast from 'react-hot-toast';
import AuthModal from '../components/auth/AuthModal';

const tools = [
  {
    id: 1,
    title: 'PitchKing AI',
    description: 'Generate 12-slide YC-style investor pitch decks in 5 minutes using Gemini AI.',
    icon: <Sparkles size={28} className="text-teal-400" />,
    link: '/pitchking',
    type: 'AI Tool',
    color: 'from-teal-400 to-emerald-400',
    isComingSoon: false,
  },
  {
    id: 2,
    title: 'Senior Dev Portfolio',
    description: 'Auto-generate a deployable senior developer portfolio from your GitHub profile & bio.',
    icon: <Code size={28} className="text-blue-400" />,
    link: '/tool/dev-portfolio',
    type: 'AI Tool',
    color: 'from-blue-400 to-indigo-500',
    isComingSoon: false,
  },
  {
    id: 3,
    title: 'SaaS Dashboard UI Kit',
    description: 'Production React, TypeScript & Tailwind v4 admin & analytics dashboard templates.',
    icon: <Layout size={28} className="text-purple-400" />,
    link: '/product/saas_dashboard_ui_kit',
    type: 'UI Kit',
    color: 'from-purple-400 to-pink-500',
    isComingSoon: false,
    price: 999,
    productId: 'saas_dashboard_ui_kit',
  },
  {
    id: 4,
    title: 'Agency Onboarding & Client Portal Kit',
    description: 'Deployable Client Portal web app, interactive 18% GST invoice builder, Notion CRM CSVs & MSA/SOW contracts.',
    icon: <Briefcase size={28} className="text-amber-400" />,
    link: '/product/agency_onboarding_kit',
    type: 'Agency Kit',
    color: 'from-amber-400 to-orange-500',
    isComingSoon: false,
    price: 999,
    productId: 'agency_onboarding_kit',
  },
  {
    id: 5,
    title: 'Technical Arch Kit',
    description: 'Instantly generate Mermaid.js system architecture diagrams from text.',
    icon: <Settings size={28} className="text-rose-400" />,
    link: '/tool/arch-kit',
    type: 'AI Tool',
    color: 'from-rose-400 to-red-500',
    isComingSoon: false,
  },
  {
    id: 6,
    title: 'B2B Lead Magnet Gen',
    description: '6-chapter professional B2B whitepaper & lead magnet generator for your SaaS.',
    icon: <FileText size={28} className="text-cyan-400" />,
    link: '/tool/lead-magnet',
    type: 'AI Tool',
    color: 'from-cyan-400 to-blue-500',
    isComingSoon: false,
  },
  {
    id: 7,
    title: 'SaaS UX/UI Conversion Audit Checklist',
    description: '150-point, 10-page PDF conversion audit guide to systematically fix SaaS landing page leaks.',
    icon: <CheckSquare size={28} className="text-green-400" />,
    link: '/product/ux_audit_checklist',
    type: 'Audit PDF',
    color: 'from-green-400 to-emerald-500',
    isComingSoon: false,
    price: 499,
    productId: 'ux_audit_checklist',
  },
  {
    id: 8,
    title: 'AI Prompt Vaults',
    description: '126+ premium, battle-tested AI prompts in a structured searchable vault.',
    icon: <Database size={28} className="text-pink-400" />,
    link: '/prompt-vault',
    type: 'Prompt Kit',
    color: 'from-pink-400 to-rose-500',
    isComingSoon: false,
  },
  {
    id: 9,
    title: 'SaaS Landing Page & Social Media Kit',
    description: 'Deployable HTML/CSS landing page + social media templates for your startup.',
    icon: <MonitorSmartphone size={28} className="text-fuchsia-400" />,
    link: '/product/landing_kit_saas',
    type: 'Design Kit',
    color: 'from-fuchsia-400 to-pink-500',
    isComingSoon: false,
    price: 499,
    productId: 'landing_kit_saas',
  },
  {
    id: 10,
    title: 'Notion Workspace Generator',
    description: 'AI generates a complete, custom Notion workspace & database blueprint instantly.',
    icon: <Briefcase size={28} className="text-orange-400" />,
    link: '/tool/notion-workspace',
    type: 'AI Tool',
    color: 'from-orange-400 to-red-500',
    isComingSoon: false,
  },
  {
    id: 11,
    title: 'Full-Stack SaaS Boilerplate',
    description: 'Pytest-verified 34-file React 19 + Flask + SQLAlchemy starter with RBAC, Razorpay HMAC & 18% GST invoices.',
    icon: <Layers size={28} className="text-teal-400" />,
    link: '/product/fullstack_saas_boilerplate',
    type: 'Codebase Kit',
    color: 'from-teal-400 to-cyan-500',
    isComingSoon: false,
    price: 1999,
    productId: 'fullstack_saas_boilerplate',
  },
  {
    id: 12,
    title: 'SaaS 36M Financial Model & Data Room',
    description: 'Live formula-linked Excel (.xlsx) P&L + SAFE Cap Table workbooks & interactive Runway Simulator.',
    icon: <TrendingUp size={28} className="text-emerald-400" />,
    link: '/product/saas_financial_model_kit',
    type: 'Finance Kit',
    color: 'from-emerald-400 to-teal-500',
    isComingSoon: false,
    price: 999,
    productId: 'saas_financial_model_kit',
  },
  {
    id: 13,
    title: 'SaaS Lifecycle Email Pack (16 Emails)',
    description: '16 Gmail/Outlook-safe inline-CSS HTML emails for Auth, Billing, Dunning & Retention + Gallery.',
    icon: <Mail size={28} className="text-indigo-400" />,
    link: '/product/saas_email_automation_kit',
    type: 'Email Kit',
    color: 'from-indigo-400 to-blue-500',
    isComingSoon: false,
    price: 999,
    productId: 'saas_email_automation_kit',
  },
  {
    id: 14,
    title: 'AI Agent & RAG SaaS Starter',
    description: 'FastAPI + pgvector HNSW + SSE citation streaming + atomic credit ledger & HMAC webhooks.',
    icon: <Bot size={28} className="text-violet-400" />,
    link: '/product/ai_rag_saas_boilerplate',
    type: 'AI Codebase',
    color: 'from-violet-400 to-fuchsia-500',
    isComingSoon: false,
    price: 1999,
    productId: 'ai_rag_saas_boilerplate',
  },
  {
    id: 15,
    title: '25+ n8n AI Workflows Pack',
    description: 'Importable .json workflows for Lead Enrichment, GST Billing, Dunning, AI Support & DevOps.',
    icon: <Workflow size={28} className="text-rose-400" />,
    link: '/product/n8n_ai_automation_pack',
    type: 'Automation Kit',
    color: 'from-rose-400 to-orange-500',
    isComingSoon: false,
    price: 999,
    productId: 'n8n_ai_automation_pack',
  },
  {
    id: 16,
    title: 'Vibe-Coding & Security Rules Pack',
    description: '.cursorrules, CLAUDE.md, OWASP 60-pt audit, CI YAML & Python secret scanner + Configurator.',
    icon: <ShieldCheck size={28} className="text-cyan-400" />,
    link: '/product/vibe_coding_rules_pack',
    type: 'Security Kit',
    color: 'from-cyan-400 to-teal-500',
    isComingSoon: false,
    price: 499,
    productId: 'vibe_coding_rules_pack',
  },
];

export default function VaultHome() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showcaseTab, setShowcaseTab] = useState<'boilerplate' | 'finance' | 'landing' | 'arch'>('boilerplate');

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const heroOpacity = useTransform(scrollYProgress, [0, 0.2], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.2], [1, 0.9]);
  const leftColY = useTransform(scrollYProgress, [0, 1], [0, -400]);
  const rightColY = useTransform(scrollYProgress, [0, 1], [200, -200]);

  return (
    <div ref={containerRef} className="relative min-h-[250vh] text-white font-sans selection:bg-teal-500/30">
      <SEOHead
        title="SaaS Vault | AI Startup Tools, UI Kits & SaaS Boilerplates for Founders"
        description="Ship SaaS faster with production-ready React & Next.js UI kits, AI system architecture & pitch deck generators, 126+ engineered prompts, and deployable landing templates."
        path="/"
        keywords="SaaS UI Kits, AI Pitch Deck Generator, System Architecture Diagram AI, React Tailwind SaaS Templates, Indie Hacker Toolkit, SaaS Founder Tools"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'Ikkish SaaS Vault',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            url: 'https://tools.ikkish.in',
            description:
              'All-in-one SaaS founder suite featuring AI pitch deck generation, Mermaid system architecture kits, live HTML developer portfolio generator, 126+ curated prompts, and downloadable UI kits.',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'How is SaaS Vault different from prompting ChatGPT directly?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'ChatGPT returns unstyled text snippets that still require wiring layouts, debugging code, and exporting formats. SaaS Vault combines multi-file production React/HTML/PDF ZIP codebases with structured AI pipelines that output live browser previews, Mermaid SVG diagrams, PPTX pitch decks, and Notion blueprints.',
                },
              },
              {
                '@type': 'Question',
                name: 'Can I preview outputs and marketplace kits before buying?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Every AI generator includes a zero-credit Sample Output preview button, Prompt Vault unlocks 6 curated prompts free without login, and every Marketplace kit displays real screenshots and full ZIP file manifests.',
                },
              },
            ],
          },
        ]}
      />

      <VaultNavbar />

      <div className="fixed inset-0 z-[-1] bg-slate-950">
        <img
          src="/saas_premium_bg.png"
          alt="Premium Background"
          className="w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-950/50 to-slate-950/80"></div>
      </div>

      {/* Hero Section */}
      <motion.div
        style={{ opacity: heroOpacity, scale: heroScale }}
        className="sticky top-0 h-screen flex flex-col items-center justify-center text-center px-4"
      >
        <div className="inline-flex items-center gap-2 mb-6 px-5 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/10 shadow-lg text-xs font-bold text-slate-300 uppercase tracking-widest">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-500"></span>
          </span>
          Ikkish SaaS Vault
        </div>

        <h1 className="text-5xl md:text-8xl font-extrabold tracking-tight text-white mb-5 drop-shadow-2xl">
          Ship SaaS. <span className="bg-clip-text text-transparent bg-gradient-to-r from-teal-400 to-blue-500">Raise Seed.</span>
        </h1>

        <p className="text-lg md:text-2xl text-slate-300 max-w-3xl mx-auto font-medium leading-relaxed mb-8 drop-shadow-md">
          YC-standard AI pitch decks &amp; architecture tools + production React/FastAPI boilerplates, n8n workflows &amp; financial models you can inspect live before paying ₹1.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mb-5">
          <Link
            to="/pitchking"
            className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-teal-400 to-cyan-500 text-slate-950 font-black text-sm shadow-xl hover:brightness-110 transition-all inline-flex items-center gap-2"
          >
            Build YC Pitch Deck <ArrowRight size={16} />
          </Link>
          <Link
            to="/market"
            className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-sm backdrop-blur-md transition-all inline-flex items-center gap-2"
          >
            Explore 18 Live-Demo Kits <ArrowRight size={16} />
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 mb-12">
          <a
            href="/samples/SaasVault_Free_Starter_Sample.zip"
            download="SaasVault_Free_Starter_Sample.zip"
            onClick={() =>
              trackEvent('download_free_sample', {
                file: 'SaasVault_Free_Starter_Sample.zip',
                source: 'vault_home_hero',
              })
            }
            className="px-4 py-2 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 backdrop-blur-md transition-colors inline-flex items-center gap-1.5"
          >
            <Download size={12} /> Free 5-File Sample .ZIP
          </a>
          <Link
            to="/demo/financial-simulator"
            className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-teal-300 backdrop-blur-md transition-colors"
          >
            Try Free 36M Runway Simulator
          </Link>
          <Link
            to="/product/all_access_mega_bundle"
            className="px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black shadow-lg hover:brightness-110 transition-all"
          >
            All-Access Bundle (All 18 Kits · ₹2,999)
          </Link>
        </div>

        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
          className="absolute bottom-16 text-slate-400 flex flex-col items-center drop-shadow-md"
        >
          <span className="text-sm font-bold uppercase tracking-widest mb-2 text-white/50">Explore the Vault</span>
          <ChevronDown size={32} className="text-white/70" />
        </motion.div>
      </motion.div>

      {/* Tools Parallax Grid Section */}
      <div id="market" className="relative z-10 max-w-6xl mx-auto px-4 pb-32 -mt-[20vh]">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
          <motion.div style={{ y: leftColY }} className="flex flex-col gap-8 md:gap-12">
            {tools
              .filter((_, i) => i % 2 === 0)
              .map((tool) => (
                <ToolCard key={tool.id} tool={tool} onRequireLogin={() => setIsAuthModalOpen(true)} />
              ))}
          </motion.div>

          <motion.div style={{ y: rightColY }} className="flex flex-col gap-8 md:gap-12">
            {tools
              .filter((_, i) => i % 2 !== 0)
              .map((tool) => (
                <ToolCard key={tool.id} tool={tool} onRequireLogin={() => setIsAuthModalOpen(true)} />
              ))}
          </motion.div>
        </div>
      </div>

      {/* See What You Can Ship Showcase */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 pb-24">
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-6 md:p-10 shadow-2xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-bold uppercase tracking-wider mb-3">
                <Cpu size={14} /> Real Deliverables, Zero Fluff
              </span>
              <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
                See What You Can Ship in 60 Seconds
              </h2>
              <p className="text-slate-400 mt-2 max-w-xl">
                Every kit includes real source files and live screenshots. Every AI generator includes a zero-credit sample run before you spend a single rupee.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 bg-slate-900/80 p-1.5 rounded-2xl border border-white/10">
              <button
                type="button"
                onClick={() => setShowcaseTab('boilerplate')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  showcaseTab === 'boilerplate'
                    ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Full-Stack Boilerplate
              </button>
              <button
                type="button"
                onClick={() => setShowcaseTab('finance')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  showcaseTab === 'finance'
                    ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                36M Financial Model
              </button>
              <button
                type="button"
                onClick={() => setShowcaseTab('landing')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  showcaseTab === 'landing'
                    ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                SaaS Landing Kits
              </button>
              <button
                type="button"
                onClick={() => setShowcaseTab('arch')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  showcaseTab === 'arch'
                    ? 'bg-gradient-to-r from-teal-500 to-blue-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                AI Builders & Samples
              </button>
            </div>
          </div>

          {showcaseTab === 'boilerplate' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-white/10 bg-slate-900 shadow-2xl">
                <img
                  src="/previews/fullstack_saas_boilerplate.png"
                  alt="Full-Stack SaaS Boilerplate live preview"
                  className="w-full h-auto object-cover"
                />
              </div>
              <div className="lg:col-span-5 space-y-5">
                <h3 className="text-2xl font-bold text-white">Production React 19 + Flask + SQLAlchemy + Razorpay Starter</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Save 45+ engineering hours. Clone a complete 34-file repository with SQLAlchemy ORM, Owner/Admin/Member RBAC, Razorpay HMAC checkout &amp; webhooks, 18% GST tax invoices, Pytest &amp; Docker/Nginx.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                    End-to-end payment + webhook signature security wired out of box
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                    Includes Dockerfile, Nginx config & Systemd service unit
                  </li>
                </ul>
                <Link
                  to="/product/fullstack_saas_boilerplate"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-200 transition-colors"
                >
                  Inspect 34-File Boilerplate <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          )}

          {showcaseTab === 'finance' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-white/10 bg-slate-900 shadow-2xl">
                <img
                  src="/previews/saas_financial_model_kit.png"
                  alt="SaaS 36M Financial Model and Runway Simulator preview"
                  className="w-full h-auto object-cover"
                />
              </div>
              <div className="lg:col-span-5 space-y-5">
                <h3 className="text-2xl font-bold text-white">Formula-Linked Excel (.xlsx) & Investor Simulator</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Includes genuine multi-sheet `.xlsx` 36-Month P&amp;L and SAFE Cap Table workbooks alongside an interactive browser Runway Simulator and 45-item Seed Data Room checklist.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                    Auto-calculated LTV:CAC, Payback Months, ARR & Cash Runway
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                    1-click CSV export + investor board summary PDF print
                  </li>
                </ul>
                <Link
                  to="/product/saas_financial_model_kit"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-200 transition-colors"
                >
                  Inspect Financial Model Kit <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          )}

          {showcaseTab === 'landing' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-white/10 bg-slate-900 shadow-2xl">
                <img
                  src="/previews/landing_kit_saas.png"
                  alt="SaaS Landing Page Kit live preview"
                  className="w-full h-auto object-cover"
                />
              </div>
              <div className="lg:col-span-5 space-y-5">
                <h3 className="text-2xl font-bold text-white">Deployable HTML/Tailwind Landing & Social Kits</h3>
                <p className="text-slate-300 text-sm leading-relaxed">
                  Stop tweaking hero sections for three days. Download battle-tested SaaS, AI, FinTech, Health, and EdTech landing pages ready to deploy to Vercel or Cloudflare in 2 minutes.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-300">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                    Responsive HTML/CSS + Social Media HTML templates
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 size={16} className="text-teal-400 shrink-0" />
                    Clean semantic markup with zero bloat or vendor lock-in
                  </li>
                </ul>
                <Link
                  to="/product/landing_kit_saas"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-200 transition-colors"
                >
                  Inspect SaaS Landing Kit <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          )}

          {showcaseTab === 'arch' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <Link
                to="/tool/arch-kit"
                className="p-6 rounded-2xl bg-slate-900/70 border border-white/10 hover:border-teal-500/40 transition-all group"
              >
                <h3 className="text-lg font-bold text-white mb-2 group-hover:text-teal-300 transition-colors">
                  Tech Architecture & DB Kit
                </h3>
                <p className="text-slate-400 text-sm mb-4">
                  Generates live Mermaid system diagrams, SQL schemas, and API specs. Try Sample Output free with 0 credits.
                </p>
                <span className="text-xs font-bold text-teal-400 inline-flex items-center gap-1">
                  Try Free Sample <ArrowRight size={14} />
                </span>
              </Link>
              <Link
                to="/tool/dev-portfolio"
                className="p-6 rounded-2xl bg-slate-900/70 border border-white/10 hover:border-teal-500/40 transition-all group"
              >
                <h3 className="text-lg font-bold text-white mb-2 group-hover:text-teal-300 transition-colors">
                  Live Portfolio HTML Generator
                </h3>
                <p className="text-slate-400 text-sm mb-4">
                  Previews your generated website in an interactive Desktop/Mobile frame with 1-click index.html download.
                </p>
                <span className="text-xs font-bold text-teal-400 inline-flex items-center gap-1">
                  Preview Sample Site <ArrowRight size={14} />
                </span>
              </Link>
              <Link
                to="/prompt-vault"
                className="p-6 rounded-2xl bg-slate-900/70 border border-white/10 hover:border-teal-500/40 transition-all group"
              >
                <h3 className="text-lg font-bold text-white mb-2 group-hover:text-teal-300 transition-colors">
                  126+ Battle-Tested Prompts
                </h3>
                <p className="text-slate-400 text-sm mb-4">
                  Read 6 complete prompts free without signing up — engineered across GTM, Coding, Design, and Sales.
                </p>
                <span className="text-xs font-bold text-teal-400 inline-flex items-center gap-1">
                  Read 6 Free Prompts <ArrowRight size={14} />
                </span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Why Founders Choose SaaS Vault Over Raw ChatGPT */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 pb-20">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight mb-3">
            Why Founders Choose SaaS Vault Over Raw ChatGPT
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-sm md:text-base">
            Generic AI gives you raw paragraphs to stitch together. SaaS Vault delivers finished artifacts, schemas, and production repositories.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-7 rounded-3xl bg-white/[0.03] border border-white/10">
            <h3 className="text-lg font-bold text-slate-300 mb-5 flex items-center gap-2">
              <XCircle size={20} className="text-rose-400" /> Prompting Raw AI From Scratch
            </h3>
            <ul className="space-y-3.5 text-sm text-slate-400">
              <li className="flex items-start gap-2.5">
                <XCircle size={16} className="text-rose-400/80 shrink-0 mt-0.5" />
                Copy-pasting broken single-file React snippets and debugging missing CSS & routing for hours
              </li>
              <li className="flex items-start gap-2.5">
                <XCircle size={16} className="text-rose-400/80 shrink-0 mt-0.5" />
                Generic bullet-point pitch outlines you still have to manually lay out in PowerPoint
              </li>
              <li className="flex items-start gap-2.5">
                <XCircle size={16} className="text-rose-400/80 shrink-0 mt-0.5" />
                Trial-and-error prompt writing for database ERDs, SEO funnels, and GTM playbooks
              </li>
            </ul>
          </div>
          <div className="p-7 rounded-3xl bg-gradient-to-br from-teal-500/10 to-blue-500/10 border border-teal-500/30 shadow-[0_0_40px_rgba(20,184,166,0.1)]">
            <h3 className="text-lg font-bold text-white mb-5 flex items-center gap-2">
              <CheckCircle2 size={20} className="text-teal-400" /> Building With Ikkish SaaS Vault
            </h3>
            <ul className="space-y-3.5 text-sm text-slate-200">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-teal-400 shrink-0 mt-0.5" />
                Complete downloadable React/HTML/PDF kits with verified manifests and live screenshots
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-teal-400 shrink-0 mt-0.5" />
                Purpose-built pipelines exporting PPTX/PDF decks, SVG architecture diagrams, and single-file HTML
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 size={16} className="text-teal-400 shrink-0 mt-0.5" />
                126+ pre-tuned domain prompts + instant GST/receipt invoicing and commercial rights
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Founder Transparency & Proof Section */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 pb-16">
        <div className="rounded-3xl bg-white/[0.04] border border-white/10 p-7 md:p-10 backdrop-blur-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs font-black uppercase tracking-wider mb-2">
                Built Transparently · Zero Black Boxes
              </span>
              <h2 className="text-2xl md:text-3xl font-black text-white">
                Built by Omprakash Maury · Ikkish
              </h2>
              <p className="text-slate-300 text-sm mt-2 max-w-2xl leading-relaxed">
                No fake mockups or locked paywalls. Every kit shows its real archive manifest, lets you play with a live interactive browser sandbox, or gives you free downloadable files upfront.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a
                href="/samples/TraceFlow_YC_Seed_Deck.pptx"
                download="TraceFlow_YC_Seed_Deck.pptx"
                onClick={() =>
                  trackEvent('download_free_sample', {
                    file: 'TraceFlow_YC_Seed_Deck.pptx',
                    source: 'vault_home_trust',
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-all"
              >
                <Download size={14} className="text-teal-400" /> Free YC .PPTX Sample
              </a>
              <a
                href="/samples/SaasVault_Free_Starter_Sample.zip"
                download="SaasVault_Free_Starter_Sample.zip"
                onClick={() =>
                  trackEvent('download_free_sample', {
                    file: 'SaasVault_Free_Starter_Sample.zip',
                    source: 'vault_home_trust',
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-black text-emerald-300 inline-flex items-center gap-1.5 transition-all"
              >
                <Download size={14} /> Free 5-File Starter .ZIP
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-5 rounded-2xl bg-slate-900/75 border border-white/10">
              <h3 className="text-sm font-black text-teal-300 mb-1.5">1. Real Samples Before Paying</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Download the actual exported PowerPoint deck and starter automation/security files right above with zero signup.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-slate-900/75 border border-white/10">
              <h3 className="text-sm font-black text-amber-300 mb-1.5">2. 14-Day Refund &amp; Direct Support</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                If any kit doesn&apos;t work as documented or you need setup help, email <span className="text-slate-200 font-semibold">ikkishprep@gmail.com</span> for a prompt fix or refund.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-slate-900/75 border border-white/10">
              <h3 className="text-sm font-black text-emerald-300 mb-1.5">3. Lifetime Commercial License</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                One-time payment covers unlimited personal SaaS launches and paid client projects — zero recurring seat taxes on code kits.
              </p>
            </div>
          </div>
        </div>
      </section>

      <PricingSection />

      <footer className="relative z-10 py-12 bg-white/5 backdrop-blur-xl border-t border-white/10 text-center">
        <div className="flex justify-center gap-6 mb-4">
          <Link to="/terms" className="text-sm font-bold text-slate-300 hover:text-white transition-colors">
            Terms of Service
          </Link>
          <Link to="/privacy" className="text-sm font-bold text-slate-300 hover:text-white transition-colors">
            Privacy Policy
          </Link>
          <Link to="/refund" className="text-sm font-bold text-slate-300 hover:text-white transition-colors">
            Refund Policy
          </Link>
        </div>
        <p className="text-slate-400 font-medium drop-shadow-md text-sm">© 2026 Ikkish SaaS Vault. Designed for Excellence.</p>
      </footer>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}

function ToolCard({ tool, onRequireLogin }: { tool: any; onRequireLogin: () => void }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const navigate = useNavigate();

  const handleBuyNow = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!tool.productId || tool.isComingSoon) return;

    trackEvent('click_buy_now', {
      item_id: tool.productId,
      item_name: tool.title,
      value: tool.price || 0,
      currency: 'INR',
      source: 'vault_home',
    });

    if (!auth.currentUser) {
      toast.error('Please login to purchase');
      onRequireLogin();
      return;
    }

    setIsProcessing(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const result = await processMarketPayment(tool.productId, token);
      if (result.success && result.link) {
        trackEvent('purchase', {
          item_id: tool.productId,
          value: tool.price || 0,
          currency: 'INR',
        });
        navigate('/purchase-success', {
          state: { link: result.link, productName: tool.title, productId: tool.productId },
        });
      } else {
        toast.error(result.error || 'Payment failed or cancelled');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const CardContent = (
    <div
      className={`relative bg-white/10 backdrop-blur-2xl rounded-[2rem] p-10 shadow-2xl border border-white/20 transition-all duration-500 overflow-hidden ${
        tool.isComingSoon
          ? 'opacity-70 grayscale-[30%]'
          : 'hover:shadow-[0_20px_80px_rgba(20,184,166,0.3)] hover:-translate-y-2 hover:border-white/40'
      }`}
    >
      {!tool.isComingSoon && (
        <div
          className={`absolute -inset-1 rounded-[2rem] bg-gradient-to-br ${tool.color} opacity-0 blur-3xl group-hover:opacity-30 transition-opacity duration-700 -z-10`}
        ></div>
      )}

      {!tool.isComingSoon && (
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] pointer-events-none"></div>
      )}

      <div className="flex flex-col md:flex-row md:items-start gap-6 mb-6">
        <div
          className={`w-16 h-16 shrink-0 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-inner transition-transform duration-500 ${
            !tool.isComingSoon && 'group-hover:scale-110 group-hover:rotate-3'
          }`}
        >
          {tool.icon}
        </div>
        <div className="flex-1 w-full">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400 block">{tool.type}</span>
            {tool.isComingSoon && (
              <span className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-300 bg-amber-500/20 border border-amber-500/30 rounded-full shadow-sm">
                Coming Soon
              </span>
            )}
            {!tool.isComingSoon && tool.price && (
              <span className="px-3 py-1 text-[12px] font-bold tracking-widest text-white bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full shadow-sm">
                ₹{tool.price}
              </span>
            )}
          </div>
          <h3 className="text-3xl font-extrabold text-white tracking-tight drop-shadow-sm">{tool.title}</h3>
        </div>
      </div>

      <p className="text-lg text-slate-300 font-medium leading-relaxed">{tool.description}</p>

      <div
        className={`mt-8 flex items-center gap-3 text-sm font-bold ${
          tool.isComingSoon ? 'text-slate-500' : 'text-slate-300 group-hover:text-white transition-colors'
        }`}
      >
        {tool.isComingSoon ? (
          'In Development'
        ) : tool.price ? (
          <>
            <button
              onClick={handleBuyNow}
              disabled={isProcessing}
              className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-full transition-all disabled:opacity-50"
            >
              {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
              {isProcessing ? 'Processing...' : 'Buy Now'}
            </button>
            <span className="text-xs text-slate-400">or View Details &rarr;</span>
          </>
        ) : (
          <>
            Explore Tool <Sparkles size={16} className="group-hover:text-teal-400 transition-colors" />
          </>
        )}
      </div>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.6, ease: 'easeOut' }}
      className={tool.isComingSoon ? '' : 'group'}
    >
      {tool.isComingSoon ? (
        <div className="block w-full cursor-not-allowed">{CardContent}</div>
      ) : (
        <Link to={tool.link} className="block w-full">
          {CardContent}
        </Link>
      )}
    </motion.div>
  );
}
