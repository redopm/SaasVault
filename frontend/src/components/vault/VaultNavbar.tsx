import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, UserCircle, LogOut, Coins, LayoutDashboard } from 'lucide-react';
import { logout } from '../../firebase';
import { useAuth } from '../../context/useAuth';
import AuthModal from '../auth/AuthModal';

export default function VaultNavbar() {
  const { user, credits, isAdmin } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const navigate = useNavigate();

  const handlePricingClick = (e: React.MouseEvent) => {
    e.preventDefault();
    const scrollToPricing = () => {
      const el = document.getElementById('pricing');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    };
    if (window.location.pathname === '/') {
      scrollToPricing();
    } else {
      navigate('/');
      setTimeout(scrollToPricing, 300);
    }
  };

  const handleToolsClick = (e: React.MouseEvent) => {
    e.preventDefault();
    const scrollToTools = () => {
      const el = document.getElementById('market');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    };
    if (window.location.pathname === '/') {
      scrollToTools();
    } else {
      navigate('/');
      setTimeout(scrollToTools, 300);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout failed', error);
    }
  };

  return (
    <nav className="fixed top-0 w-full z-50 bg-slate-950/50 backdrop-blur-xl border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500"></span>
          </span>
          <span className="text-white font-extrabold tracking-tight text-xl">SaaS Vault</span>
        </Link>

        <div className="flex items-center gap-5">
          <button
            onClick={handleToolsClick}
            className="text-sm font-medium text-slate-300 hover:text-white transition-colors hidden sm:block"
          >
            Tools
          </button>
          <Link to="/market" className="text-sm font-bold text-slate-300 hover:text-white transition-colors">
            Market
          </Link>
          <button
            onClick={handlePricingClick}
            className="text-sm font-medium text-slate-300 hover:text-white transition-colors hidden md:block"
          >
            Pricing
          </button>

          {user ? (
            <div className="flex items-center gap-3">
              {isAdmin ? (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-500/30 rounded-full text-purple-400">
                  <span className="text-xs font-extrabold uppercase tracking-widest">Admin Access</span>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-teal-500/10 border border-teal-500/20 rounded-full text-teal-400">
                  <Coins size={14} />
                  <span className="text-sm font-bold">
                    {credits} <span className="text-teal-400/70 font-medium">Credits</span>
                  </span>
                </div>
              )}

              <Link
                to="/user/profile"
                className="flex items-center gap-2 text-sm font-medium text-slate-300 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full border border-white/10 transition-colors"
                title="My Dashboard"
              >
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-5 h-5 rounded-full" />
                ) : (
                  <UserCircle size={18} />
                )}
                <span className="hidden md:inline-block">{user.displayName || user.email?.split('@')[0]}</span>
              </Link>

              <Link
                to="/user/profile"
                className="text-slate-400 hover:text-indigo-400 transition-colors"
                title="Dashboard"
              >
                <LayoutDashboard size={18} />
              </Link>

              <button
                onClick={handleLogout}
                className="text-slate-400 hover:text-rose-400 transition-colors"
                title="Logout"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-teal-500 to-blue-500 text-white px-5 py-2 rounded-full text-sm font-bold shadow-lg hover:shadow-[0_0_15px_rgba(20,184,166,0.5)] transition-all"
            >
              <LogIn size={16} />
              Login
            </button>
          )}
        </div>
      </div>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => setIsAuthModalOpen(false)}
      />
    </nav>
  );
}
