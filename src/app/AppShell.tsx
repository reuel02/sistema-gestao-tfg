import { NavLink, Outlet } from 'react-router-dom';
import { Bike, ClipboardList, LayoutDashboard, LogOut, Package } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../features/auth/AuthContext';

const navItems = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/motos', label: 'Motos', icon: Bike, end: false },
  { to: '/pecas', label: 'Peças', icon: Package, end: false },
  { to: '/oficina', label: 'Oficina', icon: ClipboardList, end: false },
] as const;

export function AppShell() {
  const { staff, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col lg:flex-row">
      <a
        href="#conteudo-principal"
        className="fixed top-3 left-3 z-50 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary -translate-y-24 focus:translate-y-0 transition-transform"
      >
        Pular para o conteúdo
      </a>

      {/* Barra lateral desktop (>= 1024px) */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-outline bg-surface sticky top-0 h-screen"
      >
        <div className="p-5 border-b border-outline">
          <BrandLogo size="md" subtitle="Gestão Operacional" />
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium min-h-[44px] transition-colors border ${
                    isActive
                      ? 'bg-surface-raised text-primary border-primary/35'
                      : 'text-muted hover:text-on-surface hover:bg-surface-raised border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-outline space-y-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-on-surface truncate">
              {staff?.display_name ?? 'Equipe TFG'}
            </p>
            <p className="text-xs text-muted truncate">{staff?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-lg border border-outline-strong bg-surface-raised px-3 py-2 text-sm font-medium text-on-surface hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Navegação superior dedicada para tablet (768px - 1023px) */}
      <header className="hidden md:flex lg:hidden sticky top-0 z-30 border-b border-outline bg-surface px-4 sm:px-6 py-2.5 items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0">
            <BrandLogo size="sm" />
          </div>
          <nav aria-label="Navegação tablet" className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium min-h-[44px] transition-colors border whitespace-nowrap ${
                      isActive
                        ? 'bg-surface-raised text-primary border-primary/35'
                        : 'text-muted hover:text-on-surface hover:bg-surface-raised border-transparent'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 min-w-0">
          <span className="hidden min-[900px]:inline text-xs text-muted truncate max-w-[140px]">
            {staff?.display_name ?? 'Equipe TFG'}
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-outline-strong bg-surface-raised text-xs font-medium text-on-surface hover:bg-surface-hover cursor-pointer shrink-0"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Cabeçalho compacto no celular (< 768px) */}
      <header className="md:hidden sticky top-0 z-30 border-b border-outline bg-surface px-4 py-3 flex items-center justify-between gap-3">
        <BrandLogo size="sm" subtitle={staff?.display_name} />
        <button
          type="button"
          onClick={() => void signOut()}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-outline-strong bg-surface-raised text-xs font-medium text-on-surface hover:bg-surface-hover cursor-pointer shrink-0"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Sair</span>
        </button>
      </header>

      <main
        id="conteudo-principal"
        className="flex-1 min-w-0 px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8 pb-24 md:pb-8 max-w-7xl mx-auto w-full"
      >
        <Outlet />
      </main>

      {/* Navegação inferior no celular (< 768px) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-outline bg-surface grid grid-cols-4 pb-[env(safe-area-inset-bottom)]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `min-h-[60px] flex flex-col items-center justify-center gap-1 px-1 py-1.5 text-xs font-medium transition-colors border-t-2 ${
                  isActive
                    ? 'text-primary bg-surface-raised border-primary'
                    : 'text-muted hover:text-on-surface border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
