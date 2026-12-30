import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  ClipboardPaste,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BackboneSegment,
  NocTicketMeta,
  OtdrResult,
  OtdrTicket,
  PhotoRef,
  Site,
  TicketCirData,
} from '../../types/field';
import {
  DEFAULT_CORRIDOR_CENTER,
  INCIDENT_CAUSES,
  POLE_SPACING_METERS,
  TICKET_PHOTO_SLOTS,
} from '../../types/field';
import {
  copyToClipboard,
  formatCoords,
  formatDistance,
  generateId,
  googleMapsNavUrl,
} from '../../utils/geo';
import {
  matchNocSpanToLocalData,
  parseNocWhatsAppTicket,
} from '../../utils/nocTicketParser';
import { useDebounce } from '../../hooks/useDebounce';
import { PhotoGalleryStrip, PhotoPickerSection } from '../common/PhotoPickerSection';
import type { LightboxPayload } from '../common/PhotoPickerSection';
import { useConfirm } from '../common/ConfirmDialogProvider';

function hasValidFaultCoords(t: OtdrTicket): boolean {
  if (t.hasOtdrPlot === false) return false;
  return Boolean(
    t.faultPoint &&
      Number.isFinite(t.faultPoint.lat) &&
      Number.isFinite(t.faultPoint.lng) &&
      (t.faultPoint.lat !== 0 || t.faultPoint.lng !== 0)
  );
}

function formatCirWhatsAppText(t: OtdrTicket): string {
  const cir = t.cir;
  const noc = t.noc;
  const hasPlot = hasValidFaultCoords(t);
  const lines = [
    `*LAPORAN CIR KEGIATAN FO — iFORTE SEKADAU*`,
    noc?.trIndosat ? `TR INDOSAT      : ${noc.trIndosat}` : null,
    noc?.ttFlp ? `TT FLP          : ${noc.ttFlp}` : null,
    cir?.cirNumber ? `No. CIR         : ${cir.cirNumber}` : null,
    noc?.spanProblemRaw
      ? `Span Problem    : ${noc.spanProblemRaw}`
      : `Segmen          : ${t.segmentName || t.title}`,
    noc?.siteAName && noc?.siteBName
      ? `Site Putus      : ${noc.siteAName} <-> ${noc.siteBName}`
      : null,
    noc?.spanCid ? `Span/CID        : ${noc.spanCid}` : null,
    noc?.segmentId ? `Segment ID      : ${noc.segmentId}` : null,
    noc?.downTime ? `Down Time       : ${noc.downTime}` : null,
    hasPlot ? `Arah Ukur OTDR  : ${t.sourceLabel} -> ${t.targetLabel}` : null,
    hasPlot && t.otdrDistanceMeters > 0
      ? `Jarak OTDR      : ${formatDistance(t.otdrDistanceMeters)} (~${
          t.poleCount ?? Math.round(t.otdrDistanceMeters / POLE_SPACING_METERS)
        } tiang)`
      : null,
    hasPlot ? `Koordinat Putus : ${formatCoords(t.faultPoint.lat, t.faultPoint.lng)}` : null,
    hasPlot ? `Google Maps     : ${googleMapsNavUrl(t.faultPoint.lat, t.faultPoint.lng)}` : null,
    cir?.cause || noc?.rootCause ? `Root Cause      : ${cir?.cause || noc?.rootCause}` : null,
    cir?.newJbCreated
      ? `Pembuatan JB    : Ya${cir.newJbCode ? ` (${cir.newJbCode})` : ''}`
      : null,
    cir?.actionSummary || noc?.action
      ? `CIR / Action    : ${cir?.actionSummary || noc?.action}`
      : null,
    cir?.finalLossDb ? `Redaman Akhir   : ${cir.finalLossDb}` : null,
    cir?.technician || noc?.picHp ? `Tim Teknisi     : ${cir?.technician || noc?.picHp}` : null,
    cir?.startTime || cir?.finishTime || noc?.clearTime
      ? `Waktu / Clear   : ${cir?.startTime || '-'} s/d ${cir?.finishTime || noc?.clearTime || '-'}`
      : null,
    t.notes ? `Catatan         : ${t.notes}` : null,
    `Status          : ${t.status}`,
  ];
  return lines.filter(Boolean).join('\n');
}

interface TicketPanelProps {
  tickets: OtdrTicket[];
  sites: Site[];
  backboneSegments: BackboneSegment[];
  onSaveTicket: (ticket: OtdrTicket) => void;
  onUpdateTicket: (ticket: OtdrTicket) => void;
  onToggleTicketStatus: (ticketId: string) => void;
  onDeleteTicket: (ticketId: string) => void;
  onOpenTicketOnMap: (result: OtdrResult) => void;
  onStartOtdrForSpan: (target: {
    siteAId?: string;
    siteBId?: string;
    backboneSegmentId?: string;
  }) => void;
  onOpenPhotoLightbox: (payload: LightboxPayload) => void;
}

type TicketFilterMode = 'all' | 'Aktif' | 'Selesai' | 'withPhotos';

export const TicketPanel: React.FC<TicketPanelProps> = ({
  tickets,
  sites,
  backboneSegments,
  onSaveTicket,
  onUpdateTicket,
  onToggleTicketStatus,
  onDeleteTicket,
  onOpenTicketOnMap,
  onStartOtdrForSpan,
  onOpenPhotoLightbox,
}) => {
  const { confirm } = useConfirm();
  const [filterMode, setFilterMode] = useState<TicketFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 180);

  // NOC WhatsApp Auto-Parser Drawer State
  const [nocParserOpen, setNocParserOpen] = useState(false);
  const [rawNocText, setRawNocText] = useState('');
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  // Edit CIR & Dokumentasi Foto (4 Slot: OTDR, Kejadian, JB Baru, CIR)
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

  const [copiedCirTicketId, setCopiedCirTicketId] = useState<string | null>(null);

  const editingTicket = useMemo(
    () => (editingTicketId ? tickets.find((t) => t.id === editingTicketId) || null : null),
    [editingTicketId, tickets]
  );

  // Live parse teks WA NOC yang ditempel teknisi
  const parsedNoc = useMemo(
    () => (rawNocText.trim() ? parseNocWhatsAppTicket(rawNocText) : null),
    [rawNocText]
  );

  const matchedSpan = useMemo(() => {
    if (!parsedNoc?.ok) return null;
    return matchNocSpanToLocalData(parsedNoc.meta, sites, backboneSegments);
  }, [parsedNoc, sites, backboneSegments]);

  const counts = useMemo(() => {
    let aktif = 0;
    let selesai = 0;
    let withPhotos = 0;
    for (const t of tickets) {
      if (t.status === 'Aktif') aktif++;
      else selesai++;
      if ((t.photos?.length || 0) > 0) withPhotos++;
    }
    return { all: tickets.length, aktif, selesai, withPhotos };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filterMode === 'Aktif' && t.status !== 'Aktif') return false;
      if (filterMode === 'Selesai' && t.status !== 'Selesai') return false;
      if (filterMode === 'withPhotos' && (t.photos?.length || 0) === 0) return false;
      if (!q) return true;

      const haystack = [
        t.title,
        t.segmentName,
        t.sourceLabel,
        t.targetLabel,
        t.notes,
        t.cir?.cirNumber,
        t.cir?.cause,
        t.cir?.technician,
        t.cir?.newJbCode,
        t.cir?.actionSummary,
        t.noc?.trIndosat,
        t.noc?.ttFlp,
        t.noc?.spanProblemRaw,
        t.noc?.siteAName,
        t.noc?.siteBName,
        t.noc?.spanCid,
        t.noc?.segmentId,
        t.noc?.area,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [tickets, filterMode, debouncedQuery]);

  const handlePasteFromClipboard = async () => {
    setPasteFeedback(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        setRawNocText(text);
        setPasteFeedback('Teks WA NOC berhasil ditempel.');
      } else {
        setPasteFeedback('Clipboard kosong. Salin dulu pesan tiket dari grup WA NOC.');
      }
    } catch {
      setPasteFeedback('Tempel manual dengan tekan-tahan di kotak teks bawah lalu pilih Tempel.');
    }
  };

  const buildTicketFromNoc = (meta: NocTicketMeta): OtdrTicket => {
    const siteA = meta.siteAName || meta.siteACode || 'Site A';
    const siteB = meta.siteBName || meta.siteBCode || 'Site B';
    const segLabel =
      meta.siteAName && meta.siteBName
        ? `${meta.siteAName} - ${meta.siteBName}`
        : meta.spanProblemRaw || meta.trIndosat || 'Tiket NOC';

    const statusIsClosed = Boolean(
      meta.nocStatus && /close|clear|resolv|selesai|done/i.test(meta.nocStatus)
    );

    const matched = matchNocSpanToLocalData(meta, sites, backboneSegments);
    const defaultPoint = matched.siteA
      ? { lat: matched.siteA.lat, lng: matched.siteA.lng }
      : matched.siteB
      ? { lat: matched.siteB.lat, lng: matched.siteB.lng }
      : DEFAULT_CORRIDOR_CENTER;

    const cir: TicketCirData | undefined =
      meta.trIndosat || meta.rootCause || meta.action || meta.picHp || meta.downTime
        ? {
            cirNumber: meta.trIndosat || meta.ttFlp,
            cause: meta.rootCause,
            actionSummary: meta.action,
            technician: meta.picHp,
            startTime: meta.downTime,
            finishTime: meta.clearTime,
          }
        : undefined;

    return {
      id: generateId('tkt'),
      title: meta.trIndosat ? `${meta.trIndosat} · ${segLabel}` : segLabel,
      segmentName: segLabel,
      sourceLabel: siteA,
      targetLabel: siteB,
      direction: 'A_TO_B',
      otdrDistanceMeters: 0,
      roadDistanceMeters: 0,
      poleCount: 0,
      slackIntervalMeters: 250,
      slackPerCoilMeters: 25,
      slackCoilCount: 0,
      totalSlackMeters: 0,
      toleranceMeters: 50,
      faultPoint: defaultPoint,
      totalRouteMeters: meta.spanLengthMeters || 0,
      remainingMeters: meta.spanLengthMeters || 0,
      clamped: 'within',
      greenPath: [],
      redPath: [],
      nearestJbs: [],
      computedAt: Date.now(),
      status: statusIsClosed ? 'Selesai' : 'Aktif',
      notes: meta.note || '',
      hasOtdrPlot: false,
      noc: meta,
      cir,
      createdAt: Date.now(),
      resolvedAt: statusIsClosed ? Date.now() : undefined,
    };
  };

  const handleSaveParsedNocTicket = (andOpenOtdr: boolean) => {
    if (!parsedNoc?.ok) return;
    const newTicket = buildTicketFromNoc(parsedNoc.meta);
    onSaveTicket(newTicket);
    setRawNocText('');
    setPasteFeedback(null);
    setNocParserOpen(false);

    if (andOpenOtdr && matchedSpan) {
      onStartOtdrForSpan({
        siteAId: matchedSpan.siteA?.id,
        siteBId: matchedSpan.siteB?.id,
        backboneSegmentId: matchedSpan.backboneSegment?.id,
      });
    } else if (!andOpenOtdr) {
      // Langsung buka editor foto/CIR bila teknisi ingin langsung unggah foto OTDR / kejadian
      openTicketCirEditor(newTicket);
    }
  };

  const openTicketCirEditor = (t: OtdrTicket) => {
    setEditingTicketId(t.id);
    setCirNumber(t.cir?.cirNumber || t.noc?.trIndosat || '');
    const savedCause = t.cir?.cause || t.noc?.rootCause || '';
    const isPreset = (INCIDENT_CAUSES as readonly string[]).includes(savedCause);
    setCirCause(isPreset ? savedCause : savedCause ? 'Lainnya' : '');
    setCirCustomCause(isPreset ? '' : savedCause);
    setCirTechnician(t.cir?.technician || t.noc?.picHp || '');
    setCirNewJbCreated(Boolean(t.cir?.newJbCreated));
    setCirNewJbCode(t.cir?.newJbCode || '');
    setCirActionSummary(t.cir?.actionSummary || t.noc?.action || '');
    setCirFinalLossDb(t.cir?.finalLossDb || '');
    setCirStartTime(t.cir?.startTime || t.noc?.downTime || '');
    setCirFinishTime(t.cir?.finishTime || t.noc?.clearTime || '');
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

  const handleLaunchOtdrFromTicket = (t: OtdrTicket) => {
    if (t.noc) {
      const m = matchNocSpanToLocalData(t.noc, sites, backboneSegments);
      onStartOtdrForSpan({
        siteAId: m.siteA?.id,
        siteBId: m.siteB?.id,
        backboneSegmentId: m.backboneSegment?.id,
      });
      return;
    }
    onStartOtdrForSpan({});
  };

  // --- MODE 1: EDITOR FOTO (OTDR, KEJADIAN, JB BARU, CIR) & CIR KEGIATAN ---
  if (editingTicket) {
    return (
      <form onSubmit={handleSaveTicketCir} className="p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-blue-200">
          <button
            type="button"
            onClick={() => setEditingTicketId(null)}
            className="min-h-[38px] px-2 -ml-2 rounded hover:bg-blue-50 text-[#00386B] font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali ke Tiket
          </button>
          <span className="text-xs font-bold text-[#00386B]">Foto &amp; CIR Tiket</span>
        </div>

        <div className="rounded-lg bg-white border border-blue-200 p-2.5 text-xs space-y-1">
          <p className="font-bold text-[#00386B]">{editingTicket.title}</p>
          {editingTicket.noc?.siteAName && editingTicket.noc?.siteBName && (
            <p className="text-[11px] font-bold text-red-700">
              Span Putus: {editingTicket.noc.siteAName} ⇄ {editingTicket.noc.siteBName}
            </p>
          )}
          {hasValidFaultCoords(editingTicket) && (
            <p className="text-[11px] font-mono-num text-slate-600">
              Titik Putus: {formatCoords(editingTicket.faultPoint.lat, editingTicket.faultPoint.lng)}
            </p>
          )}
        </div>

        {/* 4 Slot Foto Dokumentasi (Langsung Buka Kamera + Galeri): OTDR, Kejadian, JB Baru, CIR */}
        <PhotoPickerSection
          title="Foto Dokumentasi Tiket (Kamera / Galeri)"
          slots={TICKET_PHOTO_SLOTS}
          photos={cirPhotos}
          onChange={setCirPhotos}
          onPreview={onOpenPhotoLightbox}
        />

        {/* CIR Kegiatan Fields (Semua Opsional) */}
        <div className="rounded-lg bg-white border border-blue-200 p-3 space-y-2.5">
          <p className="text-xs font-bold text-[#00386B] flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#005BAC]" />
            Laporan CIR Kegiatan (Opsional)
          </p>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                No. TR / CIR
              </label>
              <input
                type="text"
                value={cirNumber}
                onChange={(e) => setCirNumber(e.target.value)}
                placeholder="INC-... / CIR-..."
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
                Down / Mulai
              </label>
              <input
                type="text"
                value={cirStartTime}
                onChange={(e) => setCirStartTime(e.target.value)}
                placeholder="01:14"
                className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-mono-num"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                Clear / Selesai
              </label>
              <input
                type="text"
                value={cirFinishTime}
                onChange={(e) => setCirFinishTime(e.target.value)}
                placeholder="04:30"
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
              Uraian CIR Kegiatan / Action
            </label>
            <textarea
              rows={3}
              value={cirActionSummary}
              onChange={(e) => setCirActionSummary(e.target.value)}
              placeholder="Contoh: Kabel putus kena parang, tarik ulang slack 20m, pembuatan JB baru Dome 48C, splicing selesai & link UP."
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

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditingTicketId(null)}
            className="flex-1 min-h-[44px] rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-bold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[44px] rounded-lg iforte-btn-primary text-xs font-bold cursor-pointer"
          >
            Simpan Foto &amp; CIR
          </button>
        </div>
      </form>
    );
  }

  // --- MODE 2: DAFTAR RIWAYAT TIKET + PEMBACA OTOMATIS TIKET WA NOC ---
  return (
    <div className="p-3.5 space-y-3">
      {/* Header + CTA Baca Otomatis Tiket WA NOC */}
      <div className="rounded-xl bg-white border border-blue-200 p-3 shadow-xs space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[#00386B] flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-[#005BAC]" />
              Arsip Tiket &amp; Baca WA NOC
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
              Tempel tiket dari grup WA NOC untuk otomatis membaca span/site putus, atau cek ulang
              foto OTDR, kejadian &amp; CIR.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setNocParserOpen((v) => !v)}
          className="w-full min-h-[42px] px-3 rounded-xl iforte-header-bg text-white text-xs font-bold shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform touch-manipulation"
        >
          <Sparkles className="w-4 h-4 text-sky-300" />
          <span>
            {nocParserOpen
              ? 'Tutup Pembaca Tiket WA NOC'
              : '+ Tempel Tiket WA NOC (Baca Otomatis Span)'}
          </span>
        </button>
      </div>

      {/* PANEL PEMBACA OTOMATIS TIKET WA NOC */}
      {nocParserOpen && (
        <div className="rounded-xl bg-white border-2 border-[#005BAC] p-3 shadow-md space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#00386B] flex items-center gap-1.5">
              <ClipboardPaste className="w-4 h-4 text-[#005BAC]" />
              Tempel Pesan Tiket Grup WA NOC
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handlePasteFromClipboard()}
                className="min-h-[30px] px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#00478A] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Tempel
              </button>
              {rawNocText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawNocText('');
                    setPasteFeedback(null);
                  }}
                  className="min-h-[30px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold flex items-center cursor-pointer"
                  title="Bersihkan teks"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={5}
            value={rawNocText}
            onChange={(e) => {
              setRawNocText(e.target.value);
              setPasteFeedback(null);
            }}
            placeholder={`Tempel langsung format tiket grup WA NOC di sini, contoh:\nTR INDOSAT : INC-20261211-00000865\nSpan Problem : TAPANG_HILIR_PL-LENGKENAT_EP\nSpan/CID : 16SKU038-16STA003\nSpan Length : 16262`}
            className="w-full p-2.5 rounded-lg border border-blue-200 bg-[#F8FBFF] text-xs font-mono-num text-slate-900 focus:outline-none focus:border-[#005BAC]"
          />

          {pasteFeedback && (
            <p className="text-[11px] font-semibold text-[#005BAC]">{pasteFeedback}</p>
          )}

          {/* HASIL BACA OTOMATIS */}
          {parsedNoc && !parsedNoc.ok && (
            <div className="rounded-lg bg-amber-50 border border-amber-300 p-2.5 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>{parsedNoc.error}</span>
            </div>
          )}

          {parsedNoc?.ok && (
            <div className="rounded-xl border-2 border-red-300 bg-red-50/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-700 text-white text-[10px] font-extrabold uppercase">
                  <AlertTriangle className="w-3 h-3" />
                  Terdeteksi Kabel Putus
                </span>
                <div className="flex items-center gap-1 flex-wrap">
                  {parsedNoc.meta.priority && (
                    <span className="px-1.5 py-0.5 rounded bg-red-100 border border-red-300 text-red-900 text-[10px] font-bold font-mono-num">
                      {parsedNoc.meta.priority}
                    </span>
                  )}
                  {parsedNoc.meta.severity && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold">
                      {parsedNoc.meta.severity}
                    </span>
                  )}
                </div>
              </div>

              {/* Highlight Site A <-> Site B yang Putus */}
              <div className="rounded-lg bg-white border border-red-200 p-2.5 space-y-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                  Span / Site Kabel Putus:
                </p>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-2 min-w-0">
                    <p className="text-[10px] font-bold text-[#005BAC]">SITE A</p>
                    <p className="text-xs font-extrabold text-slate-900 break-words leading-tight">
                      {parsedNoc.meta.siteAName || '-'}
                    </p>
                    {(parsedNoc.meta.siteACode || parsedNoc.meta.siteACid) && (
                      <p className="text-[10px] font-mono-num text-slate-600 mt-0.5 truncate">
                        {[parsedNoc.meta.siteACode, parsedNoc.meta.siteACid]
                          .filter(Boolean)
                          .join(' / ')}
                      </p>
                    )}
                    {matchedSpan?.siteA ? (
                      <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        Cocok: {matchedSpan.siteA.name}
                      </span>
                    ) : (
                      <span className="mt-1 block text-[10px] text-amber-700 font-semibold">
                        Belum ada di daftar Site
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col items-center text-red-600">
                    <ArrowRight className="w-4 h-4" />
                    <span className="text-[9px] font-extrabold">PUTUS</span>
                  </div>

                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-2 min-w-0">
                    <p className="text-[10px] font-bold text-[#005BAC]">SITE B</p>
                    <p className="text-xs font-extrabold text-slate-900 break-words leading-tight">
                      {parsedNoc.meta.siteBName || '-'}
                    </p>
                    {(parsedNoc.meta.siteBCode || parsedNoc.meta.siteBCid) && (
                      <p className="text-[10px] font-mono-num text-slate-600 mt-0.5 truncate">
                        {[parsedNoc.meta.siteBCode, parsedNoc.meta.siteBCid]
                          .filter(Boolean)
                          .join(' / ')}
                      </p>
                    )}
                    {matchedSpan?.siteB ? (
                      <span className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                        Cocok: {matchedSpan.siteB.name}
                      </span>
                    ) : (
                      <span className="mt-1 block text-[10px] text-amber-700 font-semibold">
                        Belum ada di daftar Site
                      </span>
                    )}
                  </div>
                </div>

                {/* Info Metadata NOC */}
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1.5 border-t border-slate-100 text-[11px]">
                  {parsedNoc.meta.trIndosat && (
                    <div className="truncate">
                      <span className="text-slate-500">TR: </span>
                      <b className="font-mono-num text-slate-900">{parsedNoc.meta.trIndosat}</b>
                    </div>
                  )}
                  {parsedNoc.meta.spanLengthMeters && (
                    <div className="truncate">
                      <span className="text-slate-500">Panjang: </span>
                      <b className="font-mono-num text-[#005BAC]">
                        {formatDistance(parsedNoc.meta.spanLengthMeters)}
                      </b>
                    </div>
                  )}
                  {parsedNoc.meta.segmentId && (
                    <div className="truncate">
                      <span className="text-slate-500">Segmen: </span>
                      <b className="font-mono-num text-slate-800">{parsedNoc.meta.segmentId}</b>
                    </div>
                  )}
                  {parsedNoc.meta.downTime && (
                    <div className="truncate">
                      <span className="text-slate-500">Down: </span>
                      <b className="font-mono-num text-red-700">{parsedNoc.meta.downTime}</b>
                    </div>
                  )}
                  {parsedNoc.meta.ttFlp && (
                    <div className="col-span-2 truncate">
                      <span className="text-slate-500">TT FLP: </span>
                      <b className="font-mono-num text-slate-800">{parsedNoc.meta.ttFlp}</b>
                    </div>
                  )}
                  {parsedNoc.meta.area && (
                    <div className="col-span-2 truncate">
                      <span className="text-slate-500">Area: </span>
                      <span className="font-semibold text-slate-800">{parsedNoc.meta.area}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveParsedNocTicket(false)}
                  className="min-h-[42px] px-2.5 rounded-lg bg-white hover:bg-blue-50 border border-[#005BAC] text-[#00478A] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Simpan &amp; Foto
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveParsedNocTicket(true)}
                  className="min-h-[42px] px-2.5 rounded-lg iforte-btn-primary text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Activity className="w-4 h-4" />
                  Simpan &amp; Ukur OTDR
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pencarian & Filter Riwayat Tiket */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari TR, Span, Site, JB Baru, penyebab..."
            className="w-full min-h-[40px] pl-9 pr-8 rounded-xl border border-blue-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#005BAC]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1 text-[11px]">
          {(
            [
              { id: 'all', label: `Semua (${counts.all})` },
              { id: 'Aktif', label: `Aktif (${counts.aktif})` },
              { id: 'Selesai', label: `Selesai (${counts.selesai})` },
              { id: 'withPhotos', label: `Foto (${counts.withPhotos})` },
            ] as const
          ).map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`min-h-[34px] px-1.5 rounded-lg border font-bold cursor-pointer truncate ${
                  active
                    ? 'bg-[#005BAC] text-white border-[#00478A]'
                    : 'bg-white text-slate-700 border-blue-200 hover:bg-blue-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daftar Kartu Tiket */}
      {filteredTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-blue-200 bg-white p-5 text-center space-y-1.5">
          <p className="text-sm font-bold text-[#00386B]">
            {tickets.length === 0 ? 'Belum Ada Riwayat Tiket' : 'Tiket Tidak Ditemukan'}
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            {tickets.length === 0
              ? 'Tempel tiket dari grup WA NOC di atas atau simpan hasil pelacakan dari tab OTDR untuk mengarsipkan foto OTDR, kejadian, JB baru & CIR.'
              : 'Coba ubah kata kunci pencarian atau filter status tiket.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredTickets.map((t) => {
            const isAktif = t.status === 'Aktif';
            const cir = t.cir;
            const noc = t.noc;
            const photoCount = t.photos?.length || 0;
            const hasPlot = hasValidFaultCoords(t);

            return (
              <div
                key={t.id}
                className={`rounded-xl border p-3 bg-white shadow-xs space-y-2 ${
                  isAktif
                    ? 'border-red-300 border-l-4 border-l-red-600'
                    : 'border-blue-200 border-l-4 border-l-emerald-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    {/* Badges Row */}
                    <div className="flex items-center gap-1 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isAktif ? 'bg-red-700 text-white' : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {t.status}
                      </span>
                      {noc?.priority && (
                        <span className="px-1.5 py-0.5 rounded bg-red-100 border border-red-300 text-red-900 text-[10px] font-bold font-mono-num">
                          {noc.priority}
                        </span>
                      )}
                      {(noc?.trIndosat || cir?.cirNumber) && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#005BAC] text-[10px] font-bold font-mono-num">
                          {noc?.trIndosat || cir?.cirNumber}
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

                    <h4 className="text-xs font-extrabold text-[#00386B] leading-snug">
                      {t.title}
                    </h4>

                    {/* Highlight Span Putus dari WA NOC */}
                    {noc?.siteAName && noc?.siteBName && (
                      <div className="rounded-lg bg-red-50/80 border border-red-200 px-2.5 py-1.5 space-y-0.5">
                        <p className="text-[11px] font-extrabold text-red-900">
                          {noc.siteAName} <span className="text-red-500">⇄</span> {noc.siteBName}
                        </p>
                        <p className="text-[10px] font-mono-num text-slate-600">
                          {[
                            noc.spanCid ? `CID: ${noc.spanCid}` : null,
                            noc.segmentId ? `Seg: ${noc.segmentId}` : null,
                            noc.spanLengthMeters
                              ? `Span: ${formatDistance(noc.spanLengthMeters)}`
                              : null,
                            noc.downTime ? `Down: ${noc.downTime}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    )}

                    {/* Info OTDR jika sudah dilacak */}
                    {hasPlot ? (
                      <>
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
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-500 font-mono-num">
                        Dibuat:{' '}
                        {new Date(t.createdAt).toLocaleString('id-ID', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · Belum diukur OTDR
                      </p>
                    )}

                    {cir?.actionSummary && (
                      <div className="rounded-lg bg-[#F8FBFF] border border-blue-100 px-2.5 py-1.5 text-xs text-slate-800 space-y-0.5">
                        <p className="text-[10px] font-bold text-[#005BAC] uppercase">
                          CIR Kegiatan
                        </p>
                        <p className="leading-snug">{cir.actionSummary}</p>
                        {(cir.technician || cir.startTime || cir.finishTime || cir.finalLossDb) && (
                          <p className="text-[10px] text-slate-600 pt-0.5 font-mono-num">
                            {[
                              cir.technician ? `Tim: ${cir.technician}` : null,
                              cir.startTime || cir.finishTime
                                ? `${cir.startTime || '-'} – ${cir.finishTime || '-'}`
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
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Hapus Riwayat Tiket?',
                        highlight: t.title,
                        message:
                          'Data tiket gangguan, laporan CIR, dan seluruh foto (OTDR/kejadian/JB baru) pada tiket ini akan ikut terhapus.',
                        confirmLabel: 'Ya, Hapus Tiket',
                        tone: 'danger',
                      });
                      if (ok) onDeleteTicket(t.id);
                    }}
                    className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-red-50 text-red-700 flex items-center justify-center shrink-0 cursor-pointer"
                    title="Hapus Tiket"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Galeri Thumbnail Foto OTDR / Kejadian / JB Baru / CIR */}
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

                {/* Baris Aksi Foto & Salin CIR */}
                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openTicketCirEditor(t)}
                    className="min-h-[38px] px-2 rounded-lg bg-[#EFF6FF] hover:bg-blue-100 border border-blue-300 text-[#00478A] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {photoCount > 0 || cir
                      ? `Foto & CIR (${photoCount})`
                      : '+ Foto OTDR / CIR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCirReport(t)}
                    className="min-h-[38px] px-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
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

                {/* Baris Aksi Peta / OTDR / Navigasi / Status */}
                <div className="grid grid-cols-3 gap-1.5">
                  {hasPlot ? (
                    <button
                      type="button"
                      onClick={() => onOpenTicketOnMap(t)}
                      className="min-h-[36px] px-2 rounded-lg bg-[#005BAC] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      Lihat Peta
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLaunchOtdrFromTicket(t)}
                      className="min-h-[36px] px-2 rounded-lg bg-[#005BAC] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      Ukur OTDR
                    </button>
                  )}

                  {hasPlot ? (
                    <a
                      href={googleMapsNavUrl(t.faultPoint.lat, t.faultPoint.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Navigasi
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleLaunchOtdrFromTicket(t)}
                      className="min-h-[36px] px-2 rounded-lg bg-blue-50 border border-blue-200 text-[#00478A] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                      Buka Span
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleTicketStatus(t.id)}
                    className={`min-h-[36px] px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer border ${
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
          })}
        </div>
      )}
    </div>
  );
};
