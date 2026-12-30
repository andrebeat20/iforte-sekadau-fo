import type {
  CustomMarker,
  FieldDatabase,
  Jointbox,
  LatLng,
  SavedRoute,
  Site,
} from '../types/field';
import { getTiaColor, jbHasChangeCore } from '../types/field';
import { computePathDistance, generateId, isValidLatLng } from '../utils/geo';
import { DB_VERSION } from './storageService';

function formatFileStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(
    d.getMinutes()
  )}`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hexToKmlColor(hex: string, alpha = 'ff'): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `${alpha}eb6325`;
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  // KML color order is AABBGGRR
  return `${alpha}${b}${g}${r}`.toLowerCase();
}

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportDatabaseToJson(db: FieldDatabase): void {
  const json = JSON.stringify(db, null, 2);
  downloadBlob(json, `iforte-sekadau-fo-${formatFileStamp()}.json`, 'application/json;charset=utf-8');
}

export function exportDatabaseToKml(db: FieldDatabase): void {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    '    <name>iForte Field FO - Area Sekadau (Koridor Backbone Sanggau - Sekadau)</name>',
    '    <description>Data lapangan Fiber Optic iForte (Site, Jointbox, Core, Marker, Jalur)</description>',
    '    <Style id="style-site"><IconStyle><color>ffeb6325</color><scale>1.1</scale></IconStyle></Style>',
    '    <Style id="style-jb"><IconStyle><color>ff0c58ea</color><scale>1.1</scale></IconStyle></Style>',
    '    <Style id="style-jb-cc"><IconStyle><color>ff2626dc</color><scale>1.2</scale></IconStyle></Style>',
    '    <Style id="style-route"><LineStyle><color>ffeb6325</color><width>4</width></LineStyle></Style>',
  ];

  // Sites folder
  lines.push('    <Folder>');
  lines.push('      <name>Site / ODP</name>');
  for (const s of db.sites) {
    const portLines = (s.ports || []).map(
      (p) =>
        `Port ${p.portNumber} [${p.status}] | Arah: ${p.direction} | Letak: ${p.position}${
          p.linkName ? ` | ${p.linkName}` : ''
        }`
    );
    const desc = [
      s.siteId ? `Site ID: ${s.siteId}` : '',
      s.area ? `Area: ${s.area}` : '',
      s.odpPorts ? `Port ODP: ${s.odpPorts}` : '',
      s.notes ? `Catatan: ${s.notes}` : '',
      portLines.length > 0 ? `\nDaftar Port ODP:\n${portLines.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    lines.push('      <Placemark>');
    lines.push(`        <name>${escapeXml(s.name)}</name>`);
    lines.push(`        <description>${escapeXml(desc)}</description>`);
    lines.push('        <styleUrl>#style-site</styleUrl>');
    lines.push(`        <Point><coordinates>${s.lng},${s.lat},0</coordinates></Point>`);
    lines.push('      </Placemark>');
  }
  lines.push('    </Folder>');

  // Jointboxes folder
  const jbCodeById = new Map(db.jointboxes.map((j) => [j.id, j.code]));
  lines.push('    <Folder>');
  lines.push('      <name>Jointbox (JB)</name>');
  for (const jb of db.jointboxes) {
    const hasCC = jbHasChangeCore(jb);
    const coreLines = jb.cores.map((c) => {
      const fT = getTiaColor(c.fromTube).name;
      const fC = getTiaColor(c.fromCore).name;
      const tT = getTiaColor(c.toTube).name;
      const tC = getTiaColor(c.toCore).name;
      const sfpTag = c.sfpType
        ? `${c.sfpType}${c.sfpWavelength ? ` (${c.sfpWavelength})` : ''}`
        : 'SFP';
      const primaryStr = `${c.isDualCore ? 'TX: ' : ''}T${c.fromTube}(${fT})/C${c.fromCore}(${fC}) -> T${c.toTube}(${tT})/C${c.toCore}(${tC})`;
      const rxStr =
        c.isDualCore && c.rxFromTube && c.rxFromCore && c.rxToTube && c.rxToCore
          ? ` | RX: T${c.rxFromTube}(${getTiaColor(c.rxFromTube).name})/C${c.rxFromCore}(${getTiaColor(
              c.rxFromCore
            ).name}) -> T${c.rxToTube}(${getTiaColor(c.rxToTube).name})/C${c.rxToCore}(${getTiaColor(
              c.rxToCore
            ).name})`
          : '';
      const partnerCode = c.pairedJbId ? jbCodeById.get(c.pairedJbId) : undefined;
      const ccLinkStr =
        c.status === 'Change-Core' && partnerCode
          ? ` {${c.changeCoreRole === 'akhir' ? 'JB Akhir <- ' : 'JB Awal -> '}${partnerCode}}`
          : '';
      return `[${sfpTag}] ${primaryStr}${rxStr} | ${c.linkName || '-'} [${c.status}]${ccLinkStr} ${
        c.notes ? `(${c.notes})` : ''
      }`;
    });
    const desc = [
      `Kode JB: ${jb.code}`,
      `Lokasi: ${jb.locationName}`,
      jb.segment ? `Segmen: ${jb.segment}` : '',
      `Closure: ${jb.closureType}`,
      `Slack: ${jb.slackMeters} m`,
      jb.landmark ? `Patokan: ${jb.landmark}` : '',
      hasCC ? 'PERINGATAN: ADA CHANGE-CORE (CC)' : '',
      jb.notes ? `Catatan: ${jb.notes}` : '',
      coreLines.length > 0 ? `\nDaftar Core:\n${coreLines.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    lines.push('      <Placemark>');
    lines.push(`        <name>${escapeXml(`${jb.code}${hasCC ? ' [CC]' : ''} - ${jb.locationName}`)}</name>`);
    lines.push(`        <description>${escapeXml(desc)}</description>`);
    lines.push(`        <styleUrl>${hasCC ? '#style-jb-cc' : '#style-jb'}</styleUrl>`);
    lines.push(`        <Point><coordinates>${jb.lng},${jb.lat},0</coordinates></Point>`);
    lines.push('      </Placemark>');
  }
  lines.push('    </Folder>');

  // Custom Markers folder
  lines.push('    <Folder>');
  lines.push('      <name>Map Marker</name>');
  for (const m of db.markers) {
    const kmlColor = hexToKmlColor(m.color);
    lines.push('      <Placemark>');
    lines.push(`        <name>${escapeXml(`[${m.category}] ${m.title}`)}</name>`);
    lines.push(`        <description>${escapeXml(m.notes || m.category)}</description>`);
    lines.push(`        <Style><IconStyle><color>${kmlColor}</color></IconStyle></Style>`);
    lines.push(`        <Point><coordinates>${m.lng},${m.lat},0</coordinates></Point>`);
    lines.push('      </Placemark>');
  }
  lines.push('    </Folder>');

  // Saved Routes folder
  lines.push('    <Folder>');
  lines.push('      <name>Jalur Fiber Tersimpan</name>');
  for (const r of db.savedRoutes) {
    const coords = r.points.map((p) => `${p.lng},${p.lat},0`).join(' ');
    lines.push('      <Placemark>');
    lines.push(`        <name>${escapeXml(r.name)}</name>`);
    lines.push(
      `        <description>${escapeXml(
        `Jarak: ${Math.round(r.distanceMeters)} m${r.notes ? `\n${r.notes}` : ''}`
      )}</description>`
    );
    lines.push('        <styleUrl>#style-route</styleUrl>');
    lines.push(`        <LineString><tessellate>1</tessellate><coordinates>${coords}</coordinates></LineString>`);
    lines.push('      </Placemark>');
  }
  lines.push('    </Folder>');

  lines.push('  </Document>');
  lines.push('</kml>');

  downloadBlob(
    lines.join('\n'),
    `iforte-sekadau-fo-${formatFileStamp()}.kml`,
    'application/vnd.google-earth.kml+xml;charset=utf-8'
  );
}

export interface ImportSummary {
  sites: number;
  jointboxes: number;
  markers: number;
  savedRoutes: number;
  tickets: number;
}

export function parseJsonBackup(text: string): FieldDatabase {
  const parsed = JSON.parse(text) as Partial<FieldDatabase>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format file JSON tidak valid.');
  }
  return {
    version: typeof parsed.version === 'number' ? parsed.version : DB_VERSION,
    updatedAt: Date.now(),
    sites: Array.isArray(parsed.sites) ? parsed.sites : [],
    backboneSegments: Array.isArray(parsed.backboneSegments) ? parsed.backboneSegments : [],
    jointboxes: Array.isArray(parsed.jointboxes) ? parsed.jointboxes : [],
    markers: Array.isArray(parsed.markers) ? parsed.markers : [],
    savedRoutes: Array.isArray(parsed.savedRoutes) ? parsed.savedRoutes : [],
    tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
  };
}

function parseKmlCoordinateList(raw: string): LatLng[] {
  const pts: LatLng[] = [];
  const tokens = raw.trim().split(/\s+/);
  for (const tok of tokens) {
    const parts = tok.split(',');
    if (parts.length >= 2) {
      const lng = Number(parts[0]);
      const lat = Number(parts[1]);
      if (isValidLatLng(lat, lng)) {
        pts.push({ lat, lng });
      }
    }
  }
  return pts;
}

export function parseKmlBackup(xmlText: string): FieldDatabase {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('File KML rusak atau format XML tidak valid.');
  }

  const now = Date.now();
  const sites: Site[] = [];
  const jointboxes: Jointbox[] = [];
  const markers: CustomMarker[] = [];
  const savedRoutes: SavedRoute[] = [];

  const placemarks = Array.from(doc.getElementsByTagName('Placemark'));

  for (const pm of placemarks) {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || 'Tanpa Nama';
    const desc = pm.getElementsByTagName('description')[0]?.textContent?.trim() || '';

    // Inspect parent Folder name if present
    let folderName = '';
    let parent: Node | null = pm.parentNode;
    while (parent) {
      if (parent.nodeName === 'Folder') {
        const fn = (parent as Element).getElementsByTagName('name')[0]?.textContent?.trim();
        if (fn) {
          folderName = fn.toLowerCase();
          break;
        }
      }
      parent = parent.parentNode;
    }

    const lineStringEl = pm.getElementsByTagName('LineString')[0];
    if (lineStringEl) {
      const coordsRaw = lineStringEl.getElementsByTagName('coordinates')[0]?.textContent || '';
      const pts = parseKmlCoordinateList(coordsRaw);
      if (pts.length >= 2) {
        savedRoutes.push({
          id: generateId('route'),
          name,
          points: pts,
          distanceMeters: computePathDistance(pts),
          isSnappedToRoad: true,
          notes: desc,
          createdAt: now,
        });
      }
      continue;
    }

    const pointEl = pm.getElementsByTagName('Point')[0];
    if (pointEl) {
      const coordsRaw = pointEl.getElementsByTagName('coordinates')[0]?.textContent || '';
      const pts = parseKmlCoordinateList(coordsRaw);
      if (pts.length === 0) continue;
      const { lat, lng } = pts[0];

      const lowerName = name.toLowerCase();
      if (folderName.includes('site') || folderName.includes('odp')) {
        sites.push({
          id: generateId('site'),
          name,
          area: 'Sekadau',
          notes: desc,
          lat,
          lng,
          createdAt: now,
          updatedAt: now,
        });
      } else if (
        folderName.includes('jointbox') ||
        folderName.includes('jb') ||
        lowerName.startsWith('jb-') ||
        lowerName.startsWith('jb ')
      ) {
        jointboxes.push({
          id: generateId('jb'),
          code: name.split(' - ')[0].replace(/\s*\[CC\]/i, '').trim() || name,
          locationName: name.includes(' - ') ? name.split(' - ').slice(1).join(' - ') : name,
          segment: '',
          closureType: 'Dome 48C',
          slackMeters: 0,
          landmark: '',
          notes: desc,
          lat,
          lng,
          cores: [],
          createdAt: now,
          updatedAt: now,
        });
      } else {
        let category: CustomMarker['category'] = 'Catatan';
        let cleanTitle = name;
        const catMatch = name.match(/^\[(Tiang|Slack \/ Spare Coil|Crossing|Rawan Putus|ODP|Catatan)\]\s*(.*)$/i);
        if (catMatch) {
          category = catMatch[1] as CustomMarker['category'];
          cleanTitle = catMatch[2] || name;
        }
        markers.push({
          id: generateId('mkr'),
          title: cleanTitle,
          category,
          color: '#2563EB',
          notes: desc,
          lat,
          lng,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }

  return {
    version: DB_VERSION,
    updatedAt: now,
    sites,
    backboneSegments: [],
    jointboxes,
    markers,
    savedRoutes,
    tickets: [],
  };
}

function mergeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

export function mergeDatabases(current: FieldDatabase, incoming: FieldDatabase): FieldDatabase {
  return {
    version: DB_VERSION,
    updatedAt: Date.now(),
    sites: mergeById(current.sites, incoming.sites),
    backboneSegments: mergeById(current.backboneSegments || [], incoming.backboneSegments || []),
    jointboxes: mergeById(current.jointboxes, incoming.jointboxes),
    markers: mergeById(current.markers, incoming.markers),
    savedRoutes: mergeById(current.savedRoutes, incoming.savedRoutes),
    tickets: mergeById(current.tickets, incoming.tickets),
  };
}
