import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Layers, ShoppingCart, Sparkles } from 'lucide-react';
import VaultNavbar from '../components/vault/VaultNavbar';
import SEOHead from '../components/seo/SEOHead';
import { trackEvent } from '../utils/analytics';

interface DemoConfig {
  id: string;
  title: string;
  shortLabel: string;
  description: string;
  iframeSrc: string;
  productId: string;
  productName: string;
  productPriceInr: number;
  keywords: string;
}

const DEMOS: Record<string, DemoConfig> = {
  'financial-simulator': {
    id: 'financial-simulator',
    title: 'Free 36-Month SaaS Financial & Runway Simulator',
    shortLabel: 'Runway Simulator',
    description:
      'Interactive 36-month SaaS MRR, ARR, churn, LTV:CAC ratio, CAC payback, and cash runway calculator with CSV export.',
    iframeSrc: '/demos/financial-simulator.html',
    productId: 'saas_financial_model_kit',
    productName: 'SaaS 36M Financial Model & Data Room Kit',
    productPriceInr: 999,
    keywords: 'SaaS Financial Model Calculator, SaaS Runway Simulator, LTV CAC Calculator Free, Startup Excel Model',
  },
  'gst-invoice': {
    id: 'gst-invoice',
    title: 'Free 18% GST & Agency Tax Invoice Generator',
    shortLabel: '18% GST Invoice',
    description:
      'Live editable agency & freelance GST tax invoice builder with automatic 18% GST math, line items, and instant PDF print.',
    iframeSrc: '/demos/gst-invoice.html',
    productId: 'agency_onboarding_kit',
    productName: 'Agency Onboarding & Client Portal Kit',
    productPriceInr: 999,
    keywords: 'Free GST Invoice Generator, Agency Tax Invoice PDF Builder, Freelance Invoice Template India',
  },
  'agency-portal': {
    id: 'agency-portal',
    title: 'Interactive Client Onboarding Portal Live Demo',
    shortLabel: 'Agency Portal',
    description:
      'Test-drive the interactive client portal with milestone sign-off tracking, asset intake forms, and invoice tables.',
    iframeSrc: '/demos/agency-portal.html',
    productId: 'agency_onboarding_kit',
    productName: 'Agency Onboarding & Client Portal Kit',
    productPriceInr: 999,
    keywords: 'Agency Client Portal Template, Client Onboarding Web App, Agency Retainer Portal Demo',
  },
  'email-gallery': {
    id: 'email-gallery',
    title: '16 SaaS Transactional & Lifecycle Email Gallery',
    shortLabel: '16-Email Gallery',
    description:
      'Preview all 16 inline-CSS responsive HTML SaaS emails (OTP, Billing, Dunning, Retention) in Desktop 600px and Mobile 375px.',
    iframeSrc: '/demos/email-gallery.html',
    productId: 'saas_email_automation_kit',
    productName: 'SaaS Lifecycle & Transactional Email Pack',
    productPriceInr: 999,
    keywords: 'SaaS HTML Email Templates, Transactional Email Gallery, Dunning Email HTML Template',
  },
  'saas-boilerplate': {
    id: 'saas-boilerplate',
    title: 'Full-Stack SaaS Boilerplate Interactive Preview',
    shortLabel: 'SaaS Boilerplate',
    description:
      'Inspect the React 19 + Flask + Razorpay HMAC + Docker SaaS starter dashboard and included production files.',
    iframeSrc: '/demos/saas-boilerplate.html',
    productId: 'fullstack_saas_boilerplate',
    productName: 'Full-Stack SaaS Boilerplate (React + Flask + Razorpay)',
    productPriceInr: 1999,
    keywords: 'React Flask SaaS Boilerplate, Razorpay SaaS Starter Code, Full Stack SaaS Template',
  },
  'ai-rag-workspace': {
    id: 'ai-rag-workspace',
    title: 'AI Agent & RAG SaaS Workspace Sandbox (pgvector + SSE)',
    shortLabel: 'AI RAG Sandbox',
    description:
      'Test live SSE token streaming, hybrid pgvector HNSW retrieval citations, and atomic credit deduction in your browser.',
    iframeSrc: '/demos/ai-rag-workspace.html',
    productId: 'ai_rag_saas_boilerplate',
    productName: 'AI Agent & RAG SaaS Starter (FastAPI + pgvector + SSE)',
    productPriceInr: 1999,
    keywords: 'FastAPI pgvector RAG Boilerplate, AI SaaS Streaming Chat Starter, Grounded Citations RAG',
  },
  'n8n-workflows': {
    id: 'n8n-workflows',
    title: '25+ n8n AI Automation Workflows Interactive Explorer',
    shortLabel: '25 n8n Flows',
    description:
      'Filter, inspect pipeline nodes, and preview all 25 directly importable n8n .json blueprints across Sales, Billing, Support & DevOps.',
    iframeSrc: '/demos/n8n-workflows.html',
    productId: 'n8n_ai_automation_pack',
    productName: '25+ n8n AI Automation Workflows (.json Pack)',
    productPriceInr: 999,
    keywords: 'n8n AI Workflow Templates, n8n SaaS Automation JSON, n8n Billing Slack CRM Workflows',
  },
  'vibe-coding-rules': {
    id: 'vibe-coding-rules',
    title: 'Production Vibe-Coding & AI Security Rules Configurator',
    shortLabel: 'Vibe Rules',
    description:
      'Configure .cursorrules, CLAUDE.md, OWASP auth & HMAC billing guardrails live for Next.js, React+Flask, or FastAPI+pgvector.',
    iframeSrc: '/demos/vibe-coding-rules.html',
    productId: 'vibe_coding_rules_pack',
    productName: 'Production Vibe-Coding & AI Security Rules Pack',
    productPriceInr: 499,
    keywords: 'Cursorrules SaaS Production, CLAUDE.md Best Practices, Vibe Coding Security Checklist',
  },
};

export default function LiveDemoPage() {
  const { demoId } = useParams<{ demoId: string }>();
  const cfg = demoId ? DEMOS[demoId] : undefined;

  useEffect(() => {
    if (cfg) {
      trackEvent('open_live_demo', { demo_id: cfg.id, product_id: cfg.productId });
    }
  }, [cfg]);

  if (!cfg) {
    return <Navigate to="/demo/financial-simulator" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col">
      <SEOHead
        title={`${cfg.title} | Interactive Tool — Ikkish SaaS Vault`}
        description={cfg.description}
        path={`/demo/${cfg.id}`}
        keywords={cfg.keywords}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: cfg.title,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          url: `https://tools.ikkish.in/demo/${cfg.id}`,
          description: cfg.description,
        }}
      />
      <VaultNavbar />

      <div className="pt-24 px-4 sm:px-6 max-w-7xl mx-auto w-full space-y-4 pb-8 flex-1 flex flex-col">
        {/* Top Conversion & Navigation Strip */}
        <div className="bg-slate-900/90 border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-teal-400">
              <Link to="/market" className="inline-flex items-center gap-1 hover:text-teal-300">
                <ArrowLeft size={14} /> Store
              </Link>
              <span className="text-slate-600">/</span>
              <span className="uppercase tracking-wider">Live Interactive Sandbox (Free)</span>
            </div>
            <h1 className="text-lg md:text-xl font-black text-white">{cfg.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={`/product/${cfg.productId}`}
              className="px-4 py-2 rounded-xl bg-white text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:bg-slate-200 transition-colors"
            >
              <ShoppingCart size={14} /> Get Full Source Kit (₹{cfg.productPriceInr})
            </Link>
            <Link
              to="/product/all_access_mega_bundle"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
            >
              <Sparkles size={14} /> All 18 Kits Bundle (₹2,999)
            </Link>
          </div>
        </div>

        {/* Demo Switcher Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {Object.values(DEMOS).map((d) => (
              <Link
                key={d.id}
                to={`/demo/${d.id}`}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                  d.id === cfg.id
                    ? 'bg-teal-500 text-slate-950 border-teal-400 shadow'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                {d.shortLabel}
              </Link>
            ))}
          </div>

          <a
            href={cfg.iframeSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-bold text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            <Layers size={13} /> Open Standalone Tab <ExternalLink size={12} />
          </a>
        </div>

        {/* Live Full-Height Embedded App */}
        <div className="flex-1 min-h-[680px] rounded-2xl overflow-hidden border border-white/15 bg-slate-900 shadow-2xl">
          <iframe
            key={cfg.id}
            src={cfg.iframeSrc}
            title={cfg.title}
            className="w-full h-[720px] border-0"
          />
        </div>
      </div>
    </div>
  );
}
