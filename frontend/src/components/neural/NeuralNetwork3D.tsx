import {
  AlertCircle,
  Brain,
  Calendar,
  CheckCircle2,
  Compass,
  Focus,
  Layers,
  List,
  MapPin,
  MessageCircleHeart,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { api } from '../../services/api';
import type { NeuralEdge, NeuralGraphResponse, NeuralNode } from '../../types';
import {
  NODE_CATEGORY_THEMES,
  RELATION_COLORS,
  RELATION_LABELS,
  buildPredictiveInsight,
  computeNeural3DLayout,
  detectWebGLSupport,
  extractNodeLocation,
  filterNodesByPeriod,
  formatNodeDateTime,
  formatShortDate,
  getConnectedNodes,
  toSafeDisplayText,
  type FilterNodeType,
  type PositionedNeuralNode,
  type TimelinePeriod,
} from './neuralGraphUtils';

export interface NeuralNetwork3DProps {
  /** Dados opcionais pré-carregados (útil para previews ou testes) */
  initialData?: NeuralGraphResponse | null;
  /** Permite forçar o modo 2D/3D inicial (ex: testes ou preferência do usuário) */
  initialViewMode?: '3d' | 'list';
  /** Limite máximo de nós requisitados (máx. 200) */
  limit?: number;
}

const FILTER_OPTIONS: Array<{ value: FilterNodeType; label: string; dotClass?: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'HABIT', label: 'Hábitos', dotClass: NODE_CATEGORY_THEMES.HABIT.dotClass },
  { value: 'TRIGGER', label: 'Gatilhos', dotClass: NODE_CATEGORY_THEMES.TRIGGER.dotClass },
  { value: 'SOLUTION', label: 'Soluções', dotClass: NODE_CATEGORY_THEMES.SOLUTION.dotClass },
  { value: 'CRISIS', label: 'Crises', dotClass: NODE_CATEGORY_THEMES.CRISIS.dotClass },
  { value: 'MOOD_CHECK', label: 'Check-ins', dotClass: NODE_CATEGORY_THEMES.MOOD_CHECK.dotClass },
];

const PERIOD_OPTIONS: Array<{ value: TimelinePeriod; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'all', label: 'Tudo' },
];

interface HoverTooltipState {
  node: NeuralNode;
  x: number;
  y: number;
}

interface NodeDetailsContentProps {
  node: NeuralNode;
  allNodes: NeuralNode[];
  allEdges: NeuralEdge[];
  onSelectRelated: (related: NeuralNode) => void;
  onClose: () => void;
}

function NodeDetailsContent({
  node,
  allNodes,
  allEdges,
  onSelectRelated,
  onClose,
}: NodeDetailsContentProps) {
  const theme = NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
  const connections = useMemo(
    () => getConnectedNodes(node, allNodes, allEdges),
    [node, allNodes, allEdges]
  );
  const insight = useMemo(
    () => buildPredictiveInsight(node, connections),
    [node, connections]
  );
  const safeLabel = toSafeDisplayText(node.label, 'Registro emocional');
  const safeDescription = toSafeDisplayText(
    node.description,
    'Sem descrição adicional registrada para este momento.'
  );
  const dominantEmotion = toSafeDisplayText(node.metadata?.dominantEmotion);
  const nodeLocation = useMemo(() => extractNodeLocation(node), [node]);

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.badgeClass}`}
          >
            <span className={`h-2 w-2 rounded-full ${theme.dotClass}`} />
            {theme.label}
          </span>
          <h3 className="break-words text-base font-bold text-slate-900 dark:text-slate-100">
            {safeLabel}
          </h3>
          <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            {formatNodeDateTime(node.createdAt)}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do nó"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Intensidade */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/60">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
          <span>Intensidade / Impacto</span>
          <span>{node.intensity}/10</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.max(10, Math.min(100, node.intensity * 10))}%`,
              backgroundColor: theme.color,
            }}
          />
        </div>
        {dominantEmotion && (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Sentimento predominante: <strong className="font-semibold">{dominantEmotion}</strong>
          </p>
        )}
      </div>

      {/* Descrição */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Contexto
        </h4>
        <p className="mt-1 break-words text-sm leading-relaxed text-slate-200">
          {safeDescription}
        </p>
      </div>

      {/* Localização associada ao nó (quando presente) */}
      {nodeLocation && (
        <div
          data-testid="neural-node-location"
          className="rounded-xl border border-navy-600 bg-navy-800/90 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-calm-300">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              Localização Registrada
            </span>
            {nodeLocation.confirmedBy && (
              <span className="rounded-full bg-emerald-950/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                {nodeLocation.confirmedBy === 'geofence'
                  ? 'Confirmado via GPS'
                  : 'Confirmado manualmente'}
              </span>
            )}
          </div>
          <p className="mt-1.5 break-words text-sm font-semibold text-slate-100">
            {nodeLocation.name}
          </p>
          {nodeLocation.addressLabel && (
            <p className="mt-0.5 break-words text-xs text-slate-300">
              {nodeLocation.addressLabel}
            </p>
          )}
          {nodeLocation.approxCoords && (
            <p className="mt-1 text-[11px] text-slate-400">
              Ref. aproximada: {nodeLocation.approxCoords}
              {typeof nodeLocation.distanceMeters === 'number'
                ? ` • ${nodeLocation.distanceMeters}m do ponto`
                : ''}
            </p>
          )}
        </div>
      )}

      {/* Insight preditivo */}
      <div className="rounded-xl border border-calm-200 bg-calm-50/80 p-3 dark:border-calm-900 dark:bg-calm-950/40">
        <div className="flex items-center gap-1.5 text-xs font-bold text-calm-800 dark:text-calm-300">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          Insight Preditivo
        </div>
        <p className="mt-1 break-words text-xs leading-relaxed text-calm-900/90 dark:text-calm-100/90">
          {insight}
        </p>
      </div>

      {/* Conexões */}
      <div className="space-y-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Conexões na Rede ({connections.length})
        </h4>
        {connections.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Este registro ainda não possui conexões diretas com outros eventos.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {connections.map(({ edge, relatedNode }) => {
              const relatedTheme =
                NODE_CATEGORY_THEMES[relatedNode.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
              return (
                <li key={edge.id}>
                  <button
                    type="button"
                    onClick={() => onSelectRelated(relatedNode)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-calm-400 hover:bg-calm-50/50 dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-calm-500"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {toSafeDisplayText(relatedNode.label)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {RELATION_LABELS[edge.relationType]} • força {edge.weight.toFixed(1)}
                      </p>
                    </div>
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${relatedTheme.dotClass}`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function NeuralNetwork3D({
  initialData = null,
  initialViewMode,
  limit = 200,
}: NeuralNetwork3DProps) {
  const [graphData, setGraphData] = useState<NeuralGraphResponse | null>(initialData);
  const [isLoading, setIsLoading] = useState<boolean>(!initialData);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [webglSupported, setWebglSupported] = useState<boolean>(() => detectWebGLSupport());
  const [viewMode, setViewMode] = useState<'3d' | 'list'>(() => {
    if (initialViewMode) return initialViewMode;
    return detectWebGLSupport() ? '3d' : 'list';
  });

  const [selectedType, setSelectedType] = useState<FilterNodeType>('ALL');
  const [timelinePeriod, setTimelinePeriod] = useState<TimelinePeriod>('all');
  const [timelineScrubIndex, setTimelineScrubIndex] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltipState | null>(null);
  const [isSyncingRoutine, setIsSyncingRoutine] = useState(false);

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const cameraFocusTargetRef = useRef<{
    cameraPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  } | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const positionedNodesRef = useRef<PositionedNeuralNode[]>([]);

  const loadGraph = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await api.getNeuralGraph({ limit });
      setGraphData(data);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar sua rede neural agora.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    if (!initialData) {
      void loadGraph();
    }
  }, [initialData, loadGraph]);

  const handleSyncRoutineNow = useCallback(async () => {
    setIsSyncingRoutine(true);
    try {
      await api.autocompleteRoutine({ referenceTime: new Date().toISOString() });
      await loadGraph();
    } catch {
      // Mantém estado atual se offline
    } finally {
      setIsSyncingRoutine(false);
    }
  }, [loadGraph]);

  const allNodes = graphData?.nodes ?? [];
  const allEdges = graphData?.edges ?? [];

  // Filtra nós por período da linha do tempo + categoria selecionada
  const periodFilteredNodes = useMemo(
    () => filterNodesByPeriod(allNodes, timelinePeriod),
    [allNodes, timelinePeriod]
  );

  const visibleNodes = useMemo(() => {
    if (selectedType === 'ALL') return periodFilteredNodes;
    return periodFilteredNodes.filter((n) => n.type === selectedType);
  }, [periodFilteredNodes, selectedType]);

  const visibleNodeIdSet = useMemo(
    () => new Set(visibleNodes.map((n) => n.id)),
    [visibleNodes]
  );

  const visibleEdges = useMemo(
    () =>
      allEdges.filter(
        (e) => visibleNodeIdSet.has(e.sourceNodeId) && visibleNodeIdSet.has(e.targetNodeId)
      ),
    [allEdges, visibleNodeIdSet]
  );

  const positionedNodes = useMemo(
    () => computeNeural3DLayout(visibleNodes),
    [visibleNodes]
  );

  useEffect(() => {
    positionedNodesRef.current = positionedNodes;
  }, [positionedNodes]);

  // Ajusta o índice do scrubber se o conjunto filtrado encolher
  useEffect(() => {
    if (
      timelineScrubIndex !== null &&
      (visibleNodes.length === 0 || timelineScrubIndex >= visibleNodes.length)
    ) {
      setTimelineScrubIndex(null);
    }
  }, [visibleNodes.length, timelineScrubIndex]);

  const activeScrubNode =
    timelineScrubIndex !== null && visibleNodes[timelineScrubIndex]
      ? visibleNodes[timelineScrubIndex]
      : null;

  const selectedNode = useMemo(
    () => allNodes.find((n) => n.id === selectedNodeId) ?? null,
    [allNodes, selectedNodeId]
  );

  // Fechar detalhes via tecla Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedNodeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const focusCameraOnNode = useCallback((nodeId: string) => {
    const target = positionedNodesRef.current.find((p) => p.node.id === nodeId);
    if (!target) return;
    cameraFocusTargetRef.current = {
      cameraPos: new THREE.Vector3(target.x + 8, target.y + 8, target.z + 24),
      lookAt: new THREE.Vector3(target.x, target.y, target.z),
    };
  }, []);

  const handleSelectNode = useCallback(
    (node: NeuralNode) => {
      setSelectedNodeId(node.id);
      const idx = visibleNodes.findIndex((n) => n.id === node.id);
      if (idx >= 0) {
        setTimelineScrubIndex(idx);
      }
      focusCameraOnNode(node.id);
    },
    [visibleNodes, focusCameraOnNode]
  );

  const handleResetCameraOrFocusToday = useCallback(() => {
    const latest = positionedNodesRef.current[positionedNodesRef.current.length - 1];
    if (latest) {
      cameraFocusTargetRef.current = {
        cameraPos: new THREE.Vector3(latest.x + 12, latest.y + 12, latest.z + 42),
        lookAt: new THREE.Vector3(latest.x * 0.4, 2, 0),
      };
    } else {
      cameraFocusTargetRef.current = {
        cameraPos: new THREE.Vector3(0, 14, 65),
        lookAt: new THREE.Vector3(0, 2, 0),
      };
    }
  }, []);

  // =========================================================================
  // Motor Three.js / WebGL com suporte touch-first e fallback seguro
  // =========================================================================
  useEffect(() => {
    if (viewMode !== '3d' || !webglSupported || visibleNodes.length === 0) {
      return;
    }

    const container = canvasContainerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglSupported(false);
      setViewMode('list');
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 360);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 600);
    camera.position.set(0, 16, 68);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 12;
    controls.maxDistance = 180;
    controls.rotateSpeed = 0.7;
    controls.zoomSpeed = 0.9;
    controlsRef.current = controls;

    // Iluminação acolhedora
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(0x5eead4, 1.5, 250);
    keyLight.position.set(30, 45, 50);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0x8b5cf6, 0.9, 250);
    fillLight.position.set(-40, -20, -35);
    scene.add(fillLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // Eixo da linha do tempo (base espacial)
    const axisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-62, -18, 0),
      new THREE.Vector3(62, -18, 0),
    ]);
    const axisMaterial = new THREE.LineBasicMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.35,
    });
    scene.add(new THREE.Line(axisGeometry, axisMaterial));
    disposables.push(axisGeometry, axisMaterial);

    // Partículas sutis de profundidade
    const starPositions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i += 1) {
      starPositions[i * 3] = (Math.random() - 0.5) * 180;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 100;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({
      color: 0x99f6e4,
      size: 0.55,
      transparent: true,
      opacity: 0.35,
    });
    scene.add(new THREE.Points(starsGeo, starsMat));
    disposables.push(starsGeo, starsMat);

    // Mapa de posição por ID para construir arestas
    const posById = new Map<string, PositionedNeuralNode>();
    const interactiveMeshes: THREE.Mesh[] = [];
    const haloMeshes: THREE.Mesh[] = [];

    for (const item of positionedNodes) {
      posById.set(item.node.id, item);

      const isSelected = item.node.id === selectedNodeId;
      const isScrubHighlighted =
        activeScrubNode !== null && item.node.id === activeScrubNode.id;
      const dimOthers =
        activeScrubNode !== null && !isScrubHighlighted && !isSelected;

      const sphereGeo = new THREE.SphereGeometry(item.radius, 24, 24);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.color),
        emissive: new THREE.Color(item.color),
        emissiveIntensity: isSelected || isScrubHighlighted ? 0.65 : 0.28,
        roughness: 0.25,
        metalness: 0.15,
        transparent: true,
        opacity: dimOthers ? 0.35 : 0.96,
      });

      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.position.set(item.x, item.y, item.z);
      mesh.userData = { node: item.node };
      scene.add(mesh);
      interactiveMeshes.push(mesh);
      disposables.push(sphereGeo, sphereMat);

      // Halo luminoso para nó selecionado ou destacado na timeline
      const haloGeo = new THREE.SphereGeometry(
        item.radius * (isSelected || isScrubHighlighted ? 1.7 : 1.32),
        16,
        16
      );
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(item.color),
        transparent: true,
        opacity: isSelected || isScrubHighlighted ? 0.28 : dimOthers ? 0.04 : 0.12,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.copy(mesh.position);
      scene.add(halo);
      haloMeshes.push(halo);
      disposables.push(haloGeo, haloMat);
    }

    // Conexões luminosas com espessura proporcional ao weight
    for (const edge of visibleEdges) {
      const source = posById.get(edge.sourceNodeId);
      const target = posById.get(edge.targetNodeId);
      if (!source || !target) continue;

      const start = new THREE.Vector3(source.x, source.y, source.z);
      const end = new THREE.Vector3(target.x, target.y, target.z);
      const mid = start
        .clone()
        .add(end)
        .multiplyScalar(0.5)
        .add(new THREE.Vector3(0, 2.5, 1.5));

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const tubeRadius = Math.min(0.45, 0.1 + Math.max(0.5, edge.weight) * 0.08);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, tubeRadius, 8, false);
      const edgeColor = RELATION_COLORS[edge.relationType] ?? '#5eead4';
      const touchesSelected =
        selectedNodeId !== null &&
        (edge.sourceNodeId === selectedNodeId || edge.targetNodeId === selectedNodeId);

      const tubeMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(edgeColor),
        transparent: true,
        opacity: touchesSelected ? 0.9 : 0.45,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tubeMesh);
      disposables.push(tubeGeo, tubeMat);
    }

    // Raycaster para hover (desktop) e clique/toque (desktop + mobile)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const getHitNode = (clientX: number, clientY: number): NeuralNode | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0 && hits[0].object.userData?.node) {
        return hits[0].object.userData.node as NeuralNode;
      }
      return null;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const hit = getHitNode(event.clientX, event.clientY);
      if (hit) {
        const rect = container.getBoundingClientRect();
        renderer.domElement.style.cursor = 'pointer';
        setHoverTooltip({
          node: hit,
          x: Math.max(12, Math.min(rect.width - 210, event.clientX - rect.left + 14)),
          y: Math.max(12, Math.min(rect.height - 88, event.clientY - rect.top - 12)),
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoverTooltip(null);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
      cameraFocusTargetRef.current = null;
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!pointerDownPos) return;
      const dx = event.clientX - pointerDownPos.x;
      const dy = event.clientY - pointerDownPos.y;
      pointerDownPos = null;
      // Considera clique/toque apenas se o usuário não arrastou para orbitar a câmera
      if (Math.hypot(dx, dy) < 9) {
        const hit = getHitNode(event.clientX, event.clientY);
        if (hit) {
          handleSelectNode(hit);
        }
      }
    };

    const onPointerLeave = () => {
      setHoverTooltip(null);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const handleResize = () => {
      const nextW = Math.max(container.clientWidth, 280);
      const nextH = Math.max(container.clientHeight, 340);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    let animFrameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animFrameId = window.requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Pulso suave nos halos
      haloMeshes.forEach((halo, idx) => {
        const scale = 1 + Math.sin(elapsed * 2 + idx) * 0.06;
        halo.scale.setScalar(scale);
      });

      // Transição suave da câmera ao focar um nó ou resetar
      if (cameraFocusTargetRef.current) {
        camera.position.lerp(cameraFocusTargetRef.current.cameraPos, 0.08);
        controls.target.lerp(cameraFocusTargetRef.current.lookAt, 0.08);
        if (
          camera.position.distanceTo(cameraFocusTargetRef.current.cameraPos) < 0.4
        ) {
          cameraFocusTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(animFrameId);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [
    viewMode,
    webglSupported,
    positionedNodes,
    visibleEdges,
    visibleNodes.length,
    selectedNodeId,
    activeScrubNode,
    handleSelectNode,
  ]);

  // =========================================================================
  // Estados de Loading, Erro e Empty State
  // =========================================================================
  if (isLoading) {
    return (
      <section
        aria-label="Carregando rede neural"
        className="flex min-h-[460px] w-full flex-col items-center justify-center rounded-3xl border border-calm-100 bg-white/90 p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900/90"
      >
        <div className="h-14 w-14 animate-pulse rounded-full bg-calm-500/20 p-3">
          <Brain className="h-full w-full text-calm-600 dark:text-calm-400" />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">
          Montando sua Rede Neural de Bem-Estar...
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Carregando hábitos, gatilhos e soluções na linha do tempo.
        </p>
      </section>
    );
  }

  if (errorMessage) {
    return (
      <section
        role="alert"
        className="flex min-h-[420px] w-full flex-col items-center justify-center rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-900/60 dark:bg-slate-900"
      >
        <AlertCircle className="h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-slate-100">
          Não foi possível carregar sua rede neural
        </h2>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {toSafeDisplayText(errorMessage)}
        </p>
        <button
          type="button"
          onClick={() => void loadGraph()}
          className="mt-5 inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-xl bg-calm-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-calm-700"
        >
          <RefreshCw className="h-4 w-4" />
          Tentar novamente
        </button>
      </section>
    );
  }

  if (allNodes.length === 0) {
    return (
      <section
        aria-label="Rede neural vazia"
        className="flex min-h-[440px] w-full flex-col items-center justify-center rounded-3xl border border-calm-200/80 bg-gradient-to-b from-calm-50/70 to-white p-6 text-center shadow-sm dark:border-slate-800 dark:from-slate-900 dark:to-slate-900"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-calm-100 text-calm-700 dark:bg-calm-900/60 dark:text-calm-300">
          <Sparkles className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
          Sua Rede Neural está pronta para nascer
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Ainda não há hábitos, gatilhos ou check-ins registrados. Faça sua primeira conversa
          acolhedora ou cadastre uma atividade da rotina para ver suas conexões ganharem vida.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/chat"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-calm-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-calm-700"
          >
            <MessageCircleHeart className="h-4 w-4" />
            Fazer primeiro check-in
          </Link>
          <Link
            to="/preferences"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-calm-200 bg-white px-5 py-2.5 text-sm font-semibold text-calm-800 transition hover:bg-calm-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            Configurar rotina
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Rede Neural 3D e Linha do Tempo"
      className="flex w-full max-w-full flex-col gap-3 overflow-x-hidden"
    >
      {/* Barra superior de filtros acessíveis e controles rápidos */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-calm-100 bg-white/95 p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/95 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar nós por tipo">
            {FILTER_OPTIONS.map((opt) => {
              const active = selectedType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedType(opt.value)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-calm-600 bg-calm-600 text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-calm-300 hover:bg-calm-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt.dotClass && (
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${opt.dotClass} ${
                        active ? 'ring-2 ring-white/70' : ''
                      }`}
                    />
                  )}
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Controles de Câmera, Rotina e Alternância 3D / Lista Acessível */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleSyncRoutineNow()}
              disabled={isSyncingRoutine}
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-navy-600 bg-navy-800 px-3 py-2 text-xs font-semibold text-calm-200 transition hover:bg-navy-700 disabled:opacity-60"
              title="Atualizar atividades da rotina de hoje na rede neural"
            >
              <CheckCircle2 className={`h-4 w-4 ${isSyncingRoutine ? 'animate-spin' : ''}`} />
              <span>Sincronizar Rotina</span>
            </button>

            {viewMode === '3d' && webglSupported && (
              <button
                type="button"
                onClick={handleResetCameraOrFocusToday}
                className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-calm-200 bg-white px-3 py-2 text-xs font-semibold text-calm-800 transition hover:bg-calm-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                title="Resetar Câmera e Focar no Hoje"
              >
                <Focus className="h-4 w-4" />
                <span>Focar no Hoje</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (!webglSupported) return;
                setViewMode((prev) => (prev === '3d' ? 'list' : '3d'));
              }}
              disabled={!webglSupported}
              aria-label={
                viewMode === '3d'
                  ? 'Alternar para Modo Lista Acessível 2D'
                  : 'Alternar para Modo 3D Interativo'
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-calm-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {viewMode === '3d' ? (
                <>
                  <List className="h-4 w-4" />
                  <span>Lista 2D</span>
                </>
              ) : (
                <>
                  <Layers className="h-4 w-4" />
                  <span>Modo 3D</span>
                </>
              )}
            </button>
          </div>
        </div>

        {!webglSupported && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span>
              WebGL indisponível neste dispositivo. Exibindo a Linha do Tempo Acessível 2D.
            </span>
          </div>
        )}
      </div>

      {/* Área principal: Canvas 3D ou Lista 2D + Painel Lateral (Desktop) */}
      <div className="relative grid w-full grid-cols-1 gap-3 lg:grid-cols-12">
        <div
          className={`relative overflow-hidden rounded-3xl border border-calm-100 shadow-sm dark:border-slate-800 ${
            selectedNode ? 'lg:col-span-8' : 'lg:col-span-12'
          }`}
        >
          {visibleNodes.length === 0 ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center bg-white p-6 text-center dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Nenhum registro encontrado para este filtro ou período.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedType('ALL');
                  setTimelinePeriod('all');
                }}
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-calm-600 px-4 py-2 text-xs font-semibold text-white hover:bg-calm-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpar filtros
              </button>
            </div>
          ) : viewMode === '3d' && webglSupported ? (
            <div className="relative h-[56vh] min-h-[360px] w-full bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 sm:h-[62vh]">
              <div
                ref={canvasContainerRef}
                data-testid="neural-3d-canvas"
                className="h-full w-full"
              />

              {/* Dica sutil de gestos */}
              <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-navy-950/80 px-3 py-1.5 text-[11px] font-medium text-calm-200 backdrop-blur-sm">
                Arraste para girar • Pinça/Scroll para zoom • Toque em um nó
              </div>

              {/* Tooltip de hover em React JSX puro (100% imune a XSS) */}
              {hoverTooltip && (
                <div
                  role="tooltip"
                  data-testid="neural-3d-tooltip"
                  className="pointer-events-none absolute z-20 max-w-[220px] rounded-xl border border-navy-600 bg-navy-950/95 px-3 py-2 text-left text-white shadow-xl backdrop-blur-md"
                  style={{ left: hoverTooltip.x, top: hoverTooltip.y }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-calm-300">
                    {NODE_CATEGORY_THEMES[hoverTooltip.node.type].label}
                  </p>
                  <p className="mt-0.5 truncate text-xs font-semibold">
                    {toSafeDisplayText(hoverTooltip.node.label)}
                  </p>
                  {extractNodeLocation(hoverTooltip.node) && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-emerald-300">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {extractNodeLocation(hoverTooltip.node)?.name}
                    </p>
                  )}
                  <p className="mt-0.5 text-[10px] text-slate-300">
                    Intensidade {hoverTooltip.node.intensity}/10 •{' '}
                    {formatShortDate(hoverTooltip.node.createdAt)}
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* Modo Lista Acessível / Fallback 2D */
            <div
              data-testid="neural-2d-timeline"
              className="max-h-[62vh] min-h-[360px] overflow-y-auto bg-white p-4 dark:bg-slate-900 sm:p-5"
            >
              <ol className="relative space-y-3 border-l-2 border-calm-200 pl-5 dark:border-slate-700">
                {visibleNodes.map((node) => {
                  const theme =
                    NODE_CATEGORY_THEMES[node.type] ?? NODE_CATEGORY_THEMES.MOOD_CHECK;
                  const isSelected = node.id === selectedNodeId;
                  const isScrubActive = activeScrubNode?.id === node.id;

                  return (
                    <li key={node.id} className="relative">
                      <span
                        className={`absolute -left-[27px] top-4 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-slate-900 ${theme.dotClass}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleSelectNode(node)}
                        className={`flex min-h-[44px] w-full flex-col gap-1 rounded-2xl border p-3.5 text-left transition ${
                          isSelected || isScrubActive
                            ? 'border-calm-500 bg-calm-50/70 shadow-sm dark:border-calm-400 dark:bg-calm-950/40'
                            : 'border-slate-200 bg-slate-50/60 hover:border-calm-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${theme.badgeClass}`}
                          >
                            {theme.label}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {formatNodeDateTime(node.createdAt)}
                          </span>
                        </div>
                        <p className="break-words text-sm font-bold text-slate-100">
                          {toSafeDisplayText(node.label)}
                        </p>
                        {extractNodeLocation(node) && (
                          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>
                              {extractNodeLocation(node)?.name}
                              {extractNodeLocation(node)?.approxCoords
                                ? ` (${extractNodeLocation(node)?.approxCoords})`
                                : ''}
                            </span>
                          </p>
                        )}
                        {node.description && (
                          <p className="line-clamp-2 break-words text-xs text-slate-600 dark:text-slate-300">
                            {toSafeDisplayText(node.description)}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>

        {/* Painel Lateral de Detalhes (Desktop >= lg) */}
        {selectedNode && (
          <aside
            aria-label="Detalhes do nó selecionado"
            data-testid="neural-desktop-panel"
            className="hidden max-h-[62vh] overflow-y-auto rounded-3xl border border-calm-100 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 lg:block"
          >
            <NodeDetailsContent
              node={selectedNode}
              allNodes={allNodes}
              allEdges={allEdges}
              onSelectRelated={handleSelectNode}
              onClose={() => setSelectedNodeId(null)}
            />
          </aside>
        )}
      </div>

      {/* Bottom Sheet / Drawer Responsivo (Mobile / Tablet < lg) */}
      {selectedNode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes do nó selecionado"
          data-testid="neural-mobile-drawer"
          className="fixed inset-x-0 bottom-0 z-50 flex max-h-[72vh] flex-col rounded-t-3xl border-t border-calm-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900 lg:hidden"
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />
          <div className="overflow-y-auto">
            <NodeDetailsContent
              node={selectedNode}
              allNodes={allNodes}
              allEdges={allEdges}
              onSelectRelated={handleSelectNode}
              onClose={() => setSelectedNodeId(null)}
            />
          </div>
        </div>
      )}

      {/* Linha do Tempo Inferior (Timeline Scrubber) */}
      <div className="rounded-2xl border border-calm-100 bg-white/95 p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/95 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-calm-600 dark:text-calm-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Linha do Tempo ({visibleNodes.length} nós • {visibleEdges.length} conexões)
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar período da linha do tempo">
            {PERIOD_OPTIONS.map((period) => {
              const active = timelinePeriod === period.value;
              return (
                <button
                  key={period.value}
                  type="button"
                  onClick={() => {
                    setTimelinePeriod(period.value);
                    setTimelineScrubIndex(null);
                  }}
                  aria-pressed={active}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-calm-600 bg-calm-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-calm-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {period.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrubber cronológico interativo */}
        {visibleNodes.length > 1 && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>{formatShortDate(visibleNodes[0].createdAt)}</span>
              <span className="truncate px-2 font-semibold text-calm-700 dark:text-calm-300">
                {activeScrubNode
                  ? `${toSafeDisplayText(activeScrubNode.label)} (${formatShortDate(
                      activeScrubNode.createdAt
                    )})`
                  : 'Deslize para percorrer sua evolução'}
              </span>
              <span>{formatShortDate(visibleNodes[visibleNodes.length - 1].createdAt)}</span>
            </div>
            <input
              type="range"
              aria-label="Percorrer linha do tempo"
              min={0}
              max={visibleNodes.length - 1}
              value={timelineScrubIndex ?? visibleNodes.length - 1}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setTimelineScrubIndex(idx);
                const node = visibleNodes[idx];
                if (node) {
                  focusCameraOnNode(node.id);
                }
              }}
              className="h-3 w-full cursor-pointer accent-calm-600"
            />
          </div>
        )}
      </div>
    </section>
  );
}
