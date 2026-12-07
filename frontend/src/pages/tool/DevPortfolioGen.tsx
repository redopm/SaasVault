import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Code, Sparkles, Loader2, Copy, Download, Eye, Code2, Monitor, Smartphone, Play, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import SEOHead from '../../components/seo/SEOHead';
import { useAuth } from '../../context/useAuth';
import { API_URL } from '../../utils/api';

const SAMPLE_PORTFOLIO = {
  name: 'Aarav Sharma',
  headline: 'Staff Full-Stack Engineer building resilient AI & Fintech systems.',
  about:
    '8+ years architecting distributed APIs, low-latency payment pipelines, and developer tools scaling to 2M+ monthly users.',
  skills: ['TypeScript', 'React', 'Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Docker', 'AWS'],
  projects: [
    {
      name: 'PulsePay Ledger',
      description: 'Idempotent double-entry payment engine processing 40K+ daily transactions.',
      impact: '99.99% uptime · 18ms p95 latency',
      tech: ['Python', 'PostgreSQL', 'Redis'],
      url: 'https://github.com/aaravsharma/pulsepay-ledger',
    },
    {
      name: 'EdgeTrace APM',
      description: 'Open-source distributed tracing collector with ClickHouse storage.',
      impact: '1.8K GitHub Stars',
      tech: ['TypeScript', 'ClickHouse', 'Docker'],
      url: 'https://github.com/aaravsharma/edgetrace-apm',
    },
  ],
  experience: [
    {
      role: 'Staff Software Engineer',
      company: 'FinStack Global',
      period: '2023 – Present',
      summary: 'Led core checkout architecture and reduced cloud compute spend by 38%.',
    },
  ],
  contact: 'aarav@example.dev · github.com/aaravsharma',
};

const SAMPLE_HTML = `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Aarav Sharma — Portfolio</title><script src="https://cdn.tailwindcss.com"></script></head><body style="background:#020617;color:#f8fafc" class="min-h-screen font-sans antialiased px-6 py-14"><main class="max-w-4xl mx-auto space-y-12"><header class="space-y-4"><p class="text-xs font-bold uppercase tracking-widest text-teal-400">Staff Full-Stack Engineer</p><h1 class="text-5xl font-black tracking-tight">Aarav Sharma</h1><p class="text-xl text-slate-400">Staff Full-Stack Engineer building resilient AI &amp; Fintech systems.</p><p class="text-base text-slate-400 max-w-2xl">8+ years architecting distributed APIs, low-latency payment pipelines, and developer tools scaling to 2M+ monthly users.</p><div class="flex flex-wrap gap-2 pt-2"><span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-white/10 text-teal-300">TypeScript</span><span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-white/10 text-teal-300">React</span><span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-white/10 text-teal-300">Python</span><span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-white/10 text-teal-300">PostgreSQL</span><span class="px-3 py-1 rounded-full text-xs font-semibold bg-slate-900 border border-white/10 text-teal-300">AWS</span></div></header><section class="space-y-4"><h2 class="text-2xl font-bold">Featured Projects</h2><div class="grid md:grid-cols-2 gap-5"><div class="p-6 rounded-2xl bg-slate-900 border border-white/10"><h3 class="text-lg font-bold mb-2">PulsePay Ledger</h3><p class="text-sm text-slate-400 mb-3">Idempotent double-entry payment engine processing 40K+ daily transactions.</p><div class="text-xs font-semibold text-teal-400">99.99% uptime · 18ms p95 latency</div></div><div class="p-6 rounded-2xl bg-slate-900 border border-white/10"><h3 class="text-lg font-bold mb-2">EdgeTrace APM</h3><p class="text-sm text-slate-400 mb-3">Open-source distributed tracing collector with ClickHouse storage.</p><div class="text-xs font-semibold text-teal-400">1.8K GitHub Stars</div></div></div></section></main></body></html>`;

const SAMPLE_RESUME_HTML = `<!doctype html><html><head><meta charset="utf-8"><title>Aarav Sharma — ATS Resume</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:28px auto;color:#0f172a;line-height:1.45}h1{font-size:24px;margin:0}h2{font-size:12px;text-transform:uppercase;border-bottom:1.5px solid #0f172a;padding-bottom:3px;margin:16px 0 8px}</style></head><body><h1>Aarav Sharma</h1><div><strong>Staff Full-Stack Engineer</strong> · aarav@example.dev · github.com/aaravsharma</div><h2>Summary</h2><p>8+ years architecting distributed APIs, low-latency payment pipelines, and developer tools scaling to 2M+ monthly users.</p><h2>Technical Skills</h2><p>TypeScript, React, Python, FastAPI, PostgreSQL, Redis, Docker, AWS</p><h2>Experience</h2><p><strong>Staff Software Engineer — FinStack Global</strong> (2023 – Present): Led core checkout architecture and reduced cloud compute spend by 38%.</p><h2>Selected Projects</h2><p><strong>PulsePay Ledger</strong> (99.99% uptime): Idempotent double-entry payment engine processing 40K+ daily transactions.</p><p><strong>EdgeTrace APM</strong> (1.8K Stars): Open-source distributed tracing collector with ClickHouse storage.</p></body></html>`;

export default function DevPortfolioGen() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [githubUsername, setGithubUsername] = useState('');
  const [role, setRole] = useState('Senior Full-Stack Engineer');
  const [skills, setSkills] = useState('TypeScript, React, Python, PostgreSQL, AWS');
  const [bio, setBio] = useState('');
  const [theme, setTheme] = useState<'midnight' | 'emerald' | 'minimal'>('midnight');

  const [isGenerating, setIsGenerating] = useState(false);
  const [portfolio, setPortfolio] = useState<any>(null);
  const [htmlCode, setHtmlCode] = useState<string>('');
  const [resumeHtml, setResumeHtml] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'iframe' | 'cards' | 'html'>('iframe');
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const handleLoadSample = () => {
    setGithubUsername('aaravsharma');
    setBio('8+ years building distributed fintech & AI developer infrastructure.');
    setPortfolio(SAMPLE_PORTFOLIO);
    setHtmlCode(SAMPLE_HTML);
    setResumeHtml(SAMPLE_RESUME_HTML);
    setActiveTab('iframe');
    toast.success('Loaded sample live website & ATS resume (0 Credits used)!');
  };

  const handleGenerate = async () => {
    if (!githubUsername.trim() && bio.trim().length < 10) {
      toast.error('Enter a GitHub username or a short bio (10+ chars).');
      return;
    }
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    setIsGenerating(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/tools/dev-portfolio/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          github_username: githubUsername,
          role,
          skills,
          bio,
          theme,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 402) {
          toast.error(data.error || 'Insufficient credits (Requires 15).');
          navigate('/#pricing');
          return;
        }
        throw new Error(data.error || 'Generation failed');
      }

      setPortfolio(data.portfolio);
      setHtmlCode(data.html_code || '');
      setResumeHtml(data.resume_html || '');
      setActiveTab('iframe');
      toast.success(
        data.credits_deducted > 0
          ? `Portfolio generated! Deducted ${data.credits_deducted} Credits.`
          : 'Portfolio generated (Admin Access)!'
      );
      await refreshProfile();
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate portfolio.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyHtml = () => {
    if (!htmlCode) return;
    navigator.clipboard.writeText(htmlCode);
    toast.success('Deployable HTML copied!');
  };

  const downloadHtml = () => {
    if (!htmlCode) return;
    const blob = new Blob([htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Downloaded index.html — drag & drop onto Netlify Drop to publish in 10 seconds!');
  };

  const printAtsResume = () => {
    if (!resumeHtml) return;
    const w = window.open('', '_blank');
    if (!w) {
      toast.error('Please allow popups to export ATS Resume PDF.');
      return;
    }
    w.document.open();
    w.document.write(resumeHtml);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans flex flex-col">
      <SEOHead
        title="Senior Dev Portfolio Generator | GitHub to Deployable HTML Portfolio"
        description="Auto-generate a deployable senior developer portfolio from your GitHub profile and repos with live Desktop/Mobile iframe preview and instant HTML export."
        path="/tool/dev-portfolio"
        keywords="Developer Portfolio Generator, GitHub Portfolio AI, Software Engineer Portfolio HTML, Resume Website Builder"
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
                  <Code className="text-blue-400" size={28} />
                  Senior Dev Portfolio Generator
                </h1>
                <p className="text-slate-400 mt-1">
                  Turn your GitHub repos and engineering notes into a live, deployable HTML portfolio.
                </p>
              </div>
            </div>

            <button
              onClick={handleLoadSample}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 rounded-xl text-sm font-bold text-blue-300 transition-colors"
            >
              <Play size={14} /> Try Sample Output
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700/50 space-y-4 h-fit">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">GitHub Username</label>
                <input
                  type="text"
                  value={githubUsername}
                  onChange={(e) => setGithubUsername(e.target.value)}
                  placeholder="e.g. torvalds"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Target Role</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Core Skills</label>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Theme</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['midnight', 'emerald', 'minimal'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`py-2 rounded-lg text-xs font-bold capitalize border ${
                        theme === t
                          ? 'bg-blue-500/20 border-blue-500 text-blue-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Experience / Bio Notes</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={4}
                  placeholder="Briefly describe your past roles, achievements, or flagship projects..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white resize-none"
                />
              </div>

              <div className="flex justify-between text-xs text-slate-400">
                <span>Includes live GitHub repo sync</span>
                <span className="text-blue-400 font-bold">15 Credits</span>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full py-3.5 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg"
              >
                {isGenerating ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                {isGenerating ? 'Building Portfolio...' : 'Generate Portfolio'}
              </button>
            </div>

            {/* Live Iframe + Cards + Source Panel */}
            <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden flex flex-col min-h-[620px]">
              <div className="bg-slate-800/80 border-b border-slate-700 px-5 py-3.5 flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('iframe')}
                    disabled={!htmlCode}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 ${
                      activeTab === 'iframe' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Eye size={14} /> Live Site
                  </button>
                  <button
                    onClick={() => setActiveTab('cards')}
                    disabled={!portfolio}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-40 ${
                      activeTab === 'cards' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    Structured View
                  </button>
                  <button
                    onClick={() => setActiveTab('html')}
                    disabled={!htmlCode}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 ${
                      activeTab === 'html' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Code2 size={14} /> HTML
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {activeTab === 'iframe' && htmlCode && (
                    <div className="flex bg-slate-900 rounded-lg p-0.5 border border-slate-700 mr-1">
                      <button
                        onClick={() => setViewport('desktop')}
                        className={`p-1.5 rounded ${viewport === 'desktop' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                        title="Desktop View"
                      >
                        <Monitor size={14} />
                      </button>
                      <button
                        onClick={() => setViewport('mobile')}
                        className={`p-1.5 rounded ${viewport === 'mobile' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}
                        title="Mobile View (390px)"
                      >
                        <Smartphone size={14} />
                      </button>
                    </div>
                  )}
                  <button
                    onClick={copyHtml}
                    disabled={!htmlCode}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold text-slate-200 disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Copy size={14} /> Copy
                  </button>
                  <button
                    onClick={printAtsResume}
                    disabled={!resumeHtml}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-bold text-white disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Printer size={14} /> Save ATS Resume PDF
                  </button>
                  <button
                    onClick={downloadHtml}
                    disabled={!htmlCode}
                    className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 rounded-lg text-xs font-bold text-white disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Download size={14} /> Download index.html
                  </button>
                </div>
              </div>

              <div className="flex-1 p-5 overflow-y-auto flex flex-col">
                {!portfolio && !isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center py-24">
                    <Code size={48} className="mb-4 opacity-20" />
                    <p className="mb-4">Enter your GitHub username or bio to generate a senior-level portfolio.</p>
                    <button
                      onClick={handleLoadSample}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-bold"
                    >
                      Preview Sample Portfolio (Free)
                    </button>
                  </div>
                )}

                {isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-blue-400 py-24">
                    <Loader2 size={40} className="animate-spin mb-4" />
                    <p className="animate-pulse">Fetching GitHub repos &amp; crafting portfolio...</p>
                  </div>
                )}

                {htmlCode && !isGenerating && activeTab === 'iframe' && (
                  <div className="flex-1 flex flex-col items-center">
                    <iframe
                      title="Generated Developer Portfolio Preview"
                      srcDoc={htmlCode}
                      sandbox="allow-scripts"
                      className={`border border-slate-700 rounded-xl bg-slate-950 transition-all duration-300 ${
                        viewport === 'mobile' ? 'w-[390px] h-[540px]' : 'w-full h-[540px]'
                      }`}
                    />
                    <p className="text-[11px] text-slate-400 mt-2">
                      Tip: Download <code className="text-blue-300">index.html</code> and drag-and-drop onto Netlify Drop for a live URL in 10s.
                    </p>
                  </div>
                )}

                {portfolio && !isGenerating && activeTab === 'cards' && (
                  <div className="space-y-8">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-widest text-blue-400">{role}</span>
                      <h2 className="text-4xl font-black text-white mt-1">{portfolio.name}</h2>
                      <p className="text-lg text-slate-300 mt-2">{portfolio.headline}</p>
                      <p className="text-sm text-slate-400 mt-3 leading-relaxed">{portfolio.about}</p>
                      <div className="flex flex-wrap gap-2 mt-4">
                        {(portfolio.skills || []).map((s: string, i: number) => (
                          <span
                            key={i}
                            className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-bold rounded-full"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-white mb-3">Featured Projects</h3>
                      <div className="grid sm:grid-cols-2 gap-4">
                        {(portfolio.projects || []).map((p: any, i: number) => (
                          <div key={i} className="p-4 bg-slate-900/70 border border-slate-700 rounded-xl">
                            <h4 className="font-bold text-white">{p.name}</h4>
                            <p className="text-xs text-slate-400 mt-1">{p.description}</p>
                            {p.impact && <p className="text-xs text-teal-400 font-semibold mt-2">{p.impact}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {portfolio && !isGenerating && activeTab === 'html' && (
                  <pre className="bg-slate-950 p-4 rounded-xl text-xs font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap">
                    {htmlCode}
                  </pre>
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
