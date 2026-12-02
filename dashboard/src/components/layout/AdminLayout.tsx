import React, { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  FolderTree,
  Megaphone,
  TicketPercent,
  MessageSquareText,
  FileText,
  Users,
  Settings,
  Menu,
  X,
  Server,
  ExternalLink,
  Inbox,
  BarChart3,
  RefreshCw,
} from 'lucide-react'
import { useAdmin } from '../../context/AdminContext'
import { ApiInspectorDrawer } from './ApiInspectorDrawer'
import { ToastContainer } from '../common/ToastContainer'
import logoLight from '../../assets/images/logo-light.png'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/orders': 'Orders & Fulfillment',
  '/products': 'Products & Inventory',
  '/categories': 'Categories & Collections',
  '/storefront-cms': 'Homepage & Banners',
  '/coupons': 'Coupons & Discounts',
  '/reviews': 'Reviews & Q&A',
  '/content': 'Blogs, FAQs & Pages',
  '/customers': 'Customers',
  '/messages': 'Contact Messages',
  '/reports': 'Sales & Revenue Reports',
  '/settings': 'Store & API Settings',
}

export const AdminLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const {
    orderStats,
    reviews,
    questions,
    messages,
    settings,
    backendConfig,
    apiLogs,
    setInspectorOpen,
    refreshData,
    syncing,
    notify,
  } = useAdmin()
  const location = useLocation()

  const pendingReviews = reviews.filter((r) => r.status === 'pending').length
  const unansweredQna = questions.filter((q) => !q.answer?.trim()).length
  const moderationCount = pendingReviews + unansweredQna
  const newMessages = messages.filter((m) => m.status === 'new').length

  const handleRefresh = () => {
    refreshData()
      .then(() => notify('success', 'Data refreshed', backendConfig.mode === 'api' ? backendConfig.apiBaseUrl : 'Local storage'))
      .catch((err) => notify('error', 'Refresh failed', err instanceof Error ? err.message : 'Request failed'))
  }

  const navGroups: NavGroup[] = [
    {
      title: 'Operations',
      items: [
        { to: '/', label: 'Overview', icon: LayoutDashboard },
        { to: '/orders', label: 'Orders', icon: ShoppingBag, badge: orderStats.pending },
        { to: '/customers', label: 'Customers', icon: Users },
        { to: '/reports', label: 'Sales Reports', icon: BarChart3 },
      ],
    },
    {
      title: 'Catalog',
      items: [
        { to: '/products', label: 'Products & Stock', icon: Package },
        { to: '/categories', label: 'Categories', icon: FolderTree },
      ],
    },
    {
      title: 'Storefront Control',
      items: [
        { to: '/storefront-cms', label: 'Banners & Hero', icon: Megaphone },
        { to: '/content', label: 'Blogs, FAQs & Pages', icon: FileText },
      ],
    },
    {
      title: 'Marketing & Care',
      items: [
        { to: '/coupons', label: 'Coupons', icon: TicketPercent },
        { to: '/reviews', label: 'Reviews & Q&A', icon: MessageSquareText, badge: moderationCount },
        { to: '/messages', label: 'Contact Messages', icon: Inbox, badge: newMessages },
      ],
    },
    {
      title: 'Configuration',
      items: [{ to: '/settings', label: 'Settings & API', icon: Settings }],
    },
  ]

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Dashboard'

  const renderNav = (onSelect?: () => void) => (
    <div className="flex flex-col h-full bg-brand text-white">
      <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <NavLink to="/" onClick={onSelect} className="flex items-center min-w-0">
          <img
            src={logoLight}
            alt={settings.name || 'FunGearBD Logo'}
            className="h-9 w-auto max-w-[170px] object-contain select-none"
          />
        </NavLink>
        {onSelect && (
          <button
            type="button"
            onClick={onSelect}
            className="lg:hidden p-1 text-white/70 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold text-white/45 tracking-wide">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, badge }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-accent text-brand font-semibold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    {badge !== undefined && badge > 0 && (
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/15 text-current tabular-nums shrink-0">
                        {badge}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 shrink-0">
        <a
          href={backendConfig.storefrontUrl || 'http://localhost:5173'}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/8 text-xs font-medium text-white/85 hover:bg-white/15 transition-colors whitespace-nowrap"
        >
          <span>Open Storefront</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r border-slate-200">
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-64 h-full shrink-0 shadow-2xl">{renderNav(() => setMobileOpen(false))}</div>
          <div
            className="flex-1 bg-slate-950/40"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, max 2 single-line controls on right */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 font-medium hidden sm:inline whitespace-nowrap">Admin</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-display font-bold text-slate-900 text-base truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 font-mono whitespace-nowrap">
              <button
                type="button"
                onClick={handleRefresh}
                className="p-1 rounded-md text-slate-500 hover:text-brand hover:bg-slate-100 cursor-pointer"
                aria-label="Refresh data"
                title="Refresh data"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              </button>
              {backendConfig.mode === 'api' ? 'Live API' : 'Local Sync'}
              <span aria-hidden="true">·</span>
              <span>{settings.maintenanceMode ? 'Maintenance On' : 'Storefront Live'}</span>
            </span>

            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="btn-secondary text-xs px-3 py-2"
            >
              <Server className="w-3.5 h-3.5 text-brand" />
              <span>API Payloads ({apiLogs.length})</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ApiInspectorDrawer />
      <ToastContainer />
    </div>
  )
}
