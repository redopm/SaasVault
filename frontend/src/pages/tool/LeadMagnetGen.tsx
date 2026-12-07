import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, FileText, Sparkles, Loader2, Copy, Download, CheckSquare, Printer, Play, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import SEOHead from '../../components/seo/SEOHead';
import { useAuth } from '../../context/useAuth';
import { API_URL } from '../../utils/api';

const SAMPLE_WP = {
  title: 'The 2026 B2B Churn Prevention Playbook',
  subtitle: 'How high-growth SaaS teams cut net dollar churn by 35% using predictive onboarding signals',
  executive_summary:
    'Most B2B SaaS churn happens quietly within the first 21 days after signup—long before a customer cancels their subscription. By tracking activation milestones and automating intervention workflows, revenue teams can recover up to 35% of at-risk ARR.',
  chapters: [
    {
      number: 1,
      title: 'Why First-30-Day Activation Predicts 12-Month Retention',
      key_takeaway: 'Accounts that hit their core value event within 72 hours retain at 3.1x higher rates.',
      body: 'Onboarding drop-off is rarely a product defect—it is usually an unclear next step. Instrumenting time-to-first-value turns guesswork into repeatable playbooks.',
      bullets: ['Define 1 undeniable Aha! metric per persona', 'Eliminate non-essential setup fields', 'Trigger guided checklists inside the app'],
    },
    {
      number: 2,
      title: 'Telemetry Signals Every RevOps Team Should Track',
      key_takeaway: 'Seat utilization drops precede cancellation tickets by an average of 42 days.',
      body: 'Combine product usage velocity with billing and support sentiment into a unified 0–100 account health index.',
      bullets: ['Weekly active seats vs licensed seats', 'API error spike alerts', 'Champion job-change tracking'],
    },
  ],
  action_checklist: [
    'Audit your signup-to-first-value funnel step by step',
    'Set up automated Slack alerts when weekly active usage drops >30%',
    'Launch a 14-day executive onboarding email sequence',
  ],
};

const ACCENT_COLORS = [
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Royal Blue', hex: '#2563eb' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Amber', hex: '#d97706' },
];

const SAMPLE_CAROUSEL = [
  { slide: 1, headline: 'Most SaaS Churn Happens Before Day 21', body: 'Customers rarely cancel in month 6—they quietly stop logging in during week 2.' },
  { slide: 2, headline: '3.1x Retention Predictor: Time-to-First-Value', body: 'Accounts reaching one concrete win inside 72 hours retain at 3x higher annual rates.' },
  { slide: 3, headline: '3 Telemetry Signals Your RevOps Team Needs', body: 'Track weekly active seats vs licensed seats, API errors, and champion job changes.' },
  { slide: 4, headline: 'Before vs After Automated Onboarding Signals', body: 'Replace generic drip emails with behavior-triggered executive playbooks.' },
  { slide: 5, headline: 'Get the Full 6-Chapter Churn Playbook', body: 'Comment "PLAYBOOK" or book a 15-min demo to access the full guide.' },
];

export default function LeadMagnetGen() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [productName, setProductName] = useState('');
  const [targetAudience, setTargetAudience] = useState('B2B SaaS Founders & VPs of Growth');
  const [topic, setTopic] = useState('');
  const [cta, setCta] = useState('Book a 15-min Strategy Demo');
  const [tone, setTone] = useState('Executive & Data-Driven');
  const [accentColor, setAccentColor] = useState('#0d9488');

  const [isGenerating, setIsGenerating] = useState(false);
  const [whitepaper, setWhitepaper] = useState<any>(null);
  const [markdown, setMarkdown] = useState('');
  const [htmlCode, setHtmlCode] = useState('');
  const [carousel, setCarousel] = useState<Array<{ slide: number; headline: string; body: string }>>([]);
  const [outputTab, setOutputTab] = useState<'whitepaper' | 'carousel'>('whitepaper');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const handleLoadSample = () => {
    setProductName('RevPulse AI');
    setTopic('How B2B SaaS teams reduce churn by 35% using predictive onboarding health scores');
    setWhitepaper(SAMPLE_WP);
    setMarkdown(`# ${SAMPLE_WP.title}\n\n*${SAMPLE_WP.subtitle}*\n\n## Executive Summary\n${SAMPLE_WP.executive_summary}`);
    setHtmlCode(
      `<!doctype html><html><body style="font-family:Inter,Arial,sans-serif;max-width:800px;margin:28px auto;padding:0 24px;color:#0f172a;"><div style="background:#0f172a;color:#fff;padding:36px;border-radius:16px;border-top:6px solid ${accentColor};margin-bottom:24px;"><h1 style="margin:0 0 8px 0;">${SAMPLE_WP.title}</h1><p style="color:#cbd5e1;margin:0;">${SAMPLE_WP.subtitle}</p></div><h2>Executive Summary</h2><p>${SAMPLE_WP.executive_summary}</p></body></html>`
    );
    setCarousel(SAMPLE_CAROUSEL);
    setOutputTab('whitepaper');
    toast.success('Loaded sample whitepaper + 5-slide LinkedIn carousel (0 Credits used)!');
  };

  const handleGenerate = async () => {
    if (productName.trim().length < 2 || topic.trim().length < 5) {
      toast.error('Please enter your product name and whitepaper topic.');
      return;
    }
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    setIsGenerating(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/tools/lead-magnet/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          product_name: productName,
          target_audience: targetAudience,
          topic,
          cta,
          tone,
          accent_color: accentColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 402) {
          toast.error(data.error || 'Insufficient credits (Requires 20).');
          navigate('/#pricing');
          return;
        }
        throw new Error(data.error || 'Failed to generate whitepaper');
      }

      setWhitepaper(data.whitepaper);
      setMarkdown(data.markdown || '');
      setHtmlCode(data.html_code || '');
      setCarousel(data.linkedin_carousel || []);
      setOutputTab('whitepaper');
      toast.success(
        data.credits_deducted > 0
          ? `Whitepaper generated! Deducted ${data.credits_deducted} Credits.`
          : 'Whitepaper generated (Admin Access)!'
      );
      await refreshProfile();
    } catch (err: any) {
      toast.error(err.message || 'Generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyMarkdown = () => {
    if (!markdown) return;
    navigator.clipboard.writeText(markdown);
    toast.success('Markdown whitepaper copied!');
  };

  const downloadHtml = () => {
    if (!htmlCode) return;
    const blob = new Blob([htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(productName || 'b2b').toLowerCase().replace(/\s+/g, '-')}-whitepaper.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const printAsPdf = () => {
    if (!htmlCode) return;
    const win = window.open('', '_blank');
    if (!win) {
      toast.error('Please allow popups to save/print PDF.');
      return;
    }
    win.document.write(htmlCode);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans flex flex-col">
      <SEOHead
        title="B2B Lead Magnet Whitepaper Generator | AI Whitepaper & PDF Builder"
        description="Generate structured 6-chapter executive B2B whitepapers and lead magnets for your SaaS with Markdown, HTML, and print-ready PDF export."
        path="/tool/lead-magnet"
        keywords="B2B Lead Magnet Generator, AI Whitepaper Generator, SaaS Content Marketing Tool, PDF Lead Magnet Builder"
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
                <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                  <FileText className="text-cyan-400" size={28} />
                  B2B Lead Magnet Generator
                </h1>
                <p className="text-slate-400 mt-1">
                  Create a structured 6-chapter whitepaper with Markdown, HTML, and PDF export.
                </p>
              </div>
            </div>

            <button
              onClick={handleLoadSample}
              className="flex items-center gap-2 px-4 py-2 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 rounded-xl text-sm font-bold text-cyan-300 transition-colors"
            >
              <Play size={14} /> Try Sample Output
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700/50 space-y-4 h-fit">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Product / Brand Name</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g. RevPulse AI"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Target Audience</label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Whitepaper Topic</label>
                <textarea
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  rows={4}
                  placeholder="e.g. How B2B SaaS teams reduce churn by 35% using predictive onboarding health scores in 2026"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Call To Action</label>
                <input
                  type="text"
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Tone</label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                >
                  <option>Executive &amp; Data-Driven</option>
                  <option>Technical &amp; Architectural</option>
                  <option>Contrarian &amp; Bold</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Brand Cover Color</label>
                <div className="flex items-center gap-2.5">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setAccentColor(c.hex)}
                      title={c.name}
                      style={{ backgroundColor: c.hex }}
                      className={`w-7 h-7 rounded-full transition-transform ${
                        accentColor === c.hex ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-between text-xs text-slate-400">
                <span>6 Chapters + LinkedIn Carousel</span>
                <span className="text-cyan-400 font-bold">20 Credits</span>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg"
              >
                {isGenerating ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                {isGenerating ? 'Writing Whitepaper...' : 'Generate Whitepaper'}
              </button>
            </div>

            <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden flex flex-col min-h-[600px]">
              <div className="bg-slate-800/80 border-b border-slate-700 px-5 py-3.5 flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setOutputTab('whitepaper')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      outputTab === 'whitepaper' ? 'bg-cyan-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    Whitepaper
                  </button>
                  <button
                    onClick={() => setOutputTab('carousel')}
                    disabled={carousel.length === 0}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 ${
                      outputTab === 'carousel' ? 'bg-cyan-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Share2 size={13} /> LinkedIn Carousel ({carousel.length})
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={copyMarkdown}
                    disabled={!markdown}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold text-slate-200 disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Copy size={14} /> Copy MD
                  </button>
                  <button
                    onClick={downloadHtml}
                    disabled={!htmlCode}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold text-slate-200 disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Download size={14} /> HTML
                  </button>
                  <button
                    onClick={printAsPdf}
                    disabled={!htmlCode}
                    className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-xs font-bold text-white disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Printer size={14} /> Save PDF
                  </button>
                </div>
              </div>

              <div className="flex-1 p-6 overflow-y-auto">
                {!whitepaper && !isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center py-24">
                    <FileText size={48} className="mb-4 opacity-20" />
                    <p className="mb-4">Your 6-chapter B2B whitepaper &amp; lead magnet will appear here.</p>
                    <button
                      onClick={handleLoadSample}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-bold"
                    >
                      Load Sample Whitepaper (Free)
                    </button>
                  </div>
                )}

                {isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-cyan-400 py-24">
                    <Loader2 size={40} className="animate-spin mb-4" />
                    <p className="animate-pulse">Researching &amp; drafting your B2B whitepaper...</p>
                  </div>
                )}

                {whitepaper && !isGenerating && outputTab === 'carousel' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white">5-Slide LinkedIn Promo Carousel</h3>
                      <button
                        onClick={() => {
                          const txt = carousel.map((s) => `Slide ${s.slide}: ${s.headline}\n${s.body}`).join('\n\n');
                          navigator.clipboard.writeText(txt);
                          toast.success('Copied all 5 LinkedIn carousel slides!');
                        }}
                        className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-600 rounded-lg text-xs font-bold text-white flex items-center gap-1.5"
                      >
                        <Copy size={13} /> Copy All Slides
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {carousel.map((s) => (
                        <div key={s.slide} className="p-5 bg-slate-900 border border-slate-700 rounded-2xl space-y-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-cyan-400">
                            Slide {s.slide} / {carousel.length}
                          </span>
                          <h4 className="text-base font-extrabold text-white">{s.headline}</h4>
                          <p className="text-xs text-slate-300 leading-relaxed">{s.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {whitepaper && !isGenerating && outputTab === 'whitepaper' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-3xl font-black text-white">{whitepaper.title}</h2>
                      <p className="text-slate-400 mt-1">{whitepaper.subtitle}</p>
                    </div>

                    <div className="p-5 bg-slate-900/80 border border-cyan-500/20 rounded-2xl">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-400 mb-2">Executive Summary</h3>
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                        {whitepaper.executive_summary}
                      </p>
                    </div>

                    <div className="space-y-4">
                      {(whitepaper.chapters || []).map((ch: any) => (
                        <div key={ch.number} className="p-5 bg-slate-900/60 border border-slate-700 rounded-2xl space-y-2">
                          <span className="text-xs font-bold text-cyan-400 uppercase">Chapter {ch.number}</span>
                          <h4 className="text-lg font-bold text-white">{ch.title}</h4>
                          <p className="text-xs font-semibold text-teal-300 bg-teal-500/10 border border-teal-500/20 px-3 py-2 rounded-lg">
                            Key Takeaway: {ch.key_takeaway}
                          </p>
                          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{ch.body}</p>
                          <ul className="list-disc pl-5 text-xs text-slate-400 space-y-1 pt-1">
                            {(ch.bullets || []).map((b: string, idx: number) => (
                              <li key={idx}>{b}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    {(whitepaper.action_checklist || []).length > 0 && (
                      <div className="p-5 bg-slate-900/70 border border-slate-700 rounded-2xl">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 mb-3 flex items-center gap-2">
                          <CheckSquare size={16} /> Action Checklist
                        </h3>
                        <ul className="space-y-2 text-sm text-slate-300">
                          {whitepaper.action_checklist.map((item: string, i: number) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="text-emerald-400">☐</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onSuccess={() => setIsAuthModalOpen(false)} />
    </div>
  );
}
