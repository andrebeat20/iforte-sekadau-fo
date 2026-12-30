import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  Copy,
  Crosshair,
  ExternalLink,
  FileText,
  History,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BackboneSegment,
  Jointbox,
  LatLng,
  OtdrDirection,
  OtdrResult,
  OtdrTicket,
  PhotoRef,
  SavedRoute,
  Site,
  SlackIntervalMeters,
  TicketCirData,
} from '../../types/field';
import {
  INCIDENT_CAUSES,
  POLE_SPACING_METERS,
  TICKET_PHOTO_SLOTS,
} from '../../types/field';
import {
  calculateOtdrRoadDistance,
  computePathDistance,
  copyToClipboard,
  findNearestJointboxes,
  formatCoords,
  formatDistance,
  generateId,
  googleMapsNavUrl,
  interpolateAlongPath,
} from '../../utils/geo';
import { computeRoadRoute } from '../../services/routesService';
import { CoordInputGroup } from '../common/CoordInputGroup';
import { JointboxIcon } from '../common/FieldIcons';
import { PhotoGalleryStrip, PhotoPickerSection } from '../common/PhotoPickerSection';
import type { LightboxPayload } from '../common/PhotoPickerSection';

function formatCirWhatsAppText(t: OtdrTicket): string {
  const cir = t.cir;
  const lines = [
    `*LAPORAN CIR KEGIATAN FO — iFORTE SEKADAU*`,
    cir?.cirNumber ? `No. CIR / Tiket : ${cir.cirNumber}` : null,
    `Segmen          : ${t.segmentName || t.title}`,
    `Arah Ukur       : ${t.sourceLabel} -> ${t.targetLabel}`,
    `Jarak OTDR      : ${formatDistance(t.otdrDistanceMeters)} (~${t.poleCount ?? Math.round(t.otdrDistanceMeters / POLE_SPACING_METERS)} tiang)`,
    `Koordinat Putus : ${formatCoords(t.faultPoint.lat, t.faultPoint.lng)}`,
    `Google Maps     : ${googleMapsNavUrl(t.faultPoint.lat, t.faultPoint.lng)}`,
    cir?.cause ? `Penyebab Putus  : ${cir.cause}` : null,
    cir?.newJbCreated
      ? `Pembuatan JB    : Ya${cir.newJbCode ? ` (${cir.newJbCode})` : ''}`
      : null,
    cir?.actionSummary ? `CIR Kegiatan    : ${cir.actionSummary}` : null,
    cir?.finalLossDb ? `Redaman Akhir   : ${cir.finalLossDb}` : null,
    cir?.technician ? `Tim Teknisi     : ${cir.technician}` : null,
    cir?.startTime || cir?.finishTime
      ? `Waktu Kerja     : ${cir.startTime || '-'} s/d ${cir.finishTime || '-'}`
      : null,
    t.notes ? `Catatan         : ${t.notes}` : null,
    `Status          : ${t.status}`,
  ];
  return lines.filter(Boolean).join('\n');
}

interface OtdrPanelProps {
  sites: Site[];
  backboneSegments: BackboneSegment[];
  jointboxes: Jointbox[];
  savedRoutes: SavedRoute[];
  tickets: OtdrTicket[];
  activeResult: OtdrResult | null;
  preselectedSiteAId: string | null;
  preselectedRouteId: string | null;
  onConsumePreselect: () => void;
  pickedCoords: LatLng | null;
  pickedTargetType: 'backbone-origin' | 'backbone-dest' | null;
  onConsumePickedCoords: () => void;
  onRequestMapPickBackbone: (which: 'backbone-origin' | 'backbone-dest') => void;
  onRequestGps: () => Promise<LatLng | null>;
  gpsLoading: boolean;
  onSaveBackboneSegment: (segment: BackboneSegment, isEdit: boolean) => void;
  onDeleteBackboneSegment: (id: string) => void;
  onSetOtdrResult: (result: OtdrResult | null, autoFocus?: boolean) => void;
  onSaveTicket: (ticket: OtdrTicket) => void;
  onUpdateTicket: (ticket: OtdrTicket) => void;
  onToggleTicketStatus: (ticketId: string) => void;
  onDeleteTicket: (ticketId: string) => void;
  onFocusPoint: (lat: number, lng: number, zoom?: number) => void;
  onOpenPhotoLightbox: (payload: LightboxPayload) => void;
}

type SegmentSourceMode = 'backbone' | 'sites' | 'savedRoute';

export const OtdrPanel: React.FC<OtdrPanelProps> = ({
  sites,
  backboneSegments,
  jointboxes,
  savedRoutes,
  tickets,
  activeResult,
  preselectedSiteAId,
  preselectedRouteId,
  onConsumePreselect,
  pickedCoords,
  pickedTargetType,
  onConsumePickedCoords,
  onRequestMapPickBackbone,
  onRequestGps,
  gpsLoading,
  onSaveBackboneSegment,
  onDeleteBackboneSegment,
  onSetOtdrResult,
  onSaveTicket,
  onUpdateTicket,
  onToggleTicketStatus,
  onDeleteTicket,
  onFocusPoint,
  onOpenPhotoLightbox,
}) => {
  const [subTab, setSubTab] = useState<'calc' | 'tickets'>('calc');
  const [sourceMode, setSourceMode] = useState<SegmentSourceMode>(() =>
    backboneSegments.length > 0 ? 'backbone' : 'sites'
  );

  const [selectedBackboneId, setSelectedBackboneId] = useState('');
  const [siteAId, setSiteAId] = useState('');
  const [siteBId, setSiteBId] = useState('');
  const [savedRouteId, setSavedRouteId] = useState('');
  const [direction, setDirection] = useState<OtdrDirection>('A_TO_B');

  // Manual Backbone Segment Form State
  const [segFormOpen, setSegFormOpen] = useState(false);
  const [segName, setSegName] = useState('');
  const [segOriginName, setSegOriginName] = useState('');
  const [segOriginCoords, setSegOriginCoords] = useState<LatLng | null>(null);
  const [segDestName, setSegDestName] = useState('');
  const [segDestCoords, setSegDestCoords] = useState<LatLng | null>(null);
  const [segFormError, setSegFormError] = useState<string | null>(null);

  // OTDR Measurement Inputs (No Lead-in, No Effective Distance box)
  const [distanceInput, setDistanceInput] = useState('');
  const [unit, setUnit] = useState<'m' | 'km'>('m');
  const [slackInterval, setSlackInterval] = useState<SlackIntervalMeters>(250);
  const [slackPerCoil, setSlackPerCoil] = useState('25');
  const [toleranceMeters, setToleranceMeters] = useState('50');

  // Auto-computed road route state for selected segment
  const [routePath, setRoutePath] = useState<LatLng[] | null>(null);
  const [routeLengthMeters, setRouteLengthMeters] = useState<number | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const routeReqIdRef = useRef(0);

  const [tracking, setTracking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [copiedCirTicketId, setCopiedCirTicketId] = useState<string | null>(null);
  const [ticketSavedToast, setTicketSavedToast] = useState(false);
  const [ticketNote, setTicketNote] = useState('');

  // Edit CIR & Dokumentasi Foto pada Riwayat Tiket
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [cirNumber, setCirNumber] = useState('');
  const [cirCause, setCirCause] = useState('');
  const [cirCustomCause, setCirCustomCause] = useState('');
  const [cirTechnician, setCirTechnician] = useState('');
  const [cirNewJbCreated, setCirNewJbCreated] = useState(false);
  const [cirNewJbCode, setCirNewJbCode] = useState('');
  const [cirActionSummary, setCirActionSummary] = useState('');
  const [cirFinalLossDb, setCirFinalLossDb] = useState('');
  const [cirStartTime, setCirStartTime] = useState('');
  const [cirFinishTime, setCirFinishTime] = useState('');
  const [cirNotes, setCirNotes] = useState('');
  const [cirPhotos, setCirPhotos] = useState<PhotoRef[]>([]);

  const editingTicket = useMemo(
    () => (editingTicketId ? tickets.find((t) => t.id === editingTicketId) || null : null),
    [editingTicketId, tickets]
  );

  const openTicketCirEditor = (t: OtdrTicket) => {
    setEditingTicketId(t.id);
    setCirNumber(t.cir?.cirNumber || '');
    const savedCause = t.cir?.cause || '';
    const isPreset = (INCIDENT_CAUSES as readonly string[]).includes(savedCause);
    setCirCause(isPreset ? savedCause : savedCause ? 'Lainnya' : '');
    setCirCustomCause(isPreset ? '' : savedCause);
    setCirTechnician(t.cir?.technician || '');
    setCirNewJbCreated(Boolean(t.cir?.newJbCreated));
    setCirNewJbCode(t.cir?.newJbCode || '');
    setCirActionSummary(t.cir?.actionSummary || '');
    setCirFinalLossDb(t.cir?.finalLossDb || '');
    setCirStartTime(t.cir?.startTime || '');
    setCirFinishTime(t.cir?.finishTime || '');
    setCirNotes(t.notes || '');
    setCirPhotos(t.photos || []);
  };

  const handleSaveTicketCir = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTicket) return;
    const resolvedCause =
      cirCause === 'Lainnya' ? cirCustomCause.trim() || 'Lainnya' : cirCause.trim();

    const cirData: TicketCirData = {
      cirNumber: cirNumber.trim() || undefined,
      cause: resolvedCause || undefined,
      technician: cirTechnician.trim() || undefined,
      newJbCreated: cirNewJbCreated || undefined,
      newJbCode: cirNewJbCreated ? cirNewJbCode.trim().toUpperCase() || undefined : undefined,
      actionSummary: cirActionSummary.trim() || undefined,
      finalLossDb: cirFinalLossDb.trim() || undefined,
      startTime: cirStartTime.trim() || undefined,
      finishTime: cirFinishTime.trim() || undefined,
    };

    const hasAnyCir = Object.values(cirData).some((v) => v !== undefined && v !== false);

    onUpdateTicket({
      ...editingTicket,
      notes: cirNotes.trim(),
      cir: hasAnyCir ? cirData : undefined,
      photos: cirPhotos.length > 0 ? cirPhotos : undefined,
    });
    setEditingTicketId(null);
  };

  const handleCopyCirReport = async (t: OtdrTicket) => {
    const ok = await copyToClipboard(formatCirWhatsAppText(t));
    if (ok) {
      setCopiedCirTicketId(t.id);
      window.setTimeout(() => setCopiedCirTicketId(null), 2000);
    }
  };

  // Receive picked coordinates from map for manual Backbone Segment form
  useEffect(() => {
    if (!pickedCoords || !segFormOpen) return;
    if (pickedTargetType === 'backbone-origin') {
      setSegOriginCoords(pickedCoords);
      onConsumePickedCoords();
    } else if (pickedTargetType === 'backbone-dest') {
      setSegDestCoords(pickedCoords);
      onConsumePickedCoords();
    }
  }, [pickedCoords, pickedTargetType, segFormOpen, onConsumePickedCoords]);

  // Handle preselection from Site card or SavedRoute card
  useEffect(() => {
    if (preselectedSiteAId) {
      setSubTab('calc');
      setSourceMode('sites');
      setSiteAId(preselectedSiteAId);
      if (siteBId === preselectedSiteAId) {
        const other = sites.find((s) => s.id !== preselectedSiteAId);
        setSiteBId(other?.id || '');
      }
      onConsumePreselect();
    } else if (preselectedRouteId) {
      setSubTab('calc');
      setSourceMode('savedRoute');
      setSavedRouteId(preselectedRouteId);
      onConsumePreselect();
    }
  }, [preselectedSiteAId, preselectedRouteId, siteBId, sites, onConsumePreselect]);

  // Keep selections valid
  useEffect(() => {
    if (backboneSegments.length > 0 && !backboneSegments.some((b) => b.id === selectedBackboneId)) {
      setSelectedBackboneId(backboneSegments[0].id);
    }
  }, [backboneSegments, selectedBackboneId]);

  useEffect(() => {
    if (sites.length > 0 && !sites.some((s) => s.id === siteAId)) {
      setSiteAId(sites[0].id);
    }
    if (
      sites.length > 1 &&
      (!siteBId || !sites.some((s) => s.id === siteBId) || siteBId === siteAId)
    ) {
      const other = sites.find((s) => s.id !== (siteAId || sites[0]?.id));
      if (other) setSiteBId(other.id);
    }
  }, [sites, siteAId, siteBId]);

  useEffect(() => {
    if (savedRoutes.length > 0 && !savedRoutes.some((r) => r.id === savedRouteId)) {
      setSavedRouteId(savedRoutes[0].id);
    }
  }, [savedRoutes, savedRouteId]);

  const activeBackbone = backboneSegments.find((b) => b.id === selectedBackboneId);
  const siteA = sites.find((s) => s.id === siteAId);
  const siteB = sites.find((s) => s.id === siteBId);
  const selectedRoute = savedRoutes.find((r) => r.id === savedRouteId);

  // Resolve current endpoints & labels
  const resolvedEndpoints = useMemo(() => {
    if (sourceMode === 'backbone' && activeBackbone) {
      const isForward = direction === 'A_TO_B';
      return {
        kind: 'endpoints' as const,
        segmentName: activeBackbone.name,
        origin: isForward ? activeBackbone.origin : activeBackbone.destination,
        destination: isForward ? activeBackbone.destination : activeBackbone.origin,
        sourceLabel: isForward ? activeBackbone.originName : activeBackbone.destinationName,
        targetLabel: isForward ? activeBackbone.destinationName : activeBackbone.originName,
      };
    }
    if (sourceMode === 'sites' && siteA && siteB && siteA.id !== siteB.id) {
      const isForward = direction === 'A_TO_B';
      const orig = isForward ? siteA : siteB;
      const dest = isForward ? siteB : siteA;
      return {
        kind: 'endpoints' as const,
        segmentName: `${siteA.name} - ${siteB.name}`,
        origin: { lat: orig.lat, lng: orig.lng },
        destination: { lat: dest.lat, lng: dest.lng },
        sourceLabel: orig.name,
        targetLabel: dest.name,
      };
    }
    if (sourceMode === 'savedRoute' && selectedRoute && selectedRoute.points.length >= 2) {
      const isForward = direction === 'A_TO_B';
      const pts = isForward ? [...selectedRoute.points] : [...selectedRoute.points].reverse();
      return {
        kind: 'saved' as const,
        segmentName: selectedRoute.name,
        points: pts,
        isSnappedToRoad: selectedRoute.isSnappedToRoad,
        sourceLabel: isForward ? `${selectedRoute.name} (Awal)` : `${selectedRoute.name} (Akhir)`,
        targetLabel: isForward ? `${selectedRoute.name} (Akhir)` : `${selectedRoute.name} (Awal)`,
      };
    }
    return null;
  }, [sourceMode, activeBackbone, siteA, siteB, selectedRoute, direction]);

  // Function to compute road path for currently selected segment (supports forceRefresh for "Hitung Ulang")
  const loadSegmentRoute = useCallback(
    async (forceRefresh = false): Promise<{ path: LatLng[]; totalMeters: number } | null> => {
      if (!resolvedEndpoints) {
        setRoutePath(null);
        setRouteLengthMeters(null);
        setRouteError(null);
        return null;
      }

      const reqId = ++routeReqIdRef.current;
      setRouteLoading(true);
      setRouteError(null);

      try {
        let path: LatLng[] = [];
        let totalMeters = 0;

        if (resolvedEndpoints.kind === 'endpoints') {
          const res = await computeRoadRoute(
            resolvedEndpoints.origin,
            resolvedEndpoints.destination,
            [],
            forceRefresh
          );
          path = res.path;
          totalMeters = res.distanceMeters;
        } else {
          if (resolvedEndpoints.isSnappedToRoad && !forceRefresh) {
            path = resolvedEndpoints.points;
            totalMeters = computePathDistance(path);
          } else {
            const pts = resolvedEndpoints.points;
            const res = await computeRoadRoute(
              pts[0],
              pts[pts.length - 1],
              pts.slice(1, -1),
              forceRefresh
            );
            path = res.path;
            totalMeters = res.distanceMeters;
          }
        }

        if (reqId === routeReqIdRef.current) {
          setRoutePath(path);
          setRouteLengthMeters(totalMeters);
          setRouteLoading(false);
        }
        return { path, totalMeters };
      } catch (err) {
        if (reqId === routeReqIdRef.current) {
          setRoutePath(null);
          setRouteLengthMeters(null);
          setRouteError(err instanceof Error ? err.message : 'Gagal menghitung jalur jalan raya.');
          setRouteLoading(false);
        }
        return null;
      }
    },
    [resolvedEndpoints]
  );

  // Automatically calculate road path whenever segment or direction changes
  useEffect(() => {
    void loadSegmentRoute(false);
  }, [loadSegmentRoute]);

  const rawOtdrMeters = useMemo(() => {
    const val = Number(distanceInput.replace(',', '.'));
    if (!Number.isFinite(val) || val < 0) return 0;
    return unit === 'km' ? val * 1000 : val;
  }, [distanceInput, unit]);

  const parsedSlackCoil = Math.max(0, Number(slackPerCoil.replace(',', '.')) || 0);
  const parsedTolerance = Math.max(10, Number(toleranceMeters.replace(',', '.')) || 50);

  const slackCalc = useMemo(
    () => calculateOtdrRoadDistance(rawOtdrMeters, slackInterval, parsedSlackCoil),
    [rawOtdrMeters, slackInterval, parsedSlackCoil]
  );

  const runOtdrPlot = useCallback(
    async (forceRefresh = false) => {
      setError(null);
      setTicketSavedToast(false);

      if (!resolvedEndpoints) {
        setError('Pilih atau buat Segmen Backbone terlebih dahulu.');
        return;
      }
      if (rawOtdrMeters <= 0) {
        setError('Masukkan hasil pengukuran jarak OTDR lebih dari 0.');
        return;
      }

      setTracking(true);
      try {
        let pathToUse = routePath;
        if (!pathToUse || pathToUse.length < 2 || forceRefresh) {
          const computed = await loadSegmentRoute(forceRefresh);
          if (!computed) {
            throw new Error('Jalur jalan raya tidak dapat dihitung.');
          }
          pathToUse = computed.path;
        }

        const calc = calculateOtdrRoadDistance(rawOtdrMeters, slackInterval, parsedSlackCoil);
        const interp = interpolateAlongPath(pathToUse, calc.roadMeters);
        const nearestJbs = findNearestJointboxes(interp.point, jointboxes, 5);

        const result: OtdrResult = {
          segmentName: resolvedEndpoints.segmentName,
          sourceLabel: resolvedEndpoints.sourceLabel,
          targetLabel: resolvedEndpoints.targetLabel,
          direction,
          otdrDistanceMeters: rawOtdrMeters,
          roadDistanceMeters: calc.roadMeters,
          poleCount: calc.poleCount,
          slackIntervalMeters: slackInterval,
          slackPerCoilMeters: parsedSlackCoil,
          slackCoilCount: calc.slackCoilCount,
          totalSlackMeters: calc.totalSlackMeters,
          toleranceMeters: parsedTolerance,
          faultPoint: interp.point,
          totalRouteMeters: interp.totalMeters || computePathDistance(pathToUse),
          remainingMeters: interp.remainingMeters,
          clamped: interp.clamped,
          greenPath: interp.greenPath,
          redPath: interp.redPath,
          nearestJbs,
          computedAt: Date.now(),
        };

        onSetOtdrResult(result, true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal melacak titik putus OTDR.');
      } finally {
        setTracking(false);
      }
    },
    [
      resolvedEndpoints,
      rawOtdrMeters,
      routePath,
      loadSegmentRoute,
      slackInterval,
      parsedSlackCoil,
      parsedTolerance,
      jointboxes,
      direction,
      onSetOtdrResult,
    ]
  );

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runOtdrPlot(false);
  };

  const handleRecalculate = () => {
    if (rawOtdrMeters > 0) {
      void runOtdrPlot(true);
    } else {
      void loadSegmentRoute(true);
    }
  };

  // Manual Backbone Segment form handlers
  const openCreateSegment = () => {
    setSegName('');
    setSegOriginName('');
    setSegOriginCoords(null);
    setSegDestName('');
    setSegDestCoords(null);
    setSegFormError(null);
    setSegFormOpen(true);
  };

  const handlePickSiteAsOrigin = (id: string) => {
    const s = sites.find((item) => item.id === id);
    if (!s) return;
    setSegOriginName(s.name);
    setSegOriginCoords({ lat: s.lat, lng: s.lng });
  };

  const handlePickSiteAsDest = (id: string) => {
    const s = sites.find((item) => item.id === id);
    if (!s) return;
    setSegDestName(s.name);
    setSegDestCoords({ lat: s.lat, lng: s.lng });
  };

  const handleSaveManualSegment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!segOriginCoords || !segDestCoords) {
      setSegFormError('Koordinat Titik Asal dan Titik Tujuan wajib diisi.');
      return;
    }
    const origLabel = segOriginName.trim() || 'ODP Asal';
    const destLabel = segDestName.trim() || 'Site Tujuan';
    const finalName = segName.trim() || `${origLabel} - ${destLabel}`;

    const newSeg: BackboneSegment = {
      id: generateId('seg'),
      name: finalName,
      originName: origLabel,
      origin: segOriginCoords,
      destinationName: destLabel,
      destination: segDestCoords,
      createdAt: Date.now(),
    };

    onSaveBackboneSegment(newSeg, false);
    setSourceMode('backbone');
    setSelectedBackboneId(newSeg.id);
    setSegFormOpen(false);
  };

  const handleCopyFaultCoords = async () => {
    if (!activeResult) return;
    const text = formatCoords(activeResult.faultPoint.lat, activeResult.faultPoint.lng);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 1800);
    }
  };

  const handleSaveTicket = () => {
    if (!activeResult) return;
    const ticket: OtdrTicket = {
      ...activeResult,
      id: generateId('tkt'),
      title: `${activeResult.segmentName} (${formatDistance(activeResult.otdrDistanceMeters)})`,
      status: 'Aktif',
      notes: ticketNote.trim(),
      createdAt: Date.now(),
    };
    onSaveTicket(ticket);
    setTicketNote('');
    setTicketSavedToast(true);
    window.setTimeout(() => setTicketSavedToast(false), 2500);
  };

  const activeTicketCount = tickets.filter((t) => t.status === 'Aktif').length;

  // Subview: Manual Backbone Segment Creation Form
  if (segFormOpen) {
    return (
      <div className="p-3.5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-300">
          <button
            type="button"
            onClick={() => setSegFormOpen(false)}
            className="min-h-[38px] px-2 -ml-2 rounded hover:bg-gray-100 text-gray-800 font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali
          </button>
          <h2 className="text-sm font-bold text-gray-900">Buat Segmen Backbone Manual</h2>
          <div className="w-12" />
        </div>

        <form onSubmit={handleSaveManualSegment} className="space-y-3">
          {segFormError && (
            <div className="p-2.5 rounded bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {segFormError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-800 mb-1">
              Nama Segmen Backbone
            </label>
            <input
              type="text"
              value={segName}
              onChange={(e) => setSegName(e.target.value)}
              placeholder="Contoh: Backbone Sanggau - Sekadau"
              className="w-full min-h-[42px] px-3 rounded border border-gray-300 bg-white text-sm text-gray-900 focus:outline-none focus:border-blue-800"
            />
          </div>

          {/* Titik Asal (ODP / Site A) */}
          <div className="p-3 rounded border border-gray-300 bg-gray-50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-900">Titik Asal (ODP / Site A)</span>
              {sites.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handlePickSiteAsOrigin(e.target.value);
                    e.target.value = '';
                  }}
                  className="min-h-[34px] px-2 rounded border border-gray-300 bg-white text-xs text-gray-800"
                >
                  <option value="">Isi dari Site...</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <input
              type="text"
              value={segOriginName}
              onChange={(e) => setSegOriginName(e.target.value)}
              placeholder="Nama titik asal (mis. ODP Sosok)"
              className="w-full min-h-[40px] px-2.5 rounded border border-gray-300 bg-white text-sm"
            />
            <CoordInputGroup
              value={segOriginCoords}
              onChange={setSegOriginCoords}
              onRequestMapPick={() => onRequestMapPickBackbone('backbone-origin')}
              onRequestGps={onRequestGps}
              gpsLoading={gpsLoading}
            />
          </div>

          {/* Titik Tujuan (Site B) */}
          <div className="p-3 rounded border border-gray-300 bg-gray-50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-gray-900">Titik Tujuan (Site B)</span>
              {sites.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handlePickSiteAsDest(e.target.value);
                    e.target.value = '';
                  }}
                  className="min-h-[34px] px-2 rounded border border-gray-300 bg-white text-xs text-gray-800"
                >
                  <option value="">Isi dari Site...</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <input
              type="text"
              value={segDestName}
              onChange={(e) => setSegDestName(e.target.value)}
              placeholder="Nama titik tujuan (mis. POP Sekadau)"
              className="w-full min-h-[40px] px-2.5 rounded border border-gray-300 bg-white text-sm"
            />
            <CoordInputGroup
              value={segDestCoords}
              onChange={setSegDestCoords}
              onRequestMapPick={() => onRequestMapPickBackbone('backbone-dest')}
              onRequestGps={onRequestGps}
              gpsLoading={gpsLoading}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSegFormOpen(false)}
              className="flex-1 min-h-[44px] rounded border border-gray-300 bg-white text-gray-800 text-sm font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded bg-blue-800 hover:bg-blue-900 text-white text-sm font-bold cursor-pointer"
            >
              Simpan Segmen
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="p-3.5 space-y-3">
      {/* Title & Subtitle Card */}
      <div className="rounded-md bg-white border border-blue-200 border-l-4 border-l-[#005BAC] p-3 shadow-xs">
        <h2 className="text-sm font-bold text-[#00386B]">Pelacak Titik Putus OTDR</h2>
        <p className="text-xs text-slate-600 mt-0.5 leading-snug">
          Masukkan hasil pengukuran jarak OTDR dari ODP untuk langsung mengarah ke titik putus di
          peta.
        </p>
      </div>

      {/* Sub-tabs: Pelacak | Riwayat Tiket */}
      <div className="grid grid-cols-2 border border-blue-200 rounded-md overflow-hidden bg-white shadow-2xs">
        <button
          type="button"
          onClick={() => setSubTab('calc')}
          className={`min-h-[38px] text-xs font-bold cursor-pointer ${
            subTab === 'calc' ? 'bg-[#005BAC] text-white' : 'text-slate-700 hover:bg-blue-50'
          }`}
        >
          Ukur OTDR
        </button>
        <button
          type="button"
          onClick={() => setSubTab('tickets')}
          className={`min-h-[38px] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer border-l border-blue-200 ${
            subTab === 'tickets' ? 'bg-[#005BAC] text-white' : 'text-slate-700 hover:bg-blue-50'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Riwayat Tiket ({activeTicketCount}/{tickets.length})
        </button>
      </div>

      {subTab === 'tickets' ? (
        editingTicket ? (
          <form onSubmit={handleSaveTicketCir} className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-blue-200">
              <button
                type="button"
                onClick={() => setEditingTicketId(null)}
                className="min-h-[38px] px-2 -ml-2 rounded hover:bg-blue-50 text-[#00386B] font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Kembali ke Tiket
              </button>
              <span className="text-xs font-bold text-[#00386B]">CIR &amp; Foto Dokumentasi</span>
            </div>

            <div className="rounded-md bg-white border border-blue-200 p-2.5 text-xs space-y-0.5">
              <p className="font-bold text-[#00386B]">{editingTicket.title}</p>
              <p className="text-[11px] font-mono-num text-slate-600">
                {formatCoords(editingTicket.faultPoint.lat, editingTicket.faultPoint.lng)}
              </p>
            </div>

            {/* CIR Kegiatan Fields (Semua Opsional) */}
            <div className="rounded-md bg-white border border-blue-200 p-3 space-y-2.5">
              <p className="text-xs font-bold text-[#00386B] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#005BAC]" />
                Laporan CIR Kegiatan (Opsional)
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    No. CIR / Tiket
                  </label>
                  <input
                    type="text"
                    value={cirNumber}
                    onChange={(e) => setCirNumber(e.target.value)}
                    placeholder="CIR-SKD-001"
                    className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Tim / Teknisi
                  </label>
                  <input
                    type="text"
                    value={cirTechnician}
                    onChange={(e) => setCirTechnician(e.target.value)}
                    placeholder="Nama teknisi"
                    className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Penyebab Gangguan / Putus Kabel
                </label>
                <div className="flex flex-wrap gap-1">
                  {INCIDENT_CAUSES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCirCause(cirCause === c ? '' : c)}
                      className={`min-h-[32px] px-2 rounded border text-[11px] font-bold cursor-pointer ${
                        cirCause === c
                          ? 'bg-red-700 text-white border-red-800'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-red-50'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                {cirCause === 'Lainnya' && (
                  <input
                    type="text"
                    value={cirCustomCause}
                    onChange={(e) => setCirCustomCause(e.target.value)}
                    placeholder="Ketik penyebab lainnya..."
                    className="mt-1.5 w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                  />
                )}
              </div>

              {/* Pembuatan JB Baru */}
              <div className="rounded border border-blue-100 bg-[#EFF6FF]/60 p-2 space-y-1.5">
                <label className="flex items-center gap-2 text-xs font-bold text-[#00386B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cirNewJbCreated}
                    onChange={(e) => setCirNewJbCreated(e.target.checked)}
                    className="w-4 h-4 accent-[#005BAC]"
                  />
                  <span>Ada Pembuatan JB Baru di lokasi kejadian</span>
                </label>
                {cirNewJbCreated && (
                  <input
                    type="text"
                    value={cirNewJbCode}
                    onChange={(e) => setCirNewJbCode(e.target.value)}
                    placeholder="Kode JB Baru (contoh: JB-SKD-05)"
                    className="w-full min-h-[38px] px-2.5 rounded border border-blue-300 bg-white text-xs font-mono-num uppercase"
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    Jam Mulai
                  </label>
                  <input
                    type="text"
                    value={cirStartTime}
                    onChange={(e) => setCirStartTime(e.target.value)}
                    placeholder="13:00"
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    Jam Selesai
                  </label>
                  <input
                    type="text"
                    value={cirFinishTime}
                    onChange={(e) => setCirFinishTime(e.target.value)}
                    placeholder="15:30"
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                    Redaman Akhir
                  </label>
                  <input
                    type="text"
                    value={cirFinalLossDb}
                    onChange={(e) => setCirFinalLossDb(e.target.value)}
                    placeholder="-18.5 dBm"
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Uraian CIR Kegiatan / Pekerjaan
                </label>
                <textarea
                  rows={3}
                  value={cirActionSummary}
                  onChange={(e) => setCirActionSummary(e.target.value)}
                  placeholder="Contoh: Pemotongan kabel rusak kena gigit tikus, tarik ulang slack 20 m, pembuatan JB baru Dome 48C, splicing 24 core selesai & link UP."
                  className="w-full p-2.5 rounded border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Catatan Tambahan
                </label>
                <input
                  type="text"
                  value={cirNotes}
                  onChange={(e) => setCirNotes(e.target.value)}
                  placeholder="Catatan lapangan tambahan..."
                  className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                />
              </div>
            </div>

            {/* 3 Slot Foto Dokumentasi Opsional (Kejadian, JB Baru, CIR Kegiatan) */}
            <PhotoPickerSection
              title="Foto Hasil Pengerjaan & CIR (Opsional)"
              slots={TICKET_PHOTO_SLOTS}
              photos={cirPhotos}
              onChange={setCirPhotos}
              onPreview={onOpenPhotoLightbox}
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingTicketId(null)}
                className="flex-1 min-h-[44px] rounded border border-slate-300 bg-white text-slate-800 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded iforte-btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan CIR &amp; Foto
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-2.5">
            {tickets.length === 0 ? (
              <div className="rounded-md border border-dashed border-blue-200 bg-white p-5 text-center space-y-1">
                <p className="text-sm font-bold text-[#00386B]">Belum Ada Riwayat Tiket</p>
                <p className="text-xs text-slate-600">
                  Simpan hasil pelacakan OTDR, lalu lengkapi foto lokasi kejadian, pembuatan JB
                  baru, dan CIR kegiatan di sini.
                </p>
              </div>
            ) : (
              tickets.map((t) => {
                const isAktif = t.status === 'Aktif';
                const cir = t.cir;
                const photoCount = t.photos?.length || 0;
                return (
                  <div
                    key={t.id}
                    className={`rounded-md border p-3 bg-white shadow-xs space-y-2 ${
                      isAktif ? 'border-red-400 border-l-4 border-l-red-600' : 'border-blue-200 border-l-4 border-l-emerald-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isAktif ? 'bg-red-700 text-white' : 'bg-emerald-700 text-white'
                            }`}
                          >
                            {t.status}
                          </span>
                          {cir?.cirNumber && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#005BAC] text-[10px] font-bold font-mono-num">
                              {cir.cirNumber}
                            </span>
                          )}
                          {cir?.cause && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-bold">
                              {cir.cause}
                            </span>
                          )}
                          {cir?.newJbCreated && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 border border-indigo-300 text-indigo-900 text-[10px] font-bold">
                              JB Baru{cir.newJbCode ? `: ${cir.newJbCode}` : ''}
                            </span>
                          )}
                        </div>

                        <h4 className="text-xs font-bold text-[#00386B]">{t.title}</h4>

                        <p className="text-[11px] text-slate-700 font-mono-num">
                          OTDR: {formatDistance(t.otdrDistanceMeters)} · ~
                          {t.poleCount ?? Math.round(t.otdrDistanceMeters / POLE_SPACING_METERS)}{' '}
                          tiang · Sisa: {formatDistance(t.remainingMeters)}
                        </p>
                        <p className="text-[11px] font-mono-num text-slate-500">
                          {new Date(t.createdAt).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {formatCoords(t.faultPoint.lat, t.faultPoint.lng)}
                        </p>

                        {cir?.actionSummary && (
                          <div className="rounded bg-[#F8FBFF] border border-blue-100 px-2 py-1.5 text-xs text-slate-800 space-y-0.5">
                            <p className="text-[10px] font-bold text-[#005BAC] uppercase">
                              CIR Kegiatan
                            </p>
                            <p className="leading-snug">{cir.actionSummary}</p>
                            {(cir.technician || cir.startTime || cir.finishTime || cir.finalLossDb) && (
                              <p className="text-[10px] text-slate-600 pt-0.5 font-mono-num">
                                {[
                                  cir.technician ? `Tim: ${cir.technician}` : null,
                                  cir.startTime || cir.finishTime
                                    ? `${cir.startTime || '-'}–${cir.finishTime || '-'}`
                                    : null,
                                  cir.finalLossDb ? `Loss: ${cir.finalLossDb}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            )}
                          </div>
                        )}

                        {t.notes && (
                          <p className="text-xs text-slate-700 bg-slate-100 rounded px-2 py-1">
                            {t.notes}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Hapus tiket gangguan ini beserta fotonya?')) {
                            onDeleteTicket(t.id);
                          }
                        }}
                        className="w-8 h-8 rounded border border-slate-200 hover:bg-red-50 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
                        title="Hapus Tiket"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Thumbnail Foto Kejadian / JB Baru / CIR */}
                    {photoCount > 0 && (
                      <div className="pt-1 border-t border-slate-100">
                        <PhotoGalleryStrip
                          photos={t.photos}
                          slots={TICKET_PHOTO_SLOTS}
                          onPreview={onOpenPhotoLightbox}
                          compact
                        />
                      </div>
                    )}

                    {/* CIR & Copy Report Row */}
                    <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openTicketCirEditor(t)}
                        className="min-h-[38px] px-2 rounded bg-[#EFF6FF] hover:bg-blue-100 border border-blue-300 text-[#00478A] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {cir || photoCount > 0
                          ? `Edit CIR / Foto (${photoCount})`
                          : '+ Foto & CIR'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyCirReport(t)}
                        className="min-h-[38px] px-2 rounded bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {copiedCirTicketId === t.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            CIR Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Salin CIR
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSetOtdrResult(t, true);
                          setSubTab('calc');
                        }}
                        className="min-h-[36px] px-2 rounded bg-[#005BAC] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Lihat Peta
                      </button>
                      <a
                        href={googleMapsNavUrl(t.faultPoint.lat, t.faultPoint.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-2 rounded bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Navigasi
                      </a>
                      <button
                        type="button"
                        onClick={() => onToggleTicketStatus(t.id)}
                        className={`min-h-[36px] px-2 rounded text-xs font-bold flex items-center justify-center gap-1 cursor-pointer border ${
                          isAktif
                            ? 'bg-white text-emerald-800 border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {isAktif ? 'Selesai' : 'Aktifkan'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )
      ) : (
        <form onSubmit={handleTrackSubmit} className="space-y-3">
          {/* 2. SEGMEN BACKBONE (Bisa bikin manual / pilih Site / Rute tersimpan) */}
          <div className="rounded-md bg-white border border-blue-200 p-3 shadow-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#00386B]">Segmen Backbone</label>
              <button
                type="button"
                onClick={openCreateSegment}
                className="min-h-[34px] px-2.5 rounded iforte-btn-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat Segmen Manual
              </button>
            </div>

            <div className="grid grid-cols-3 border border-blue-200 rounded overflow-hidden bg-blue-50/60 text-xs">
              <button
                type="button"
                onClick={() => setSourceMode('backbone')}
                className={`min-h-[36px] font-bold cursor-pointer ${
                  sourceMode === 'backbone' ? 'bg-[#005BAC] text-white' : 'text-[#00386B]'
                }`}
              >
                Manual ({backboneSegments.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('sites')}
                className={`min-h-[36px] font-bold border-x border-blue-200 cursor-pointer ${
                  sourceMode === 'sites' ? 'bg-[#005BAC] text-white' : 'text-[#00386B]'
                }`}
              >
                Site ({sites.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('savedRoute')}
                className={`min-h-[36px] font-bold cursor-pointer ${
                  sourceMode === 'savedRoute' ? 'bg-[#005BAC] text-white' : 'text-[#00386B]'
                }`}
              >
                Jalur ({savedRoutes.length})
              </button>
            </div>

            {sourceMode === 'backbone' && (
              <>
                {backboneSegments.length === 0 ? (
                  <div className="p-3 rounded border border-gray-300 bg-gray-50 text-xs text-gray-700">
                    Belum ada Segmen Backbone manual. Klik <b>+ Buat Segmen Manual</b> di atas atau
                    pilih tab <b>Site</b>.
                  </div>
                ) : (
                  <div className="flex gap-1.5">
                    <select
                      value={selectedBackboneId}
                      onChange={(e) => setSelectedBackboneId(e.target.value)}
                      className="flex-1 min-h-[42px] px-2.5 rounded border border-gray-300 bg-white text-sm font-bold text-gray-900"
                    >
                      {backboneSegments.map((seg) => (
                        <option key={seg.id} value={seg.id}>
                          {seg.name}
                        </option>
                      ))}
                    </select>
                    {activeBackbone && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Hapus segmen "${activeBackbone.name}"?`)) {
                            onDeleteBackboneSegment(activeBackbone.id);
                          }
                        }}
                        title="Hapus Segmen"
                        className="w-[42px] min-h-[42px] rounded border border-gray-300 hover:bg-red-50 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            {sourceMode === 'sites' && (
              <>
                {sites.length < 2 ? (
                  <div className="p-3 rounded border border-gray-300 bg-gray-50 text-xs text-gray-700">
                    Minimal 2 Site diperlukan untuk mengukur antar Site. Tambahkan di tab{' '}
                    <b>Site</b> atau gunakan <b>+ Buat Segmen Manual</b>.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-0.5">
                        Site A (ODP Asal)
                      </label>
                      <select
                        value={siteAId}
                        onChange={(e) => setSiteAId(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 rounded border border-gray-300 bg-white text-sm font-bold text-gray-900"
                      >
                        {sites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} {s.siteId ? `(${s.siteId})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-0.5">
                        Site B (Tujuan)
                      </label>
                      <select
                        value={siteBId}
                        onChange={(e) => setSiteBId(e.target.value)}
                        className="w-full min-h-[42px] px-2.5 rounded border border-gray-300 bg-white text-sm font-bold text-gray-900"
                      >
                        {sites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} {s.siteId ? `(${s.siteId})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            {sourceMode === 'savedRoute' && (
              <>
                {savedRoutes.length === 0 ? (
                  <div className="p-3 rounded border border-gray-300 bg-gray-50 text-xs text-gray-700">
                    Belum ada jalur tersimpan dari alat Ukur Jarak.
                  </div>
                ) : (
                  <select
                    value={savedRouteId}
                    onChange={(e) => setSavedRouteId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded border border-gray-300 bg-white text-sm font-bold text-gray-900"
                  >
                    {savedRoutes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({formatDistance(r.distanceMeters)})
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
          </div>

          {/* Arah Ukur OTDR */}
          {resolvedEndpoints && (
            <div>
              <label className="block text-xs font-bold text-gray-800 mb-1">Arah Ukur OTDR</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDirection('A_TO_B')}
                  className={`min-h-[40px] px-2 rounded border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    direction === 'A_TO_B'
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-800 border-gray-300'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {sourceMode === 'backbone' && activeBackbone
                      ? `${activeBackbone.originName} → ${activeBackbone.destinationName}`
                      : sourceMode === 'sites'
                      ? 'Dari Site A → B'
                      : 'Awal → Akhir'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('B_TO_A')}
                  className={`min-h-[40px] px-2 rounded border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    direction === 'B_TO_A'
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-800 border-gray-300'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {sourceMode === 'backbone' && activeBackbone
                      ? `${activeBackbone.destinationName} → ${activeBackbone.originName}`
                      : sourceMode === 'sites'
                      ? 'Dari Site B → A'
                      : 'Akhir → Awal'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 4. INFO PANJANG JALUR + MENGIKUTI JALAN RAYA (OTOMATIS) + HITUNG ULANG */}
          <div className="rounded-md border border-blue-200 bg-white p-3 shadow-xs flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-700">
                <span>Panjang Jalur:</span>
                {routeLoading ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[#005BAC]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Menghitung...
                  </span>
                ) : routeLengthMeters !== null ? (
                  <span className="font-bold text-[#00386B] font-mono-num text-sm">
                    {formatDistance(routeLengthMeters)}
                  </span>
                ) : (
                  <span className="font-bold text-slate-400">—</span>
                )}
              </div>
              <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                Mengikuti Jalan Raya (Otomatis)
              </p>
              {routeError && (
                <p className="text-[11px] text-red-700 font-bold mt-0.5">{routeError}</p>
              )}
            </div>

            <button
              type="button"
              onClick={handleRecalculate}
              disabled={!resolvedEndpoints || routeLoading || tracking}
              className="min-h-[38px] px-2.5 rounded border border-[#005BAC] bg-blue-50 hover:bg-blue-100 disabled:opacity-40 text-[#00478A] text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${routeLoading ? 'animate-spin' : ''}`} />
              Hitung Ulang
            </button>
          </div>

          {/* 3. JARAK HASIL OTDR + INFO TIANG (1 TIANG = 50 METER) */}
          <div className="rounded-md border border-blue-200 bg-white p-3 shadow-xs space-y-2">
            <label className="block text-xs font-bold text-[#00386B]">
              Jarak Hasil OTDR <span className="text-red-700">*</span>
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                value={distanceInput}
                onChange={(e) => setDistanceInput(e.target.value)}
                placeholder={unit === 'm' ? 'Contoh: 4250' : 'Contoh: 4.25'}
                className="flex-1 min-h-[44px] px-3 rounded border border-blue-300 bg-white font-mono-num text-base font-bold text-[#00386B] focus:outline-none focus:border-[#005BAC]"
              />
              <div className="flex rounded border border-blue-300 overflow-hidden bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setUnit('m')}
                  className={`min-w-[54px] min-h-[44px] text-xs font-bold cursor-pointer ${
                    unit === 'm' ? 'bg-[#005BAC] text-white' : 'text-[#00386B]'
                  }`}
                >
                  Meter
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('km')}
                  className={`min-w-[46px] min-h-[44px] text-xs font-bold border-l border-blue-200 cursor-pointer ${
                    unit === 'km' ? 'bg-[#005BAC] text-white' : 'text-[#00386B]'
                  }`}
                >
                  KM
                </button>
              </div>
            </div>

            {/* Info Tiang tepat di bawah Jarak Hasil OTDR */}
            <div className="rounded border border-blue-200 bg-[#EFF6FF] px-3 py-2 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#00386B]">
                  Perkiraan Tiang:{' '}
                  <span className="font-mono-num text-sm text-[#005BAC]">
                    {rawOtdrMeters > 0 ? `± ${slackCalc.poleCount} tiang` : '0 tiang'}
                  </span>
                </p>
                <p className="text-[11px] text-slate-700">
                  1 tiang = {POLE_SPACING_METERS} meter
                  {rawOtdrMeters > 0 && slackInterval > 0 && parsedSlackCoil > 0
                    ? ` · ${slackCalc.slackCoilCount} titik slack (${Math.round(
                        slackCalc.totalSlackMeters
                      )} m)`
                    : ''}
                </p>
              </div>
              {rawOtdrMeters > 0 && (
                <span className="text-xs font-bold font-mono-num text-[#005BAC] shrink-0">
                  {formatDistance(slackCalc.roadMeters)}
                </span>
              )}
            </div>
          </div>

          {/* 5. SLACK PER 250 / 300 METER, ISI SLACK 25 METER */}
          <div className="rounded-md border border-blue-200 bg-white p-3 shadow-xs space-y-2">
            <label className="block text-xs font-bold text-[#00386B]">
              Koreksi Slack (Per 250 m / 300 m)
            </label>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { val: 250, label: 'Per 250 m' },
                  { val: 300, label: 'Per 300 m' },
                  { val: 0, label: 'Tanpa Slack' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setSlackInterval(opt.val)}
                  className={`min-h-[38px] rounded border text-xs font-bold cursor-pointer ${
                    slackInterval === opt.val
                      ? 'bg-[#005BAC] text-white border-[#00478A]'
                      : 'bg-blue-50/50 text-[#00386B] border-blue-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-0.5">
                  Isi Slack (meter)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  disabled={slackInterval === 0}
                  value={slackPerCoil}
                  onChange={(e) => setSlackPerCoil(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded border border-gray-300 bg-white disabled:bg-gray-100 font-mono-num text-sm font-bold text-gray-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-0.5">
                  Radius Toleransi (m)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={10}
                  step={5}
                  value={toleranceMeters}
                  onChange={(e) => setToleranceMeters(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded border border-gray-300 bg-white font-mono-num text-sm font-bold text-gray-900"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={tracking || routeLoading}
            className="w-full min-h-[46px] rounded bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
          >
            {tracking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Melacak Titik Putus...
              </>
            ) : (
              <>
                <Crosshair className="w-4 h-4" />
                Lacak Titik Putus di Peta
              </>
            )}
          </button>

          {/* Active OTDR Result Box */}
          {activeResult && (
            <div className="rounded border-2 border-red-700 bg-white p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2 border-b border-gray-200 pb-2">
                <div>
                  <p className="text-xs font-bold text-red-700 uppercase">Titik Putus OTDR</p>
                  <h3 className="text-xs font-bold text-gray-900 mt-0.5">
                    {activeResult.sourceLabel} → {activeResult.targetLabel}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onSetOtdrResult(null, false)}
                  className="w-8 h-8 rounded hover:bg-gray-100 text-gray-600 flex items-center justify-center cursor-pointer"
                  title="Tutup hasil OTDR"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {activeResult.clamped === 'after' && (
                <div className="p-2 rounded bg-amber-50 border border-amber-400 text-[11px] font-bold text-amber-950">
                  Jarak ukur melebihi panjang jalur jalan raya ({formatDistance(activeResult.totalRouteMeters)}).
                  Pin ditandai pada ujung tujuan.
                </div>
              )}

              {/* Coordinates + Copy */}
              <div className="rounded bg-gray-900 text-white p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-gray-300">Koordinat Titik Putus</p>
                  <p className="text-sm font-bold font-mono-num text-yellow-300 truncate">
                    {formatCoords(activeResult.faultPoint.lat, activeResult.faultPoint.lng)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyFaultCoords}
                  className="min-h-[36px] px-2.5 rounded bg-gray-700 hover:bg-gray-600 text-white text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedCoords ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-green-400" />
                      Disalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Salin
                    </>
                  )}
                </button>
              </div>

              {/* Metrics: Tiang & Sisa Jarak */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded border border-green-300 bg-green-50 p-2">
                  <p className="text-[11px] font-bold text-green-900">Dari ODP (Hijau)</p>
                  <p className="text-sm font-bold font-mono-num text-gray-900">
                    {formatDistance(activeResult.roadDistanceMeters)}
                  </p>
                  <p className="text-[11px] text-green-900 font-bold">
                    ± {activeResult.poleCount} tiang (50 m/tiang)
                  </p>
                </div>
                <div className="rounded border border-red-300 bg-red-50 p-2">
                  <p className="text-[11px] font-bold text-red-900">Sisa ke Tujuan (Merah)</p>
                  <p className="text-sm font-bold font-mono-num text-gray-900">
                    {formatDistance(activeResult.remainingMeters)}
                  </p>
                  <p className="text-[11px] text-red-900">
                    Total jalur: {formatDistance(activeResult.totalRouteMeters)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onFocusPoint(activeResult.faultPoint.lat, activeResult.faultPoint.lng, 16)
                  }
                  className="min-h-[40px] px-2.5 rounded border border-gray-300 bg-gray-100 hover:bg-gray-200 text-gray-900 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Crosshair className="w-4 h-4 text-red-700" />
                  Fokus Titik
                </button>
                <a
                  href={googleMapsNavUrl(activeResult.faultPoint.lat, activeResult.faultPoint.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-2.5 rounded bg-green-700 hover:bg-green-800 text-white text-xs font-bold flex items-center justify-center gap-1"
                >
                  <ExternalLink className="w-4 h-4" />
                  Navigasi Maps
                </a>
              </div>

              {/* Jointbox Terdekat */}
              <div className="space-y-1.5 pt-2 border-t border-blue-100">
                <p className="text-xs font-bold text-[#00386B] flex items-center gap-1.5">
                  <JointboxIcon className="w-4 h-4 text-[#005BAC]" />
                  Jointbox (JB) Terdekat
                </p>
                {activeResult.nearestJbs.length === 0 ? (
                  <p className="text-xs text-gray-500">Belum ada data JB di peta.</p>
                ) : (
                  <div className="space-y-1">
                    {activeResult.nearestJbs.map((jb) => (
                      <button
                        key={jb.jbId}
                        type="button"
                        onClick={() => onFocusPoint(jb.lat, jb.lng, 16)}
                        className="w-full text-left px-2.5 py-2 rounded border border-gray-300 hover:bg-gray-50 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-gray-900">{jb.code}</span>
                            {jb.hasChangeCore && (
                              <span className="px-1.5 py-0.5 rounded bg-red-700 text-white text-[10px] font-bold">
                                CC
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-gray-600 truncate">{jb.locationName}</p>
                        </div>
                        <span className="text-xs font-bold font-mono-num text-blue-800 shrink-0">
                          {formatDistance(jb.distanceMeters)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Simpan Tiket */}
              <div className="pt-2 border-t border-gray-200 space-y-2">
                <input
                  type="text"
                  value={ticketNote}
                  onChange={(e) => setTicketNote(e.target.value)}
                  placeholder="Catatan tiket gangguan (opsional)"
                  className="w-full min-h-[38px] px-2.5 rounded border border-gray-300 bg-gray-50 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSaveTicket}
                  className="w-full min-h-[42px] rounded bg-blue-800 hover:bg-blue-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {ticketSavedToast ? (
                    <>
                      <ClipboardCheck className="w-4 h-4" />
                      Tiket Tersimpan
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" />
                      Simpan Tiket Gangguan
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
};
