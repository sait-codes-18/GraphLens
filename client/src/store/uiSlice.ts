import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  GraphEdge,
  GraphNode,
  ImpactAnalysisResult,
  NaturalLanguageQueryResult,
} from '../../../shared/types.ts';

export type NavSection =
  | 'dashboard'
  | 'explorer'
  | 'impact'
  | 'sources'
  | 'history'
  | 'settings';

export type LayoutMode = 'fcose' | 'concentric' | 'breadthfirst';

export type PresentationMode = 'compact' | 'all';

export type ExplorerRightPanel = 'none' | 'inspector' | 'impact' | 'nlq';

interface UiState {
  showLanding: boolean;
  activeView: NavSection;
  presentationMode: PresentationMode;
  focusMode: boolean;
  selectedNodeId: string | null;
  selectedEdge: {
    id: string;
    type: string;
    sourceId: string;
    targetId: string;
    sourceName: string;
    targetName: string;
  } | null;
  visibleNodeIds: string[] | null;
  expandedNodeIds: string[];
  searchQuery: string;
  typeFilter: string;
  groupByDomain: boolean;
  layoutMode: LayoutMode;
  showRelationships: boolean;
  labelMode: 'smart' | 'all' | 'none';
  showEdgeLabels: boolean;
  explorerRightPanel: ExplorerRightPanel;
  highlightedNodeIds: string[];
  highlightedEdgeIds: string[];
  impactHopByNodeId: Record<string, number>;
  latestNLQuery: NaturalLanguageQueryResult | null;
  latestImpact: ImpactAnalysisResult | null;
  impactDepth: number;
  centerTrigger: number;
  fitTrigger: number;
}

const initialState: UiState = {
  showLanding: true,
  activeView: 'explorer',
  presentationMode: 'compact',
  focusMode: false,
  selectedNodeId: null,
  selectedEdge: null,
  visibleNodeIds: null,
  expandedNodeIds: [],
  searchQuery: '',
  typeFilter: 'All',
  groupByDomain: true,
  layoutMode: 'fcose',
  showRelationships: true,
  labelMode: 'smart',
  showEdgeLabels: false,
  explorerRightPanel: 'none',
  highlightedNodeIds: [],
  highlightedEdgeIds: [],
  impactHopByNodeId: {},
  latestNLQuery: null,
  latestImpact: null,
  impactDepth: 4,
  centerTrigger: 0,
  fitTrigger: 0,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    enterWorkspace(state, action: PayloadAction<NavSection | undefined>) {
      state.showLanding = false;
      if (action.payload) {
        state.activeView = action.payload;
      }
    },
    returnToLanding(state) {
      state.showLanding = true;
    },
    setActiveView(state, action: PayloadAction<NavSection>) {
      state.showLanding = false;
      state.activeView = action.payload;
    },
    setPresentationMode(
      state,
      action: PayloadAction<{ mode: PresentationMode; compactIds: string[]; allIds: string[] }>
    ) {
      state.presentationMode = action.payload.mode;
      if (action.payload.mode === 'all') {
        state.visibleNodeIds = action.payload.allIds;
      } else {
        state.visibleNodeIds = action.payload.compactIds;
        state.expandedNodeIds = [];
      }
    },
    setFocusMode(state, action: PayloadAction<boolean>) {
      state.focusMode = action.payload;
    },
    initClusterRoots(state, action: PayloadAction<string[]>) {
      if (state.visibleNodeIds === null) {
        state.visibleNodeIds = action.payload;
      }
    },
    selectNode(state, action: PayloadAction<string | null>) {
      state.selectedNodeId = action.payload;
      state.selectedEdge = null;
      if (action.payload) {
        if (state.visibleNodeIds && !state.visibleNodeIds.includes(action.payload)) {
          state.visibleNodeIds.push(action.payload);
        }
        state.explorerRightPanel = 'inspector';
      } else {
        state.explorerRightPanel = 'none';
        state.focusMode = false;
      }
    },
    selectEdge(state, action: PayloadAction<UiState['selectedEdge']>) {
      state.selectedEdge = action.payload;
    },
    discloseNodesForTarget(
      state,
      action: PayloadAction<{ targetId: string; revealIds: string[] }>
    ) {
      const current = new Set(state.visibleNodeIds ?? []);
      current.add(action.payload.targetId);
      for (const id of action.payload.revealIds) {
        current.add(id);
      }
      state.visibleNodeIds = Array.from(current);
      if (!state.expandedNodeIds.includes(action.payload.targetId)) {
        state.expandedNodeIds.push(action.payload.targetId);
      }
    },
    collapseNodeNeighbors(
      state,
      action: PayloadAction<{ targetId: string; removeIds: string[] }>
    ) {
      const removeSet = new Set(action.payload.removeIds);
      if (state.visibleNodeIds) {
        state.visibleNodeIds = state.visibleNodeIds.filter((id) => !removeSet.has(id));
      }
      state.expandedNodeIds = state.expandedNodeIds.filter(
        (id) => id !== action.payload.targetId
      );
    },
    setSearchQuery(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setTypeFilter(state, action: PayloadAction<string>) {
      state.typeFilter = action.payload;
    },
    setGroupByDomain(state, action: PayloadAction<boolean>) {
      state.groupByDomain = action.payload;
    },
    setLayoutMode(state, action: PayloadAction<LayoutMode>) {
      state.layoutMode = action.payload;
    },
    setShowRelationships(state, action: PayloadAction<boolean>) {
      state.showRelationships = action.payload;
    },
    setLabelMode(state, action: PayloadAction<'smart' | 'all' | 'none'>) {
      state.labelMode = action.payload;
    },
    setShowEdgeLabels(state, action: PayloadAction<boolean>) {
      state.showEdgeLabels = action.payload;
    },
    setExplorerRightPanel(state, action: PayloadAction<ExplorerRightPanel>) {
      state.explorerRightPanel = action.payload;
    },
    setImpactDepth(state, action: PayloadAction<number>) {
      state.impactDepth = Math.max(1, Math.min(6, action.payload));
    },
    triggerCenterSelected(state) {
      state.centerTrigger += 1;
    },
    triggerFitGraph(state) {
      state.fitTrigger += 1;
    },
    applyNLQueryResult(state, action: PayloadAction<NaturalLanguageQueryResult>) {
      state.showLanding = false;
      state.activeView = 'explorer';
      state.focusMode = false;
      state.latestNLQuery = action.payload;
      state.explorerRightPanel = 'nlq';

      const returnedIds = action.payload.nodes.map((n) => n.id);
      const current = new Set(state.visibleNodeIds ?? []);
      for (const id of returnedIds) current.add(id);
      state.visibleNodeIds = Array.from(current);

      state.highlightedNodeIds = returnedIds;
      state.highlightedEdgeIds = action.payload.edges.map((e) => e.id);
      state.impactHopByNodeId = {};
      if (returnedIds.length > 0) {
        state.selectedNodeId = returnedIds[0];
      }
    },
    applyImpactResult(state, action: PayloadAction<ImpactAnalysisResult>) {
      state.latestImpact = action.payload;
      state.focusMode = false;
      state.selectedNodeId = action.payload.target.id;

      const hopMap: Record<string, number> = { [action.payload.target.id]: 0 };
      for (const item of action.payload.affectedComponents) {
        hopMap[item.node.id] = item.hopDistance;
      }
      for (const item of action.payload.reliedOnComponents) {
        if (hopMap[item.node.id] === undefined) {
          hopMap[item.node.id] = item.hopDistance;
        }
      }
      state.impactHopByNodeId = hopMap;

      const subgraphNodeIds = action.payload.subgraph.nodes.map((n) => n.id);
      const current = new Set(state.visibleNodeIds ?? []);
      for (const id of subgraphNodeIds) current.add(id);
      state.visibleNodeIds = Array.from(current);

      state.highlightedNodeIds = subgraphNodeIds;
      state.highlightedEdgeIds = action.payload.subgraph.edges.map((e) => e.id);
      state.explorerRightPanel = 'impact';
    },
    isolateImpactSubgraph(state, action: PayloadAction<ImpactAnalysisResult>) {
      state.showLanding = false;
      state.activeView = 'explorer';
      state.focusMode = false;
      state.latestImpact = action.payload;
      state.selectedNodeId = action.payload.target.id;

      const hopMap: Record<string, number> = { [action.payload.target.id]: 0 };
      for (const item of action.payload.affectedComponents) {
        hopMap[item.node.id] = item.hopDistance;
      }
      state.impactHopByNodeId = hopMap;

      const ids = action.payload.subgraph.nodes.map((n) => n.id);
      state.visibleNodeIds = ids;
      state.highlightedNodeIds = ids;
      state.highlightedEdgeIds = action.payload.subgraph.edges.map((e) => e.id);
      state.explorerRightPanel = 'impact';
    },
    applyExpandedNeighbors(
      state,
      action: PayloadAction<{ nodes: GraphNode[]; edges: GraphEdge[]; centerId: string }>
    ) {
      state.selectedNodeId = action.payload.centerId;
      const current = new Set(state.visibleNodeIds ?? []);
      for (const n of action.payload.nodes) current.add(n.id);
      state.visibleNodeIds = Array.from(current);
      if (!state.expandedNodeIds.includes(action.payload.centerId)) {
        state.expandedNodeIds.push(action.payload.centerId);
      }
      state.highlightedNodeIds = action.payload.nodes.map((n) => n.id);
      state.highlightedEdgeIds = action.payload.edges.map((e) => e.id);
    },
    highlightConnectedIds(
      state,
      action: PayloadAction<{ nodeIds: string[]; edgeIds: string[] }>
    ) {
      state.highlightedNodeIds = action.payload.nodeIds;
      state.highlightedEdgeIds = action.payload.edgeIds;
    },
    clearHighlights(state) {
      state.highlightedNodeIds = [];
      state.highlightedEdgeIds = [];
      state.impactHopByNodeId = {};
    },
    resetExplorerToOverview(state, action: PayloadAction<string[] | undefined>) {
      state.presentationMode = 'compact';
      state.focusMode = false;
      state.visibleNodeIds = action.payload ?? null;
      state.expandedNodeIds = [];
      state.selectedNodeId = null;
      state.selectedEdge = null;
      state.explorerRightPanel = 'none';
      state.highlightedNodeIds = [];
      state.highlightedEdgeIds = [];
      state.impactHopByNodeId = {};
      state.searchQuery = '';
      state.typeFilter = 'All';
      state.fitTrigger += 1;
    },
  },
});

export const {
  enterWorkspace,
  returnToLanding,
  setActiveView,
  setPresentationMode,
  setFocusMode,
  initClusterRoots,
  selectNode,
  selectEdge,
  discloseNodesForTarget,
  collapseNodeNeighbors,
  setSearchQuery,
  setTypeFilter,
  setGroupByDomain,
  setLayoutMode,
  setShowRelationships,
  setLabelMode,
  setShowEdgeLabels,
  setExplorerRightPanel,
  setImpactDepth,
  triggerCenterSelected,
  triggerFitGraph,
  applyNLQueryResult,
  applyImpactResult,
  isolateImpactSubgraph,
  applyExpandedNeighbors,
  highlightConnectedIds,
  clearHighlights,
  resetExplorerToOverview,
} = uiSlice.actions;

export default uiSlice.reducer;
