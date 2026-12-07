import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, Loader2, Sparkles } from 'lucide-react';
import GenericSlideRenderer from '../components/slides/GenericSlideRenderer';
import SEOHead from '../components/seo/SEOHead';
import { THEMES } from '../themes';
import { API_URL } from '../utils/api';

interface SharedDeckPayload {
  title: string;
  theme: string;
  font: string;
  views: number;
  deck_data: { slides: any[] };
}

export default function SharedDeckView() {
  const { shareId } = useParams<{ shareId: string }>();
  const [deck, setDeck] = useState<SharedDeckPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!shareId) return;
    fetch(`${API_URL}/api/pitchking/shared/${shareId}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Deck not found');
        setDeck(data);
      })
      .catch((e) => setError(e.message || 'Unable to load shared deck.'))
      .finally(() => setLoading(false));
  }, [shareId]);

  const slides = deck?.deck_data?.slides || [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-teal-400" size={40} />
        <p className="text-slate-400 text-sm">Loading investor deck...</p>
      </div>
    );
  }

  if (error || !deck || slides.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center gap-4">
        <h1 className="text-3xl font-black">Shared Deck Unavailable</h1>
        <p className="text-slate-400 max-w-md">{error || 'This link may have expired or sharing is turned off.'}</p>
        <Link to="/pitchking" className="px-6 py-3 rounded-xl bg-teal-500 text-slate-950 font-black text-sm">
          Create Your Own Deck With PitchKing AI
        </Link>
      </div>
    );
  }

  const themeObj = (THEMES as Record<string, any>)[deck.theme] || THEMES.aurora;
  const activeSlide = slides[index] || slides[0];

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <SEOHead
        title={`${deck.title} | Investor Pitch Deck — PitchKing`}
        description={`View ${deck.title} created with PitchKing by Ikkish SaaS Vault.`}
        path={`/deck/${shareId || ''}`}
      />

      <header className="px-6 py-4 border-b border-white/10 bg-slate-900/80 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/pitchking" className="text-xs font-bold text-teal-400 flex items-center gap-1.5 hover:text-teal-300">
            <Sparkles size={14} /> PitchKing AI
          </Link>
          <span className="text-slate-600">/</span>
          <h1 className="text-sm font-bold text-white truncate max-w-xs md:max-w-md">{deck.title}</h1>
        </div>

        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
            <Eye size={13} className="text-teal-400" /> {deck.views} view{deck.views === 1 ? '' : 's'}
          </span>
          <Link
            to="/generator"
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-teal-500 to-blue-500 text-white text-xs font-bold hover:brightness-110"
          >
            Build Deck Free
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 gap-6">
        <div
          data-theme={deck.theme}
          className={`w-full max-w-5xl aspect-[16/9] rounded-3xl overflow-hidden shadow-2xl border border-white/10 relative pointer-events-none ${deck.font || 'font-inter'}`}
          style={{ background: themeObj?.colors?.background || '#0f172a' }}
        >
          <GenericSlideRenderer slide={activeSlide} onUpdate={() => {}} />
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 font-bold text-sm flex items-center gap-1.5"
          >
            <ArrowLeft size={16} /> Prev
          </button>
          <span className="text-xs font-bold text-slate-400 tracking-widest uppercase">
            Slide {index + 1} / {slides.length}
          </span>
          <button
            onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
            disabled={index >= slides.length - 1}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 font-bold text-sm flex items-center gap-1.5"
          >
            Next <ArrowRight size={16} />
          </button>
        </div>
      </main>
    </div>
  );
}
