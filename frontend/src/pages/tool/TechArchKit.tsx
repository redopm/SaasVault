import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  Download,
  Copy,
  Loader2,
  AlertTriangle,
  ArrowLeft,
  Code2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  History,
  ImageDown,
  Trash2,
  Play,
  Database,
  Server,
  DollarSign,
  Wrench,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import mermaid from 'mermaid';
import elkLayouts from '@mermaid-js/layout-elk';
import toast from 'react-hot-toast';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import SEOHead from '../../components/seo/SEOHead';
import { useAuth } from '../../context/useAuth';
import { API_URL } from '../../utils/api';

type DiagramType = 'architecture' | 'flowchart' | 'sequence' | 'er';

interface HistoryItem {
  job_id: string;
  description: string;
  diagram_type: DiagramType;
  mermaid_code: string;
  refunded: boolean;
  created_at: string | null;
}

const SAMPLE_DESCRIPTION =
  'A global SaaS platform with Next.js web app behind Cloudflare CDN, routed through an API Gateway to Auth, Billing, and AI Worker microservices, backed by Firestore, Redis cache, and Stripe/Razorpay webhooks.';

const SAMPLE_MERMAID = `flowchart TD
  subgraph Edge ["Edge & Client Layer"]
    User[fa:fa-user Global User] --> CDN[fa:fa-cloud Cloudflare CDN]
  end
  subgraph App ["Application & API Tier"]
    CDN --> Web[fa:fa-desktop React / Vite App]
    Web --> GW[fa:fa-shield-alt API Gateway]
    GW --> AuthSvc[fa:fa-lock Auth Service]
    GW --> CoreAPI[fa:fa-server Flask Core API]
    GW --> AIWorker[fa:fa-cube Gemini AI Worker]
  end
  subgraph Data ["Persistence & Cache"]
    CoreAPI --> Cache[fa:fa-layer-group Redis Cache]
    CoreAPI --> DB[(fa:fa-database Firestore DB)]
    AIWorker --> DB
    CoreAPI --> Pay[fa:fa-envelope Razorpay Webhooks]
  end
  classDef default fill:#1e293b,stroke:#334155,stroke-width:2px,color:#f8fafc;`;

const SAMPLE_SPEC_PACK = {
  sql_schema: `CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  vault_credits INT NOT NULL DEFAULT 25,
  plan_tier TEXT NOT NULL DEFAULT 'free',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  razorpay_order_id TEXT UNIQUE NOT NULL,
  amount_inr INT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','captured','failed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);`,
  api_endpoints: [
    { method: 'POST', path: '/api/v1/auth/session', auth: 'Firebase JWT', purpose: 'Verify user identity and issue active session profile' },
    { method: 'POST', path: '/api/v1/jobs/generate', auth: 'Bearer + Rate Limit', purpose: 'Deduct credits atomically and queue AI worker job' },
    { method: 'POST', path: '/api/v1/billing/webhook', auth: 'HMAC-SHA256', purpose: 'Verify Razorpay capture idempotently and unlock plan' },
  ],
  cloud_cost_estimate: [
    { component: 'Edge & Static Hosting', tier: 'Cloudflare / Nginx VPS', monthly_usd: '$0–$5' },
    { component: 'API + AI Workers', tier: '2x Gunicorn Workers (1–2 vCPU)', monthly_usd: '$10–$24' },
    { component: 'Primary DB + Cache', tier: 'Firestore / Managed Postgres + Redis', monthly_usd: '$0–$15' },
  ],
  scaling_notes: [
    'Cache hot read endpoints in Redis with 60s TTL to absorb Product Hunt spikes.',
    'Wrap all credit deductions & webhook unlocks in idempotent DB transactions.',
  ],
};

mermaid.registerLayoutLoaders(elkLayouts);

export default function TechArchKit() {
  const { user } = useAuth();
  const [description, setDescription] = useState('');
  const [diagramType, setDiagramType] = useState<DiagramType>('architecture');
  const [isGenerating, setIsGenerating] = useState(false);
  const [mermaidCode, setMermaidCode] = useState<string | null>(null);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProcessingRefund, setIsProcessingRefund] = useState(false);
  const [isFixingSyntax, setIsFixingSyntax] = useState(false);
  const [isGeneratingSpec, setIsGeneratingSpec] = useState(false);
  const [specPack, setSpecPack] = useState<any>(null);
  const [viewTab, setViewTab] = useState<'diagram' | 'sql' | 'api' | 'cost'>('diagram');
  const [showCodeEditor, setShowCodeEditor] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const mermaidRef = useRef<HTMLDivElement>(null);
  const refundedJobsRef = useRef<Set<string>>(new Set());
  const navigate = useNavigate();

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'base',
      themeVariables: {
        primaryColor: '#0f172a',
        primaryTextColor: '#f8fafc',
        primaryBorderColor: '#334155',
        lineColor: '#64748b',
        secondaryColor: '#1e293b',
        tertiaryColor: '#1e293b',
      },
      flowchart: {
        defaultRenderer: 'elk',
        curve: 'stepAfter',
      },
      securityLevel: 'strict',
      fontFamily: 'Inter, sans-serif',
    });
  }, []);

  const fetchHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/arch-kit/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setHistory(data.history || []);
    } catch {
      // Non-fatal
    }
  }, [user]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleRefund = useCallback(
    async (jobId: string | null) => {
      if (!jobId || isProcessingRefund || refundedJobsRef.current.has(jobId) || !user) return;
      refundedJobsRef.current.add(jobId);
      setIsProcessingRefund(true);

      try {
        const token = await user.getIdToken();
        const response = await fetch(`${API_URL}/api/arch-kit/refund`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ job_id: jobId, reason: 'parse_error' }),
        });

        const data = await response.json();
        if (data.success) {
          toast.success('Diagram render failed. Your 15 Vault Credits have been refunded.');
        } else {
          toast.error(data.error || 'Could not process refund.');
        }
      } catch (error) {
        console.error('Refund error:', error);
      } finally {
        setIsProcessingRefund(false);
      }
    },
    [isProcessingRefund, user]
  );

  useEffect(() => {
    let cancelled = false;
    const renderMermaid = async () => {
      if (mermaidCode && mermaidRef.current) {
        setRenderError(null);
        try {
          mermaidRef.current.innerHTML = '';
          const renderId = `mermaid-svg-${Date.now()}`;
          const { svg } = await mermaid.render(renderId, mermaidCode);
          if (!cancelled && mermaidRef.current) {
            mermaidRef.current.innerHTML = svg;
          }
        } catch (error) {
          if (cancelled) return;
          console.error('Mermaid Render Error:', error);
          setRenderError('Failed to render diagram. You can fix the Mermaid syntax in Code view or try generating again.');
          if (currentJobId && !showCodeEditor) {
            handleRefund(currentJobId);
          }
        }
      }
    };
    renderMermaid();
    return () => {
      cancelled = true;
    };
  }, [mermaidCode, currentJobId, showCodeEditor, handleRefund]);

  const handleLoadSample = () => {
    setCurrentJobId(null);
    setDiagramType('architecture');
    setDescription(SAMPLE_DESCRIPTION);
    setMermaidCode(SAMPLE_MERMAID);
    setSpecPack(SAMPLE_SPEC_PACK);
    setViewTab('diagram');
    setZoom(1);
    toast.success('Loaded sample cloud diagram + DB/API spec pack (0 Credits used)!');
  };

  const handleAutoFixSyntax = async () => {
    if (!mermaidCode) return;
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsFixingSyntax(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/arch-kit/fix-syntax`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mermaid_code: mermaidCode, error_message: renderError || '', diagram_type: diagramType }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not auto-fix');
      setRenderError(null);
      setMermaidCode(data.mermaid_code);
      toast.success('Mermaid syntax auto-repaired (0 Credits used)!');
    } catch (e: any) {
      toast.error(e.message || 'Auto-fix failed.');
    } finally {
      setIsFixingSyntax(false);
    }
  };

  const handleGenerateSpecPack = async () => {
    if (description.trim().length < 5) {
      toast.error('Please enter your system description first.');
      return;
    }
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsGeneratingSpec(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/arch-kit/spec-pack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ description, diagram_type: diagramType, mermaid_code: mermaidCode || '' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 402) navigate('/#pricing');
        throw new Error(data.error || 'Spec generation failed');
      }
      setSpecPack(data.spec_pack);
      setViewTab('sql');
      toast.success('Generated PostgreSQL Schema + REST API + Cost Breakdown!');
    } catch (e: any) {
      toast.error(e.message || 'Failed to generate spec pack.');
    } finally {
      setIsGeneratingSpec(false);
    }
  };

  const handleGenerate = async () => {
    if (!description.trim() || description.length < 5) {
      toast.error('Please enter a longer description.');
      return;
    }

    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    setIsGenerating(true);
    setMermaidCode(null);
    setCurrentJobId(null);
    setRenderError(null);
    setZoom(1);

    try {
      const token = await user.getIdToken();
      const response = await fetch(`${API_URL}/api/arch-kit/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ description, diagram_type: diagramType }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 402) {
          toast.error(data.error || 'Insufficient Vault Credits.');
          navigate('/#pricing');
        } else {
          throw new Error(data.error || 'Failed to generate diagram');
        }
      } else {
        toast.success(
          data.credits_deducted > 0
            ? `Generated! Deducted ${data.credits_deducted} Credits.`
            : 'Generated (Admin Access)!'
        );
        setCurrentJobId(data.job_id || null);
        setMermaidCode(data.mermaid_code);
        fetchHistory();
      }
    } catch (error: any) {
      console.error(error);
      toast.error(error.message || 'An error occurred during generation.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteHistory = async (jobId: string) => {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/arch-kit/history/${jobId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setHistory((prev) => prev.filter((item) => item.job_id !== jobId));
        toast.success('Diagram removed from history.');
      }
    } catch {
      toast.error('Failed to delete history item.');
    }
  };

  const copyCode = () => {
    if (mermaidCode) {
      navigator.clipboard.writeText(mermaidCode);
      toast.success('Mermaid code copied to clipboard!');
    }
  };

  const downloadSvg = () => {
    const svgElement = mermaidRef.current?.querySelector('svg');
    if (!svgElement) {
      toast.error('No SVG found to download.');
      return;
    }
    const svgData = new XMLSerializer().serializeToString(svgElement);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'architecture_diagram.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadPng = () => {
    const svgElement = mermaidRef.current?.querySelector('svg');
    if (!svgElement) {
      toast.error('No diagram found to export.');
      return;
    }
    const svgData = new XMLSerializer().serializeToString(svgElement);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = (img.width || 1200) * scale;
      canvas.height = (img.height || 800) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = 'architecture_diagram.png';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error('Failed to export PNG.');
    };
    img.src = url;
  };

  return (
    <div className="min-h-screen bg-slate-900 font-sans text-slate-100 flex flex-col">
      <SEOHead
        title="Technical Arch Kit | AI System Architecture & Mermaid Diagram Generator"
        description="Turn plain English into enterprise Mermaid.js architecture diagrams, sequence flows, and ER schemas with ELK layout, live code editing, and SVG/PNG export."
        path="/tool/arch-kit"
        keywords="System Architecture Diagram AI, Mermaid JS Generator, ELK Flowchart AI, Sequence Diagram Generator, ER Diagram AI"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'Technical Arch Kit',
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Web',
          url: 'https://tools.ikkish.in/tool/arch-kit',
        }}
      />

      <VaultNavbar />

      <main className="flex-grow pt-24 pb-20 px-6">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <Link to="/" className="p-2 hover:bg-slate-800 rounded-full transition-colors">
                <ArrowLeft size={24} className="text-slate-400" />
              </Link>
              <div>
                <h1 className="text-3xl font-bold text-white bg-clip-text text-transparent bg-gradient-to-r from-rose-400 to-red-500 flex items-center">
                  <Sparkles className="mr-3 text-rose-400" size={28} />
                  Technical Arch Kit
                </h1>
                <p className="text-slate-400 mt-1">
                  Generate Mermaid.js System Architecture, Sequence, and ER diagrams with ELK layout &amp; SVG/PNG export.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleLoadSample}
                className="flex items-center gap-2 px-4 py-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-xl text-sm font-bold text-rose-300 transition-colors"
              >
                <Play size={14} /> Try Sample Output
              </button>
              {user && (
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-sm font-semibold text-slate-200 transition-colors"
                >
                  <History size={16} />
                  History ({history.length})
                </button>
              )}
            </div>
          </div>

          {showHistory && history.length > 0 && (
            <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4">
              <h3 className="text-sm font-bold text-slate-300 mb-3">Recent Diagrams</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto">
                {history.map((item) => (
                  <div
                    key={item.job_id}
                    className="p-3 bg-slate-900/80 border border-slate-700 rounded-xl flex items-start justify-between gap-2"
                  >
                    <button
                      onClick={() => {
                        setCurrentJobId(null);
                        setMermaidCode(item.mermaid_code);
                        setDescription(item.description);
                        setDiagramType(item.diagram_type || 'architecture');
                        setShowHistory(false);
                      }}
                      className="text-left flex-1 min-w-0"
                    >
                      <span className="text-[10px] font-bold uppercase text-rose-400">{item.diagram_type}</span>
                      <p className="text-xs text-slate-200 truncate">{item.description}</p>
                    </button>
                    <button
                      onClick={() => handleDeleteHistory(item.job_id)}
                      className="text-slate-500 hover:text-rose-400 p-1"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-4">
              <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700/50 backdrop-blur-sm">
                <label className="block text-sm font-medium text-slate-300 mb-2">Diagram Type</label>
                <div className="grid grid-cols-2 gap-2 mb-4">
                  {(
                    [
                      ['architecture', 'Architecture'],
                      ['flowchart', 'Flowchart'],
                      ['sequence', 'Sequence'],
                      ['er', 'ER Diagram'],
                    ] as [DiagramType, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setDiagramType(val)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border transition-all ${
                        diagramType === val
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label className="block text-sm font-medium text-slate-300 mb-2">Describe your architecture</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. A React frontend connecting to a Flask API behind Cloudflare, saving data to Firestore and caching with Redis."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-4 text-slate-200 h-48 focus:ring-2 focus:ring-rose-500 focus:border-transparent resize-none"
                  maxLength={3000}
                />
                <div className="flex justify-between items-center mt-2 text-xs text-slate-500">
                  <span>{description.length}/3000</span>
                  <span className="text-rose-400 font-medium">15 Credits</span>
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={isGenerating || description.length < 5}
                  className="mt-6 w-full py-3 px-4 bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-400 hover:to-red-500 text-white rounded-xl font-medium transition-all shadow-[0_0_20px_rgba(244,63,94,0.3)] hover:shadow-[0_0_30px_rgba(244,63,94,0.5)] disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="animate-spin mr-2" size={20} /> Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2" size={20} /> Generate Diagram
                    </>
                  )}
                </button>
              </div>

              <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 flex items-start space-x-3 text-sm text-rose-200">
                <AlertTriangle size={20} className="text-rose-400 flex-shrink-0 mt-0.5" />
                <p>
                  If the AI generates invalid Mermaid syntax that fails to render, your 15 credits are{' '}
                  <strong>automatically refunded</strong>.
                </p>
              </div>
            </div>

            <div className="lg:col-span-2">
              <div className="bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden h-[620px] flex flex-col relative">
                <div className="bg-slate-800/80 border-b border-slate-700 p-4 flex flex-wrap justify-between items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['diagram', 'Diagram'],
                        ['sql', 'SQL Schema'],
                        ['api', 'REST API'],
                        ['cost', 'Cloud Cost'],
                      ] as const
                    ).map(([tId, tLabel]) => (
                      <button
                        key={tId}
                        onClick={() => setViewTab(tId)}
                        disabled={tId !== 'diagram' && !specPack}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-40 ${
                          viewTab === tId ? 'bg-rose-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                        }`}
                      >
                        {tLabel}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleGenerateSpecPack}
                      disabled={isGeneratingSpec || description.length < 5}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-bold text-white disabled:opacity-40 flex items-center gap-1.5"
                      title="Generate PostgreSQL DDL, REST endpoints & Cloud Cost"
                    >
                      {isGeneratingSpec ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
                      DB + API Spec (10 Cr)
                    </button>
                    <button
                      onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                      disabled={!mermaidCode || !!renderError}
                      className="p-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 disabled:opacity-40"
                      title="Zoom Out"
                    >
                      <ZoomOut size={16} />
                    </button>
                    <button
                      onClick={() => setZoom(1)}
                      disabled={!mermaidCode || !!renderError}
                      className="p-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 disabled:opacity-40"
                      title="Reset Zoom"
                    >
                      <RotateCcw size={16} />
                    </button>
                    <button
                      onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                      disabled={!mermaidCode || !!renderError}
                      className="p-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 disabled:opacity-40"
                      title="Zoom In"
                    >
                      <ZoomIn size={16} />
                    </button>
                    <button
                      onClick={() => setShowCodeEditor(!showCodeEditor)}
                      disabled={!mermaidCode}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                        showCodeEditor ? 'bg-rose-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                      }`}
                      title="Edit Mermaid Code"
                    >
                      <Code2 size={16} /> Code
                    </button>
                    <button
                      onClick={copyCode}
                      disabled={!mermaidCode || !!renderError}
                      className="p-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-slate-300 transition-colors disabled:opacity-40"
                      title="Copy Mermaid Code"
                    >
                      <Copy size={16} />
                    </button>
                    <button
                      onClick={downloadPng}
                      disabled={!mermaidCode || !!renderError}
                      className="px-3 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-white transition-colors disabled:opacity-40 flex items-center text-xs font-medium"
                      title="Download PNG"
                    >
                      <ImageDown size={16} className="mr-1.5" /> PNG
                    </button>
                    <button
                      onClick={downloadSvg}
                      disabled={!mermaidCode || !!renderError}
                      className="px-3 py-2 bg-rose-500 hover:bg-rose-600 rounded-lg text-white transition-colors disabled:opacity-40 flex items-center text-xs font-medium"
                      title="Download SVG"
                    >
                      <Download size={16} className="mr-1.5" /> SVG
                    </button>
                  </div>
                </div>

                {showCodeEditor && mermaidCode !== null && (
                  <div className="border-b border-slate-700 bg-slate-950 p-3">
                    <textarea
                      value={mermaidCode}
                      onChange={(e) => setMermaidCode(e.target.value)}
                      rows={6}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 font-mono text-xs text-emerald-300 focus:outline-none focus:ring-1 focus:ring-rose-500"
                    />
                  </div>
                )}

                <div className="flex-grow p-6 overflow-auto bg-slate-900/50 relative">
                  {!mermaidCode && !isGenerating && !renderError && (
                    <div className="absolute inset-0 text-slate-500 flex flex-col items-center justify-center text-center px-6">
                      <Sparkles size={48} className="mb-4 opacity-20" />
                      <p className="mb-4">Your generated architecture diagram will appear here.</p>
                      <button
                        onClick={handleLoadSample}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-rose-300 border border-rose-500/30 rounded-xl text-xs font-bold"
                      >
                        Load Sample Diagram (Free)
                      </button>
                    </div>
                  )}

                  {isGenerating && (
                    <div className="absolute inset-0 text-rose-400 flex flex-col items-center justify-center">
                      <Loader2 size={40} className="animate-spin mb-4" />
                      <p className="animate-pulse">AI is mapping your architecture...</p>
                    </div>
                  )}

                  {renderError && viewTab === 'diagram' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <div className="max-w-md p-6 bg-red-500/10 rounded-2xl border border-red-500/20 text-red-400">
                        <AlertTriangle size={48} className="mb-4 mx-auto text-red-500" />
                        <h4 className="text-lg font-bold mb-2">Syntax Error</h4>
                        <p className="text-sm opacity-90 mb-4">{renderError}</p>
                        <button
                          onClick={handleAutoFixSyntax}
                          disabled={isFixingSyntax}
                          className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
                        >
                          {isFixingSyntax ? <Loader2 size={14} className="animate-spin" /> : <Wrench size={14} />}
                          AI Auto-Fix Syntax (Free)
                        </button>
                      </div>
                    </div>
                  )}

                  {specPack && viewTab === 'sql' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                          <Database size={16} /> PostgreSQL Schema DDL
                        </h4>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(specPack.sql_schema || '');
                            toast.success('Copied SQL DDL!');
                          }}
                          className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold text-white"
                        >
                          Copy SQL
                        </button>
                      </div>
                      <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-emerald-300 whitespace-pre-wrap">
                        {specPack.sql_schema}
                      </pre>
                    </div>
                  )}

                  {specPack && viewTab === 'api' && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-bold uppercase tracking-wider text-blue-400 flex items-center gap-2 mb-3">
                        <Server size={16} /> REST API Contract
                      </h4>
                      {(specPack.api_endpoints || []).map((ep: any, i: number) => (
                        <div key={i} className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono text-xs font-bold">{ep.method}</span>
                            <code className="text-sm text-white font-mono">{ep.path}</code>
                          </div>
                          <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 px-2.5 py-0.5 rounded-full">{ep.auth}</span>
                          <p className="w-full text-xs text-slate-400 mt-1">{ep.purpose}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {specPack && viewTab === 'cost' && (
                    <div className="space-y-4">
                      <h4 className="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                        <DollarSign size={16} /> Estimated Cloud Infrastructure &amp; Scaling Notes
                      </h4>
                      <div className="grid sm:grid-cols-3 gap-3">
                        {(specPack.cloud_cost_estimate || []).map((c: any, i: number) => (
                          <div key={i} className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
                            <p className="text-xs text-slate-400">{c.component}</p>
                            <p className="text-lg font-black text-emerald-400 mt-1">{c.monthly_usd}</p>
                            <p className="text-[11px] text-slate-500 mt-1">{c.tier}</p>
                          </div>
                        ))}
                      </div>
                      <ul className="space-y-2 text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-xl p-4">
                        {(specPack.scaling_notes || []).map((n: string, i: number) => (
                          <li key={i}>• {n}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div
                    ref={mermaidRef}
                    style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                    className={`min-w-fit min-h-fit w-full flex justify-center transition-all duration-200 ${
                      isGenerating || renderError || viewTab !== 'diagram' ? 'opacity-0 hidden' : 'opacity-100'
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
