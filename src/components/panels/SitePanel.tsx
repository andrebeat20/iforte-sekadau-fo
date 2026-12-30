import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  Compass,
  Edit3,
  ExternalLink,
  Grid3X3,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { TowerIcon } from '../common/FieldIcons';
import type {
  LatLng,
  PhotoRef,
  Site,
  SiteOdpPort,
  SitePortStatus,
} from '../../types/field';
import { SITE_PHOTO_SLOTS, SITE_PORT_STATUSES } from '../../types/field';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCoords, generateId, googleMapsNavUrl } from '../../utils/geo';
import { CoordInputGroup } from '../common/CoordInputGroup';
import { PhotoGalleryStrip, PhotoPickerSection } from '../common/PhotoPickerSection';
import type { LightboxPayload } from '../common/PhotoPickerSection';
import { useConfirm } from '../common/ConfirmDialogProvider';

function normalizeUniqueKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function portStatusBadgeClass(status: SitePortStatus): string {
  switch (status) {
    case 'Aktif':
      return 'bg-[#005BAC] text-white border-[#00478A]';
    case 'Gangguan':
      return 'bg-red-600 text-white border-red-700';
    case 'Reserved':
      return 'bg-amber-500 text-slate-950 border-amber-600';
    case 'Idle':
    default:
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  }
}

function portGridTileClass(status: SitePortStatus): string {
  switch (status) {
    case 'Aktif':
      return 'bg-[#005BAC] text-white border-[#003E78] hover:bg-[#00478A]';
    case 'Gangguan':
      return 'bg-red-600 text-white border-red-700 hover:bg-red-700';
    case 'Reserved':
      return 'bg-amber-100 text-amber-950 border-amber-400 hover:bg-amber-200';
    case 'Idle':
    default:
      return 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100';
  }
}

interface SiteCardProps {
  site: Site;
  isSelected: boolean;
  onOpenDetail: (site: Site) => void;
  onFocus: (site: Site) => void;
  onEdit: (site: Site) => void;
  onDelete: (site: Site) => void;
  onStartOtdr: (site: Site) => void;
  onPreviewPhotos: (payload: LightboxPayload) => void;
}

const SiteCard = React.memo<SiteCardProps>(
  ({
    site,
    isSelected,
    onOpenDetail,
    onFocus,
    onEdit,
    onDelete,
    onStartOtdr,
    onPreviewPhotos,
  }) => {
    const ports = site.ports || [];
    const activeCount = ports.filter((p) => p.status === 'Aktif').length;
    const idleCount = ports.filter((p) => p.status === 'Idle').length;
    const faultCount = ports.filter((p) => p.status === 'Gangguan').length;

    return (
      <div
        className={`rounded-md border border-l-4 p-3 bg-white shadow-xs transition-colors ${
          isSelected
            ? 'border-[#005BAC] border-l-[#005BAC] bg-[#F8FBFF]'
            : 'border-blue-100 border-l-[#005BAC] hover:border-blue-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(site)}
            className="text-left min-w-0 flex-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-[#005BAC] text-white shrink-0">
                <TowerIcon className="w-4 h-4" />
              </span>
              <h3 className="text-sm font-bold text-[#00386B] truncate">{site.name}</h3>
              {site.siteId && (
                <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#005BAC] font-mono-num text-[11px] font-bold">
                  {site.siteId}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-xs text-slate-600">
              {site.area && <span className="font-bold text-slate-700">{site.area}</span>}
              {typeof site.odpPorts === 'number' && site.odpPorts > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[#005BAC] font-bold text-[11px]">
                  {site.odpPorts} Port ODP
                </span>
              )}
              {ports.length > 0 && (
                <>
                  <span className="px-1.5 py-0.5 rounded bg-blue-100 text-[#00478A] text-[10px] font-bold">
                    Aktif: {activeCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                    Idle: {idleCount}
                  </span>
                  {faultCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                      Gangguan: {faultCount}
                    </span>
                  )}
                </>
              )}
            </div>
            <p className="mt-1 text-[11px] font-mono-num text-slate-500">
              {formatCoords(site.lat, site.lng)}
            </p>
            {site.notes && (
              <p className="mt-1 text-xs text-slate-700 line-clamp-2">{site.notes}</p>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(site)}
              title="Edit Site"
              className="w-9 h-9 rounded border border-slate-200 hover:bg-blue-50 text-[#005BAC] flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(site)}
              title="Hapus Site"
              className="w-9 h-9 rounded border border-slate-200 hover:bg-red-50 hover:border-red-200 text-red-600 flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {site.photos && site.photos.length > 0 && (
          <div className="mt-2 pt-2 border-t border-slate-100">
            <PhotoGalleryStrip
              photos={site.photos}
              slots={SITE_PHOTO_SLOTS}
              onPreview={onPreviewPhotos}
              compact
            />
          </div>
        )}

        <div className="mt-2.5 pt-2.5 border-t border-blue-100 grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => onOpenDetail(site)}
            className="min-h-[38px] px-1.5 rounded bg-[#00386B] hover:bg-[#002B52] text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Grid3X3 className="w-3.5 h-3.5 shrink-0" />
            <span>Port</span>
          </button>
          <button
            type="button"
            onClick={() => onFocus(site)}
            className="min-h-[38px] px-1.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#00478A] text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Fokus</span>
          </button>
          <a
            href={googleMapsNavUrl(site.lat, site.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] px-1.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold flex items-center justify-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span>Rute</span>
          </a>
          <button
            type="button"
            onClick={() => onStartOtdr(site)}
            className="min-h-[38px] px-1.5 rounded iforte-btn-primary text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>OTDR</span>
          </button>
        </div>
      </div>
    );
  }
);
SiteCard.displayName = 'SiteCard';

interface SitePanelProps {
  sites: Site[];
  selectedSiteId: string | null;
  onSelectSiteId: (id: string | null) => void;
  pickedCoords: LatLng | null;
  onConsumePickedCoords: () => void;
  onRequestMapPick: () => void;
  onRequestGps: () => Promise<LatLng | null>;
  gpsLoading: boolean;
  onSaveSite: (site: Site, isEdit: boolean) => void;
  onDeleteSite: (id: string) => void;
  onFocusSite: (site: Site) => void;
  onStartOtdrFromSite: (site: Site) => void;
  onOpenPhotoLightbox: (payload: LightboxPayload) => void;
}

export const SitePanel: React.FC<SitePanelProps> = ({
  sites,
  selectedSiteId,
  onSelectSiteId,
  pickedCoords,
  onConsumePickedCoords,
  onRequestMapPick,
  onRequestGps,
  gpsLoading,
  onSaveSite,
  onDeleteSite,
  onFocusSite,
  onStartOtdrFromSite,
  onOpenPhotoLightbox,
}) => {
  const { confirm } = useConfirm();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 160);

  // Add / Edit Site form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [siteId, setSiteId] = useState('');
  const [area, setArea] = useState('Sekadau');
  const [odpPorts, setOdpPorts] = useState('12');
  const [notes, setNotes] = useState('');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [sitePhotos, setSitePhotos] = useState<PhotoRef[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  // Site Detail + Port ODP Subview
  const [detailSiteId, setDetailSiteId] = useState<string | null>(null);
  const [portFilter, setPortFilter] = useState<'Semua' | SitePortStatus>('Semua');
  const [directionFilter, setDirectionFilter] = useState<string>('Semua');

  // Add / Edit ODP Port form state
  const [portFormOpen, setPortFormOpen] = useState(false);
  const [editingPortId, setEditingPortId] = useState<string | null>(null);
  const [portNumber, setPortNumber] = useState('1');
  const [portPosition, setPortPosition] = useState('');
  const [portDirection, setPortDirection] = useState('');
  const [portStatus, setPortStatus] = useState<SitePortStatus>('Aktif');
  const [portLinkName, setPortLinkName] = useState('');
  const [portNotes, setPortNotes] = useState('');

  useEffect(() => {
    if (selectedSiteId && !formOpen) {
      setDetailSiteId(selectedSiteId);
    }
  }, [selectedSiteId, formOpen]);

  useEffect(() => {
    if (pickedCoords && formOpen) {
      setCoords(pickedCoords);
      onConsumePickedCoords();
    }
  }, [pickedCoords, formOpen, onConsumePickedCoords]);

  const activeDetailSite = useMemo(
    () => (detailSiteId ? sites.find((s) => s.id === detailSiteId) || null : null),
    [detailSiteId, sites]
  );

  const filteredSites = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return sites;
    return sites.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.siteId && s.siteId.toLowerCase().includes(q)) ||
        s.area.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q) ||
        (s.ports || []).some(
          (p) =>
            p.direction.toLowerCase().includes(q) ||
            p.position.toLowerCase().includes(q) ||
            (p.linkName && p.linkName.toLowerCase().includes(q))
        )
    );
  }, [sites, debouncedSearch]);

  const openAddForm = () => {
    setEditingId(null);
    setName('');
    setSiteId('');
    setArea('Sekadau');
    setOdpPorts('12');
    setNotes('');
    setCoords(null);
    setSitePhotos([]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (site: Site) => {
    setEditingId(site.id);
    setName(site.name);
    setSiteId(site.siteId || '');
    setArea(site.area || '');
    setOdpPorts(typeof site.odpPorts === 'number' ? String(site.odpPorts) : '');
    setNotes(site.notes || '');
    setCoords({ lat: site.lat, lng: site.lng });
    setSitePhotos(site.photos || []);
    setFormError(null);
    setFormOpen(true);
  };

  const duplicateNameSite = useMemo(() => {
    const key = normalizeUniqueKey(name);
    if (!key) return undefined;
    return sites.find((s) => s.id !== editingId && normalizeUniqueKey(s.name) === key);
  }, [sites, editingId, name]);

  const duplicateSiteIdSite = useMemo(() => {
    const key = normalizeUniqueKey(siteId);
    if (!key) return undefined;
    return sites.find(
      (s) => s.id !== editingId && s.siteId && normalizeUniqueKey(s.siteId) === key
    );
  }, [sites, editingId, siteId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Nama Site wajib diisi.');
      return;
    }
    if (duplicateNameSite) {
      setFormError(
        `Nama Site "${duplicateNameSite.name}" sudah terdaftar. Gunakan nama lain agar tidak terjadi data ganda.`
      );
      return;
    }
    if (duplicateSiteIdSite) {
      setFormError(
        `Site ID "${duplicateSiteIdSite.siteId}" sudah digunakan oleh Site "${duplicateSiteIdSite.name}".`
      );
      return;
    }
    if (!coords) {
      setFormError('Koordinat lokasi wajib diisi (Tap peta, GPS, atau ketik manual).');
      return;
    }
    const now = Date.now();
    const existing = editingId ? sites.find((s) => s.id === editingId) : undefined;
    const portsNum = odpPorts.trim() ? Number(odpPorts) : undefined;

    const payload: Site = {
      id: editingId || generateId('site'),
      name: name.trim(),
      siteId: siteId.trim() || undefined,
      area: area.trim() || 'Sekadau',
      odpPorts:
        portsNum && Number.isFinite(portsNum) && portsNum > 0 ? Math.round(portsNum) : undefined,
      notes: notes.trim(),
      lat: coords.lat,
      lng: coords.lng,
      ports: existing?.ports,
      photos: sitePhotos.length > 0 ? sitePhotos : undefined,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    onSaveSite(payload, Boolean(editingId));
    setFormOpen(false);
    setDetailSiteId(payload.id);
  };

  const handleDelete = async (site: Site) => {
    const ok = await confirm({
      title: 'Hapus Site / ODP?',
      highlight: site.siteId ? `${site.name} (${site.siteId})` : site.name,
      message:
        'Seluruh data Port ODP dan dokumentasi foto yang tersimpan pada site ini akan ikut terhapus permanen.',
      confirmLabel: 'Ya, Hapus Site',
      tone: 'danger',
    });
    if (!ok) return;
    onDeleteSite(site.id);
    if (detailSiteId === site.id) setDetailSiteId(null);
  };

  // Port ODP CRUD
  const openAddPort = () => {
    if (!activeDetailSite) return;
    const existingPorts = activeDetailSite.ports || [];
    setEditingPortId(null);
    setPortNumber(String(existingPorts.length + 1));
    setPortPosition('');
    setPortDirection('');
    setPortStatus('Aktif');
    setPortLinkName('');
    setPortNotes('');
    setPortFormOpen(true);
  };

  const openEditPort = (port: SiteOdpPort) => {
    setEditingPortId(port.id);
    setPortNumber(port.portNumber);
    setPortPosition(port.position);
    setPortDirection(port.direction);
    setPortStatus(port.status);
    setPortLinkName(port.linkName || '');
    setPortNotes(port.notes || '');
    setPortFormOpen(true);
  };

  const handleSavePort = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetailSite) return;
    const now = Date.now();
    const entry: SiteOdpPort = {
      id: editingPortId || generateId('port'),
      portNumber: portNumber.trim() || '1',
      position: portPosition.trim() || `Port ${portNumber.trim() || '1'}`,
      direction: portDirection.trim() || (portStatus === 'Idle' ? 'Idle / Kosong' : '-'),
      status: portStatus,
      linkName: portLinkName.trim() || undefined,
      notes: portNotes.trim() || undefined,
      updatedAt: now,
    };

    const existing = activeDetailSite.ports || [];
    const nextPorts = editingPortId
      ? existing.map((p) => (p.id === editingPortId ? entry : p))
      : [...existing, entry];

    onSaveSite(
      {
        ...activeDetailSite,
        ports: nextPorts,
        odpPorts: Math.max(activeDetailSite.odpPorts || 0, nextPorts.length) || undefined,
        updatedAt: now,
      },
      true
    );
    setPortFormOpen(false);
  };

  const handleDeletePort = async (portId: string) => {
    if (!activeDetailSite) return;
    const targetPort = (activeDetailSite.ports || []).find((p) => p.id === portId);
    const ok = await confirm({
      title: 'Hapus Port ODP?',
      highlight: targetPort ? `Port #${targetPort.portNumber} — ${targetPort.direction}` : undefined,
      message: 'Data letak port dan status arah pada port ini akan dihapus dari daftar Site.',
      confirmLabel: 'Ya, Hapus Port',
      tone: 'danger',
    });
    if (!ok) return;
    const nextPorts = (activeDetailSite.ports || []).filter((p) => p.id !== portId);
    onSaveSite(
      {
        ...activeDetailSite,
        ports: nextPorts,
        updatedAt: Date.now(),
      },
      true
    );
  };

  const handleQuickGeneratePorts = (count: number) => {
    if (!activeDetailSite) return;
    const existing = activeDetailSite.ports || [];
    const existingNums = new Set(existing.map((p) => p.portNumber.trim()));
    const now = Date.now();
    const generated: SiteOdpPort[] = [];

    for (let i = 1; i <= count; i++) {
      const numStr = String(i);
      if (existingNums.has(numStr)) continue;
      const tray = Math.ceil(i / 12);
      const posInTray = ((i - 1) % 12) + 1;
      generated.push({
        id: generateId('port'),
        portNumber: numStr,
        position: `Tray ${tray} · Slot ${posInTray}`,
        direction: 'Idle / Kosong',
        status: 'Idle',
        updatedAt: now,
      });
    }

    if (generated.length === 0) return;

    onSaveSite(
      {
        ...activeDetailSite,
        odpPorts: Math.max(activeDetailSite.odpPorts || 0, count),
        ports: [...existing, ...generated],
        updatedAt: now,
      },
      true
    );
  };

  // 1. Add / Edit Site Form View
  if (formOpen) {
    return (
      <div className="p-3.5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-blue-200">
          <button
            type="button"
            onClick={() => setFormOpen(false)}
            className="min-h-[38px] px-2 -ml-2 rounded hover:bg-blue-50 text-[#00386B] font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Kembali
          </button>
          <h2 className="text-sm font-bold text-[#00386B]">
            {editingId ? 'Edit Site / ODP' : 'Tambah Site / ODP Baru'}
          </h2>
          <div className="w-12" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {formError && (
            <div className="p-2.5 rounded bg-red-50 border border-red-300 text-xs font-bold text-red-800">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Site / ODP <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Contoh: POP Sekadau / ODP Sosok 01"
              className={`w-full min-h-[42px] px-3 rounded border bg-white text-slate-900 text-sm focus:outline-none ${
                duplicateNameSite
                  ? 'border-red-500 ring-1 ring-red-400'
                  : 'border-slate-300 focus:border-[#005BAC]'
              }`}
            />
            {duplicateNameSite && (
              <p className="mt-1 text-[11px] font-bold text-red-700">
                Nama Site &ldquo;{duplicateNameSite.name}&rdquo; sudah ada — tidak boleh sama.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Site ID (Opsional)
              </label>
              <input
                type="text"
                value={siteId}
                onChange={(e) => {
                  setSiteId(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="IF-SKD-01"
                className={`w-full min-h-[42px] px-3 rounded border bg-white text-slate-900 font-mono-num text-sm focus:outline-none ${
                  duplicateSiteIdSite
                    ? 'border-red-500 ring-1 ring-red-400'
                    : 'border-slate-300 focus:border-[#005BAC]'
                }`}
              />
              {duplicateSiteIdSite && (
                <p className="mt-1 text-[10px] font-bold text-red-700">
                  Sudah dipakai Site {duplicateSiteIdSite.name}.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Jumlah Port ODP
              </label>
              <input
                type="number"
                min={0}
                value={odpPorts}
                onChange={(e) => setOdpPorts(e.target.value)}
                placeholder="8 / 12 / 24 / 48"
                className="w-full min-h-[42px] px-3 rounded border border-slate-300 bg-white text-slate-900 font-mono-num text-sm focus:outline-none focus:border-[#005BAC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Area / Kecamatan
            </label>
            <input
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Contoh: Sosok, Sekadau Hilir, Lengkenat"
              list="area-koridor-options"
              className="w-full min-h-[42px] px-3 rounded border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-[#005BAC]"
            />
            <datalist id="area-koridor-options">
              <option value="Sosok (Tayan Hulu)" />
              <option value="Bodok / Parindu" />
              <option value="Sanggau" />
              <option value="Sekadau Hilir" />
              <option value="Sekadau Hulu" />
              <option value="Nanga Taman" />
              <option value="Lengkenat (Sepauk)" />
            </datalist>
          </div>

          <CoordInputGroup
            value={coords}
            onChange={setCoords}
            onRequestMapPick={onRequestMapPick}
            onRequestGps={onRequestGps}
            gpsLoading={gpsLoading}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Catatan Lapangan
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Patokan tiang, kunci akses, info shelter/ODF..."
              className="w-full p-2.5 rounded border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-[#005BAC]"
            />
          </div>

          <PhotoPickerSection
            title="Foto Site & Port ODP (Opsional)"
            slots={SITE_PHOTO_SLOTS}
            photos={sitePhotos}
            onChange={setSitePhotos}
            onPreview={onOpenPhotoLightbox}
          />

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="flex-1 min-h-[44px] rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded iforte-btn-primary text-sm font-bold cursor-pointer"
            >
              {editingId ? 'Simpan Perubahan' : 'Simpan Site'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  // 2. Site Detail + Peta Port ODP + Foto ODP View
  if (activeDetailSite) {
    const ports = activeDetailSite.ports || [];
    const activeCount = ports.filter((p) => p.status === 'Aktif').length;
    const idleCount = ports.filter((p) => p.status === 'Idle').length;
    const faultCount = ports.filter((p) => p.status === 'Gangguan').length;
    const reservedCount = ports.filter((p) => p.status === 'Reserved').length;

    const uniqueDirections = Array.from(
      new Set(
        ports
          .map((p) => p.direction.trim())
          .filter((d) => d && d !== '-' && d.toLowerCase() !== 'idle / kosong')
      )
    );

    const visiblePorts = ports.filter((p) => {
      if (portFilter !== 'Semua' && p.status !== portFilter) return false;
      if (directionFilter !== 'Semua' && p.direction.trim() !== directionFilter) return false;
      return true;
    });

    const suggestedGenerateCount = activeDetailSite.odpPorts && activeDetailSite.odpPorts > 0
      ? Math.min(48, activeDetailSite.odpPorts)
      : 12;

    return (
      <div className="p-3.5 space-y-3">
        {/* Top Detail Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-blue-200">
          <button
            type="button"
            onClick={() => {
              setDetailSiteId(null);
              onSelectSiteId(null);
              setPortFormOpen(false);
            }}
            className="min-h-[38px] px-2 -ml-2 rounded hover:bg-blue-50 text-[#00386B] font-bold text-xs flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Daftar Site
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onFocusSite(activeDetailSite)}
              className="min-h-[36px] px-2.5 rounded bg-blue-50 border border-blue-200 text-[#00478A] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Peta
            </button>
            <button
              type="button"
              onClick={() => openEditForm(activeDetailSite)}
              className="min-h-[36px] px-2.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </button>
          </div>
        </div>

        {/* Site Info Card */}
        <div className="rounded-md border border-blue-200 border-l-4 border-l-[#005BAC] bg-white p-3 space-y-1.5 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm font-bold text-[#00386B]">{activeDetailSite.name}</h2>
                {activeDetailSite.siteId && (
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#005BAC] font-mono-num text-[11px] font-bold">
                    {activeDetailSite.siteId}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {activeDetailSite.area}
                {activeDetailSite.odpPorts ? ` · Kapasitas ${activeDetailSite.odpPorts} Port` : ''}
              </p>
              <p className="text-[11px] font-mono-num text-slate-500">
                {formatCoords(activeDetailSite.lat, activeDetailSite.lng)}
              </p>
            </div>
            <div className="flex flex-col gap-1 shrink-0">
              <a
                href={googleMapsNavUrl(activeDetailSite.lat, activeDetailSite.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[34px] px-2.5 rounded bg-emerald-700 text-white text-[11px] font-bold flex items-center justify-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                Navigasi
              </a>
              <button
                type="button"
                onClick={() => onStartOtdrFromSite(activeDetailSite)}
                className="min-h-[34px] px-2.5 rounded iforte-btn-primary text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Activity className="w-3 h-3" />
                Ukur OTDR
              </button>
            </div>
          </div>
          {activeDetailSite.notes && (
            <p className="text-xs text-slate-700 pt-1.5 border-t border-slate-100">
              {activeDetailSite.notes}
            </p>
          )}
        </div>

        {/* Foto ODP & Letak Port (Opsional) */}
        <PhotoPickerSection
          title="Foto ODP & Posisi Port (Opsional)"
          slots={SITE_PHOTO_SLOTS}
          photos={activeDetailSite.photos || []}
          onChange={(nextPhotos) =>
            onSaveSite(
              {
                ...activeDetailSite,
                photos: nextPhotos.length > 0 ? nextPhotos : undefined,
                updatedAt: Date.now(),
              },
              true
            )
          }
          onPreview={onOpenPhotoLightbox}
        />

        {/* Peta Port ODP Header */}
        <div className="rounded-md border border-blue-200 bg-white p-3 space-y-2.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase text-[#00386B] flex items-center gap-1.5">
                <Grid3X3 className="w-4 h-4 text-[#005BAC]" />
                Peta Port ODP (Cek Arah &amp; Port Idle)
              </h3>
              <p className="text-[11px] text-slate-500">
                Pastikan port, arah tujuan, &amp; status sebelum colok OTDR
              </p>
            </div>
            {!portFormOpen && (
              <button
                type="button"
                onClick={openAddPort}
                className="min-h-[36px] px-2.5 rounded iforte-btn-primary text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Port
              </button>
            )}
          </div>

          {/* Ringkasan Jumlah Port: Aktif | Idle | Gangguan | Reserved */}
          <div className="grid grid-cols-4 gap-1.5 text-center">
            <button
              type="button"
              onClick={() => setPortFilter(portFilter === 'Aktif' ? 'Semua' : 'Aktif')}
              className={`rounded border p-1.5 cursor-pointer ${
                portFilter === 'Aktif'
                  ? 'bg-[#005BAC] text-white border-[#003E78]'
                  : 'bg-blue-50 text-[#00478A] border-blue-200'
              }`}
            >
              <p className="text-sm font-bold font-mono-num leading-none">{activeCount}</p>
              <p className="text-[10px] font-bold mt-0.5">Aktif</p>
            </button>
            <button
              type="button"
              onClick={() => setPortFilter(portFilter === 'Idle' ? 'Semua' : 'Idle')}
              className={`rounded border p-1.5 cursor-pointer ${
                portFilter === 'Idle'
                  ? 'bg-emerald-700 text-white border-emerald-800'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-300'
              }`}
            >
              <p className="text-sm font-bold font-mono-num leading-none">{idleCount}</p>
              <p className="text-[10px] font-bold mt-0.5">Idle</p>
            </button>
            <button
              type="button"
              onClick={() => setPortFilter(portFilter === 'Gangguan' ? 'Semua' : 'Gangguan')}
              className={`rounded border p-1.5 cursor-pointer ${
                portFilter === 'Gangguan'
                  ? 'bg-red-700 text-white border-red-800'
                  : 'bg-red-50 text-red-800 border-red-200'
              }`}
            >
              <p className="text-sm font-bold font-mono-num leading-none">{faultCount}</p>
              <p className="text-[10px] font-bold mt-0.5">Gangguan</p>
            </button>
            <button
              type="button"
              onClick={() => setPortFilter(portFilter === 'Reserved' ? 'Semua' : 'Reserved')}
              className={`rounded border p-1.5 cursor-pointer ${
                portFilter === 'Reserved'
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              <p className="text-sm font-bold font-mono-num leading-none">{reservedCount}</p>
              <p className="text-[10px] font-bold mt-0.5">Reserved</p>
            </button>
          </div>

          {/* Filter Arah Jalur (jika ada) */}
          {uniqueDirections.length > 0 && (
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              <Compass className="w-3.5 h-3.5 text-[#005BAC] shrink-0" />
              {['Semua', ...uniqueDirections].map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirectionFilter(dir)}
                  className={`min-h-[30px] px-2 rounded border text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    directionFilter === dir
                      ? 'bg-[#005BAC] text-white border-[#00478A]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          )}

          {/* Quick Generate Ports button if empty */}
          {ports.length === 0 && !portFormOpen && (
            <div className="rounded border border-dashed border-blue-200 bg-[#F8FBFF] p-4 text-center space-y-2">
              <p className="text-xs text-slate-700">
                Belum ada pemetaan Port ODP. Anda bisa langsung buat template{' '}
                <b>Port 1–{suggestedGenerateCount} (Idle)</b> lalu tandai port yang aktif beserta
                arahnya.
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleQuickGeneratePorts(suggestedGenerateCount)}
                  className="min-h-[38px] px-3 rounded iforte-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Port 1–{suggestedGenerateCount} (Idle)
                </button>
                <button
                  type="button"
                  onClick={openAddPort}
                  className="min-h-[38px] px-3 rounded border border-blue-300 bg-white text-[#00478A] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Input Manual
                </button>
              </div>
            </div>
          )}

          {/* Add / Edit Port ODP Form */}
          {portFormOpen && (
            <form
              onSubmit={handleSavePort}
              className="rounded border-2 border-[#005BAC] bg-[#F8FBFF] p-2.5 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-blue-200 pb-1.5">
                <span className="text-xs font-bold text-[#00386B]">
                  {editingPortId ? `Edit Port ${portNumber}` : 'Tambah Port ODP'}
                </span>
                <button
                  type="button"
                  onClick={() => setPortFormOpen(false)}
                  className="w-7 h-7 rounded hover:bg-blue-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    No. Port <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={portNumber}
                    onChange={(e) => setPortNumber(e.target.value)}
                    placeholder="1 / 2 / A1"
                    className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs font-bold font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                    Status Port
                  </label>
                  <select
                    value={portStatus}
                    onChange={(e) => setPortStatus(e.target.value as SitePortStatus)}
                    className="w-full min-h-[38px] px-2 rounded border border-slate-300 bg-white text-xs font-bold"
                  >
                    {SITE_PORT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Letak / Posisi Port di ODP
                </label>
                <input
                  type="text"
                  value={portPosition}
                  onChange={(e) => setPortPosition(e.target.value)}
                  placeholder="Contoh: Tray 1 Baris Atas Kiri · Slot 3"
                  className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Arah Jalur / Segmen
                </label>
                <input
                  type="text"
                  value={portDirection}
                  onChange={(e) => setPortDirection(e.target.value)}
                  placeholder="Contoh: Arah Sosok / Arah Lengkenat / Distribusi"
                  list="odp-direction-options"
                  className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                />
                <datalist id="odp-direction-options">
                  <option value="Arah Sosok" />
                  <option value="Arah Sanggau" />
                  <option value="Arah Sekadau Kota" />
                  <option value="Arah Lengkenat" />
                  <option value="Arah Sintang" />
                  <option value="Feeder Backbone" />
                  <option value="Distribusi / Pelanggan" />
                  <option value="Idle / Kosong" />
                </datalist>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Nama Link / Core (Opsional)
                </label>
                <input
                  type="text"
                  value={portLinkName}
                  onChange={(e) => setPortLinkName(e.target.value)}
                  placeholder="Contoh: Backbone Sekadau–Lengkenat T1/C1 (Biru)"
                  className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                  Catatan Pengecekan / OTDR (Opsional)
                </label>
                <input
                  type="text"
                  value={portNotes}
                  onChange={(e) => setPortNotes(e.target.value)}
                  placeholder="Contoh: Patchcord kuning SC/APC, trafik aktif jangan dicabut"
                  className="w-full min-h-[38px] px-2.5 rounded border border-slate-300 bg-white text-xs"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPortFormOpen(false)}
                  className="flex-1 min-h-[40px] rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[40px] rounded iforte-btn-primary text-xs font-bold cursor-pointer"
                >
                  Simpan Port
                </button>
              </div>
            </form>
          )}

          {/* Visual Port Grid (1-tap inspect/edit) */}
          {visiblePorts.length > 0 && (
            <>
              <div className="grid grid-cols-4 gap-1.5">
                {visiblePorts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openEditPort(p)}
                    title={`Port ${p.portNumber} (${p.status}) — ${p.direction} | ${p.position}`}
                    className={`min-h-[46px] px-1.5 py-1 rounded border text-left transition-colors cursor-pointer ${portGridTileClass(
                      p.status
                    )}`}
                  >
                    <p className="text-xs font-bold font-mono-num leading-tight">
                      P{p.portNumber}
                    </p>
                    <p className="text-[9px] font-semibold truncate opacity-90 leading-tight mt-0.5">
                      {p.status === 'Idle' ? 'Idle' : p.direction}
                    </p>
                  </button>
                ))}
              </div>

              {/* Detailed Port List */}
              <div className="space-y-1.5 pt-1 border-t border-blue-100">
                {visiblePorts.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded border p-2 text-xs space-y-1 ${
                      p.status === 'Gangguan'
                        ? 'border-red-300 bg-red-50/40'
                        : p.status === 'Idle'
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-blue-100 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold font-mono-num text-[#00386B]">
                          Port {p.portNumber}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${portStatusBadgeClass(
                            p.status
                          )}`}
                        >
                          {p.status}
                        </span>
                        <span className="text-[11px] font-bold text-slate-800">
                          · {p.direction}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditPort(p)}
                          className="w-7 h-7 rounded border border-slate-200 hover:bg-blue-50 text-[#005BAC] flex items-center justify-center cursor-pointer"
                          title="Edit Port"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePort(p.id)}
                          className="w-7 h-7 rounded border border-slate-200 hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
                          title="Hapus Port"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600">
                      Letak: <b className="text-slate-800">{p.position}</b>
                    </p>
                    {p.linkName && (
                      <p className="text-[11px] font-bold text-[#005BAC]">{p.linkName}</p>
                    )}
                    {p.notes && <p className="text-[11px] text-slate-600">{p.notes}</p>}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // 3. Default Site List View
  return (
    <div className="p-3.5 space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Site, ID, area, atau arah port..."
            className="w-full min-h-[44px] pl-9 pr-8 rounded-md border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:border-[#005BAC]"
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
          onClick={openAddForm}
          className="min-h-[44px] px-3.5 rounded-md iforte-btn-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Site
        </button>
      </div>

      {sites.length === 0 ? (
        <div className="rounded-md border border-blue-200 bg-white p-6 text-center space-y-2.5 shadow-xs">
          <div className="w-12 h-12 rounded-lg bg-[#005BAC] text-white mx-auto flex items-center justify-center shadow-xs">
            <TowerIcon className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#00386B]">Belum Ada Data Site / ODP</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Tambahkan Site/ODP koridor Sanggau - Sekadau lengkap dengan peta Port ODP (arah jalur,
            letak port, port Idle) dan foto ODP.
          </p>
          <button
            type="button"
            onClick={openAddForm}
            className="min-h-[42px] px-4 rounded-md iforte-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Tambah Site Pertama
          </button>
        </div>
      ) : filteredSites.length === 0 ? (
        <p className="text-center text-xs text-slate-500 py-6">
          Tidak ada Site yang cocok dengan "{debouncedSearch}".
        </p>
      ) : (
        <div className="space-y-2.5">
          {filteredSites.map((site) => (
            <SiteCard
              key={site.id}
              site={site}
              isSelected={site.id === selectedSiteId}
              onOpenDetail={(item) => {
                setDetailSiteId(item.id);
                onSelectSiteId(item.id);
              }}
              onFocus={onFocusSite}
              onEdit={openEditForm}
              onDelete={handleDelete}
              onStartOtdr={onStartOtdrFromSite}
              onPreviewPhotos={onOpenPhotoLightbox}
            />
          ))}
        </div>
      )}
    </div>
  );
};
