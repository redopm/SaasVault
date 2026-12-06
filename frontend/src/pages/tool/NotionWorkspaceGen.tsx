import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Briefcase, Sparkles, Loader2, Copy, Download, Database } from 'lucide-react';
import toast from 'react-hot-toast';
import VaultNavbar from '../../components/vault/VaultNavbar';
import AuthModal from '../../components/auth/AuthModal';
import { useAuth } from '../../context/useAuth';
import { API_URL } from '../../utils/api';

export default function NotionWorkspaceGen() {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('B2B SaaS');
  const [teamSize, setTeamSize] = useState('5-20');
  const [goals, setGoals] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [workspace, setWorkspace] = useState<any>(null);
  const [combinedMarkdown, setCombinedMarkdown] = useState('');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const handleGenerate = async () => {
    if (companyName.trim().length < 2) {
      toast.error('Please enter your company or workspace name.');
      return;
    }
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    setIsGenerating(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`${API_URL}/api/tools/notion-workspace/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          company_name: companyName,
          industry,
          team_size: teamSize,
          goals,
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

      setWorkspace(data.workspace);
      setCombinedMarkdown(data.combined_markdown || '');
      toast.success(
        data.credits_deducted > 0
          ? `Workspace generated! Deducted ${data.credits_deducted} Credits.`
          : 'Workspace generated (Admin Access)!'
      );
      await refreshProfile();
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate Notion workspace.');
    } finally {
      setIsGenerating(false);
    }
  };

  const copyMarkdown = () => {
    if (!combinedMarkdown) return;
    navigator.clipboard.writeText(combinedMarkdown);
    toast.success('Notion Markdown copied — paste directly into Notion!');
  };

  const downloadMarkdown = () => {
    if (!combinedMarkdown) return;
    const blob = new Blob([combinedMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(companyName || 'notion').toLowerCase().replace(/\s+/g, '-')}-workspace.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans flex flex-col">
      <Helmet>
        <title>Notion Workspace Generator | SaaS Vault</title>
        <meta name="description" content="AI generates a complete, Notion-ready company workspace, pages, and databases." />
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
                <Briefcase className="text-orange-400" size={28} />
                Notion Workspace Generator
              </h1>
              <p className="text-slate-400 mt-1">
                Generate a Notion-import-ready company OS with pages, database schemas, and SOPs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700/50 space-y-4 h-fit">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Company / Workspace Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Acme Labs"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Industry</label>
                <input
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Team Size</label>
                <select
                  value={teamSize}
                  onChange={(e) => setTeamSize(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
                >
                  <option value="Solo Founder">Solo Founder</option>
                  <option value="2-5">2-5</option>
                  <option value="5-20">5-20</option>
                  <option value="20-100">20-100</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">Workflows & Goals</label>
                <textarea
                  value={goals}
                  onChange={(e) => setGoals(e.target.value)}
                  rows={4}
                  placeholder="e.g. Product sprints, B2B sales CRM, customer onboarding SOPs, quarterly OKRs"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-sm text-white resize-none"
                />
              </div>

              <div className="flex justify-between text-xs text-slate-400">
                <span>5 Pages + 3 Databases</span>
                <span className="text-orange-400 font-bold">15 Credits</span>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-400 hover:to-red-400 text-white font-bold rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg"
              >
                {isGenerating ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                {isGenerating ? 'Architecting Workspace...' : 'Generate Workspace'}
              </button>
            </div>

            <div className="lg:col-span-2 bg-slate-800/30 border border-slate-700/50 rounded-2xl overflow-hidden flex flex-col min-h-[600px]">
              <div className="bg-slate-800/80 border-b border-slate-700 px-5 py-3.5 flex justify-between items-center">
                <h3 className="font-medium text-slate-200">Notion Blueprint</h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={copyMarkdown}
                    disabled={!combinedMarkdown}
                    className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold text-slate-200 disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Copy size={14} /> Copy for Notion
                  </button>
                  <button
                    onClick={downloadMarkdown}
                    disabled={!combinedMarkdown}
                    className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 rounded-lg text-xs font-bold text-white disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Download size={14} /> Export .md
                  </button>
                </div>
              </div>

              <div className="flex-1 p-6 overflow-y-auto">
                {!workspace && !isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 text-center py-24">
                    <Briefcase size={48} className="mb-4 opacity-20" />
                    <p>Your custom Notion workspace pages & database schemas will appear here.</p>
                  </div>
                )}

                {isGenerating && (
                  <div className="h-full flex flex-col items-center justify-center text-orange-400 py-24">
                    <Loader2 size={40} className="animate-spin mb-4" />
                    <p className="animate-pulse">Designing pages, databases, and SOPs...</p>
                  </div>
                )}

                {workspace && !isGenerating && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-3xl font-black text-white">{workspace.workspace_name}</h2>
                      <p className="text-slate-400 text-sm mt-1">{workspace.overview}</p>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-wider text-orange-400 mb-3">Workspace Pages</h3>
                      <div className="space-y-3">
                        {(workspace.pages || []).map((page: any, i: number) => (
                          <div key={i} className="p-4 bg-slate-900/70 border border-slate-700 rounded-xl space-y-2">
                            <div className="flex items-center justify-between">
                              <h4 className="font-bold text-white">
                                {page.icon} {page.title}
                              </h4>
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-orange-500/15 text-orange-300">
                                {page.category}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">{page.description}</p>
                            <pre className="text-xs text-slate-300 bg-slate-950 p-3 rounded-lg whitespace-pre-wrap font-mono">
                              {page.markdown_content}
                            </pre>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3 flex items-center gap-2">
                        <Database size={16} /> Relational Databases
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-4">
                        {(workspace.databases || []).map((dbItem: any, i: number) => (
                          <div key={i} className="p-4 bg-slate-900/70 border border-slate-700 rounded-xl space-y-2">
                            <h4 className="font-bold text-white">{dbItem.name}</h4>
                            <p className="text-xs text-slate-400">{dbItem.purpose}</p>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {(dbItem.properties || []).map((prop: any, idx: number) => (
                                <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                                  {prop.name}: <span className="text-orange-300">{prop.type}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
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
