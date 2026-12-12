import {
  ChevronLeft,
  Clock,
  Database,
  LayoutDashboard,
  Network,
  Settings,
  TrendingUp,
} from 'lucide-react';
import { useGetSourcesStatusQuery } from '../../store/api.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  returnToLanding,
  setActiveView,
  type NavSection,
} from '../../store/uiSlice.ts';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'explorer', label: 'Graph Explorer', icon: Network },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'impact', label: 'Impact Analysis', icon: TrendingUp },
  { id: 'sources', label: 'Data Sources', icon: Database },
  { id: 'history', label: 'Query History', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const dispatch = useAppDispatch();
  const activeView = useAppSelector((s) => s.ui.activeView);
  const { data: status } = useGetSourcesStatusQuery();

  return (
    <aside className="flex w-52 shrink-0 flex-col border-r border-white/[0.08] bg-[#0B0B0D]">
      {/* Brand Header */}
      <div className="flex h-13 items-center justify-between px-4">
        <button
          type="button"
          onClick={() => dispatch(returnToLanding())}
          className="flex items-center gap-2 text-left transition hover:opacity-80"
          title="Return to GraphLens landing page"
        >
          <img
            src="/graphlens-logo.jpg"
            alt="GraphLens logo"
            className="h-6 w-6 rounded-md object-cover"
          />
          <span className="text-[13.5px] font-semibold tracking-tight text-zinc-100">
            GraphLens
          </span>
        </button>

        <button
          type="button"
          onClick={() => dispatch(returnToLanding())}
          title="Back to landing page"
          className="p-1 text-zinc-500 transition hover:text-zinc-200"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-0.5 px-2.5 pt-3 pb-4">
        <div className="px-2.5 pb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-600">
          WORKSPACE
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => dispatch(setActiveView(item.id))}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[12.5px] transition ${
                isActive
                  ? 'bg-white/[0.08] font-medium text-zinc-100'
                  : 'text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  isActive ? 'text-zinc-100' : 'text-zinc-500'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Data Source Footer (Borderless Hairline Style) */}
      <div className="border-t border-white/[0.08] px-4 py-4 space-y-1">
        <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500">
          SOURCE · {status?.activeSource?.toUpperCase() ?? 'DEMO'}
        </div>
        <div className="truncate text-[12.5px] font-medium text-zinc-100">
          {status?.sourceName ?? 'Loading...'}
        </div>
        <div className="font-mono text-[11px] text-zinc-500">
          {status?.nodeCount ?? '--'} nodes · {status?.edgeCount ?? '--'} rels
        </div>
        <div className="pt-1 text-[11.5px] text-emerald-400/90">
          {status?.ai.anthropicConfigured
            ? `Read-only · Claude (${status.ai.model})`
            : 'Read-only guard active'}
        </div>
      </div>
    </aside>
  );
}
