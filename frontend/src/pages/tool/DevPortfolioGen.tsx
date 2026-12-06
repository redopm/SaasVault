import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Code, Sparkles, Loader2, Copy, Download, Eye, Code2 } from 'lucide-react';
import toast from 'react-hot-toast';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import { useAuth } from '../../context/useAuth';
import { API_URL } from '../../utils/api';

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
  const [activeTab, setActiveTab] = useState<'preview' | 'html'>('preview');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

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
    a.download = 'developer-portfolio.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans flex flex-col">
      <Helmet>
        <title>Senior Dev Portfolio Generator | SaaS Vault</title>
        <meta name="description" content="Auto-generate a deployable senior developer portfolio from your GitHub profile and bio." />
      </Helmet>
      <VaultNavbar />

      <main className="flex-grow pt-24 pb-20 px-6">
        <div className="max-w-6xl mx-auto space-y-8">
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
                Turn your GitHub repos and engineering notes into a deployable HTML portfolio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Input Panel */}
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

            {/* Preview / HTML Panel */}
            <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden flex flex-col min-h-[600px]">
              <div className="bg-slate-800/80 border-b border-slate-700 px-5 py-3.5 flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('preview')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                      activeTab === 'preview' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Eye size={14} /> Preview
                  </button>
                  <button
                    onClick={() => setActiveTab('html')}
                    disabled={!htmlCode}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 ${
                      activeTab === 'html' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Code2 size={14} /> HTML Source
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={copyHtml}
                    disabled={!htmlCode}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold text-slate-200 disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Copy size={14} /> Copy HTML
                  </button>
                  <button
                    onClick={downloadHtml}
                    disabled={!htmlCode}
                    className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 rounded-lg text-xs font-bold text-white disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Download size={14} /> Download HTML
                  </button>
                </div>
              </div>

              <div className="flex-1 p-6 overflow-y-auto">
                {!portfolio && !isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center py-24">
                    <Code size={48} className="mb-4 opacity-20" />
                    <p>Enter your GitHub username or bio to generate a senior-level portfolio.</p>
                  </div>
                )}

                {isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-blue-400 py-24">
                    <Loader2 size={40} className="animate-spin mb-4" />
                    <p className="animate-pulse">Fetching GitHub repos & crafting portfolio...</p>
                  </div>
                )}

                {portfolio && !isGenerating && activeTab === 'preview' && (
                  <div className="space-y-8">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-widest text-blue-400">{role}</span>
                      <h2 className="text-4xl font-black text-white mt-1">{portfolio.name}</h2>
                      <p className="text-lg text-slate-300 mt-2">{portfolio.headline}</p>
                      <p className="text-sm text-slate-400 mt-3 leading-relaxed">{portfolio.about}</p>
                      <div className="flex flex-wrap gap-2 mt-4">
                        {(portfolio.skills || []).map((s: string, i: number) => (
                          <span key={i} className="px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-bold rounded-full">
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

                    <div>
                      <h3 className="text-lg font-bold text-white mb-3">Experience</h3>
                      <div className="space-y-3">
                        {(portfolio.experience || []).map((ex: any, i: number) => (
                          <div key={i} className="p-4 bg-slate-900/70 border border-slate-700 rounded-xl">
                            <div className="flex justify-between items-center gap-2">
                              <strong className="text-sm text-white">
                                {ex.role} · {ex.company}
                              </strong>
                              <span className="text-xs text-blue-400">{ex.period}</span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">{ex.summary}</p>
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
