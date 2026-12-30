import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ChevronLeft,
  Edit3,
  ExternalLink,
  Layers,
  Link2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { JointboxIcon } from '../common/FieldIcons';
import type {
  ChangeCoreRole,
  ClosureType,
  CoreSplice,
  CoreStatus,
  Jointbox,
  LatLng,
  PhotoRef,
  SfpType,
} from '../../types/field';
import {
  CLOSURE_TYPES,
  CORE_STATUSES,
  JB_PHOTO_SLOTS,
  SFP_TYPES,
  TIA598_COLORS,
  getTiaColor,
  isSfpAlwaysDualCore,
  isSfpWdm,
  jbHasChangeCore,
} from '../../types/field';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCoords, generateId, googleMapsNavUrl } from '../../utils/geo';
import { CoordInputGroup } from '../common/CoordInputGroup';
import { PhotoGalleryStrip, PhotoPickerSection } from '../common/PhotoPickerSection';
import type { LightboxPayload } from '../common/PhotoPickerSection';
import { useConfirm } from '../common/ConfirmDialogProvider';

function normalizeUniqueKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

const TiaBadge: React.FC<{ num: number; prefix: 'T' | 'C' }> = ({ num, prefix }) => {
  const c = getTiaColor(num);
  return (
    <span
      style={{
        backgroundColor: c.hex,
        color: c.textColor,
      }}
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-extrabold font-mono-num ${
        c.needsBorder ? 'border border-slate-400' : ''
      }`}
      title={`${prefix === 'T' ? 'Tube' : 'Core'} ${c.index} (${c.name})`}
    >
      {prefix}
      {c.index} {c.shortName}
    </span>
  );
};

function statusBadgeClass(status: CoreStatus): string {
  switch (status) {
    case 'Change-Core':
      return 'bg-red-600 text-white border-red-700';
    case 'Gangguan':
      return 'bg-orange-600 text-white border-orange-700';
    case 'Spare':
      return 'bg-slate-200 text-slate-800 border-slate-300';
    case 'Normal':
    default:
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
}

interface JbCardProps {
  jb: Jointbox;
  jbCodeById: Map<string, string>;
  isSelected: boolean;
  onOpenDetail: (jb: Jointbox) => void;
  onFocus: (jb: Jointbox) => void;
  onEdit: (jb: Jointbox) => void;
  onDelete: (jb: Jointbox) => void;
  onPreviewPhotos: (payload: LightboxPayload) => void;
}

const JbCard = React.memo<JbCardProps>(
  ({ jb, jbCodeById, isSelected, onOpenDetail, onFocus, onEdit, onDelete, onPreviewPhotos }) => {
    const ccCores = jb.cores.filter((c) => c.status === 'Change-Core');
    const ccCount = ccCores.length;
    const hasCC = ccCount > 0;
    const linkedLabels = ccCores
      .map((c) => {
        const partnerCode = c.pairedJbId ? jbCodeById.get(c.pairedJbId) : undefined;
        if (!partnerCode) return 'Belum ditautkan JB pasangan';
        return c.changeCoreRole === 'akhir'
          ? `${partnerCode} (Awal) ⇄ ${jb.code} (Akhir)`
          : `${jb.code} (Awal) ⇄ ${partnerCode} (Akhir)`;
      })
      .filter((v, idx, arr) => arr.indexOf(v) === idx);

    return (
      <div
        className={`rounded-md border border-l-4 p-3 bg-white shadow-xs transition-colors ${
          hasCC
            ? isSelected
              ? 'border-red-500 border-l-red-600 bg-amber-50/40'
              : 'border-amber-300 border-l-red-600 bg-amber-50/20'
            : isSelected
            ? 'border-[#005BAC] border-l-[#005BAC] bg-[#F8FBFF]'
            : 'border-blue-100 border-l-[#1E3A5F] hover:border-blue-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(jb)}
            className="text-left min-w-0 flex-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center justify-center w-7 h-7 rounded shrink-0 ${
                  hasCC ? 'bg-amber-600 text-white' : 'bg-[#1E3A5F] text-white'
                }`}
              >
                <JointboxIcon className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-bold text-[#00386B]">{jb.code}</h3>
              {hasCC && (
                <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold flex items-center gap-0.5">
                  <AlertTriangle className="w-3 h-3" />
                  CC ({ccCount})
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#005BAC] text-[11px] font-bold">
                {jb.closureType}
              </span>
            </div>

            <p className="mt-1 text-xs font-semibold text-slate-800 truncate">
              {jb.locationName}
            </p>

            <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-slate-600">
              {jb.segment && <span>Segmen: {jb.segment}</span>}
              <span className="font-mono-num">Slack: {jb.slackMeters} m</span>
              <span className="font-mono-num">{jb.cores.length} Core dicatat</span>
              {jb.photos && jb.photos.length > 0 && (
                <span className="font-bold text-[#005BAC]">{jb.photos.length} Foto</span>
              )}
            </div>

            {hasCC && linkedLabels.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {linkedLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-bold text-red-800"
                  >
                    <Link2 className="w-3 h-3 shrink-0" />
                    {lbl}
                  </span>
                ))}
              </div>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(jb)}
              title="Edit JB"
              className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(jb)}
              title="Hapus JB"
              className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {jb.photos && jb.photos.length > 0 && (
          <div className="mt-2 pt-2 border-t border-slate-100">
            <PhotoGalleryStrip
              photos={jb.photos}
              slots={JB_PHOTO_SLOTS}
              onPreview={onPreviewPhotos}
              compact
            />
          </div>
        )}

        <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenDetail(jb)}
            className="min-h-[40px] px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Core ({jb.cores.length})
          </button>
          <button
            type="button"
            onClick={() => onFocus(jb)}
            className="min-h-[40px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            Fokus
          </button>
          <a
            href={googleMapsNavUrl(jb.lat, jb.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Navigasi
          </a>
        </div>
      </div>
    );
  }
);
JbCard.displayName = 'JbCard';

interface JointboxPanelProps {
  jointboxes: Jointbox[];
  selectedJbId: string | null;
  onSelectJbId: (id: string | null) => void;
  pickedCoords: LatLng | null;
  onConsumePickedCoords: () => void;
  onRequestMapPick: () => void;
  onRequestGps: () => Promise<LatLng | null>;
  gpsLoading: boolean;
  onSaveJb: (jb: Jointbox, isEdit: boolean) => void;
  onDeleteJb: (id: string) => void;
  onSaveCoreWithPartnerSync: (
    jbId: string,
    core: CoreSplice,
    isEdit: boolean,
    options: { autoSyncPartner: boolean; previousGroupId?: string; previousPairedJbId?: string }
  ) => void;
  onDeleteCoreWithPartnerSync: (
    jbId: string,
    core: CoreSplice,
    alsoDeletePartner: boolean
  ) => void;
  onFocusJb: (jb: Jointbox) => void;
  onOpenPhotoLightbox: (payload: LightboxPayload) => void;
}

export const JointboxPanel: React.FC<JointboxPanelProps> = ({
  jointboxes,
  selectedJbId,
  onSelectJbId,
  pickedCoords,
  onConsumePickedCoords,
  onRequestMapPick,
  onRequestGps,
  gpsLoading,
  onSaveJb,
  onDeleteJb,
  onSaveCoreWithPartnerSync,
  onDeleteCoreWithPartnerSync,
  onFocusJb,
  onOpenPhotoLightbox,
}) => {
  const { confirm, confirmAction } = useConfirm();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 160);
  const [filterMode, setFilterMode] = useState<'all' | 'cc'>('all');

  // JB Add/Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [locationName, setLocationName] = useState('');
  const [segment, setSegment] = useState('');
  const [closureType, setClosureType] = useState<ClosureType>('Dome 48C');
  const [slackMeters, setSlackMeters] = useState('20');
  const [landmark, setLandmark] = useState('');
  const [notes, setNotes] = useState('');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [jbPhotos, setJbPhotos] = useState<PhotoRef[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Detail & Core Splice subview
  const [detailJbId, setDetailJbId] = useState<string | null>(null);
  const [coreFormOpen, setCoreFormOpen] = useState(false);
  const [editingCoreId, setEditingCoreId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | undefined>(undefined);
  const [editingPrevPairedJbId, setEditingPrevPairedJbId] = useState<string | undefined>(undefined);
  const [sfpType, setSfpType] = useState<SfpType>('SFP BiDi (1 Core)');
  const [sfpWavelength, setSfpWavelength] = useState('');
  const [wdmDualCore, setWdmDualCore] = useState(true);
  const [fromTube, setFromTube] = useState(1);
  const [fromCore, setFromCore] = useState(1);
  const [toTube, setToTube] = useState(1);
  const [toCore, setToCore] = useState(1);
  const [rxFromTube, setRxFromTube] = useState(1);
  const [rxFromCore, setRxFromCore] = useState(2);
  const [rxToTube, setRxToTube] = useState(1);
  const [rxToCore, setRxToCore] = useState(2);
  const [linkName, setLinkName] = useState('');
  const [coreStatus, setCoreStatus] = useState<CoreStatus>('Normal');
  const [changeCoreRole, setChangeCoreRole] = useState<ChangeCoreRole>('awal');
  const [pairedJbId, setPairedJbId] = useState('');
  const [autoSyncPartner, setAutoSyncPartner] = useState(true);
  const [coreNotes, setCoreNotes] = useState('');

  const effectiveDualCore = isSfpAlwaysDualCore(sfpType) || (isSfpWdm(sfpType) && wdmDualCore);

  const jbById = useMemo(() => {
    const map = new Map<string, Jointbox>();
    for (const j of jointboxes) map.set(j.id, j);
    return map;
  }, [jointboxes]);

  const jbCodeById = useMemo(() => {
    const map = new Map<string, string>();
    for (const j of jointboxes) map.set(j.id, j.code);
    return map;
  }, [jointboxes]);

  // Open detail automatically when user clicks JB pin on map
  useEffect(() => {
    if (selectedJbId && !formOpen) {
      setDetailJbId(selectedJbId);
    }
  }, [selectedJbId, formOpen]);

  useEffect(() => {
    if (pickedCoords && formOpen) {
      setCoords(pickedCoords);
      onConsumePickedCoords();
    }
  }, [pickedCoords, formOpen, onConsumePickedCoords]);

  const activeDetailJb = useMemo(
    () => (detailJbId ? jointboxes.find((j) => j.id === detailJbId) || null : null),
    [detailJbId, jointboxes]
  );

  const changeCoreJbCount = useMemo(
    () => jointboxes.filter((jb) => jbHasChangeCore(jb)).length,
    [jointboxes]
  );

  const filteredJbs = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return jointboxes.filter((jb) => {
      if (filterMode === 'cc' && !jbHasChangeCore(jb)) return false;
      if (!q) return true;
      return (
        jb.code.toLowerCase().includes(q) ||
        jb.locationName.toLowerCase().includes(q) ||
        jb.segment.toLowerCase().includes(q) ||
        jb.landmark.toLowerCase().includes(q) ||
        jb.notes.toLowerCase().includes(q) ||
        jb.cores.some(
          (c) =>
            c.linkName.toLowerCase().includes(q) ||
            c.notes.toLowerCase().includes(q) ||
            (c.sfpType && c.sfpType.toLowerCase().includes(q)) ||
            (c.sfpWavelength && c.sfpWavelength.toLowerCase().includes(q))
        )
      );
    });
  }, [jointboxes, debouncedSearch, filterMode]);

  const openAddJb = () => {
    setEditingId(null);
    setCode('');
    setLocationName('');
    setSegment('Sanggau - Sekadau');
    setClosureType('Dome 48C');
    setSlackMeters('20');
    setLandmark('');
    setNotes('');
    setCoords(null);
    setJbPhotos([]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditJb = (jb: Jointbox) => {
    setEditingId(jb.id);
    setCode(jb.code);
    setLocationName(jb.locationName);
    setSegment(jb.segment);
    setClosureType(jb.closureType);
    setSlackMeters(String(jb.slackMeters));
    setLandmark(jb.landmark);
    setNotes(jb.notes);
    setCoords({ lat: jb.lat, lng: jb.lng });
    setJbPhotos(jb.photos || []);
    setFormError(null);
    setFormOpen(true);
  };

  const duplicateCodeJb = useMemo(() => {
    const key = normalizeUniqueKey(code);
    if (!key) return undefined;
    return jointboxes.find((j) => j.id !== editingId && normalizeUniqueKey(j.code) === key);
  }, [jointboxes, editingId, code]);

  const duplicateLocationJb = useMemo(() => {
    const key = normalizeUniqueKey(locationName);
    if (!key) return undefined;
    return jointboxes.find(
      (j) => j.id !== editingId && normalizeUniqueKey(j.locationName) === key
    );
  }, [jointboxes, editingId, locationName]);

  const handleSaveJbSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setFormError('Kode JB wajib diisi (contoh: JB-SKD-01).');
      return;
    }
    if (duplicateCodeJb) {
      setFormError(
        `Kode Jointbox "${duplicateCodeJb.code}" sudah terdaftar. Gunakan kode lain agar tidak terjadi data ganda.`
      );
      return;
    }
    if (!locationName.trim()) {
      setFormError('Nama Lokasi wajib diisi.');
      return;
    }
    if (duplicateLocationJb) {
      setFormError(
        `Nama Lokasi "${duplicateLocationJb.locationName}" sudah dipakai oleh ${duplicateLocationJb.code}. Gunakan nama lokasi berbeda.`
      );
      return;
    }
    if (!coords) {
      setFormError('Koordinat JB wajib diisi.');
      return;
    }
    const existing = editingId ? jointboxes.find((j) => j.id === editingId) : undefined;
    const now = Date.now();
    const payload: Jointbox = {
      id: editingId || generateId('jb'),
      code: code.trim().toUpperCase(),
      locationName: locationName.trim(),
      segment: segment.trim(),
      closureType,
      slackMeters: Math.max(0, Number(slackMeters) || 0),
      landmark: landmark.trim(),
      notes: notes.trim(),
      lat: coords.lat,
      lng: coords.lng,
      cores: existing?.cores ?? [],
      photos: jbPhotos.length > 0 ? jbPhotos : undefined,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    onSaveJb(payload, Boolean(editingId));
    setFormOpen(false);
    setDetailJbId(payload.id);
  };

  const handleDeleteJb = async (jb: Jointbox) => {
    const ok = await confirm({
      title: 'Hapus Jointbox (JB)?',
      highlight: `${jb.code} — ${jb.locationName}`,
      message:
        'Seluruh tabel sambungan core TIA-598, tautan Change-Core, dan foto pada Jointbox ini akan ikut terhapus permanen.',
      confirmLabel: 'Ya, Hapus JB',
      tone: 'danger',
    });
    if (!ok) return;
    onDeleteJb(jb.id);
    if (detailJbId === jb.id) setDetailJbId(null);
  };

  // Core Splice CRUD inside activeDetailJb
  const openAddCore = () => {
    setEditingCoreId(null);
    setEditingGroupId(undefined);
    setEditingPrevPairedJbId(undefined);
    setSfpType('SFP BiDi (1 Core)');
    setSfpWavelength('');
    setWdmDualCore(true);
    setFromTube(1);
    setFromCore(1);
    setToTube(1);
    setToCore(1);
    setRxFromTube(1);
    setRxFromCore(2);
    setRxToTube(1);
    setRxToCore(2);
    setLinkName('');
    setCoreStatus('Normal');
    setChangeCoreRole('awal');
    const firstOtherJb = activeDetailJb
      ? jointboxes.find((j) => j.id !== activeDetailJb.id)
      : undefined;
    setPairedJbId(firstOtherJb?.id || '');
    setAutoSyncPartner(true);
    setCoreNotes('');
    setCoreFormOpen(true);
  };

  const openEditCore = (core: CoreSplice) => {
    setEditingCoreId(core.id);
    setEditingGroupId(core.changeCoreGroupId);
    setEditingPrevPairedJbId(core.pairedJbId);
    const nextSfp: SfpType = core.sfpType || 'SFP BiDi (1 Core)';
    setSfpType(nextSfp);
    setSfpWavelength(core.sfpWavelength || '');
    setWdmDualCore(Boolean(core.isDualCore));
    setFromTube(core.fromTube);
    setFromCore(core.fromCore);
    setToTube(core.toTube);
    setToCore(core.toCore);
    setRxFromTube(core.rxFromTube ?? core.fromTube);
    setRxFromCore(core.rxFromCore ?? Math.min(12, core.fromCore + 1));
    setRxToTube(core.rxToTube ?? core.toTube);
    setRxToCore(core.rxToCore ?? Math.min(12, core.toCore + 1));
    setLinkName(core.linkName);
    setCoreStatus(core.status);
    setChangeCoreRole(core.changeCoreRole || 'awal');
    const defaultPartner =
      core.pairedJbId ||
      (activeDetailJb ? jointboxes.find((j) => j.id !== activeDetailJb.id)?.id || '' : '');
    setPairedJbId(defaultPartner);
    setAutoSyncPartner(true);
    setCoreNotes(core.notes);
    setCoreFormOpen(true);
  };

  const handleChangeSfpType = (next: SfpType) => {
    setSfpType(next);
    if (isSfpAlwaysDualCore(next) || isSfpWdm(next)) {
      if (rxFromTube === fromTube && rxFromCore === fromCore) {
        setRxFromCore(fromCore < 12 ? fromCore + 1 : 1);
      }
      if (rxToTube === toTube && rxToCore === toCore) {
        setRxToCore(toCore < 12 ? toCore + 1 : 1);
      }
    }
  };

  const handleSaveCore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetailJb) return;
    const now = Date.now();
    const isDual = effectiveDualCore;
    const isCC = coreStatus === 'Change-Core';

    const newEntry: CoreSplice = {
      id: editingCoreId || generateId('core'),
      sfpType,
      sfpWavelength: sfpWavelength.trim() || undefined,
      isDualCore: isDual,
      fromTube,
      fromCore,
      toTube,
      toCore,
      rxFromTube: isDual ? rxFromTube : undefined,
      rxFromCore: isDual ? rxFromCore : undefined,
      rxToTube: isDual ? rxToTube : undefined,
      rxToCore: isDual ? rxToCore : undefined,
      linkName: linkName.trim(),
      status: coreStatus,
      changeCoreGroupId: isCC ? editingGroupId : undefined,
      changeCoreRole: isCC ? changeCoreRole : undefined,
      pairedJbId: isCC && pairedJbId ? pairedJbId : undefined,
      notes: coreNotes.trim(),
      updatedAt: now,
    };

    onSaveCoreWithPartnerSync(activeDetailJb.id, newEntry, Boolean(editingCoreId), {
      autoSyncPartner,
      previousGroupId: editingGroupId,
      previousPairedJbId: editingPrevPairedJbId,
    });
    setCoreFormOpen(false);
  };

  const handleDeleteCore = async (core: CoreSplice) => {
    if (!activeDetailJb) return;
    const partnerJb = core.pairedJbId ? jbById.get(core.pairedJbId) : undefined;
    if (core.status === 'Change-Core' && core.changeCoreGroupId && partnerJb) {
      const action = await confirmAction({
        title: 'Hapus Core Change-Core?',
        highlight: `${activeDetailJb.code} ⇄ ${partnerJb.code} (${core.linkName || 'Change-Core'})`,
        message: `Core ini tertaut Change-Core dengan ${partnerJb.code}. Pilih apakah ingin menghapus di kedua JB sekaligus atau hanya di ${activeDetailJb.code}.`,
        confirmLabel: `Hapus di ${activeDetailJb.code} & ${partnerJb.code}`,
        secondaryLabel: `Hapus Hanya di ${activeDetailJb.code}`,
        tone: 'danger',
      });
      if (action === 'cancel') return;
      onDeleteCoreWithPartnerSync(activeDetailJb.id, core, action === 'confirm');
      return;
    }
    const ok = await confirm({
      title: 'Hapus Sambungan Core?',
      highlight: core.linkName || `T${core.fromTube}/C${core.fromCore} → T${core.toTube}/C${core.toCore}`,
      message: 'Catatan sambungan core ini akan dihapus dari tabel Jointbox.',
      confirmLabel: 'Ya, Hapus Core',
      tone: 'danger',
    });
    if (!ok) return;
    onDeleteCoreWithPartnerSync(activeDetailJb.id, core, false);
  };

  const handleJumpToPartnerJb = (partnerId: string) => {
    const target = jbById.get(partnerId);
    if (!target) return;
    setCoreFormOpen(false);
    setDetailJbId(target.id);
    onSelectJbId(target.id);
    onFocusJb(target);
  };

  // 1. Add / Edit JB Form View
  if (formOpen) {
    return (
      <div className="p-3.5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setFormOpen(false)}
            className="min-h-[40px] px-2 -ml-2 rounded-lg hover:bg-slate-100 text-slate-700 font-bold text-sm flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali
          </button>
          <h2 className="text-sm font-extrabold text-slate-900">
            {editingId ? 'Edit Jointbox' : 'Tambah Jointbox (JB)'}
          </h2>
          <div className="w-14" />
        </div>

        <form onSubmit={handleSaveJbSubmit} className="space-y-3">
          {formError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Kode JB <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="JB-SKD-01"
                className={`w-full min-h-[44px] px-3 rounded-xl border bg-white font-mono-num text-sm uppercase focus:outline-none ${
                  duplicateCodeJb
                    ? 'border-red-500 ring-1 ring-red-400'
                    : 'border-slate-300 focus:ring-2 focus:ring-blue-600'
                }`}
              />
              {duplicateCodeJb && (
                <p className="mt-1 text-[10px] font-bold text-red-700">
                  Kode {duplicateCodeJb.code} sudah dipakai!
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Tipe Closure
              </label>
              <select
                value={closureType}
                onChange={(e) => setClosureType(e.target.value as ClosureType)}
                className="w-full min-h-[44px] px-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {CLOSURE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Nama Lokasi <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={locationName}
              onChange={(e) => {
                setLocationName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Contoh: Simpang Peniti / Depan SPBU Sekadau"
              className={`w-full min-h-[44px] px-3 rounded-xl border bg-white text-sm focus:outline-none ${
                duplicateLocationJb
                  ? 'border-red-500 ring-1 ring-red-400'
                  : 'border-slate-300 focus:ring-2 focus:ring-blue-600'
              }`}
            />
            {duplicateLocationJb && (
              <p className="mt-1 text-[11px] font-bold text-red-700">
                Nama lokasi sudah dipakai oleh {duplicateLocationJb.code} — tidak boleh sama.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Segmen Jalur
              </label>
              <input
                type="text"
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                placeholder="Sanggau - Sekadau"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Panjang Slack (m)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={slackMeters}
                onChange={(e) => setSlackMeters(e.target.value)}
                placeholder="20"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Patokan Lapangan
            </label>
            <input
              type="text"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="Tiang beton kiri jalan, dekat jembatan..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <CoordInputGroup
            value={coords}
            onChange={setCoords}
            onRequestMapPick={onRequestMapPick}
            onRequestGps={onRequestGps}
            gpsLoading={gpsLoading}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Catatan
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan kondisi closure, akses tangga, dll..."
              className="w-full p-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <PhotoPickerSection
            title="Dokumentasi Foto JB (Opsional)"
            slots={JB_PHOTO_SLOTS}
            photos={jbPhotos}
            onChange={setJbPhotos}
            onPreview={onOpenPhotoLightbox}
          />

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="flex-1 min-h-[46px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
            >
              Simpan JB
            </button>
          </div>
        </form>
      </div>
    );
  }

  // 2. JB Detail + Core / Change-Core Table View
  if (activeDetailJb) {
    const changeCores = activeDetailJb.cores.filter((c) => c.status === 'Change-Core');

    return (
      <div className="p-3.5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setDetailJbId(null);
              onSelectJbId(null);
              setCoreFormOpen(false);
            }}
            className="min-h-[40px] px-2 -ml-2 rounded-lg hover:bg-slate-100 text-slate-700 font-bold text-sm flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Daftar JB
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onFocusJb(activeDetailJb)}
              className="min-h-[38px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Peta
            </button>
            <button
              type="button"
              onClick={() => openEditJb(activeDetailJb)}
              className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
          </div>
        </div>

        {/* JB Info Header Card */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900">{activeDetailJb.code}</h2>
              <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[11px] font-bold">
                {activeDetailJb.closureType}
              </span>
              <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[11px] font-bold font-mono-num">
                Slack {activeDetailJb.slackMeters} m
              </span>
            </div>
            <a
              href={googleMapsNavUrl(activeDetailJb.lat, activeDetailJb.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Rute
            </a>
          </div>
          <p className="text-sm font-bold text-slate-800">{activeDetailJb.locationName}</p>
          {activeDetailJb.segment && (
            <p className="text-xs text-slate-600">
              Segmen: <b className="text-slate-800">{activeDetailJb.segment}</b>
            </p>
          )}
          {activeDetailJb.landmark && (
            <p className="text-xs text-slate-600">
              Patokan: <b className="text-slate-800">{activeDetailJb.landmark}</b>
            </p>
          )}
          <p className="text-[11px] font-mono-num text-slate-500">
            {formatCoords(activeDetailJb.lat, activeDetailJb.lng)}
          </p>
          {activeDetailJb.notes && (
            <p className="text-xs text-slate-700 pt-1 border-t border-slate-200">
              {activeDetailJb.notes}
            </p>
          )}
        </div>

        {/* Dokumentasi Foto JB (Lokasi, Fisik JB, Isi Dalam JB) — bisa langsung tambah/lihat */}
        <PhotoPickerSection
          title="Foto Dokumentasi JB (Opsional)"
          slots={JB_PHOTO_SLOTS}
          photos={activeDetailJb.photos || []}
          onChange={(nextPhotos) =>
            onSaveJb(
              {
                ...activeDetailJb,
                photos: nextPhotos.length > 0 ? nextPhotos : undefined,
                updatedAt: Date.now(),
              },
              true
            )
          }
          onPreview={onOpenPhotoLightbox}
        />

        {/* Prominent Change-Core Warning Box */}
        {changeCores.length > 0 && (
          <div className="rounded-xl border-2 border-red-600 bg-red-50 p-3 space-y-2">
            <div className="flex items-center gap-2 text-red-800">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide">
                  PERINGATAN CHANGE-CORE ({changeCores.length} Core)
                </p>
                <p className="text-[11px] text-red-700">
                  Periksa mapping pindah core di bawah sebelum melakukan splicing ulang!
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {changeCores.map((cc) => {
                const partner = cc.pairedJbId ? jbById.get(cc.pairedJbId) : undefined;
                const isAkhir = cc.changeCoreRole === 'akhir';
                return (
                  <div
                    key={cc.id}
                    className="bg-white rounded-md border border-red-200 px-2.5 py-2 text-xs space-y-1.5"
                  >
                    {/* Segment JB Awal <-> JB Akhir Header */}
                    <div className="flex items-center justify-between gap-1.5 flex-wrap pb-1 border-b border-red-100">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          isAkhir
                            ? 'bg-emerald-700 text-white'
                            : 'bg-red-600 text-white'
                        }`}
                      >
                        {isAkhir ? 'JB AKHIR (Kembalikan Core)' : 'JB AWAL (Pindah Core)'}
                      </span>
                      {partner ? (
                        <button
                          type="button"
                          onClick={() => handleJumpToPartnerJb(partner.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] hover:bg-blue-100 border border-blue-300 text-[#005BAC] text-[10px] font-bold cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" />
                          {isAkhir
                            ? `Dari JB Awal: ${partner.code}`
                            : `Ke JB Akhir: ${partner.code}`}
                        </button>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold">
                          Belum ditautkan JB pasangan
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#005BAC] text-[10px] font-bold">
                        {cc.sfpType || 'SFP BiDi (1 Core)'}
                        {cc.sfpWavelength ? ` · ${cc.sfpWavelength}` : ''}
                      </span>
                      {cc.linkName && (
                        <span className="font-bold text-slate-900">{cc.linkName}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      {cc.isDualCore && (
                        <span className="text-[10px] font-bold text-[#005BAC] mr-0.5">TX:</span>
                      )}
                      <TiaBadge num={cc.fromTube} prefix="T" />
                      <TiaBadge num={cc.fromCore} prefix="C" />
                      <ArrowRight className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <TiaBadge num={cc.toTube} prefix="T" />
                      <TiaBadge num={cc.toCore} prefix="C" />
                    </div>
                    {cc.isDualCore &&
                      cc.rxFromTube &&
                      cc.rxFromCore &&
                      cc.rxToTube &&
                      cc.rxToCore && (
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-[10px] font-bold text-emerald-700 mr-0.5">
                            RX:
                          </span>
                          <TiaBadge num={cc.rxFromTube} prefix="T" />
                          <TiaBadge num={cc.rxFromCore} prefix="C" />
                          <ArrowRight className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <TiaBadge num={cc.rxToTube} prefix="T" />
                          <TiaBadge num={cc.rxToCore} prefix="C" />
                        </div>
                      )}
                    {cc.notes && <p className="text-[11px] text-red-800 font-medium">{cc.notes}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Core Table Header */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#00386B]">
              Tabel Sambungan Core (TIA-598)
            </h3>
            <p className="text-[11px] text-slate-500">
              12 warna standar fiber · menyesuaikan jenis SFP
            </p>
          </div>
          {!coreFormOpen && (
            <button
              type="button"
              onClick={openAddCore}
              className="min-h-[38px] px-3 rounded-md iforte-btn-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Core
            </button>
          )}
        </div>

        {/* Add / Edit Core Form (Adaptive by SFP Type) */}
        {coreFormOpen && (
          <form
            onSubmit={handleSaveCore}
            className="rounded-md border-2 border-[#005BAC] bg-white p-3 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-blue-100 pb-2">
              <span className="text-xs font-bold text-[#00386B] uppercase">
                {editingCoreId ? 'Edit Sambungan Core' : 'Tambah Sambungan Core'}
              </span>
              <button
                type="button"
                onClick={() => setCoreFormOpen(false)}
                className="w-8 h-8 rounded hover:bg-blue-50 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Jenis SFP Selector */}
            <div className="space-y-2 bg-[#EFF6FF] border border-blue-200 rounded-md p-2.5">
              <div>
                <label className="block text-[11px] font-bold text-[#00386B] mb-1">
                  Jenis SFP / Transceiver
                </label>
                <select
                  value={sfpType}
                  onChange={(e) => handleChangeSfpType(e.target.value as SfpType)}
                  className="w-full min-h-[40px] px-2.5 rounded border border-blue-300 bg-white text-xs font-bold text-[#00386B]"
                >
                  {SFP_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mode 1 Core / 2 Core untuk DWDM & CWDM */}
              {isSfpWdm(sfpType) && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWdmDualCore(false)}
                    className={`min-h-[34px] rounded border text-xs font-bold cursor-pointer ${
                      !wdmDualCore
                        ? 'bg-[#005BAC] text-white border-[#00478A]'
                        : 'bg-white text-[#00386B] border-blue-200'
                    }`}
                  >
                    1 Core (Single Fiber)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWdmDualCore(true)}
                    className={`min-h-[34px] rounded border text-xs font-bold cursor-pointer ${
                      wdmDualCore
                        ? 'bg-[#005BAC] text-white border-[#00478A]'
                        : 'bg-white text-[#00386B] border-blue-200'
                    }`}
                  >
                    2 Core (Tx / Rx)
                  </button>
                </div>
              )}

              {/* Opsional Wavelength / Channel untuk DWDM, CWDM, BiDi */}
              {(isSfpWdm(sfpType) || sfpType.includes('BiDi')) && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    {sfpType === 'DWDM'
                      ? 'Channel / Lambda DWDM (Opsional)'
                      : sfpType === 'CWDM'
                      ? 'Wavelength CWDM (Opsional)'
                      : 'Wavelength Tx/Rx (Opsional)'}
                  </label>
                  <input
                    type="text"
                    value={sfpWavelength}
                    onChange={(e) => setSfpWavelength(e.target.value)}
                    placeholder={
                      sfpType === 'DWDM'
                        ? 'Contoh: CH34 / 1550.12 nm'
                        : sfpType === 'CWDM'
                        ? 'Contoh: 1550 nm / 1570 nm'
                        : 'Contoh: 1310/1550 nm'
                    }
                    className="w-full min-h-[38px] px-2.5 rounded border border-blue-200 bg-white text-xs"
                  />
                </div>
              )}

              <p className="text-[11px] text-[#00478A] font-medium">
                {effectiveDualCore
                  ? 'Mode 2 Core aktif: isi pasangan Core TX dan Core RX di bawah.'
                  : 'Mode 1 Core aktif: isi 1 jalur sambungan Tube/Core di bawah.'}
              </p>
            </div>

            {/* Core 1 (Utama / TX) */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#00386B] uppercase">
                {effectiveDualCore ? 'Jalur Core 1 — TX (Transmit)' : 'Sambungan Core (1 Core)'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-50 p-2 rounded border border-slate-200 space-y-1.5">
                  <p className="text-[10px] font-bold text-slate-600 uppercase">Asal (In)</p>
                  <select
                    value={fromTube}
                    onChange={(e) => setFromTube(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-bold"
                  >
                    {TIA598_COLORS.map((c) => (
                      <option key={c.index} value={c.index}>
                        Tube {c.index} - {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={fromCore}
                    onChange={(e) => setFromCore(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-bold"
                  >
                    {TIA598_COLORS.map((c) => (
                      <option key={c.index} value={c.index}>
                        Core {c.index} - {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-slate-50 p-2 rounded border border-slate-200 space-y-1.5">
                  <p className="text-[10px] font-bold text-slate-600 uppercase">Tujuan (Out)</p>
                  <select
                    value={toTube}
                    onChange={(e) => setToTube(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-bold"
                  >
                    {TIA598_COLORS.map((c) => (
                      <option key={c.index} value={c.index}>
                        Tube {c.index} - {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={toCore}
                    onChange={(e) => setToCore(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-bold"
                  >
                    {TIA598_COLORS.map((c) => (
                      <option key={c.index} value={c.index}>
                        Core {c.index} - {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Core 2 (RX) — Hanya muncul saat SFP Duplex 2 Core / DWDM 2 Core */}
            {effectiveDualCore && (
              <div className="space-y-1.5 pt-1 border-t border-blue-100">
                <p className="text-[11px] font-bold text-emerald-800 uppercase">
                  Jalur Core 2 — RX (Receive)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-emerald-50/50 p-2 rounded border border-emerald-200 space-y-1.5">
                    <p className="text-[10px] font-bold text-emerald-800 uppercase">Asal RX (In)</p>
                    <select
                      value={rxFromTube}
                      onChange={(e) => setRxFromTube(Number(e.target.value))}
                      className="w-full min-h-[38px] px-2 rounded border border-emerald-300 bg-white text-xs font-bold"
                    >
                      {TIA598_COLORS.map((c) => (
                        <option key={c.index} value={c.index}>
                          Tube {c.index} - {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={rxFromCore}
                      onChange={(e) => setRxFromCore(Number(e.target.value))}
                      className="w-full min-h-[38px] px-2 rounded border border-emerald-300 bg-white text-xs font-bold"
                    >
                      {TIA598_COLORS.map((c) => (
                        <option key={c.index} value={c.index}>
                          Core {c.index} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-emerald-50/50 p-2 rounded border border-emerald-200 space-y-1.5">
                    <p className="text-[10px] font-bold text-emerald-800 uppercase">Tujuan RX (Out)</p>
                    <select
                      value={rxToTube}
                      onChange={(e) => setRxToTube(Number(e.target.value))}
                      className="w-full min-h-[38px] px-2 rounded border border-emerald-300 bg-white text-xs font-bold"
                    >
                      {TIA598_COLORS.map((c) => (
                        <option key={c.index} value={c.index}>
                          Tube {c.index} - {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={rxToCore}
                      onChange={(e) => setRxToCore(Number(e.target.value))}
                      className="w-full min-h-[38px] px-2 rounded border border-emerald-300 bg-white text-xs font-bold"
                    >
                      {TIA598_COLORS.map((c) => (
                        <option key={c.index} value={c.index}>
                          Core {c.index} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Live Color Preview */}
            <div className="py-2 px-2.5 bg-slate-50 rounded border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {effectiveDualCore && (
                  <span className="text-[10px] font-bold text-[#005BAC]">TX:</span>
                )}
                <TiaBadge num={fromTube} prefix="T" />
                <TiaBadge num={fromCore} prefix="C" />
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 mx-0.5" />
                <TiaBadge num={toTube} prefix="T" />
                <TiaBadge num={toCore} prefix="C" />
              </div>
              {effectiveDualCore && (
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold text-emerald-700">RX:</span>
                  <TiaBadge num={rxFromTube} prefix="T" />
                  <TiaBadge num={rxFromCore} prefix="C" />
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 mx-0.5" />
                  <TiaBadge num={rxToTube} prefix="T" />
                  <TiaBadge num={rxToCore} prefix="C" />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Link / Layanan
                </label>
                <input
                  type="text"
                  value={linkName}
                  onChange={(e) => setLinkName(e.target.value)}
                  placeholder="Backbone / Metro / Corp"
                  className="w-full min-h-[40px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Status</label>
                <select
                  value={coreStatus}
                  onChange={(e) => setCoreStatus(e.target.value as CoreStatus)}
                  className="w-full min-h-[40px] px-2.5 rounded border border-slate-300 bg-white text-xs font-bold"
                >
                  {CORE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Segmen Tautan Change-Core (JB Awal <-> JB Akhir) */}
            {coreStatus === 'Change-Core' && (
              <div className="rounded-md border-2 border-red-300 bg-red-50/60 p-2.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-red-800">
                  <Link2 className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold">
                    Segmen Change-Core (JB Awal ⇄ JB Akhir)
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Posisi {activeDetailJb.code} dalam Segmen Change-Core
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setChangeCoreRole('awal')}
                      className={`min-h-[36px] px-2 rounded border text-[11px] font-bold cursor-pointer ${
                        changeCoreRole === 'awal'
                          ? 'bg-red-600 text-white border-red-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      JB Awal (Pindah Core)
                    </button>
                    <button
                      type="button"
                      onClick={() => setChangeCoreRole('akhir')}
                      className={`min-h-[36px] px-2 rounded border text-[11px] font-bold cursor-pointer ${
                        changeCoreRole === 'akhir'
                          ? 'bg-emerald-700 text-white border-emerald-800'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      JB Akhir (Kembalikan)
                    </button>
                  </div>
                </div>

                {jointboxes.filter((j) => j.id !== activeDetailJb.id).length === 0 ? (
                  <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-300 rounded p-2 font-medium">
                    Belum ada Jointbox lain untuk ditautkan. Tambahkan JB tujuan dulu agar segmen
                    Change-Core bisa saling tertaut dan core otomatis dibalik di JB akhir.
                  </p>
                ) : (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {changeCoreRole === 'awal'
                          ? 'Pilih JB Akhir (Titik Pengembalian Core)'
                          : 'Pilih JB Awal (Titik Awal Pindah Core)'}
                      </label>
                      <select
                        value={pairedJbId}
                        onChange={(e) => setPairedJbId(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded border border-red-300 bg-white text-xs font-bold text-slate-900"
                      >
                        <option value="">-- Belum ditautkan --</option>
                        {jointboxes
                          .filter((j) => j.id !== activeDetailJb.id)
                          .map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.code} — {j.locationName}
                            </option>
                          ))}
                      </select>
                    </div>

                    {pairedJbId && jbById.get(pairedJbId) && (
                      <div className="space-y-2">
                        <label className="flex items-start gap-2 text-[11px] text-slate-800 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={autoSyncPartner}
                            onChange={(e) => setAutoSyncPartner(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#005BAC]"
                          />
                          <span>
                            Otomatis buat/perbarui pengembalian core (dibalik) di{' '}
                            <b>{jbById.get(pairedJbId)?.code}</b> agar kedua JB saling tertaut.
                          </span>
                        </label>

                        {/* Live Preview Pasangan JB Awal <-> JB Akhir */}
                        {autoSyncPartner && (
                          <div className="rounded bg-white border border-red-200 p-2 space-y-1.5 text-[11px]">
                            <p className="font-bold text-[#00386B] flex items-center gap-1">
                              <ArrowLeftRight className="w-3.5 h-3.5 text-red-600" />
                              Preview Tautan 2 JB:
                            </p>
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="font-bold text-red-700 min-w-[78px]">
                                {activeDetailJb.code} ({changeCoreRole === 'awal' ? 'Awal' : 'Akhir'}):
                              </span>
                              <TiaBadge num={fromTube} prefix="T" />
                              <TiaBadge num={fromCore} prefix="C" />
                              <ArrowRight className="w-3 h-3 text-slate-500" />
                              <TiaBadge num={toTube} prefix="T" />
                              <TiaBadge num={toCore} prefix="C" />
                            </div>
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="font-bold text-emerald-700 min-w-[78px]">
                                {jbById.get(pairedJbId)?.code} ({changeCoreRole === 'awal' ? 'Akhir' : 'Awal'}):
                              </span>
                              <TiaBadge num={toTube} prefix="T" />
                              <TiaBadge num={toCore} prefix="C" />
                              <ArrowRight className="w-3 h-3 text-slate-500" />
                              <TiaBadge num={fromTube} prefix="T" />
                              <TiaBadge num={fromCore} prefix="C" />
                            </div>
                            {effectiveDualCore && (
                              <p className="text-[10px] text-slate-600 pt-0.5 border-t border-slate-100">
                                Pasangan core RX juga otomatis dibalik di{' '}
                                <b>{jbById.get(pairedJbId)?.code}</b>.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Catatan Perubahan / Keterangan
              </label>
              <input
                type="text"
                value={coreNotes}
                onChange={(e) => setCoreNotes(e.target.value)}
                placeholder="Contoh: Pindah ke Core 5 (Abu) krn redaman tinggi"
                className="w-full min-h-[40px] px-2.5 rounded border border-slate-300 bg-white text-xs"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCoreFormOpen(false)}
                className="flex-1 min-h-[42px] rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[42px] rounded iforte-btn-primary text-xs font-bold cursor-pointer"
              >
                Simpan Core
              </button>
            </div>
          </form>
        )}

        {/* Core List */}
        {activeDetailJb.cores.length === 0 ? (
          <div className="rounded-md border border-dashed border-blue-200 bg-white p-5 text-center text-xs text-slate-600">
            Belum ada catatan core di JB ini. Klik <b>+ Tambah Core</b> untuk mencatat mapping
            TIA-598 sesuai jenis SFP atau riwayat Change-Core.
          </div>
        ) : (
          <div className="space-y-2">
            {activeDetailJb.cores.map((core) => (
              <div
                key={core.id}
                className={`rounded-md border p-2.5 bg-white shadow-2xs space-y-1.5 ${
                  core.status === 'Change-Core'
                    ? 'border-red-400 bg-red-50/30'
                    : 'border-blue-100'
                }`}
              >
                {/* Top row: SFP Badge + Status */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-[#EFF6FF] border border-blue-200 text-[#005BAC] text-[10px] font-bold">
                      {core.sfpType || 'SFP BiDi (1 Core)'}
                    </span>
                    {core.sfpWavelength && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold font-mono-num">
                        {core.sfpWavelength}
                      </span>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${statusBadgeClass(
                      core.status
                    )}`}
                  >
                    {core.status}
                  </span>
                </div>

                {/* Core 1 (Utama / TX) */}
                <div className="flex items-center gap-1 flex-wrap">
                  {core.isDualCore && (
                    <span className="px-1 py-0.5 rounded bg-blue-100 text-[#00478A] text-[10px] font-bold mr-0.5">
                      TX
                    </span>
                  )}
                  <TiaBadge num={core.fromTube} prefix="T" />
                  <TiaBadge num={core.fromCore} prefix="C" />
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 mx-0.5 shrink-0" />
                  <TiaBadge num={core.toTube} prefix="T" />
                  <TiaBadge num={core.toCore} prefix="C" />
                </div>

                {/* Core 2 (RX) jika 2 Core */}
                {core.isDualCore &&
                  core.rxFromTube &&
                  core.rxFromCore &&
                  core.rxToTube &&
                  core.rxToCore && (
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="px-1 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold mr-0.5">
                        RX
                      </span>
                      <TiaBadge num={core.rxFromTube} prefix="T" />
                      <TiaBadge num={core.rxFromCore} prefix="C" />
                      <ArrowRight className="w-3.5 h-3.5 text-slate-500 mx-0.5 shrink-0" />
                      <TiaBadge num={core.rxToTube} prefix="T" />
                      <TiaBadge num={core.rxToCore} prefix="C" />
                    </div>
                  )}

                {/* Tautan Segmen Change-Core pada Kartu Core */}
                {core.status === 'Change-Core' && (
                  <div className="flex items-center justify-between gap-1.5 flex-wrap bg-red-50/80 border border-red-200 rounded px-2 py-1 text-[10px]">
                    <span className="font-bold text-red-800">
                      {core.changeCoreRole === 'akhir'
                        ? 'JB Akhir (Pengembalian Core)'
                        : 'JB Awal (Pindah Core)'}
                    </span>
                    {core.pairedJbId && jbById.get(core.pairedJbId) ? (
                      <button
                        type="button"
                        onClick={() => handleJumpToPartnerJb(core.pairedJbId!)}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-blue-300 text-[#005BAC] font-bold cursor-pointer hover:bg-blue-50"
                      >
                        <Link2 className="w-3 h-3" />
                        ⇄ {jbById.get(core.pairedJbId)?.code}
                      </button>
                    ) : (
                      <span className="text-amber-800 font-bold">Belum ditautkan JB pasangan</span>
                    )}
                  </div>
                )}

                <div className="pt-1 border-t border-slate-100 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {core.linkName || 'Tanpa Nama Link'}
                    </p>
                    {core.notes && (
                      <p className="text-[11px] text-slate-600 mt-0.5">{core.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCore(core)}
                      className="w-8 h-8 rounded border border-slate-200 hover:bg-blue-50 text-[#005BAC] flex items-center justify-center cursor-pointer"
                      title="Edit Core"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCore(core)}
                      className="w-8 h-8 rounded border border-slate-200 hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
                      title="Hapus Core"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 3. Default JB List View
  return (
    <div className="p-3.5 space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode JB, lokasi, link..."
            className="w-full min-h-[44px] pl-9 pr-8 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={openAddJb}
          className="min-h-[44px] px-3.5 rounded-md iforte-btn-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation shadow-xs"
        >
          <Plus className="w-4 h-4" />
          JB
        </button>
      </div>

      {/* Quick Filter Pills */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setFilterMode('all')}
          className={`min-h-[40px] rounded-md text-xs font-bold border cursor-pointer transition-colors ${
            filterMode === 'all'
              ? 'bg-[#005BAC] text-white border-[#00478A]'
              : 'bg-white text-slate-700 border-blue-200 hover:bg-blue-50'
          }`}
        >
          Semua JB ({jointboxes.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterMode('cc')}
          className={`min-h-[40px] rounded-md text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            filterMode === 'cc'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-white text-red-700 border-red-300 hover:bg-red-50'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Ada Change-Core ({changeCoreJbCount})
        </button>
      </div>

      {jointboxes.length === 0 ? (
        <div className="rounded-md border border-blue-200 bg-white p-6 text-center space-y-2.5 shadow-xs">
          <div className="w-12 h-12 rounded-lg bg-[#1E3A5F] text-white mx-auto flex items-center justify-center shadow-xs">
            <JointboxIcon className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#00386B]">Belum Ada Data Jointbox</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Catat lokasi Jointbox, tipe closure, panjang slack, dan tabel core TIA-598 lengkap
            dengan peringatan Change-Core (CC).
          </p>
          <button
            type="button"
            onClick={openAddJb}
            className="min-h-[42px] px-4 rounded-md iforte-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah JB Pertama
          </button>
        </div>
      ) : filteredJbs.length === 0 ? (
        <p className="text-center text-xs text-slate-500 py-6">
          {filterMode === 'cc'
            ? 'Tidak ada Jointbox dengan status Change-Core.'
            : `Tidak ada JB yang cocok dengan "${debouncedSearch}".`}
        </p>
      ) : (
        <div className="space-y-2.5">
          {filteredJbs.map((jb) => (
            <JbCard
              key={jb.id}
              jb={jb}
              jbCodeById={jbCodeById}
              isSelected={jb.id === selectedJbId}
              onOpenDetail={(item) => {
                setDetailJbId(item.id);
                onSelectJbId(item.id);
              }}
              onFocus={onFocusJb}
              onEdit={openEditJb}
              onDelete={handleDeleteJb}
              onPreviewPhotos={onOpenPhotoLightbox}
            />
          ))}
        </div>
      )}
    </div>
  );
};
