export interface LatLng {
  lat: number;
  lng: number;
}

export interface PhotoRef {
  id: string;
  slot: string; // e.g. 'lokasi' | 'fisik' | 'isi' | 'kejadian' | 'jb_baru' | 'kegiatan_cir' | 'marker'
  caption?: string;
  createdAt: number;
}

export type JbPhotoSlot = 'lokasi' | 'fisik' | 'isi';

export const JB_PHOTO_SLOTS: Array<{ id: JbPhotoSlot; label: string; hint: string }> = [
  { id: 'lokasi', label: 'Foto Lokasi JB', hint: 'Area sekitar / patokan tiang' },
  { id: 'fisik', label: 'Foto JB-nya', hint: 'Tampak luar closure terpasang' },
  { id: 'isi', label: 'Foto Isi Dalam JB', hint: 'Tray splicing / susunan core' },
];

export type SitePhotoSlot = 'site_lokasi' | 'odp_box' | 'odp_port';

export const SITE_PHOTO_SLOTS: Array<{ id: SitePhotoSlot; label: string; hint: string }> = [
  { id: 'site_lokasi', label: 'Foto Lokasi / Tower', hint: 'Tampak luar site / tower / tiang ODP' },
  { id: 'odp_box', label: 'Foto Box ODP / ODF', hint: 'Tampak box ODP / panel ODF' },
  {
    id: 'odp_port',
    label: 'Foto Letak Port ODP',
    hint: 'Tampak dalam susunan port, label arah & patchcord',
  },
];

export type SitePortStatus = 'Aktif' | 'Idle' | 'Gangguan' | 'Reserved';

export const SITE_PORT_STATUSES: SitePortStatus[] = ['Aktif', 'Idle', 'Gangguan', 'Reserved'];

export interface SiteOdpPort {
  id: string;
  portNumber: string; // e.g. "1", "2", "12", "A1"
  position: string; // Letak fisik port: mis. "Tray 1 Kiri", "Baris Atas #3"
  direction: string; // Arah jalur: mis. "Arah Sosok", "Arah Lengkenat", "Distribusi"
  status: SitePortStatus;
  linkName?: string; // Nama link / core / pelanggan (opsional)
  notes?: string; // Catatan patchcord / peringatan OTDR
  updatedAt: number;
}

export type TicketPhotoSlot = 'foto_otdr' | 'kejadian' | 'jb_baru' | 'kegiatan_cir';

export const TICKET_PHOTO_SLOTS: Array<{ id: TicketPhotoSlot; label: string; hint: string }> = [
  {
    id: 'foto_otdr',
    label: 'Foto Hasil OTDR',
    hint: 'Foto layar / trace OTDR jarak putus & redaman',
  },
  {
    id: 'kejadian',
    label: 'Foto Lokasi Kejadian',
    hint: 'Kondisi putus (gigit tikus / pohon / kena parang)',
  },
  {
    id: 'jb_baru',
    label: 'Foto Pembuatan JB Baru',
    hint: 'Closure / sambungan JB baru di titik putus',
  },
  {
    id: 'kegiatan_cir',
    label: 'Foto CIR Kegiatan',
    hint: 'Dokumentasi pengerjaan, hasil ukur & kondisi selesai',
  },
];

export const INCIDENT_CAUSES = [
  'Gigitan Tikus / Hewan',
  'Tertimpa Pohon / Ranting',
  'Kena Parang / Pembabatan',
  'Galian / Alat Berat',
  'Tersangkut Kendaraan',
  'Bending / Redaman Tinggi',
  'Lainnya',
] as const;

export type IncidentCause = (typeof INCIDENT_CAUSES)[number];

export interface TicketCirData {
  cirNumber?: string;
  cause?: IncidentCause | string;
  technician?: string;
  newJbCreated?: boolean;
  newJbCode?: string;
  actionSummary?: string;
  finalLossDb?: string;
  startTime?: string;
  finishTime?: string;
}

export interface Site {
  id: string;
  name: string;
  siteId?: string;
  area: string;
  odpPorts?: number;
  notes: string;
  lat: number;
  lng: number;
  ports?: SiteOdpPort[];
  photos?: PhotoRef[];
  createdAt: number;
  updatedAt: number;
}

export interface BackboneSegment {
  id: string;
  name: string;
  originName: string;
  origin: LatLng;
  destinationName: string;
  destination: LatLng;
  createdAt: number;
}

export type ClosureType =
  | 'Dome 24C'
  | 'Dome 48C'
  | 'Dome 96C'
  | 'Dome 144C'
  | 'Inline 24C'
  | 'Inline 48C'
  | 'Inline 96C'
  | 'Lainnya';

export const CLOSURE_TYPES: ClosureType[] = [
  'Dome 24C',
  'Dome 48C',
  'Dome 96C',
  'Dome 144C',
  'Inline 24C',
  'Inline 48C',
  'Inline 96C',
  'Lainnya',
];

export type CoreStatus = 'Normal' | 'Change-Core' | 'Spare' | 'Gangguan';

export const CORE_STATUSES: CoreStatus[] = ['Normal', 'Change-Core', 'Spare', 'Gangguan'];

export type SfpType =
  | 'SFP BiDi (1 Core)'
  | 'SFP Simplex (1 Core)'
  | 'SFP Duplex (2 Core Tx/Rx)'
  | 'DWDM'
  | 'CWDM'
  | 'SFP+ 10G BiDi (1 Core)'
  | 'SFP+ 10G Duplex (2 Core Tx/Rx)'
  | 'Lainnya';

export const SFP_TYPES: SfpType[] = [
  'SFP BiDi (1 Core)',
  'SFP Simplex (1 Core)',
  'SFP Duplex (2 Core Tx/Rx)',
  'DWDM',
  'CWDM',
  'SFP+ 10G BiDi (1 Core)',
  'SFP+ 10G Duplex (2 Core Tx/Rx)',
  'Lainnya',
];

export function isSfpAlwaysDualCore(sfp?: SfpType): boolean {
  return sfp === 'SFP Duplex (2 Core Tx/Rx)' || sfp === 'SFP+ 10G Duplex (2 Core Tx/Rx)';
}

export function isSfpWdm(sfp?: SfpType): boolean {
  return sfp === 'DWDM' || sfp === 'CWDM';
}

export type ChangeCoreRole = 'awal' | 'akhir';

export interface CoreSplice {
  id: string;
  sfpType?: SfpType;
  sfpWavelength?: string; // Opsional: misal CH34 / 1550nm untuk DWDM/CWDM/BiDi
  isDualCore?: boolean; // true jika memakai 2 core (Tx & Rx)
  fromTube: number; // 1..12 (Core utama / Tx)
  fromCore: number; // 1..12 (Core utama / Tx)
  toTube: number; // 1..12 (Core utama / Tx)
  toCore: number; // 1..12 (Core utama / Tx)
  // Pasangan Core ke-2 (Rx) untuk SFP Duplex 2 Core / DWDM 2 Core
  rxFromTube?: number;
  rxFromCore?: number;
  rxToTube?: number;
  rxToCore?: number;
  linkName: string;
  status: CoreStatus;
  // Tautan Segmen Change-Core antar JB (JB Awal <-> JB Akhir)
  changeCoreGroupId?: string;
  changeCoreRole?: ChangeCoreRole;
  pairedJbId?: string;
  notes: string;
  updatedAt: number;
}

export interface Jointbox {
  id: string;
  code: string;
  locationName: string;
  segment: string;
  closureType: ClosureType;
  slackMeters: number;
  landmark: string;
  notes: string;
  lat: number;
  lng: number;
  cores: CoreSplice[];
  photos?: PhotoRef[];
  createdAt: number;
  updatedAt: number;
}

export type MarkerCategory =
  | 'Tiang'
  | 'Slack / Spare Coil'
  | 'Crossing'
  | 'Rawan Putus'
  | 'ODP'
  | 'Catatan';

export const MARKER_CATEGORIES: MarkerCategory[] = [
  'Tiang',
  'Slack / Spare Coil',
  'Crossing',
  'Rawan Putus',
  'ODP',
  'Catatan',
];

export const MARKER_COLORS = [
  { name: 'Biru', hex: '#1D4ED8' },
  { name: 'Merah', hex: '#DC2626' },
  { name: 'Oranye', hex: '#EA580C' },
  { name: 'Kuning', hex: '#CA8A04' },
  { name: 'Hijau', hex: '#15803D' },
  { name: 'Ungu', hex: '#6D28D9' },
  { name: 'Toska', hex: '#0E7490' },
  { name: 'Gelap', hex: '#1F2937' },
] as const;

export interface CustomMarker {
  id: string;
  title: string;
  category: MarkerCategory;
  color: string;
  notes: string;
  lat: number;
  lng: number;
  photos?: PhotoRef[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedRoute {
  id: string;
  name: string;
  points: LatLng[];
  distanceMeters: number;
  isSnappedToRoad: boolean;
  notes: string;
  createdAt: number;
}

export interface NearestJbInfo {
  jbId: string;
  code: string;
  locationName: string;
  distanceMeters: number;
  hasChangeCore: boolean;
  lat: number;
  lng: number;
}

export type OtdrDirection = 'A_TO_B' | 'B_TO_A';
export type OtdrTicketStatus = 'Aktif' | 'Selesai';
export type SlackIntervalMeters = 0 | 250 | 300;

export interface OtdrResult {
  segmentName: string;
  sourceLabel: string;
  targetLabel: string;
  direction: OtdrDirection;
  otdrDistanceMeters: number;
  roadDistanceMeters: number;
  poleCount: number;
  slackIntervalMeters: SlackIntervalMeters;
  slackPerCoilMeters: number;
  slackCoilCount: number;
  totalSlackMeters: number;
  toleranceMeters: number;
  faultPoint: LatLng;
  totalRouteMeters: number;
  remainingMeters: number;
  clamped: 'within' | 'before' | 'after';
  greenPath: LatLng[];
  redPath: LatLng[];
  nearestJbs: NearestJbInfo[];
  computedAt: number;
}

export interface NocTicketMeta {
  trIndosat?: string;
  ttFlp?: string;
  trDescription?: string;
  priority?: string;
  severity?: string;
  area?: string;
  spanProblemRaw?: string;
  siteAName?: string;
  siteBName?: string;
  siteACode?: string;
  siteBCode?: string;
  siteACid?: string;
  siteBCid?: string;
  ringAreaId?: string;
  spanCid?: string;
  segmentId?: string;
  spanLengthMeters?: number;
  issueCategory?: string;
  downTime?: string;
  clearTime?: string;
  duration?: string;
  rootCause?: string;
  problemLocation?: string;
  action?: string;
  impactService?: string;
  nocStatus?: string;
  vendor?: string;
  picHp?: string;
  note?: string;
  rawText?: string;
}

export interface OtdrTicket extends OtdrResult {
  id: string;
  title: string;
  status: OtdrTicketStatus;
  notes: string;
  hasOtdrPlot?: boolean; // false jika tiket baru dibuat dari tempel WA NOC & belum diukur OTDR
  noc?: NocTicketMeta;
  cir?: TicketCirData;
  photos?: PhotoRef[];
  createdAt: number;
  resolvedAt?: number;
}

export interface FieldDatabase {
  version: number;
  updatedAt: number;
  sites: Site[];
  backboneSegments: BackboneSegment[];
  jointboxes: Jointbox[];
  markers: CustomMarker[];
  savedRoutes: SavedRoute[];
  tickets: OtdrTicket[];
}

export interface Tia598Color {
  index: number; // 1..12
  name: string;
  shortName: string;
  hex: string;
  textColor: string;
  needsBorder?: boolean;
}

export const TIA598_COLORS: Tia598Color[] = [
  { index: 1, name: 'Biru', shortName: 'BIR', hex: '#0066CC', textColor: '#FFFFFF' },
  { index: 2, name: 'Oranye', shortName: 'ORA', hex: '#FF6600', textColor: '#FFFFFF' },
  { index: 3, name: 'Hijau', shortName: 'HIJ', hex: '#009933', textColor: '#FFFFFF' },
  { index: 4, name: 'Cokelat', shortName: 'COK', hex: '#8B4513', textColor: '#FFFFFF' },
  { index: 5, name: 'Abu-abu', shortName: 'ABU', hex: '#64748B', textColor: '#FFFFFF' },
  { index: 6, name: 'Putih', shortName: 'PUT', hex: '#FFFFFF', textColor: '#111827', needsBorder: true },
  { index: 7, name: 'Merah', shortName: 'MER', hex: '#DC2626', textColor: '#FFFFFF' },
  { index: 8, name: 'Hitam', shortName: 'HIT', hex: '#111827', textColor: '#FFFFFF' },
  { index: 9, name: 'Kuning', shortName: 'KUN', hex: '#EAB308', textColor: '#111827' },
  { index: 10, name: 'Ungu', shortName: 'UNG', hex: '#7C3AED', textColor: '#FFFFFF' },
  { index: 11, name: 'Pink', shortName: 'PNK', hex: '#EC4899', textColor: '#FFFFFF' },
  { index: 12, name: 'Toska', shortName: 'TSK', hex: '#06B6D4', textColor: '#111827' },
];

export function getTiaColor(num: number): Tia598Color {
  const idx = Math.max(1, Math.min(12, Math.round(num))) - 1;
  return TIA598_COLORS[idx];
}

export function jbHasChangeCore(jb: Jointbox): boolean {
  return jb.cores.some((c) => c.status === 'Change-Core');
}

export interface LinkedChangeCoreSpan {
  groupId: string;
  awalJb: Jointbox;
  akhirJb: Jointbox;
  linkName: string;
}

/**
 * Mengumpulkan semua pasangan segmen Change-Core yang tertaut (JB Awal <-> JB Akhir)
 * untuk ditampilkan sebagai garis segmen di peta dan ringkasan segmen.
 */
export function getLinkedChangeCoreSpans(jointboxes: Jointbox[]): LinkedChangeCoreSpan[] {
  const jbById = new Map<string, Jointbox>();
  for (const jb of jointboxes) jbById.set(jb.id, jb);

  const seenGroups = new Set<string>();
  const spans: LinkedChangeCoreSpan[] = [];

  for (const jb of jointboxes) {
    for (const core of jb.cores) {
      if (core.status !== 'Change-Core' || !core.pairedJbId) continue;
      const partner = jbById.get(core.pairedJbId);
      if (!partner || partner.id === jb.id) continue;

      const key =
        core.changeCoreGroupId ||
        [jb.id, partner.id].sort().join('::') + '::' + (core.linkName || core.id);
      if (seenGroups.has(key)) continue;
      seenGroups.add(key);

      const isAwal = core.changeCoreRole !== 'akhir';
      spans.push({
        groupId: key,
        awalJb: isAwal ? jb : partner,
        akhirJb: isAwal ? partner : jb,
        linkName: core.linkName || 'Change-Core',
      });
    }
  }

  return spans;
}

export type MapTypeMode = 'roadmap' | 'hybrid' | 'terrain';
export type MapLayerFilter = 'all' | 'site' | 'jb' | 'marker' | 'site_jb';
export type ActiveTab = 'sites' | 'jointboxes' | 'otdr' | 'markers' | 'tickets';

export interface MapPickTarget {
  type: 'site' | 'jointbox' | 'marker' | 'backbone-origin' | 'backbone-dest';
  label: string;
}

// Default center: Koridor Sosok – Sekadau – Lengkenat, Kalimantan Barat
export const DEFAULT_CORRIDOR_CENTER: LatLng = {
  lat: 0.0165,
  lng: 110.8965,
};
export const DEFAULT_CORRIDOR_ZOOM = 11;
export const POLE_SPACING_METERS = 50;
