import { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape, { type Core, type ElementDefinition, type StylesheetJson } from 'cytoscape';
import fcose from 'cytoscape-fcose';
import {
  Crosshair,
  Eye,
  EyeOff,
  Filter,
  Focus,
  GitFork,
  Layers,
  Loader2,
  Maximize2,
  Maximize,
  Plus,
  RotateCcw,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GraphEdge, GraphNode } from '../../../../shared/types.ts';
import {
  useAnalyzeImpactMutation,
  useGetGraphQuery,
  useLazyGetNodeNeighborsQuery,
} from '../../store/api.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import {
  applyExpandedNeighbors,
  applyImpactResult,
  initClusterRoots,
  resetExplorerToOverview,
  selectEdge,
  selectNode,
  setFocusMode,
  setLabelMode,
  setLayoutMode,
  setPresentationMode,
  setSearchQuery,
  setShowEdgeLabels,
  setShowRelationships,
  setTypeFilter,
  triggerCenterSelected,
  type LayoutMode,
} from '../../store/uiSlice.ts';
import { ComponentInspector } from './ComponentInspector.tsx';
import { ImpactSidePanel } from './ImpactSidePanel.tsx';
import { QueryAssistantPanel } from './QueryAssistantPanel.tsx';

cytoscape.use(fcose);

const CY_STYLES: StylesheetJson = [
  {
    selector: 'node',
    style: {
      label: 'data(displayLabel)',
      'font-family': 'Inter, system-ui, sans-serif',
      'font-size': '10.5px',
      'font-weight': 500,
      color: '#E4E4E7',
      'text-valign': 'bottom',
      'text-halign': 'center',
      'text-margin-y': 7,
      'text-outline-width': 2.5,
      'text-outline-color': '#0B0C0F',
      'text-background-color': '#0B0C0F',
      'text-background-opacity': 0.85,
      'text-background-padding': '2px',
      'text-background-shape': 'roundrectangle',
      'background-color': '#111318',
      'border-width': 1.35,
      'border-color': '#52525B',
      width: 26,
      height: 26,
      'transition-property': 'opacity, border-color, border-width',
      'transition-duration': 150,
    },
  },
  {
    selector: 'node[type = "Application"]',
    style: {
      shape: 'hexagon',
      'background-color': '#18150E',
      'border-color': '#D4A048',
      color: '#F0CE86',
      width: 34,
      height: 34,
    },
  },
  {
    selector: 'node[type = "Program"]',
    style: {
      shape: 'round-rectangle',
      'background-color': '#14121E',
      'border-color': '#8B7AE8',
      color: '#CFC7F9',
    },
  },
  {
    selector: 'node[type = "Table"]',
    style: {
      shape: 'barrel',
      'background-color': '#101722',
      'border-color': '#4B89DC',
      color: '#AFD0F8',
    },
  },
  {
    selector: 'node[type = "Field"]',
    style: {
      shape: 'ellipse',
      'background-color': '#0F1B1A',
      'border-color': '#38A89D',
      color: '#9BE3DC',
      width: 22,
      height: 22,
    },
  },
  {
    selector: 'node[type = "BusinessRule"]',
    style: {
      shape: 'diamond',
      'background-color': '#1C1214',
      'border-color': '#D46A6A',
      color: '#F0B6B6',
    },
  },
  {
    selector: 'node[type = "ExternalService"]',
    style: {
      shape: 'octagon',
      'background-color': '#111922',
      'border-color': '#64748B',
      color: '#CBD5E1',
      width: 26,
      height: 26,
    },
  },
  {
    selector: 'edge',
    style: {
      width: 1.15,
      'line-color': '#3A3F52',
      'target-arrow-color': '#525970',
      'target-arrow-shape': 'triangle',
      'arrow-scale': 0.65,
      'curve-style': 'bezier',
      label: '',
      opacity: 0.52,
      'transition-property': 'opacity, line-color, width',
      'transition-duration': 150,
    },
  },
  {
    selector: 'edge.show-labels',
    style: {
      label: 'data(type)',
      'font-size': '8.5px',
      'font-family': 'JetBrains Mono, monospace',
      color: '#9CA3AF',
      'text-outline-width': 2.5,
      'text-outline-color': '#0B0C0F',
    },
  },
  {
    selector: 'edge.hovered, edge:selected',
    style: {
      label: 'data(type)',
      'font-size': '8.5px',
      'font-family': 'JetBrains Mono, monospace',
      color: '#E5B85C',
      'text-outline-width': 2.5,
      'text-outline-color': '#0B0C0F',
      opacity: 0.96,
      width: 1.8,
      'line-color': '#E5B85C',
      'target-arrow-color': '#E5B85C',
    },
  },
  {
    selector: 'edge.hidden-edges',
    style: {
      opacity: 0,
      events: 'no',
    },
  },
  {
    selector: '.dimmed',
    style: {
      opacity: 0.14,
      label: '',
    },
  },
  {
    selector: 'node.highlighted',
    style: {
      opacity: 1,
      label: 'data(fullLabel)',
    },
  },
  {
    selector: 'edge.highlighted',
    style: {
      opacity: 0.92,
      width: 1.75,
      'line-color': '#E5B85C',
      'target-arrow-color': '#E5B85C',
    },
  },
  {
    selector: 'node.risk-high',
    style: {
      'border-color': '#E05252',
      'border-width': 1.8,
    },
  },
  {
    selector: 'node.risk-medium',
    style: {
      'border-color': '#E5B85C',
      'border-width': 1.55,
    },
  },
  {
    selector: 'node.risk-low',
    style: {
      'border-color': '#38A89D',
      'border-width': 1.4,
    },
  },
  {
    selector: 'node.impact-target, node.focus-center',
    style: {
      'border-color': '#F5C542',
      'border-width': 2.6,
      label: 'data(fullLabel)',
    },
  },
  {
    selector: 'node.hovered',
    style: {
      label: 'data(fullLabel)',
      'border-width': 1.9,
    },
  },
  {
    selector: 'node:selected',
    style: {
      label: 'data(fullLabel)',
      'border-width': 2.25,
      'border-color': '#F5C542',
    },
  },
];

function computeCompactViewIds(nodes: GraphNode[], edges: GraphEdge[]): string[] {
  if (nodes.length <= 8) return nodes.map((n) => n.id);

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const degree = new Map<string, number>();
  for (const e of edges) {
    degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
    degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
  }

  const apps = nodes.filter((n) => n.type === 'Application');
  const roots =
    apps.length > 0
      ? apps
      : [...nodes]
          .sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0))
          .slice(0, Math.min(4, nodes.length));

  const targetCount = Math.min(9, Math.max(6, roots.length + 5), nodes.length);
  const selected = new Set(roots.map((r) => r.id));

  // Add connected Programs / Tables first for a balanced presentation core
  const directNeighborCandidates: GraphNode[] = [];
  for (const e of edges) {
    if (selected.has(e.source) && !selected.has(e.target)) {
      const target = nodeMap.get(e.target);
      if (target) directNeighborCandidates.push(target);
    }
    if (selected.has(e.target) && !selected.has(e.source)) {
      const source = nodeMap.get(e.source);
      if (source) directNeighborCandidates.push(source);
    }
  }

  directNeighborCandidates.sort((a, b) => {
    const scoreA =
      (a.type === 'Program' || a.type === 'Table' ? 10 : 0) + (degree.get(a.id) ?? 0);
    const scoreB =
      (b.type === 'Program' || b.type === 'Table' ? 10 : 0) + (degree.get(b.id) ?? 0);
    return scoreB - scoreA;
  });

  for (const cand of directNeighborCandidates) {
    if (selected.size >= targetCount) break;
    selected.add(cand.id);
  }

  return Array.from(selected);
}

function buildLayoutOptions(mode: LayoutMode, hasManyNewNodes: boolean): cytoscape.LayoutOptions {
  if (mode === 'concentric') {
    return {
      name: 'concentric',
      animate: true,
      animationDuration: 320,
      fit: true,
      padding: 64,
      minNodeSpacing: 58,
      concentric: (node: cytoscape.NodeSingular) => {
        const type = node.data('type');
        if (type === 'Application') return 6;
        if (type === 'Program') return 5;
        if (type === 'Table') return 4;
        if (type === 'Field') return 3;
        if (type === 'ExternalService') return 2;
        return 1;
      },
      levelWidth: () => 1,
    } as unknown as cytoscape.LayoutOptions;
  }

  if (mode === 'breadthfirst') {
    return {
      name: 'breadthfirst',
      directed: true,
      animate: true,
      animationDuration: 320,
      fit: true,
      padding: 64,
      spacingFactor: 1.45,
      avoidOverlap: true,
    } as unknown as cytoscape.LayoutOptions;
  }

  return {
    name: 'fcose',
    quality: 'default',
    randomize: hasManyNewNodes,
    animate: true,
    animationDuration: 360,
    fit: true,
    padding: 64,
    nodeSeparation: 145,
    idealEdgeLength: 145,
    nodeRepulsion: 8800,
    edgeElasticity: 0.45,
  } as unknown as cytoscape.LayoutOptions;
}

export function GraphExplorerView() {
  const dispatch = useAppDispatch();
  const {
    presentationMode,
    focusMode,
    selectedNodeId,
    visibleNodeIds,
    searchQuery,
    typeFilter,
    layoutMode,
    showRelationships,
    labelMode,
    showEdgeLabels,
    explorerRightPanel,
    highlightedNodeIds,
    highlightedEdgeIds,
    impactHopByNodeId,
    latestImpact,
    impactDepth,
    centerTrigger,
    fitTrigger,
  } = useAppSelector((s) => s.ui);

  const { data: graphData, isFetching, error } = useGetGraphQuery();
  const [runImpact, { isLoading: analyzing }] = useAnalyzeImpactMutation();
  const [fetchNeighbors, { isFetching: expanding }] = useLazyGetNodeNeighborsQuery();

  const [highRiskOnly, setHighRiskOnly] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cyRef = useRef<Core | null>(null);
  const savedPositionsRef = useRef<Record<string, { x: number; y: number }>>({});

  const allNodes = graphData?.nodes ?? [];
  const allEdges = graphData?.edges ?? [];
  const allNodeIds = useMemo(() => allNodes.map((n) => n.id), [allNodes]);

  const compactRootIds = useMemo(
    () => computeCompactViewIds(allNodes, allEdges),
    [allNodes, allEdges]
  );

  // Initialize Compact View on first load
  useEffect(() => {
    if (allNodes.length > 0 && visibleNodeIds === null) {
      dispatch(initClusterRoots(compactRootIds));
    }
  }, [allNodes.length, visibleNodeIds, compactRootIds, dispatch]);

  const availableTypes = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const n of allNodes) if (n.type) set.add(n.type);
    return Array.from(set);
  }, [allNodes]);

  const selectedNode = useMemo(
    () => allNodes.find((n) => n.id === selectedNodeId) ?? null,
    [allNodes, selectedNodeId]
  );

  const hasActiveFilter =
    searchQuery.trim() !== '' || typeFilter !== 'All' || highRiskOnly;

  const networkGraph = useMemo(() => {
    const activeSet =
      hasActiveFilter || presentationMode === 'all'
        ? new Set(allNodeIds)
        : new Set(visibleNodeIds ?? compactRootIds);
    const q = searchQuery.trim().toLowerCase();

    const nodes = allNodes.filter((n) => {
      if (!activeSet.has(n.id)) return false;
      if (typeFilter !== 'All' && n.type.toLowerCase() !== typeFilter.toLowerCase()) return false;
      if (highRiskOnly && n.criticality !== 'high') return false;
      if (
        q &&
        !n.name.toLowerCase().includes(q) &&
        !n.type.toLowerCase().includes(q) &&
        !n.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    const renderedIds = new Set(nodes.map((n) => n.id));
    const edges = allEdges.filter(
      (e) => renderedIds.has(e.source) && renderedIds.has(e.target)
    );
    return { nodes, edges };
  }, [
    allNodes,
    allEdges,
    allNodeIds,
    visibleNodeIds,
    compactRootIds,
    presentationMode,
    hasActiveFilter,
    typeFilter,
    highRiskOnly,
    searchQuery,
  ]);

  // Direct dependencies for selected node (used by Focus Mode)
  const focusSubgraph = useMemo(() => {
    if (!focusMode || !selectedNodeId) return null;
    const neighborIds = new Set<string>([selectedNodeId]);
    const incidentEdgeIds = new Set<string>();
    for (const edge of networkGraph.edges) {
      if (edge.source === selectedNodeId) {
        neighborIds.add(edge.target);
        incidentEdgeIds.add(edge.id);
      } else if (edge.target === selectedNodeId) {
        neighborIds.add(edge.source);
        incidentEdgeIds.add(edge.id);
      }
    }
    return { neighborIds, incidentEdgeIds };
  }, [focusMode, selectedNodeId, networkGraph.edges]);

  // Build / rebuild Cytoscape graph only when visible topology or layout changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (cyRef.current) {
      const prevPositions: Record<string, { x: number; y: number }> = {
        ...savedPositionsRef.current,
      };
      cyRef.current.nodes().forEach((n) => {
        prevPositions[n.id()] = { ...n.position() };
      });
      savedPositionsRef.current = prevPositions;
      cyRef.current.destroy();
    }

    const elements: ElementDefinition[] = [
      ...networkGraph.nodes.map((n) => {
        const cachedPos = savedPositionsRef.current[n.id];
        return {
          data: {
            id: n.id,
            displayLabel: n.name,
            fullLabel: n.name,
            type: n.type,
            criticality: n.criticality ?? 'low',
          },
          ...(cachedPos ? { position: cachedPos } : {}),
        };
      }),
      ...networkGraph.edges.map((e) => ({
        data: { id: e.id, source: e.source, target: e.target, type: e.type },
      })),
    ];

    const cy = cytoscape({
      container,
      elements,
      style: CY_STYLES,
      wheelSensitivity: 0.22,
      minZoom: 0.25,
      maxZoom: 2.8,
    });

    cy.on('tap', 'node', (evt) => {
      dispatch(selectNode(evt.target.id()));
    });

    cy.on('dbltap', 'node', async (evt) => {
      const id = evt.target.id();
      dispatch(selectNode(id));
      try {
        const res = await fetchNeighbors(id).unwrap();
        dispatch(
          applyExpandedNeighbors({
            nodes: res.nodes,
            edges: res.edges,
            centerId: id,
          })
        );
      } catch {
        // Handled cleanly via API state if unavailable
      }
    });

    cy.on('tap', 'edge', (evt) => {
      const edge = evt.target;
      dispatch(
        selectEdge({
          id: edge.id(),
          type: edge.data('type'),
          sourceId: edge.data('source'),
          targetId: edge.data('target'),
          sourceName: edge.source().data('fullLabel') || edge.data('source'),
          targetName: edge.target().data('fullLabel') || edge.data('target'),
        })
      );
    });

    cy.on('tap', (evt) => {
      if (evt.target === cy) {
        dispatch(selectNode(null));
      }
    });

    cy.on('mouseover', 'node', (evt) => evt.target.addClass('hovered'));
    cy.on('mouseout', 'node', (evt) => evt.target.removeClass('hovered'));
    cy.on('mouseover', 'edge', (evt) => evt.target.addClass('hovered'));
    cy.on('mouseout', 'edge', (evt) => evt.target.removeClass('hovered'));

    if (networkGraph.nodes.length > 0) {
      const unpositionedCount = networkGraph.nodes.filter(
        (n) => !savedPositionsRef.current[n.id]
      ).length;
      const shouldRandomize =
        unpositionedCount === networkGraph.nodes.length || unpositionedCount > 8;
      cy.layout(buildLayoutOptions(layoutMode, shouldRandomize)).run();
    }

    cyRef.current = cy;
    return () => {
      const snapshot: Record<string, { x: number; y: number }> = {
        ...savedPositionsRef.current,
      };
      cy.nodes().forEach((n) => {
        snapshot[n.id()] = { ...n.position() };
      });
      savedPositionsRef.current = snapshot;
      cy.destroy();
      cyRef.current = null;
    };
  }, [networkGraph, layoutMode, dispatch, fetchNeighbors]);

  // Apply selection, focus, impact highlight, and label styles without resetting layout
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    const totalVisible = cy.nodes().length;
    const isFocusActive = Boolean(focusSubgraph);
    const activeNodeSet = isFocusActive
      ? focusSubgraph!.neighborIds
      : new Set(highlightedNodeIds);
    const activeEdgeSet = isFocusActive
      ? focusSubgraph!.incidentEdgeIds
      : new Set(highlightedEdgeIds);
    const hasHighlights = activeNodeSet.size > 0;

    cy.batch(() => {
      cy.elements().removeClass(
        'dimmed highlighted hidden-edges show-labels risk-high risk-medium risk-low impact-target focus-center'
      );
      cy.nodes().unselect();

      cy.nodes().forEach((n) => {
        const id = n.id();
        const type = n.data('type') as string;
        const fullLabel = n.data('fullLabel') as string;
        const hop = !isFocusActive ? impactHopByNodeId[id] : undefined;

        const baseLabel =
          labelMode === 'all'
            ? fullLabel
            : labelMode === 'none'
              ? ''
              : totalVisible <= 20 ||
                  type === 'Application' ||
                  id === selectedNodeId ||
                  activeNodeSet.has(id)
                ? fullLabel
                : '';

        const formattedLabel =
          !isFocusActive && hasHighlights && hop !== undefined && baseLabel
            ? `[${hop}H] ${baseLabel}`
            : baseLabel;

        n.data('displayLabel', formattedLabel);

        if (hasHighlights) {
          if (activeNodeSet.has(id)) {
            n.addClass('highlighted');
            if (isFocusActive && id === selectedNodeId) {
              n.addClass('focus-center');
            } else if (!isFocusActive) {
              if (hop === 0) {
                n.addClass('impact-target');
              } else if (hop === 1 || n.data('criticality') === 'high') {
                n.addClass('risk-high');
              } else if (hop === 2) {
                n.addClass('risk-medium');
              } else if (hop !== undefined && hop >= 3) {
                n.addClass('risk-low');
              }
            }
          } else {
            n.addClass('dimmed');
          }
        }
      });

      if (selectedNodeId) {
        const sel = cy.getElementById(selectedNodeId);
        if (sel.length > 0) sel.select();
      }

      if (!showRelationships) {
        cy.edges().addClass('hidden-edges');
      } else {
        if (showEdgeLabels) {
          cy.edges().addClass('show-labels');
        }
        if (hasHighlights) {
          cy.edges().forEach((e) => {
            e.addClass(activeEdgeSet.has(e.id()) ? 'highlighted' : 'dimmed');
          });
        }
      }
    });
  }, [
    networkGraph,
    selectedNodeId,
    focusSubgraph,
    highlightedNodeIds,
    highlightedEdgeIds,
    impactHopByNodeId,
    showRelationships,
    labelMode,
    showEdgeLabels,
  ]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || !selectedNodeId || centerTrigger === 0) return;
    const node = cy.getElementById(selectedNodeId);
    if (node.length > 0) {
      cy.animate(
        { center: { eles: node }, zoom: Math.max(cy.zoom(), 1.15) },
        { duration: 280 }
      );
    }
  }, [centerTrigger, selectedNodeId]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy || fitTrigger === 0) return;
    cy.fit(undefined, 56);
  }, [fitTrigger]);

  async function handleAnalyzeSelected() {
    if (!selectedNodeId) return;
    const res = await runImpact({
      nodeId: selectedNodeId,
      maxDepth: impactDepth,
      includeExplanation: true,
    }).unwrap();
    dispatch(applyImpactResult(res));
  }

  async function handleExpandDependencies() {
    if (!selectedNodeId) return;
    const res = await fetchNeighbors(selectedNodeId).unwrap();
    dispatch(
      applyExpandedNeighbors({
        nodes: res.nodes,
        edges: res.edges,
        centerId: selectedNodeId,
      })
    );
  }

  function handleResetGraph() {
    savedPositionsRef.current = {};
    setHighRiskOnly(false);
    dispatch(resetExplorerToOverview(compactRootIds));
  }

  const cycleLabelMode = () => {
    const next = labelMode === 'smart' ? 'all' : labelMode === 'all' ? 'none' : 'smart';
    dispatch(setLabelMode(next));
  };

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Main Investigative Cytoscape Canvas */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0E0E11]">
        {/* Presentation & Analytical Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0E0E11] px-6 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* Compact View / Show All Presentation Mode Toggle */}
            <div className="inline-flex rounded-md border border-white/[0.1] bg-[#141418] p-0.5 text-[11.5px]">
              <button
                type="button"
                onClick={() =>
                  dispatch(
                    setPresentationMode({
                      mode: 'compact',
                      compactIds: compactRootIds,
                      allIds: allNodeIds,
                    })
                  )
                }
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                  presentationMode === 'compact'
                    ? 'bg-zinc-100 font-medium text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Layers className="h-3 w-3" />
                Compact View
              </button>
              <button
                type="button"
                onClick={() =>
                  dispatch(
                    setPresentationMode({
                      mode: 'all',
                      compactIds: compactRootIds,
                      allIds: allNodeIds,
                    })
                  )
                }
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                  presentationMode === 'all'
                    ? 'bg-zinc-100 font-medium text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Maximize className="h-3 w-3" />
                Show All
              </button>
            </div>

            <div className="relative">
              <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => dispatch(setSearchQuery(e.target.value))}
                placeholder="Search nodes..."
                className="w-36 rounded-md border border-white/[0.1] bg-[#141418] py-1.5 pl-7 pr-2.5 text-[11.5px] text-zinc-200 placeholder-zinc-500 focus:border-white/25 focus:outline-none"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => dispatch(setTypeFilter(e.target.value))}
              aria-label="Filter by type"
              className="rounded-md border border-white/[0.1] bg-[#141418] px-2.5 py-1.5 text-[11.5px] text-zinc-300 focus:outline-none"
            >
              {availableTypes.map((t) => (
                <option key={t} value={t} className="bg-[#141418]">
                  {t === 'All' ? 'All types' : t}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setHighRiskOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] transition ${
                highRiskOnly
                  ? 'border-[#E06C75]/45 bg-[#E06C75]/12 text-[#F29A9F]'
                  : 'border-white/[0.1] bg-[#141418] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#E06C75]" />
              High risk
            </button>

            <span className="hidden font-mono text-[11px] text-zinc-500 xl:inline">
              {networkGraph.nodes.length}/{allNodes.length} nodes · {networkGraph.edges.length}/{allEdges.length} rels
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedNodeId && (
              <button
                type="button"
                disabled={expanding}
                onClick={handleExpandDependencies}
                title="Expand dependencies for selected node"
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.14] bg-transparent px-2.5 py-1.5 text-[11.5px] font-medium text-zinc-200 transition hover:bg-white/[0.05] disabled:opacity-45"
              >
                <Plus className="h-3 w-3" />
                Expand Dependencies
              </button>
            )}

            <button
              type="button"
              disabled={!selectedNodeId}
              onClick={() => dispatch(setFocusMode(!focusMode))}
              title={
                selectedNodeId
                  ? 'Highlight selected node and directly connected dependencies'
                  : 'Select a node first to use Focus Mode'
              }
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11.5px] font-medium transition disabled:opacity-35 ${
                focusMode && selectedNodeId
                  ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                  : 'border-white/[0.1] bg-[#141418] text-zinc-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <Focus className="h-3 w-3" />
              Focus Mode
            </button>

            {selectedNodeId && explorerRightPanel !== 'impact' && (
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyzeSelected}
                className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2.5 py-1.5 text-[11.5px] font-medium text-zinc-950 transition hover:bg-white disabled:opacity-45"
              >
                <GitFork className="h-3 w-3" />
                Analyze Impact
              </button>
            )}

            {/* Minimal Graph Layout Selector */}
            <select
              value={layoutMode}
              onChange={(e) => dispatch(setLayoutMode(e.target.value as LayoutMode))}
              aria-label="Graph layout"
              className="rounded-md border border-white/[0.1] bg-[#141418] px-2 py-1.5 text-[11.5px] text-zinc-300 focus:outline-none"
            >
              <option value="fcose" className="bg-[#141418]">
                fCoSE
              </option>
              <option value="concentric" className="bg-[#141418]">
                Concentric
              </option>
              <option value="breadthfirst" className="bg-[#141418]">
                Hierarchy
              </option>
            </select>

            <button
              type="button"
              onClick={cycleLabelMode}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11.5px] transition ${
                labelMode !== 'none'
                  ? 'border-white/[0.12] bg-[#141418] text-zinc-200'
                  : 'border-white/[0.08] bg-[#141418] text-zinc-500'
              }`}
              title={`Labels: ${labelMode} (click to cycle)`}
            >
              <Tag className="h-3 w-3" />
              <span className="capitalize">{labelMode}</span>
            </button>

            <button
              type="button"
              onClick={() => dispatch(setShowEdgeLabels(!showEdgeLabels))}
              className={`rounded-md border px-2 py-1.5 text-[11.5px] transition ${
                showEdgeLabels
                  ? 'border-white/[0.25] bg-white/[0.08] text-zinc-100'
                  : 'border-white/[0.1] bg-[#141418] text-zinc-400 hover:text-zinc-200'
              }`}
              title="Toggle relationship labels on edges"
            >
              Rel Labels
            </button>

            <button
              type="button"
              onClick={() => dispatch(setShowRelationships(!showRelationships))}
              className="rounded-md border border-white/[0.1] bg-[#141418] p-1.5 text-zinc-400 hover:text-zinc-200"
              title={showRelationships ? 'Hide edges' : 'Show edges'}
            >
              {showRelationships ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleResetGraph}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-transparent px-2.5 py-1.5 text-[11.5px] font-medium text-zinc-300 transition hover:bg-white/[0.05] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Graph
            </button>
          </div>
        </div>

        {isFetching && !graphData && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0E0E11]/80">
            <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
          </div>
        )}
        {error && (
          <div className="m-5 rounded border border-[#E06C75]/35 bg-[#E06C75]/10 p-3 text-xs text-[#F29A9F]">
            Failed to load graph data. Check your active data source in Data Sources.
          </div>
        )}

        {/* Clean Cytoscape Knowledge Graph */}
        <div
          className="relative flex-1"
          style={{
            backgroundColor: '#0E0E11',
            backgroundImage:
              'radial-gradient(rgba(255, 255, 255, 0.065) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <div ref={containerRef} className="h-full w-full" />

          {/* Minimal Legend Pill */}
          <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden items-center gap-3 rounded-md border border-white/[0.08] bg-[#0B0B0D]/90 px-3 py-1.5 text-[11px] text-zinc-400 backdrop-blur-sm md:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D4A048]" />
              App
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#8B7AE8]" />
              Program
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#4B89DC]" />
              Table
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#38A89D]" />
              Field
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rotate-45 bg-[#D46A6A]" />
              Rule
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#64748B]" />
              Ext. Service
            </span>
            <span className="border-l border-white/[0.08] pl-3 text-zinc-500">
              {focusSubgraph && selectedNode
                ? `Focus: ${selectedNode.name} (${focusSubgraph.neighborIds.size - 1} direct deps)`
                : latestImpact && highlightedNodeIds.length > 0
                  ? 'Impact highlighted · Click node to inspect'
                  : 'Click node to inspect · Double-click to expand'}
            </span>
          </div>

          {/* Floating Graph Viewport Controls */}
          <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#0B0B0D]/90 p-1 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => cyRef.current?.zoom(cyRef.current.zoom() * 1.2)}
              title="Zoom in"
              className="rounded p-1.5 text-zinc-400 transition hover:text-zinc-100"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => cyRef.current?.zoom(cyRef.current.zoom() * 0.82)}
              title="Zoom out"
              className="rounded p-1.5 text-zinc-400 transition hover:text-zinc-100"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!selectedNodeId}
              onClick={() => dispatch(triggerCenterSelected())}
              title="Center selected node"
              className="rounded p-1.5 text-zinc-400 transition hover:text-zinc-100 disabled:opacity-35"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => cyRef.current?.fit(undefined, 56)}
              title="Fit graph"
              className="rounded p-1.5 text-zinc-400 transition hover:text-zinc-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Contextual Side Panel */}
      {explorerRightPanel === 'inspector' && (
        <ComponentInspector allEdges={allEdges} clusterRootIds={compactRootIds} />
      )}
      {explorerRightPanel === 'impact' && <ImpactSidePanel />}
      {explorerRightPanel === 'nlq' && <QueryAssistantPanel />}
    </div>
  );
}
