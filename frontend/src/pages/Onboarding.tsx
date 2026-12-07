import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import OceanWave from '../components/ui/OceanWave';
import { FileText, ListChecks } from 'lucide-react';
import { Helmet } from 'react-helmet-async';

interface RainDroplet {
  left: string;
  top: string;
  size: number;
  dx: string;
  popY: string;
  fallY: string;
  rot: string;
  delay: string;
  duration: string;
}

const RAIN_DROPLETS: RainDroplet[] = [
  { left: '14%', top: '18%', size: 16, dx: '-64px', popY: '-28px', fallY: '540px', rot: '-12deg', delay: '0.08s', duration: '0.96s' },
  { left: '26%', top: '34%', size: 12, dx: '-38px', popY: '-20px', fallY: '580px', rot: '-8deg', delay: '0.14s', duration: '1.08s' },
  { left: '38%', top: '14%', size: 22, dx: '-18px', popY: '-34px', fallY: '560px', rot: '4deg', delay: '0.10s', duration: '0.90s' },
  { left: '50%', top: '26%', size: 24, dx: '4px', popY: '-36px', fallY: '600px', rot: '0deg', delay: '0.06s', duration: '0.88s' },
  { left: '62%', top: '20%', size: 15, dx: '28px', popY: '-26px', fallY: '550px', rot: '9deg', delay: '0.16s', duration: '1.02s' },
  { left: '76%', top: '30%', size: 18, dx: '56px', popY: '-30px', fallY: '570px', rot: '14deg', delay: '0.12s', duration: '0.94s' },
  { left: '84%', top: '46%', size: 11, dx: '72px', popY: '-18px', fallY: '530px', rot: '16deg', delay: '0.24s', duration: '1.12s' },
  { left: '18%', top: '56%', size: 14, dx: '-54px', popY: '-16px', fallY: '520px', rot: '-14deg', delay: '0.22s', duration: '1.10s' },
  { left: '32%', top: '62%', size: 19, dx: '-26px', popY: '-22px', fallY: '590px', rot: '-6deg', delay: '0.18s', duration: '0.98s' },
  { left: '46%', top: '52%', size: 10, dx: '-6px', popY: '-14px', fallY: '620px', rot: '2deg', delay: '0.28s', duration: '1.18s' },
  { left: '58%', top: '64%', size: 20, dx: '22px', popY: '-24px', fallY: '575px', rot: '6deg', delay: '0.20s', duration: '0.95s' },
  { left: '70%', top: '58%', size: 13, dx: '46px', popY: '-18px', fallY: '545px', rot: '11deg', delay: '0.30s', duration: '1.15s' },
  { left: '22%', top: '76%', size: 11, dx: '-42px', popY: '-14px', fallY: '510px', rot: '-10deg', delay: '0.34s', duration: '1.20s' },
  { left: '42%', top: '78%', size: 16, dx: '-10px', popY: '-20px', fallY: '550px', rot: '-3deg', delay: '0.26s', duration: '1.05s' },
  { left: '64%', top: '74%', size: 14, dx: '34px', popY: '-16px', fallY: '530px', rot: '8deg', delay: '0.38s', duration: '1.22s' },
  { left: '80%', top: '70%', size: 9, dx: '64px', popY: '-14px', fallY: '500px', rot: '14deg', delay: '0.42s', duration: '1.25s' },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const [animatingCard, setAnimatingCard] = useState<'dump' | 'guided' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSelect = (mode: 'dump' | 'guided') => {
    if (animatingCard !== null) return;
    setAnimatingCard(mode);
    timerRef.current = window.setTimeout(() => {
      navigate(`/generator?mode=${mode}`);
    }, 1550);
  };

  const isAnimating = animatingCard !== null;

  const renderDroplets = (active: boolean) => {
    if (!active) return null;
    return (
      <div className="absolute inset-0 pointer-events-none overflow-visible z-50" aria-hidden="true">
        {RAIN_DROPLETS.map((d, idx) => (
          <span
            key={idx}
            className="water-droplet"
            style={
              {
                left: d.left,
                top: d.top,
                width: `${d.size}px`,
                height: `${Math.round(d.size * 1.28)}px`,
                animationDelay: d.delay,
                animationDuration: d.duration,
                '--dx': d.dx,
                '--pop-y': d.popY,
                '--fall-y': d.fallY,
                '--rot': d.rot,
              } as CSSProperties
            }
          />
        ))}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex items-center justify-center ocean-aurora-bg text-text font-sans relative overflow-hidden">
      <Helmet>
        <title>Onboarding | PitchKing</title>
        <meta name="robots" content="noindex" />
      </Helmet>

      {/* Decorative Liquid Waves */}
      <div
        className={`transition-opacity duration-700 absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-gradient-to-br from-primary/30 to-secondary/10 rounded-[60%_40%_30%_70%/60%_30%_70%_40%] animate-[morph_8s_ease-in-out_infinite] blur-3xl pointer-events-none ${
          isAnimating ? 'opacity-20' : 'opacity-100'
        }`}
      />
      <div
        className={`transition-opacity duration-700 absolute bottom-[-20%] left-[-10%] w-[800px] h-[700px] bg-gradient-to-tr from-secondary/20 to-primary/20 rounded-[40%_60%_70%_30%/40%_50%_60%_50%] animate-[morph_12s_ease-in-out_infinite_reverse] blur-3xl pointer-events-none ${
          isAnimating ? 'opacity-20' : 'opacity-100'
        }`}
      />

      <div className="text-center relative z-10 px-4 w-full max-w-4xl pb-24">
        {/* Header Section */}
        <div className={`transition-opacity duration-300 ${isAnimating ? 'opacity-0' : 'opacity-100'}`}>
          <h1 className="text-4xl md:text-5xl font-extrabold mb-4 tracking-tight text-slate-800 drop-shadow-sm">
            Initialize Your Deck
          </h1>
          <p className="text-base text-slate-600 mb-12 max-w-xl mx-auto font-medium">
            Choose how you want to provide your core data. Our AI will structure and polish it into an investor-ready format.
          </p>
        </div>

        {/* Cards Section */}
        <div className="grid md:grid-cols-2 gap-8 text-left relative z-20 overflow-visible">
          {/* Option 1: Brain Dump */}
          <div className="relative flex justify-center overflow-visible">
            <button
              type="button"
              onClick={() => handleSelect('dump')}
              disabled={isAnimating}
              className={`w-full max-w-sm group bg-white/75 backdrop-blur-xl border-2 border-teal-100/60 p-8 rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgba(0,198,255,0.18)] transition-all duration-300 transform hover:-translate-y-2 text-left flex flex-col relative ${
                animatingCard === 'dump'
                  ? 'animate-card-liquefy'
                  : isAnimating
                  ? 'opacity-0 scale-95 pointer-events-none'
                  : 'opacity-100'
              }`}
            >
              <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-primary to-secondary opacity-0 group-hover:opacity-100 transition-all duration-300" />
              <div className="w-12 h-12 bg-gradient-to-br from-primary/10 to-primary/20 rounded-2xl flex items-center justify-center mb-5 text-primary group-hover:scale-110 transition-transform">
                <FileText size={24} />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 tracking-tight">Raw Brain Dump</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-medium">
                Paste your rough notes, website copy, or messy thoughts. The AI will extract the core elements and map them perfectly to the standard pitch structure.
              </p>
            </button>
            {renderDroplets(animatingCard === 'dump')}
          </div>

          {/* Option 2: Guided Flow */}
          <div className="relative flex justify-center overflow-visible">
            <button
              type="button"
              onClick={() => handleSelect('guided')}
              disabled={isAnimating}
              className={`w-full max-w-sm group bg-white/75 backdrop-blur-xl border-2 border-teal-100/60 p-8 rounded-3xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgba(0,114,255,0.18)] transition-all duration-300 transform hover:-translate-y-2 text-left flex flex-col relative ${
                animatingCard === 'guided'
                  ? 'animate-card-liquefy'
                  : isAnimating
                  ? 'opacity-0 scale-95 pointer-events-none'
                  : 'opacity-100'
              }`}
            >
              <div className="absolute top-0 left-0 w-1.5 h-full bg-gradient-to-b from-secondary to-primary opacity-0 group-hover:opacity-100 transition-all duration-300" />
              <div className="w-12 h-12 bg-gradient-to-br from-secondary/10 to-secondary/20 rounded-2xl flex items-center justify-center mb-5 text-secondary group-hover:scale-110 transition-transform">
                <ListChecks size={24} />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 tracking-tight">Guided Questionnaire</h3>
              <p className="text-sm text-slate-500 leading-relaxed font-medium">
                Go through a focused, step-by-step interview. Answer simple questions about your product, and the AI will craft compelling, investor-grade slides.
              </p>
            </button>
            {renderDroplets(animatingCard === 'guided')}
          </div>
        </div>
      </div>

      <OceanWave splashing={isAnimating} className="z-30" />
    </div>
  );
}
