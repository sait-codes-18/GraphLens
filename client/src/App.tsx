import { DashboardView } from './components/dashboard/DashboardView.tsx';
import { GraphExplorerView } from './components/explorer/GraphExplorerView.tsx';
import { QueryHistoryView } from './components/history/QueryHistoryView.tsx';
import { ImpactAnalysisView } from './components/impact/ImpactAnalysisView.tsx';
import { LandingPage } from './components/landing/LandingPage.tsx';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { TopQueryBar } from './components/layout/TopQueryBar.tsx';
import { SettingsView } from './components/settings/SettingsView.tsx';
import { DataSourcesView } from './components/sources/DataSourcesView.tsx';
import { useAppDispatch, useAppSelector } from './store/hooks.ts';
import { enterWorkspace } from './store/uiSlice.ts';

export function App() {
  const dispatch = useAppDispatch();
  const { showLanding, activeView } = useAppSelector((s) => s.ui);

  if (showLanding) {
    return (
      <LandingPage
        onEnterWorkspace={(targetView) =>
          dispatch(enterWorkspace(targetView ?? 'explorer'))
        }
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0E0E11] text-zinc-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopQueryBar />
        <main className="flex min-h-0 flex-1 overflow-hidden">
          {activeView === 'explorer' && <GraphExplorerView />}
          {activeView === 'dashboard' && <DashboardView />}
          {activeView === 'impact' && <ImpactAnalysisView />}
          {activeView === 'sources' && <DataSourcesView />}
          {activeView === 'history' && <QueryHistoryView />}
          {activeView === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
}

export default App;
