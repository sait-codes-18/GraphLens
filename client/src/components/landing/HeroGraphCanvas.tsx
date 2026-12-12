import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';

type ShapeKind = 'circle' | 'diamond' | 'square';

interface AnimNode {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  color: string;
  shape: ShapeKind;
  clusterId: number;
  appearAt: number; // seconds in cycle
  driftPhase: number;
  driftAmp: number;
  isHub?: boolean;
}

interface AnimEdge {
  from: number;
  to: number;
  color: string;
  appearAt: number;
  alpha: number;
  isBridge?: boolean;
}

interface NetworkScene {
  nodes: AnimNode[];
  edges: AnimEdge[];
  pathNodes: number[];
}

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function buildNetworkScene(): NetworkScene {
  const rand = seededRandom(202601);
  const nodes: AnimNode[] = [];
  const edges: AnimEdge[] = [];

  // Cluster palette matching the restrained enterprise dark aesthetic
  const clusterConfigs = [
    { cx: 0.02, cy: -0.02, color: '#8B7AE8', count: 22, r: 0.11 }, // Core seed (center)
    { cx: -0.05, cy: -0.34, color: '#D4A048', count: 34, r: 0.12 }, // Top amber cluster
    { cx: 0.25, cy: -0.27, color: '#38A89D', count: 32, r: 0.12 }, // Top-right teal destination cluster
    { cx: 0.34, cy: 0.03, color: '#8B7AE8', count: 34, r: 0.13 }, // Right violet cluster
    { cx: 0.23, cy: 0.29, color: '#D4A048', count: 30, r: 0.11 }, // Bottom-right amber cluster
    { cx: -0.02, cy: 0.35, color: '#4B89DC', count: 28, r: 0.11 }, // Bottom blue origin cluster
    { cx: -0.25, cy: 0.24, color: '#38A89D', count: 32, r: 0.12 }, // Bottom-left teal cluster
    { cx: -0.31, cy: -0.04, color: '#4B89DC', count: 34, r: 0.13 }, // Left steel-blue cluster
    { cx: -0.22, cy: -0.27, color: '#7D6EE0', count: 26, r: 0.1 }, // Top-left purple cluster
  ];

  // Phase 1 seed nodes (0..8) at center
  const seedSpecs: Array<{ x: number; y: number; r: number; color: string; shape: ShapeKind }> = [
    { x: -0.02, y: -0.03, r: 9.5, color: '#8B7AE8', shape: 'circle' },
    { x: 0.04, y: 0.03, r: 7.5, color: '#38A89D', shape: 'circle' },
    { x: -0.01, y: -0.11, r: 5.5, color: '#4B89DC', shape: 'circle' },
    { x: -0.08, y: -0.04, r: 5.5, color: '#38A89D', shape: 'diamond' },
    { x: 0.09, y: -0.05, r: 5.2, color: '#4ADE80', shape: 'square' },
    { x: 0.11, y: 0.02, r: 6.2, color: '#D4A048', shape: 'diamond' },
    { x: 0.06, y: 0.09, r: 4.5, color: '#60A5FA', shape: 'circle' },
    { x: -0.03, y: 0.10, r: 5.2, color: '#D46A6A', shape: 'square' },
    { x: -0.09, y: 0.05, r: 4.5, color: '#D4A048', shape: 'circle' },
  ];

  seedSpecs.forEach((s, i) => {
    nodes.push({
      id: i,
      x: s.x,
      y: s.y,
      baseX: s.x,
      baseY: s.y,
      radius: s.r,
      color: s.color,
      shape: s.shape,
      clusterId: 0,
      appearAt: 0,
      driftPhase: rand() * Math.PI * 2,
      driftAmp: 0.004,
      isHub: i === 0 || i === 1,
    });
  });

  const seedEdges: Array<[number, number, string]> = [
    [0, 1, '#6C8CE8'],
    [0, 2, '#4B89DC'],
    [0, 3, '#38A89D'],
    [0, 7, '#D46A6A'],
    [0, 8, '#D4A048'],
    [1, 3, '#38A89D'],
    [1, 4, '#38A89D'],
    [1, 5, '#D4A048'],
    [1, 6, '#4B89DC'],
    [1, 7, '#D46A6A'],
    [4, 5, '#D4A048'],
    [5, 6, '#4B89DC'],
    [7, 8, '#D4A048'],
  ];
  for (const [from, to, color] of seedEdges) {
    edges.push({ from, to, color, appearAt: 0, alpha: 0.55 });
  }

  // Phase 1 upward branching tree (sprouts 0.7s -> 2.8s)
  const branchSpecs: Array<{
    x: number;
    y: number;
    parent: number;
    color: string;
    shape: ShapeKind;
    appearAt: number;
  }> = [
    { x: 0.02, y: -0.15, parent: 2, color: '#38A89D', shape: 'circle', appearAt: 0.8 },
    { x: -0.03, y: -0.19, parent: 9, color: '#8B7AE8', shape: 'circle', appearAt: 1.1 },
    { x: 0.06, y: -0.19, parent: 9, color: '#D4A048', shape: 'circle', appearAt: 1.2 },
    { x: -0.08, y: -0.17, parent: 10, color: '#D4A048', shape: 'diamond', appearAt: 1.5 },
    { x: -0.04, y: -0.24, parent: 10, color: '#8B7AE8', shape: 'diamond', appearAt: 1.7 },
    { x: 0.04, y: -0.24, parent: 11, color: '#38A89D', shape: 'circle', appearAt: 1.9 },
    { x: 0.11, y: -0.22, parent: 11, color: '#4ADE80', shape: 'square', appearAt: 2.1 },
    { x: 0.08, y: -0.29, parent: 14, color: '#38A89D', shape: 'circle', appearAt: 2.4 },
    { x: 0.15, y: -0.27, parent: 15, color: '#D46A6A', shape: 'circle', appearAt: 2.6 },
  ];

  branchSpecs.forEach((b) => {
    const id = nodes.length;
    nodes.push({
      id,
      x: b.x,
      y: b.y,
      baseX: b.x,
      baseY: b.y,
      radius: 4.0,
      color: b.color,
      shape: b.shape,
      clusterId: 0,
      appearAt: b.appearAt,
      driftPhase: rand() * Math.PI * 2,
      driftAmp: 0.005,
    });
    edges.push({
      from: b.parent,
      to: id,
      color: b.color,
      appearAt: b.appearAt,
      alpha: 0.52,
    });
  });

  // Phase 2 starburst clusters (bloom 2.9s -> 5.2s)
  const clusterHubIds: number[] = [0];

  clusterConfigs.forEach((cfg, clusterIdx) => {
    if (clusterIdx === 0) return; // Cluster 0 already created as central seed
    const hubId = nodes.length;
    const appearHub = 2.8 + clusterIdx * 0.18;
    clusterHubIds.push(hubId);

    nodes.push({
      id: hubId,
      x: cfg.cx,
      y: cfg.cy,
      baseX: cfg.cx,
      baseY: cfg.cy,
      radius: 6.2,
      color: cfg.color,
      shape: clusterIdx % 3 === 0 ? 'diamond' : 'circle',
      clusterId: clusterIdx,
      appearAt: appearHub,
      driftPhase: rand() * Math.PI * 2,
      driftAmp: 0.005,
      isHub: true,
    });

    const clusterMemberIds: number[] = [hubId];
    for (let i = 0; i < cfg.count; i++) {
      const angle = (i / cfg.count) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const dist = Math.pow(rand(), 0.72) * cfg.r;
      const nx = cfg.cx + Math.cos(angle) * dist;
      const ny = cfg.cy + Math.sin(angle) * dist * 0.92;
      const nodeId = nodes.length;
      const appearAt = appearHub + 0.2 + rand() * 1.4;
      const shapes: ShapeKind[] = ['circle', 'circle', 'circle', 'square', 'diamond'];
      nodes.push({
        id: nodeId,
        x: nx,
        y: ny,
        baseX: nx,
        baseY: ny,
        radius: 1.4 + rand() * 2.4,
        color: cfg.color,
        shape: shapes[Math.floor(rand() * shapes.length)],
        clusterId: clusterIdx,
        appearAt,
        driftPhase: rand() * Math.PI * 2,
        driftAmp: 0.004 + rand() * 0.004,
      });
      clusterMemberIds.push(nodeId);

      // Connect satellite to hub or nearby inner member for authentic starburst web
      const attachTarget =
        i > 4 && rand() > 0.65
          ? clusterMemberIds[1 + Math.floor(rand() * Math.min(6, clusterMemberIds.length - 1))]
          : hubId;

      edges.push({
        from: attachTarget,
        to: nodeId,
        color: cfg.color,
        appearAt,
        alpha: 0.24,
      });
    }

    // Subtle intra-cluster cross-links
    for (let k = 0; k < 6; k++) {
      const a = clusterMemberIds[1 + Math.floor(rand() * (clusterMemberIds.length - 1))];
      const b = clusterMemberIds[1 + Math.floor(rand() * (clusterMemberIds.length - 1))];
      if (a !== b) {
        edges.push({
          from: a,
          to: b,
          color: cfg.color,
          appearAt: appearHub + 1.0,
          alpha: 0.16,
        });
      }
    }
  });

  // Cross-cluster bridge links
  const bridgePairs: Array<[number, number]> = [
    [0, 1],
    [0, 3],
    [0, 5],
    [0, 7],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 8],
    [8, 1],
    [1, 7],
    [3, 5],
  ];
  for (const [cA, cB] of bridgePairs) {
    edges.push({
      from: clusterHubIds[cA],
      to: clusterHubIds[cB],
      color: '#64748B',
      appearAt: 4.1,
      alpha: 0.2,
      isBridge: true,
    });
  }

  // Construct an explicit 9-hop scenic trace path from bottom blue cluster up to top-right teal hub
  const pathWaypoints: Array<{ x: number; y: number; color: string }> = [
    { x: -0.02, y: 0.39, color: '#4B89DC' },
    { x: -0.08, y: 0.28, color: '#38A89D' },
    { x: 0.04, y: 0.18, color: '#D4A048' },
    { x: -0.06, y: 0.08, color: '#8B7AE8' },
    { x: 0.06, y: -0.02, color: '#D4A048' },
    { x: -0.03, y: -0.10, color: '#4B89DC' },
    { x: 0.09, y: -0.17, color: '#8B7AE8' },
    { x: 0.17, y: -0.23, color: '#D4A048' },
    { x: clusterConfigs[2].cx, y: clusterConfigs[2].cy, color: '#4ADE80' },
  ];

  const pathNodes: number[] = [];
  pathWaypoints.forEach((wp, idx) => {
    if (idx === pathWaypoints.length - 1) {
      pathNodes.push(clusterHubIds[2]);
      return;
    }
    const id = nodes.length;
    nodes.push({
      id,
      x: wp.x,
      y: wp.y,
      baseX: wp.x,
      baseY: wp.y,
      radius: 3.4,
      color: wp.color,
      shape: 'circle',
      clusterId: idx < 3 ? 5 : idx < 6 ? 0 : 2,
      appearAt: 3.5 + idx * 0.12,
      driftPhase: rand() * Math.PI * 2,
      driftAmp: 0.003,
    });
    pathNodes.push(id);
  });

  // Connect path segments cleanly into the underlying graph
  for (let i = 0; i < pathNodes.length - 1; i++) {
    edges.push({
      from: pathNodes[i],
      to: pathNodes[i + 1],
      color: '#525866',
      appearAt: 4.0,
      alpha: 0.18,
      isBridge: true,
    });
  }

  return { nodes, edges, pathNodes };
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  shape: ShapeKind
) {
  ctx.beginPath();
  if (shape === 'diamond') {
    ctx.moveTo(x, y - r * 1.2);
    ctx.lineTo(x + r * 1.2, y);
    ctx.lineTo(x, y + r * 1.2);
    ctx.lineTo(x - r * 1.2, y);
    ctx.closePath();
  } else if (shape === 'square') {
    const s = r * 1.85;
    const rad = Math.max(1.5, r * 0.35);
    ctx.roundRect(x - s / 2, y - s / 2, s, s, rad);
  } else {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

export function HeroGraphCanvas({
  replaySignal = 0,
  onReplay,
}: {
  replaySignal?: number;
  onReplay?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef<number>(performance.now());

  useEffect(() => {
    startTimeRef.current = performance.now();
  }, [replaySignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scene = buildNetworkScene();
    const CYCLE_DURATION = 19.0; // seconds per complete cinematic loop

    let animId = 0;
    let isVisible = true;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);

    const render = (now: number) => {
      animId = requestAnimationFrame(render);
      if (!isVisible) return;

      const parent = canvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;

      const elapsed = (now - startTimeRef.current) / 1000;
      const t = elapsed % CYCLE_DURATION;

      // Clear deep charcoal/black background
      ctx.fillStyle = '#0A0B0E';
      ctx.fillRect(0, 0, w, h);

      // Subtle atmospheric radial vignette (no neon flash)
      const vig = ctx.createRadialGradient(w * 0.62, h * 0.5, 40, w * 0.55, h * 0.5, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(24, 28, 42, 0.24)');
      vig.addColorStop(1, 'rgba(10, 11, 14, 0)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Camera zoom and framing: starts zoomed on seed, smoothly zooms out to full constellation
      const zoomOutProgress = easeInOutCubic((t - 2.4) / 3.4);
      const scaleFactor = 1.68 - zoomOutProgress * 0.72;
      const baseSpan = Math.min(w, h) * 0.96 * scaleFactor;

      // Subtle orbital camera pan toward right-center on wide viewports so left editorial copy stays airy
      const centerShiftX = w >= 960 ? zoomOutProgress * w * 0.14 : 0;
      const originX = w * 0.5 + centerShiftX + Math.sin(elapsed * 0.18) * 10;
      const originY = h * 0.5 + Math.cos(elapsed * 0.14) * 8;

      // Slight graceful constellation rotation during path trace
      const rotation = zoomOutProgress * ((t - 3.0) * 0.018);
      const cosR = Math.cos(rotation);
      const sinR = Math.sin(rotation);

      // Background dimming during golden path traversal (Act III: 7.5s -> 17.5s)
      const dimIn = easeInOutCubic((t - 7.3) / 1.2);
      const dimOut = t > 17.2 ? easeInOutCubic((t - 17.2) / 1.4) : 0;
      const spotlightDim = dimIn * (1 - dimOut);
      const globalFade = t > 18.0 ? 1 - easeInOutCubic((t - 18.0) / 1.0) : t < 0.5 ? easeOutCubic(t / 0.5) : 1;

      const bgNodeOpacityScale = (1 - spotlightDim * 0.72) * globalFade;
      const bgEdgeOpacityScale = (1 - spotlightDim * 0.76) * globalFade;

      // Update projected positions with subtle organic float
      const screenPos = new Array<{ x: number; y: number; scale: number }>(scene.nodes.length);

      for (let i = 0; i < scene.nodes.length; i++) {
        const n = scene.nodes[i];
        const age = t - n.appearAt;
        if (age < 0) {
          screenPos[i] = { x: 0, y: 0, scale: 0 };
          continue;
        }
        const grow = easeOutCubic(age / 0.55);
        const dx = Math.sin(elapsed * 0.7 + n.driftPhase) * n.driftAmp;
        const dy = Math.cos(elapsed * 0.55 + n.driftPhase * 1.3) * n.driftAmp;

        const wx = n.baseX + dx;
        const wy = n.baseY + dy;
        const rx = wx * cosR - wy * sinR;
        const ry = wx * sinR + wy * cosR;

        screenPos[i] = {
          x: originX + rx * baseSpan,
          y: originY + ry * baseSpan,
          scale: grow,
        };
      }

      // Draw network edges
      for (const edge of scene.edges) {
        if (t < edge.appearAt) continue;
        const p1 = screenPos[edge.from];
        const p2 = screenPos[edge.to];
        if (!p1 || !p2 || p1.scale <= 0.01 || p2.scale <= 0.01) continue;

        const edgeGrow = easeOutCubic((t - edge.appearAt) / 0.5);
        const ex = p1.x + (p2.x - p1.x) * edgeGrow;
        const ey = p1.y + (p2.y - p1.y) * edgeGrow;

        ctx.save();
        ctx.globalAlpha = edge.alpha * bgEdgeOpacityScale * Math.min(p1.scale, p2.scale);
        ctx.strokeStyle = edge.color;
        ctx.lineWidth = edge.isBridge ? 0.75 : 0.9;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();
      }

      // Draw network nodes
      for (let i = 0; i < scene.nodes.length; i++) {
        const n = scene.nodes[i];
        const pos = screenPos[i];
        if (!pos || pos.scale <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = (n.isHub ? 0.92 : 0.78) * bgNodeOpacityScale;
        ctx.fillStyle = n.color;
        drawShape(ctx, pos.x, pos.y, n.radius * pos.scale * (zoomOutProgress > 0.5 ? 0.92 : 1), n.shape);
        ctx.restore();
      }

      // Act III: Animated golden path tracing across clusters (8.0s -> 17.8s)
      if (t >= 7.8 && t <= 18.4) {
        const totalSegments = scene.pathNodes.length - 1;
        const traceDuration = 6.2; // seconds to trace full 8 segments
        const traceProgress = Math.max(0, Math.min(1, (t - 8.0) / traceDuration));
        const exactSeg = traceProgress * totalSegments;
        const pathFade =
          t < 8.3
            ? easeOutCubic((t - 7.8) / 0.5)
            : t > 17.5
              ? 1 - easeInOutCubic((t - 17.5) / 0.9)
              : 1;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Subtle golden trace lines
        for (let s = 0; s < totalSegments; s++) {
          if (exactSeg <= s) break;
          const segFill = Math.min(1, exactSeg - s);
          const a = screenPos[scene.pathNodes[s]];
          const b = screenPos[scene.pathNodes[s + 1]];
          if (!a || !b) continue;

          const bx = a.x + (b.x - a.x) * easeInOutCubic(segFill);
          const by = a.y + (b.y - a.y) * easeInOutCubic(segFill);

          // Restrained soft outer line
          ctx.globalAlpha = 0.22 * pathFade;
          ctx.strokeStyle = '#E5B85C';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(bx, by);
          ctx.stroke();

          // Crisp inner gold line
          ctx.globalAlpha = 0.92 * pathFade;
          ctx.strokeStyle = '#F2CA74';
          ctx.lineWidth = 1.65;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }

        // Illuminated path nodes
        for (let idx = 0; idx < scene.pathNodes.length; idx++) {
          if (exactSeg < idx - 0.05) break;
          const p = screenPos[scene.pathNodes[idx]];
          if (!p) continue;
          const isTarget = idx === scene.pathNodes.length - 1 && exactSeg >= totalSegments - 0.05;
          const isOrigin = idx === 0;

          if (isTarget) {
            const pulse = 1 + Math.sin(elapsed * 3.5) * 0.14;
            ctx.globalAlpha = 0.22 * pathFade;
            ctx.fillStyle = '#4ADE80';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 14 * pulse, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.95 * pathFade;
            ctx.fillStyle = '#6EE7B7';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.globalAlpha = 0.95 * pathFade;
            ctx.fillStyle = isOrigin ? '#FDE68A' : '#E5B85C';
            ctx.beginPath();
            ctx.arc(p.x, p.y, isOrigin ? 4.2 : 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A0B0E]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      {onReplay && (
        <button
          type="button"
          onClick={onReplay}
          className="absolute bottom-7 left-7 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#D4A048]/40 bg-[#0E1015]/80 px-3.5 py-1.5 text-xs font-medium text-[#E5C17B] backdrop-blur-sm transition hover:border-[#D4A048]/80 hover:bg-[#141720]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Replay
        </button>
      )}
    </div>
  );
}
