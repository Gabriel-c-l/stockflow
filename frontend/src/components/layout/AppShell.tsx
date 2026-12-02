import { Icon, type IconName } from '../ui/Icon';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import type { User } from '../../lib/types';
import { cn } from '../../lib/cn';
import { updatePreferences, usePreferences } from '../../lib/preferences';
import { translate, useI18n, UserText } from '../../lib/i18n';
import { canAccessReports, canManageUsers } from '../../lib/permissions';
import { stockflowApi } from '../../lib/stockflow-api';
import type { StockMovement, User as StockUser } from '../../lib/types';

const navigation = [
  { label: 'Dashboard', to: '/', icon: 'dashboard' as IconName },
  { label: 'Inventory', to: '/inventory', icon: 'package' as IconName },
  { label: 'Categories', to: '/categories', icon: 'boxes' as IconName },
  { label: 'Stock movements', to: '/stock-movements', icon: 'activity' as IconName },
  { label: 'Suppliers', to: '/suppliers', icon: 'truck' as IconName },
  { label: 'Users & access', to: '/users', icon: 'users' as IconName },
  { label: 'Reports', to: '/reports', icon: 'command' as IconName },
];

type AppShellProps = {
  children: ReactNode;
  user: User;
  currentPath: string;
  onNavigate: (to: string) => void;
  onLogout: () => Promise<void>;
};

type GlobalResult = { title: string; detail: string; to: string; icon: IconName };
type StockAlert = { id: string; title: string; detail: string; tone: 'danger' | 'warning' | 'info'; to: string; createdAt: number };

const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

export function AppShell({ children, user, currentPath, onNavigate, onLogout }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const preferences = usePreferences();
  const { language } = useI18n();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<StockAlert[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const allowedNavigation = navigation.filter((item) => {
    if (item.to === '/users') return canManageUsers(user.role);
    if (item.to === '/reports') return canAccessReports(user.role);
    return true;
  });
  const currentLabel = allowedNavigation.find((item) => item.to === currentPath)?.label ?? (currentPath === '/settings' ? 'Settings' : currentPath === '/help' ? 'Help & support' : 'Overview');
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      try {
        const term = normalizeSearch(searchTerm.trim());
        const [productResponse, categories, suppliers, movements, users, reports] = await Promise.all([
          stockflowApi.listProducts({ status: 'all', page: 1, pageSize: 100, ...(searchTerm.trim() ? { search: searchTerm.trim() } : {}) }),
          stockflowApi.listCategories('all'),
          stockflowApi.listSuppliers('all'),
          stockflowApi.listStockMovements(),
          canManageUsers(user.role) ? stockflowApi.listUsers() : Promise.resolve([] as StockUser[]),
          canAccessReports(user.role) ? stockflowApi.listReports() : Promise.resolve([]),
        ]);
        if (cancelled) return;
        const products = productResponse.items;
        const matches = (value: string) => !term || normalizeSearch(value).includes(term);
        const results: GlobalResult[] = [
          ...products.filter((item) => matches(`${item.name} ${item.sku} ${item.description ?? ''} ${item.location ?? ''}`)).slice(0, 6).map((item) => ({ title: item.name, detail: `${translate('Produto', language)} • ${item.sku}`, to: '/inventory', icon: 'package' as IconName })),
          ...categories.filter((item) => matches(`${item.name} ${item.description ?? ''}`)).slice(0, 4).map((item) => ({ title: item.name, detail: translate('Categoria', language), to: '/categories', icon: 'boxes' as IconName })),
          ...suppliers.filter((item) => matches(`${item.name} ${item.email ?? ''} ${item.taxId ?? ''}`)).slice(0, 4).map((item) => ({ title: item.name, detail: translate('Fornecedor', language), to: '/suppliers', icon: 'truck' as IconName })),
          ...movements.filter((item) => {
            const movement = item as StockMovement & { product?: { name?: string; sku?: string } };
            return matches(`${movement.product?.name ?? ''} ${movement.product?.sku ?? ''} ${movement.notes ?? ''} ${movement.type}`);
          }).slice(0, 4).map((item) => ({ title: translate(item.type === 'ENTRY' ? 'Entrada de estoque' : 'Saída de estoque', language), detail: `${translate('Movimentação', language)} • ${item.notes ?? translate('Sem observação', language)}`, to: '/stock-movements', icon: 'activity' as IconName })),
          ...users.filter((item) => matches(`${item.name} ${item.email} ${item.role}`)).slice(0, 4).map((item) => ({ title: item.name, detail: `${translate('Usuário', language)} • ${item.email}`, to: '/users', icon: 'users' as IconName })),
          ...reports.filter((item) => matches(`${item.type} ${item.generatedBy?.name ?? ''}`)).slice(0, 3).map((item) => ({ title: item.type.replaceAll('_', ' '), detail: translate('Relatório', language), to: '/reports', icon: 'command' as IconName })),
        ];
        setSearchResults(results.slice(0, 12));
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [searchOpen, searchTerm, user.role]);

  useEffect(() => {
    if (!notificationsOpen) return;
    let cancelled = false;
    setNotificationsLoading(true);
    Promise.all([
      stockflowApi.listProducts({ status: 'active', page: 1, pageSize: 100 }),
      stockflowApi.listStockMovements(),
    ]).then(([productResponse, movements]) => {
      if (cancelled) return;
      const now = Date.now();
      const stockAlerts: StockAlert[] = productResponse.items
        .filter((product) => product.quantity === 0 || product.quantity <= product.minStock)
        .map((product) => ({
          id: `stock-${product.id}`,
          title: `${translate(product.quantity === 0 ? 'Sem estoque:' : 'Estoque baixo:', language)} ${product.name}`,
          detail: `${translate('Saldo', language)} ${product.quantity} • ${translate('mínimo', language)} ${product.minStock} • SKU ${product.sku}`,
          tone: product.quantity === 0 ? 'danger' : 'warning',
          to: '/inventory',
          createdAt: new Date(product.updatedAt).getTime(),
        }));
      const recentAlerts: StockAlert[] = movements
        .filter((movement) => now - new Date(movement.createdAt).getTime() <= 24 * 60 * 60 * 1000)
        .slice(0, 5)
        .map((movement) => ({
          id: `movement-${movement.id}`,
          title: translate(movement.type === 'ENTRY' ? 'Entrada registrada' : 'Saída registrada', language),
          detail: `${movement.quantity} ${translate('unidade(s)', language)} • ${movement.notes ?? translate('Movimentação de estoque', language)}`,
          tone: 'info',
          to: '/stock-movements',
          createdAt: new Date(movement.createdAt).getTime(),
        }));
      setNotifications([...stockAlerts, ...recentAlerts].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12));
    }).catch(() => {
      if (!cancelled) setNotifications([]);
    }).finally(() => { if (!cancelled) setNotificationsLoading(false); });
    return () => { cancelled = true; };
  }, [notificationsOpen, language]);

  const closeSearch = () => { setSearchOpen(false); setSearchTerm(''); };
  const openResult = (to: string) => { onNavigate(to); closeSearch(); setMobileOpen(false); };
  const notificationCount = notifications.length;

  const navigateFromClick = (event: MouseEvent<HTMLAnchorElement>, to: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(to);
    setMobileOpen(false);
  };

  return (
    <div className={cn("app-shell", preferences.sidebarCollapsed && "sidebar-collapsed")}>
      {mobileOpen && <button className="mobile-scrim" aria-label={translate("Fechar navegação", language)} onClick={() => setMobileOpen(false)} />}
      <aside className={cn('sidebar', mobileOpen && 'sidebar-open')}>
        <div className="brand-lockup">
          <div className="brand-ident"><div className="brand-mark"><Icon name="activity" size={19} strokeWidth={2.5} /></div>
          <div className="brand-copy"><span>StockFlow</span><small>{translate("INVENTORY MANAGEMENT", language)}</small></div></div><button className="sidebar-collapse-toggle icon-button" type="button" onClick={() => updatePreferences({ sidebarCollapsed: !preferences.sidebarCollapsed })} aria-label={translate(preferences.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar", language)} title={translate(preferences.sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar", language)}><Icon name="panel-left" size={17}/></button>
          <button className="sidebar-close icon-button" onClick={() => setMobileOpen(false)} aria-label={translate("Fechar menu", language)}>×</button>
        </div>
        <div className="workspace-label">{translate("WORKSPACE", language)}</div>
        <nav className="primary-nav" aria-label={translate("Navegação principal", language)}>
          {allowedNavigation.map(({ label, to, icon }) => {
            const active = currentPath === to || (to !== '/' && currentPath.startsWith(to));
            return <a key={to} href={to} onClick={(event) => navigateFromClick(event, to)} className={cn('nav-link', active && 'nav-link-active')} title={translate(label, language)} aria-current={active ? 'page' : undefined}>
              <Icon name={icon} size={18} strokeWidth={1.8} /><span>{translate(label, language)}</span>
            </a>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-divider" />
          <a href="/settings" onClick={(event) => navigateFromClick(event, '/settings')} className={cn('nav-link', currentPath === '/settings' && 'nav-link-active')}>
            <Icon name="settings" size={18} strokeWidth={1.8} /><span>{translate("Settings", language)}</span>
          </a>
          <a href="/help" onClick={(event) => navigateFromClick(event, '/help')} className={cn("nav-link help-link", currentPath === "/help" && "nav-link-active")}><Icon name="help" size={18} strokeWidth={1.8} /><span>{translate("Help & support", language)}</span></a>
          <div className="sidebar-user">
            <div className="avatar avatar-indigo">{user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
            <div className="user-copy"><UserText as="strong">{user.name}</UserText><span>{translate(user.role === 'ADMIN' ? 'Administrator' : user.role === 'MANAGER' ? 'Manager' : 'Operator', language)}</span></div>
            <button className="user-menu icon-button" aria-label={translate("Sair da conta", language)} title={translate("Sair da conta", language)} onClick={() => void onLogout()}><Icon name="chevron-down" size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label={translate("Abrir navegação", language)} onClick={() => setMobileOpen(true)}><span className="hamburger">☰</span></button>
          <div className="breadcrumbs"><span>{translate("Workspace", language)}</span><span className="breadcrumb-slash">/</span><strong>{translate(currentLabel, language)}</strong></div>
          <div className="topbar-actions">
            <button className="global-search" aria-label={translate("Pesquisar...", language)} onClick={() => setSearchOpen(true)}><Icon name="search" size={16} /><span>{translate("Search anything...", language)}</span><kbd>⌘ / Ctrl K</kbd></button>
            <button className="icon-button notification-button" aria-label={translate("Notificações", language)} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(true)}><Icon name="bell" size={18} />{notificationCount > 0 && <span className="notification-count">{notificationCount > 9 ? '9+' : notificationCount}</span>}</button>
            <div className="topbar-divider" />
            <div className="profile-menu-wrap">
              <button className="topbar-profile" aria-label={translate("Menu da conta", language)} aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}><div className="avatar avatar-indigo">{user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><Icon name="chevron-down" size={15} /></button>
              {profileOpen && <div className="profile-dropdown">
                <div className="profile-dropdown-user"><UserText as="strong">{user.name}</UserText><UserText as="span">{user.email}</UserText></div>
                <button type="button" onClick={() => { onNavigate('/settings'); setProfileOpen(false); }}><Icon name="settings" size={15}/>{translate("Settings", language)}</button>
                <button type="button" onClick={() => { setProfileOpen(false); void onLogout(); }}><Icon name="log-out" size={15}/>{translate("Sair da conta", language)}</button>
              </div>}
            </div>
          </div>
        </header>
        <main className="page-content">{children}</main>
        <footer className="app-footer"><span>© 2026 StockFlow</span><span>{translate("Inventory management, made clearer.", language)}</span></footer>
      </div>
      {searchOpen && <div className="global-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeSearch(); }}>
        <section className="global-dialog search-dialog" role="dialog" aria-modal="true" aria-label={translate("Pesquisa global", language)}>
          <div className="global-dialog-search"><Icon name="search" size={19}/><input autoFocus value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder={translate("Pesquisar produtos, categorias, fornecedores, movimentações...", language)} /><kbd>ESC</kbd><button type="button" className="icon-button" onClick={closeSearch} aria-label={translate("Fechar pesquisa", language)}>×</button></div>
          <div className="global-dialog-content">
            <div className="global-dialog-caption">{translate(searchTerm.trim() ? 'RESULTADOS' : 'PESQUISA GLOBAL', language)}</div>
            {searchLoading ? <div className="global-dialog-empty">{translate("Pesquisando no StockFlow...", language)}</div> : searchResults.length ? <div className="global-results">{searchResults.map((result, index) => <button type="button" className="global-result" key={`${result.to}-${result.title}-${index}`} onClick={() => openResult(result.to)}><span className="global-result-icon"><Icon name={result.icon} size={17}/></span><span className="global-result-copy"><strong>{result.title}</strong><small>{result.detail}</small></span><Icon name="arrow-right" size={15}/></button>)}</div> : <div className="global-dialog-empty">{searchTerm.trim() ? translate('Nenhum resultado encontrado', language) : translate('Digite para pesquisar em todo o sistema.', language)}</div>}
          </div>
          <div className="global-dialog-footer">{translate("Pesquise por nome, SKU, e-mail, categoria ou informação de movimentação.", language)}</div>
        </section>
      </div>}
      {notificationsOpen && <div className="global-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setNotificationsOpen(false); }}>
        <section className="global-dialog notifications-dialog" role="dialog" aria-modal="true" aria-labelledby="notifications-title">
          <div className="global-dialog-heading"><div><span className="page-eyebrow">{translate("CENTRAL DE AVISOS", language)}</span><h2 id="notifications-title">{translate("Notificações", language)}</h2><p>{translate("Alertas calculados a partir dos dados atuais do estoque.", language)}</p></div><button type="button" className="icon-button" onClick={() => setNotificationsOpen(false)} aria-label={translate("Fechar notificações", language)}>×</button></div>
          <div className="notification-list">
            {notificationsLoading ? <div className="global-dialog-empty">{translate("Carregando notificações...", language)}</div> : notifications.length ? notifications.map((item) => <button type="button" key={item.id} className="notification-item" onClick={() => { setNotificationsOpen(false); onNavigate(item.to); }}><span className={`notification-item-icon notification-${item.tone}`}><Icon name={item.tone === 'danger' ? 'alert' : item.tone === 'warning' ? 'alert' : 'activity'} size={17}/></span><span className="notification-item-copy"><strong>{item.title}</strong><small>{item.detail}</small><em>{Number.isFinite(item.createdAt) ? new Date(item.createdAt).toLocaleString(language === 'en' ? 'en-US' : 'pt-BR') : translate('Agora', language)}</em></span><Icon name="arrow-right" size={15}/></button>) : <div className="global-dialog-empty"><Icon name="bell" size={24}/><strong>{translate("Nenhuma notificação no momento", language)}</strong><span>{translate("Quando houver estoque baixo ou movimentações recentes, os avisos aparecerão aqui.", language)}</span></div>}
          </div>
          <div className="global-dialog-footer">{translate("Os avisos são gerados automaticamente; ainda não existe histórico persistente de notificações.", language)}</div>
        </section>
      </div>}
    </div>
  );
}
