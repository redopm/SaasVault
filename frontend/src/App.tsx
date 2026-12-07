import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { HelmetProvider } from 'react-helmet-async';
import { ChevronDown, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import OceanWave from './components/ui/OceanWave';
import VaultHome from './pages/VaultHome';
import SEOHead from './components/seo/SEOHead';
import YCDeckShowcase from './components/pitchking/YCDeckShowcase';
import { AuthProvider } from './context/AuthContext';
import { usePageTracking } from './hooks/usePageTracking';

const SaaSVault = lazy(() => import('./pages/tool/saas-vault'));
const Generator = lazy(() => import('./pages/Generator'));
const PrintView = lazy(() => import('./pages/PrintView'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const MarketHome = lazy(() => import('./pages/market/MarketHome'));
const ProductDetail = lazy(() => import('./pages/market/ProductDetail'));
const PromptVault = lazy(() => import('./pages/tool/PromptVault'));
const UserProfile = lazy(() => import('./pages/UserProfile'));
const Terms = lazy(() => import('./pages/legal/Terms'));
const Privacy = lazy(() => import('./pages/legal/Privacy'));
const Refund = lazy(() => import('./pages/legal/Refund'));
const TechArchKit = lazy(() => import('./pages/tool/TechArchKit'));
const DevPortfolioGen = lazy(() => import('./pages/tool/DevPortfolioGen'));
const LeadMagnetGen = lazy(() => import('./pages/tool/LeadMagnetGen'));
const NotionWorkspaceGen = lazy(() => import('./pages/tool/NotionWorkspaceGen'));
const ProductHuntLaunch = lazy(() => import('./pages/ProductHuntLaunch'));
const PurchaseSuccess = lazy(() => import('./pages/PurchaseSuccess'));
const SharedDeckView = lazy(() => import('./pages/SharedDeckView'));
const LiveDemoPage = lazy(() => import('./pages/LiveDemoPage'));

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center">
          <h1 className="text-3xl font-black mb-3">Something went wrong</h1>
          <p className="text-slate-400 mb-6 max-w-md">
            An unexpected UI error occurred. Please reload or return to the homepage.
          </p>
          <button
            onClick={() => window.location.assign('/')}
            className="px-6 py-3 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl"
          >
            Back to Home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center px-6 text-center">
      <h1 className="text-7xl font-black text-teal-400 mb-3">404</h1>
      <p className="text-xl font-bold mb-2">Page Not Found</p>
      <p className="text-slate-400 mb-8 max-w-md">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to="/"
        className="px-6 py-3 bg-gradient-to-r from-teal-500 to-blue-500 text-white font-bold rounded-xl shadow-lg"
      >
        Return to SaaS Vault
      </Link>
    </div>
  );
}

function PageLoader() {
  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <Loader2 className="animate-spin text-teal-400" size={40} />
    </div>
  );
}

function PitchKingHome() {
  return (
    <div className="min-h-screen ocean-aurora-bg text-text font-sans relative overflow-x-hidden">
      <SEOHead
        title="PitchKing | AI Pitch Deck Generator for Startups"
        description="Generate a highly-polished, YC-style pitch deck for your SaaS startup in 5 minutes using AI. Export to high-res PDF and PPTX instantly."
        path="/pitchking"
        keywords="AI Pitch Deck Generator, YC Pitch Deck Maker, Startup Investor Deck Builder, SaaS Pitch Deck PDF PPTX, PitchKing"
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: 'PitchKing by SaaS Vault',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            url: 'https://tools.ikkish.in/pitchking',
            description:
              'AI pitch deck generator that turns startup ideas into investor-ready YC-style slides with instant PDF & PPTX export.',
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'How does PitchKing generate a YC-style pitch deck?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Describe your startup problem, solution, market, and traction once, and PitchKing structures a 10+ slide investor narrative with tailored charts and clean layouts exportable to PDF and PPTX.',
                },
              },
              {
                '@type': 'Question',
                name: 'Can I edit or export my pitch deck to PowerPoint?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Every generated deck can be customized inside the editor and downloaded in high-resolution PDF and editable PPTX formats.',
                },
              },
            ],
          },
        ]}
      />

      <div className="relative min-h-screen flex flex-col items-center justify-center pt-20 pb-32">
        <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-gradient-to-br from-primary/30 to-secondary/10 rounded-[60%_40%_30%_70%/60%_30%_70%_40%] animate-[morph_8s_ease-in-out_infinite] blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-[-20%] left-[-10%] w-[800px] h-[700px] bg-gradient-to-tr from-secondary/20 to-primary/20 rounded-[40%_60%_70%_30%/40%_50%_60%_50%] animate-[morph_12s_ease-in-out_infinite_reverse] blur-3xl pointer-events-none"></div>

        <div
          className="absolute top-[20%] left-[15%] w-12 h-12 rounded-full bg-gradient-to-br from-white to-primary/40 shadow-[0_10px_20px_rgba(0,198,255,0.2)] backdrop-blur-md animate-bounce pointer-events-none"
          style={{ animationDuration: '4s' }}
        ></div>
        <div
          className="absolute bottom-[30%] right-[20%] w-8 h-8 rounded-full bg-gradient-to-br from-white to-success/40 shadow-[0_10px_20px_rgba(16,185,129,0.2)] backdrop-blur-md animate-bounce pointer-events-none"
          style={{ animationDuration: '5s', animationDelay: '1s' }}
        ></div>

        <div className="text-center relative z-10 px-4 mt-12">
          <div className="inline-block mb-6 px-5 py-2 rounded-full bg-white/60 backdrop-blur-xl border border-teal-100 shadow-sm text-sm font-bold text-secondary uppercase tracking-wider">
            The New Standard for Pitch Decks
          </div>
          <h1 className="text-6xl md:text-7xl font-extrabold mb-6 tracking-tight text-slate-800 drop-shadow-sm">
            Pitch<span className="bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary">King</span>
          </h1>
          <p className="text-xl text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed font-medium">
            Get an Investor-Ready Pitch Deck in 5 Minutes. Premium designs, AI copy-polish, and bulletproof PDF & PPTX exports.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-4 mb-20">
            <Link
              to="/onboarding"
              className="inline-block px-8 py-4 bg-gradient-to-r from-primary to-secondary text-white font-bold rounded-2xl shadow-lg hover:shadow-xl hover:shadow-primary/30 transition-all transform hover:-translate-y-1"
            >
              Start Generating
            </Link>
            <Link
              to="/"
              className="inline-block px-8 py-4 bg-white/80 backdrop-blur-md border border-teal-100 text-slate-700 font-bold rounded-2xl hover:bg-white transition-all shadow-sm hover:shadow-md transform hover:-translate-y-1"
            >
              &larr; Back to Vault
            </Link>
          </div>

          <a href="#faq" className="text-slate-400 flex flex-col items-center hover:text-primary transition-colors">
            <motion.div
              animate={{ y: [0, 10, 0] }}
              transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
              className="flex flex-col items-center"
            >
              <span className="text-sm font-bold uppercase tracking-widest mb-2">Read FAQs</span>
              <ChevronDown size={24} />
            </motion.div>
          </a>
        </div>

        <div className="absolute bottom-0 left-0 w-full">
          <OceanWave />
        </div>
      </div>

      <YCDeckShowcase />

      <div id="faq" className="relative z-20 py-24 px-4 border-t border-teal-100/50">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-800 mb-4">Frequently Asked Questions</h2>
            <p className="text-lg text-slate-500 font-medium">Everything you need to know about our AI Pitch Deck Generator.</p>
          </div>

          <div className="space-y-8">
            <div className="bg-white/60 backdrop-blur-md p-8 rounded-2xl shadow-sm border border-teal-50 hover:bg-white/80 transition-all hover:shadow-md">
              <h3 className="text-xl font-bold text-slate-800 mb-3">Can I preview my deck for free?</h3>
              <p className="text-slate-600 leading-relaxed font-medium">
                Absolutely! You can use our builder to input your data and preview the design entirely for free. New accounts receive 25 free credits for their first unwatermarked PDF export.
              </p>
            </div>

            <div className="bg-white/60 backdrop-blur-md p-8 rounded-2xl shadow-sm border border-teal-50 hover:bg-white/80 transition-all hover:shadow-md">
              <h3 className="text-xl font-bold text-slate-800 mb-3">What does the AI Copy-Polish actually do?</h3>
              <p className="text-slate-600 leading-relaxed font-medium">
                Most founders write technically accurate but poorly marketed copy. Our AI engine rewrites your raw notes to sound like a top-tier venture pitch across 12 structured slides.
              </p>
            </div>

            <div className="bg-white/60 backdrop-blur-md p-8 rounded-2xl shadow-sm border border-teal-50 hover:bg-white/80 transition-all hover:shadow-md">
              <h3 className="text-xl font-bold text-slate-800 mb-3">Do my credits ever expire?</h3>
              <p className="text-slate-600 leading-relaxed font-medium">
                No! Your purchased Vault Credits stay in your account until you use them across our AI tools and exports.
              </p>
            </div>

            <div className="bg-white/60 backdrop-blur-md p-8 rounded-2xl shadow-sm border border-teal-50 hover:bg-white/80 transition-all hover:shadow-md">
              <h3 className="text-xl font-bold text-slate-800 mb-3">Is my startup's data secure?</h3>
              <p className="text-slate-600 leading-relaxed font-medium">
                Yes. We do not use your startup's pitch deck data to train AI models. Your ideas remain strictly confidential.
              </p>
            </div>
          </div>
        </div>
      </div>

      <footer className="relative z-20 py-12 bg-white border-t border-slate-200 text-center">
        <div className="flex justify-center gap-6 mb-4">
          <Link to="/terms" className="text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
            Terms of Service
          </Link>
          <Link to="/privacy" className="text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
            Privacy Policy
          </Link>
          <Link to="/refund" className="text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
            Refund Policy
          </Link>
        </div>
        <p className="text-slate-400 font-medium text-sm mb-2">© 2026 Ikkish SaaS. Built for founders.</p>
        <p className="text-slate-400/80 text-xs">Plot no. 1502 ward no 12, Gautam Nagar, Chandauli, UTTAR PRADESH 232104, IN</p>
      </footer>
    </div>
  );
}

function TrackedRoutes() {
  usePageTracking();

  return (
    <div className="min-h-screen relative font-sans text-white overflow-x-hidden selection:bg-cyan-500/30 selection:text-cyan-50">
      <div className="fixed inset-0 z-0 bg-[#0B1121]">
        <OceanWave />
      </div>

      <div className="relative z-10 min-h-screen">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<VaultHome />} />
            <Route path="/pitchking" element={<PitchKingHome />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/generator" element={<Generator />} />
            <Route path="/print/:jobId" element={<PrintView />} />
            <Route path="/tool/saas-vault" element={<SaaSVault />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/refund" element={<Refund />} />
            <Route path="/user/profile" element={<UserProfile />} />
            <Route path="/profile" element={<Navigate to="/user/profile" replace />} />
            <Route path="/vault" element={<VaultHome />} />
            <Route path="/prompt-vault" element={<PromptVault />} />
            <Route path="/market" element={<MarketHome />} />
            <Route path="/product/:productId" element={<ProductDetail />} />
            <Route path="/tool/arch-kit" element={<TechArchKit />} />
            <Route path="/tool/dev-portfolio" element={<DevPortfolioGen />} />
            <Route path="/tool/lead-magnet" element={<LeadMagnetGen />} />
            <Route path="/tool/notion-workspace" element={<NotionWorkspaceGen />} />
            <Route path="/ph" element={<ProductHuntLaunch />} />
            <Route path="/purchase-success" element={<PurchaseSuccess />} />
            <Route path="/deck/:shareId" element={<SharedDeckView />} />
            <Route path="/demo/:demoId" element={<LiveDemoPage />} />
            <Route path="/demos" element={<Navigate to="/demo/financial-simulator" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <HelmetProvider>
        <AuthProvider>
          <Router>
            <TrackedRoutes />
            <Toaster
              position="top-center"
              toastOptions={{
                style: {
                  background: '#1E293B',
                  color: '#F8FAFC',
                  border: '1px solid rgba(255,255,255,0.1)',
                },
              }}
            />
          </Router>
        </AuthProvider>
      </HelmetProvider>
    </ErrorBoundary>
  );
}

export default App;
