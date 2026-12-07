import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles, Layers, TrendingUp, Cpu, CreditCard, ArrowRight } from 'lucide-react';
import VaultNavbar from '../../../components/vault/VaultNavbar';
import SEOHead from '../../../components/seo/SEOHead';
import { TEMPLATES } from '../../../templates';

const TEARDOWNS = [
  {
    id: 'b2b-saas',
    title: 'B2B SaaS Seed Blueprint',
    category: 'B2B SaaS',
    icon: <Layers className="text-teal-400" size={24} />,
    summary: 'Clear problem-solution-traction arc tailored for enterprise buyers and seed VCs.',
    highlights: [
      'Quantifies customer pain in $ and hours lost on Slide 2',
      '15-minute onboarding story on Slide 4 removes enterprise friction',
      'Leads Traction with net-dollar retention & zero churn',
    ],
    templateIndex: 0,
  },
  {
    id: 'd2c-consumer',
    title: 'Consumer & D2C Hyper-Growth Blueprint',
    category: 'D2C / E-commerce',
    icon: <TrendingUp className="text-amber-400" size={24} />,
    summary: 'Focuses on repeat purchase cohorts, viral CAC payback, and retail margin expansion.',
    highlights: [
      'Subscription-first unit economics & LTV:CAC breakdown',
      'MoM revenue compounding trajectory chart',
      'Clear 18-month retail & channel milestone on The Ask',
    ],
    templateIndex: 10,
  },
  {
    id: 'ai-deeptech',
    title: 'AI & DeepTech Series A Blueprint',
    category: 'AI & DeepTech',
    icon: <Cpu className="text-purple-400" size={24} />,
    summary: 'Built for AI infrastructure startups proving proprietary data moats and enterprise pilots.',
    highlights: [
      'Explains why the foundation-model timing window is right now',
      'Highlights benchmarked resolution accuracy vs legacy tools',
      'Showcases ex-DeepMind/FAANG technical moat on Team slide',
    ],
    templateIndex: 20,
  },
  {
    id: 'fintech-infra',
    title: 'FinTech & Payments Blueprint',
    category: 'Fintech',
    icon: <CreditCard className="text-emerald-400" size={24} />,
    summary: 'Regulatory-ready structure emphasizing compliance, TPV volume, and take-rate expansion.',
    highlights: [
      'Bottom-up TAM/SAM/SOM sizing anchored in payment volume',
      'Security & regulatory moat clearly contrasted against incumbents',
      'Milestone-backed Seed/Series A allocation breakdown',
    ],
    templateIndex: 30,
  },
];

export default function SaaSVault() {
  const navigate = useNavigate();
  const [activeId, setActiveId] = useState<string>(TEARDOWNS[0].id);
  const selected = TEARDOWNS.find((t) => t.id === activeId) || TEARDOWNS[0];
  const linkedTemplate = TEMPLATES[selected.templateIndex] || TEMPLATES[0];

  const handleCloneIntoEditor = () => {
    navigate('/generator', {
      state: {
        loadedDeck: {
          title: selected.title,
          theme: linkedTemplate.defaultTheme,
          font: linkedTemplate.defaultFont,
          deck_data: { slides: JSON.parse(JSON.stringify(linkedTemplate.slides)) },
        },
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans">
      <SEOHead
        title="SaaS Pitch Deck Teardowns | Investor-Tested Startup Deck Blueprints"
        description="Explore VC-tested SaaS, D2C, AI & FinTech pitch deck teardowns and clone them directly into PitchKing Editor."
        path="/tool/saas-vault"
        keywords="SaaS Pitch Deck Examples, YC Pitch Deck Teardown, Seed Pitch Deck Template, Investor Deck Blueprint"
      />
      <VaultNavbar />

      <div className="max-w-6xl mx-auto px-6 pt-28 pb-20">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-400 hover:text-teal-400 mb-3">
              <ArrowLeft size={16} /> Back to Vault
            </Link>
            <h1 className="text-4xl font-black tracking-tight">
              SaaS <span className="text-teal-400">Deck Teardowns</span>
            </h1>
            <p className="text-slate-400 mt-1">
              Curated, investor-tested blueprints — inspect the structure and clone straight into PitchKing.
            </p>
          </div>
          <Link
            to="/generator"
            className="px-5 py-3 bg-gradient-to-r from-teal-500 to-blue-500 text-white font-bold rounded-xl text-sm flex items-center gap-2 shadow-lg"
          >
            <Sparkles size={16} /> Open PitchKing AI
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Teardown Selector */}
          <div className="lg:col-span-5 space-y-4">
            {TEARDOWNS.map((td) => (
              <button
                key={td.id}
                onClick={() => setActiveId(td.id)}
                className={`w-full text-left p-6 rounded-2xl border transition-all ${
                  activeId === td.id
                    ? 'bg-slate-900 border-teal-500 shadow-[0_0_30px_rgba(20,184,166,0.15)]'
                    : 'bg-slate-900/50 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">{td.icon}</div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-teal-400">{td.category}</span>
                    <h2 className="text-lg font-bold text-white">{td.title}</h2>
                  </div>
                </div>
                <p className="text-sm text-slate-400">{td.summary}</p>
              </button>
            ))}
          </div>

          {/* Selected Teardown Details */}
          <div className="lg:col-span-7 bg-slate-900/70 border border-white/10 rounded-3xl p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
                <div>
                  <span className="text-xs font-black uppercase tracking-widest text-teal-400">{selected.category}</span>
                  <h2 className="text-2xl font-black text-white mt-1">{selected.title}</h2>
                </div>
                <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-xs font-bold text-slate-300">
                  {linkedTemplate.slides.length} Slides
                </span>
              </div>

              <div className="mb-8">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-3">Why This Structure Wins</h3>
                <ul className="space-y-2.5">
                  {selected.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-slate-200 bg-white/5 p-3 rounded-xl border border-white/5">
                      <span className="text-teal-400 font-black">0{i + 1}</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-3">Slide-by-Slide Map</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {linkedTemplate.slides.map((s: any, idx: number) => (
                    <div key={idx} className="p-3 bg-slate-950/80 border border-white/10 rounded-xl">
                      <span className="text-[10px] font-black text-teal-400 uppercase block truncate">
                        {idx + 1}. {s.tag || s.type}
                      </span>
                      <p className="text-xs font-semibold text-slate-200 truncate mt-1">
                        {s.title || s.companyName || 'Title Slide'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleCloneIntoEditor}
              className="mt-8 w-full py-4 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white font-black rounded-2xl flex items-center justify-center gap-2 shadow-lg transition-all"
            >
              Clone Into PitchKing Editor <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
