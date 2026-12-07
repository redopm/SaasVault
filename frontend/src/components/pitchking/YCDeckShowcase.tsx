import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Download, Lightbulb, Sparkles } from 'lucide-react';
import GenericSlideRenderer from '../slides/GenericSlideRenderer';
import { THEMES } from '../../themes';
import { YC_SEED_MASTER_DECK } from '../../data/ycSeedDeck';
import { trackEvent } from '../../utils/analytics';

const SHOWCASE_THEMES = [
  { id: 'midnight_vc', label: 'Midnight VC' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'obsidian_gold', label: 'Obsidian Gold' },
  { id: 'minimal_light', label: 'Minimal Light' },
] as const;

export default function YCDeckShowcase() {
  const navigate = useNavigate();
  const [slideIdx, setSlideIdx] = useState(0);
  const [theme, setTheme] = useState<string>('midnight_vc');
  const [scale, setScale] = useState(0.75);
  const containerRef = useRef<HTMLDivElement>(null);

  const slides = YC_SEED_MASTER_DECK.slides;
  const activeSlide = slides[slideIdx] || slides[0];

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      if (w > 0) setScale(w / 1280);
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const handleCloneDeck = () => {
    trackEvent('clone_yc_deck', { theme });
    navigate('/generator', {
      state: {
        loadedDeck: {
          title: 'TraceFlow — YC Seed Standard Deck',
          theme,
          font: 'font-inter',
          deck_data: {
            slides: slides.map(({ ycPartnerTip: _tip, ...rest }) => rest),
          },
        },
      },
    });
  };

  return (
    <section className="relative z-20 max-w-6xl mx-auto px-4 py-16">
      <div className="bg-slate-900/95 backdrop-blur-xl border border-slate-700/60 rounded-[2rem] p-5 md:p-8 shadow-2xl text-white">
        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-300 text-[11px] font-black uppercase tracking-wider mb-2">
              <CheckCircle2 size={12} /> Built on the 12-Slide YC Seed Standard
            </span>
            <h2 className="text-2xl md:text-3xl font-black text-white">
              Inspect a Real YC Partner-Grade Sample Deck
            </h2>
            <p className="text-xs md:text-sm text-slate-400 mt-1">
              Bottom-up market math (<span className="text-slate-200 font-semibold">Accounts × ACV</span>), realistic Seed NRR &amp; payback metrics, Why Now timing, and 18-month Series A milestones.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {SHOWCASE_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  theme === t.id
                    ? 'bg-teal-500 text-slate-950 border-teal-400 shadow'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live 16:9 Scaled Slide Stage */}
        <div
          ref={containerRef}
          className="relative w-full aspect-video rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-slate-950"
        >
          <div
            data-theme={theme}
            className="absolute top-0 left-0 w-[1280px] h-[720px] origin-top-left font-inter pointer-events-none"
            style={{
              transform: `scale(${scale})`,
              background: THEMES[theme]?.colors?.background || '#0f172a',
            }}
          >
            <GenericSlideRenderer slide={activeSlide} onUpdate={() => {}} />
          </div>
        </div>

        {/* Controls + Partner Note */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-8 p-4 rounded-2xl bg-amber-500/10 border border-amber-400/25 flex items-start gap-3">
            <Lightbulb size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <span className="font-black uppercase tracking-wider text-amber-300 block mb-0.5">
                YC Partner Note · Slide {slideIdx + 1} / {slides.length} ({activeSlide.tag || 'TITLE'})
              </span>
              <span className="text-slate-200">{activeSlide.ycPartnerTip}</span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              disabled={slideIdx === 0}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1"
            >
              <ArrowLeft size={14} /> Prev
            </button>
            <button
              type="button"
              onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
              disabled={slideIdx >= slides.length - 1}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1"
            >
              Next <ArrowRight size={14} />
            </button>
            <a
              href="/samples/TraceFlow_YC_Seed_Deck.pptx"
              download="TraceFlow_YC_Seed_Deck.pptx"
              onClick={() =>
                trackEvent('download_free_sample', {
                  file: 'TraceFlow_YC_Seed_Deck.pptx',
                  source: 'pitchking_showcase',
                })
              }
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all"
            >
              <Download size={14} /> Free .PPTX Sample
            </a>
            <button
              type="button"
              onClick={handleCloneDeck}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-400 to-cyan-500 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 hover:brightness-110 transition-all shadow-lg"
            >
              <Sparkles size={14} /> Clone Into Editor
            </button>
          </div>
        </div>

        {/* 12-Slide Pill Selector */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {slides.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlideIdx(idx)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${
                idx === slideIdx
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-slate-800/70 text-slate-400 border-slate-700/70 hover:text-white'
              }`}
            >
              {String(idx + 1).padStart(2, '0')} {s.tag || 'TITLE'}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
