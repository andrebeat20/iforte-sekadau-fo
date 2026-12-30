import type { BackboneSegment, NocTicketMeta, Site } from '../types/field';

export interface ParsedNocTicketResult {
  ok: boolean;
  meta: NocTicketMeta;
  summaryLine: string;
  error?: string;
}

export interface MatchedSpanTargets {
  siteA: Site | null;
  siteB: Site | null;
  backboneSegment: BackboneSegment | null;
}

function cleanVal(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned === '-' || cleaned.toUpperCase() === 'N/A') return undefined;
  return cleaned;
}

function humanizeSiteToken(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpanPair(raw: string): [string, string] | null {
  const s = raw.trim();
  if (!s) return null;

  // Prioritas pemisah eksplisit: <>, <->, ->, ↔, " - "
  const explicitDelims = [/\s*<->\s*/, /\s*<>\s*/, /\s*->\s*/, /\s*↔\s*/, /\s+-\s+/];
  for (const re of explicitDelims) {
    const parts = s.split(re).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return [parts[0], parts.slice(1).join(' - ')];
    }
  }

  // Pemisah tanda hubung tunggal seperti TAPANG_HILIR_PL-LENGKENAT_EP atau 16SKU038-16STA003
  const dashParts = s.split('-').map((p) => p.trim()).filter(Boolean);
  if (dashParts.length === 2) {
    return [dashParts[0], dashParts[1]];
  }
  if (dashParts.length > 2) {
    const mid = Math.ceil(dashParts.length / 2);
    return [dashParts.slice(0, mid).join('-'), dashParts.slice(mid).join('-')];
  }

  return null;
}

/**
 * Mem-parsing pesan tiket grup WA NOC (Indosat / iForte FLP) secara otomatis
 * untuk mengekstrak Site A - Site B yang putus, Span/CID, Segment ID, Span Length, TR/TT, dll.
 */
export function parseNocWhatsAppTicket(rawText: string): ParsedNocTicketResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      meta: {},
      summaryLine: '',
      error: 'Tempel teks tiket dari grup WA NOC terlebih dahulu.',
    };
  }

  const kv = new Map<string, string>();
  const lines = trimmed.split(/\r?\n/);

  for (const line of lines) {
    const cleanLine = line.trim();
    if (!cleanLine || cleanLine.startsWith('---')) continue;

    // Tangkap pola "Key : Value" (termasuk tab di antara Key dan :)
    const match = cleanLine.match(/^([A-Za-z0-9/&.\s_-]{2,35}?)\s*:\s*(.*)$/);
    if (!match) continue;

    const key = match[1].toLowerCase().replace(/\s+/g, ' ').trim();
    const val = match[2].replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!kv.has(key) || !kv.get(key)) {
      kv.set(key, val);
    }
  }

  const getField = (...keys: string[]): string | undefined => {
    for (const k of keys) {
      const found = kv.get(k);
      if (found !== undefined && found !== '') return found;
    }
    return undefined;
  };

  const trIndosat = cleanVal(getField('tr indosat', 'tr', 'inc', 'no tr', 'ticket', 'no tiket'));
  const trDescription = cleanVal(getField('tr description', 'description', 'deskripsi'));
  const ttFlpRaw = cleanVal(getField('tt flp', 'tt', 'wo', 'no tt'));
  const ttFlp = ttFlpRaw ? ttFlpRaw.replace(/\s*\/\s*/g, ' / ') : undefined;
  const area = cleanVal(getField('area', 'wilayah', 'region'));
  const spanProblemRaw = cleanVal(
    getField('span problem', 'span', 'link problem', 'segment problem', 'ruas')
  );
  const ringAreaId = cleanVal(getField('ring/area id', 'ring id', 'ring/area', 'ring'));
  const spanCid = cleanVal(getField('span/cid', 'cid', 'span cid'));
  const segmentId = cleanVal(getField('segment id', 'segmen id', 'id segmen'));
  const spanLengthRaw = cleanVal(getField('span length', 'panjang span', 'length'));
  const issueCategory = cleanVal(getField('issue category', 'category', 'kategori'));
  const downTime = cleanVal(getField('down time', 'downtime', 'waktu down'));
  const clearTime = cleanVal(getField('clear time', 'cleartime', 'waktu clear', 'up time'));
  const duration = cleanVal(getField('duration', 'durasi'));
  const rootCause = cleanVal(getField('root cause', 'penyebab'));
  const problemLocation = cleanVal(getField('problem location', 'lokasi gangguan', 'location'));
  const action = cleanVal(getField('action', 'tindakan', 'perbaikan'));
  const impactService = cleanVal(getField('impact service', 'impact'));
  const nocStatus = cleanVal(getField('status'));
  const vendor = cleanVal(getField('vendor'));
  const picHp = cleanVal(getField('pic&hp', 'pic & hp', 'pic', 'teknisi'));
  const note = cleanVal(getField('note', 'catatan'));

  // Parse Span Length (angka meter, mis. 16262 atau "16.262 m" / "16,2 km")
  let spanLengthMeters: number | undefined;
  if (spanLengthRaw) {
    const isKm = /km/i.test(spanLengthRaw);
    const numStr = spanLengthRaw.replace(/[^\d.,]/g, '');
    if (numStr) {
      const normalized = isKm ? numStr.replace(',', '.') : numStr.replace(/[.,](?=\d{3}\b)/g, '');
      const parsedNum = Number(normalized.replace(',', '.'));
      if (Number.isFinite(parsedNum) && parsedNum > 0) {
        spanLengthMeters = Math.round(isKm ? parsedNum * 1000 : parsedNum);
      }
    }
  }

  // Extract Priority & Severity & Kode Site dari TR Description
  // Contoh: [FLP_3rd_IFORTE] - [P0][Istimewa] Link is Down - Trouble Ticket Open - Major - 20SKU0041(16SKU038)<>20STA0012(16STA003)
  let priority: string | undefined;
  let severity: string | undefined;
  let siteACode: string | undefined;
  let siteBCode: string | undefined;
  let siteACid: string | undefined;
  let siteBCid: string | undefined;

  if (trDescription) {
    const prioMatch = trDescription.match(/(\[P\d\](?:\[[^\]]+\])?)/i);
    if (prioMatch) priority = prioMatch[1];

    const sevMatch = trDescription.match(/\b(Critical|Major|Minor|Emergency)\b/i);
    if (sevMatch) severity = sevMatch[1];

    const codePairMatch = trDescription.match(
      /([A-Z0-9_-]{4,})\(([A-Z0-9_-]{4,})\)\s*(?:<>|<->|->|-)\s*([A-Z0-9_-]{4,})\(([A-Z0-9_-]{4,})\)/i
    );
    if (codePairMatch) {
      siteACode = codePairMatch[1];
      siteACid = codePairMatch[2];
      siteBCode = codePairMatch[3];
      siteBCid = codePairMatch[4];
    }
  }

  // Fallback CID dari Span/CID (mis. 16SKU038-16STA003)
  if ((!siteACid || !siteBCid) && spanCid) {
    const cidPair = splitSpanPair(spanCid);
    if (cidPair) {
      siteACid = siteACid || cidPair[0];
      siteBCid = siteBCid || cidPair[1];
    }
  }

  // Extract Site A dan Site B dari Span Problem (mis. TAPANG_HILIR_PL-LENGKENAT_EP)
  let siteAName: string | undefined;
  let siteBName: string | undefined;
  if (spanProblemRaw) {
    const pair = splitSpanPair(spanProblemRaw);
    if (pair) {
      siteAName = humanizeSiteToken(pair[0]);
      siteBName = humanizeSiteToken(pair[1]);
    } else {
      siteAName = humanizeSiteToken(spanProblemRaw);
    }
  } else if (siteACode && siteBCode) {
    siteAName = siteACode;
    siteBName = siteBCode;
  }

  const hasRecognizedInfo = Boolean(
    siteAName || siteBName || trIndosat || ttFlp || segmentId || spanCid
  );

  if (!hasRecognizedInfo) {
    return {
      ok: false,
      meta: { rawText: trimmed },
      summaryLine: '',
      error:
        'Format tiket NOC belum terbaca. Pastikan menyalin baris seperti "Span Problem : ..." atau "TR INDOSAT : ...".',
    };
  }

  const meta: NocTicketMeta = {
    trIndosat,
    ttFlp,
    trDescription,
    priority,
    severity,
    area,
    spanProblemRaw,
    siteAName,
    siteBName,
    siteACode,
    siteBCode,
    siteACid,
    siteBCid,
    ringAreaId,
    spanCid,
    segmentId,
    spanLengthMeters,
    issueCategory,
    downTime,
    clearTime,
    duration,
    rootCause,
    problemLocation,
    action,
    impactService,
    nocStatus,
    vendor,
    picHp,
    note,
    rawText: trimmed,
  };

  const summaryLine =
    siteAName && siteBName
      ? `${siteAName} — ${siteBName}`
      : siteAName || spanProblemRaw || trIndosat || 'Tiket Gangguan NOC';

  return {
    ok: true,
    meta,
    summaryLine,
  };
}

function normalizeMatchText(str: string): string {
  return str
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripSiteSuffixes(norm: string): string {
  return norm.replace(/\b(pl|ep|odp|odf|site|st|po|pop|fo|tower)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

function scoreSiteMatch(site: Site, targetName?: string, targetCode?: string, targetCid?: string): number {
  const sName = normalizeMatchText(site.name);
  const sCore = stripSiteSuffixes(sName);
  const sId = normalizeMatchText(site.siteId || '');
  const sNotes = normalizeMatchText(site.notes || '');

  let score = 0;

  // 1. Cocok exact Site ID / CID
  const codes = [targetCode, targetCid].filter(Boolean).map((c) => normalizeMatchText(c!));
  for (const code of codes) {
    if (!code) continue;
    if (sId && (sId === code || sId.includes(code) || code.includes(sId))) score += 100;
    if (sName.includes(code) || sNotes.includes(code)) score += 70;
  }

  // 2. Cocok nama site (mis. "TAPANG HILIR PL" cocok dengan "Tapang Hilir" atau "Site Tapang Hilir PL")
  if (targetName) {
    const tName = normalizeMatchText(targetName);
    const tCore = stripSiteSuffixes(tName);
    if (tName && sName === tName) score += 95;
    else if (tCore && sCore && sCore === tCore) score += 85;
    else if (tCore && sName.includes(tCore)) score += 65;
    else if (sCore && tName.includes(sCore) && sCore.length >= 4) score += 55;
    else if (tCore) {
      const tokens = tCore.split(' ').filter((w) => w.length >= 3);
      const matched = tokens.filter((w) => sName.includes(w));
      if (tokens.length > 0 && matched.length === tokens.length) score += 50;
      else if (matched.length > 0) score += matched.length * 18;
    }
  }

  return score;
}

/**
 * Mencocokkan Site A & Site B hasil bacaan tiket NOC dengan data Site / Segmen Backbone yang sudah tersimpan.
 */
export function matchNocSpanToLocalData(
  meta: NocTicketMeta,
  sites: Site[],
  backboneSegments: BackboneSegment[]
): MatchedSpanTargets {
  let bestA: { site: Site; score: number } | null = null;
  let bestB: { site: Site; score: number } | null = null;

  for (const site of sites) {
    const scA = scoreSiteMatch(site, meta.siteAName, meta.siteACode, meta.siteACid);
    if (scA >= 35 && (!bestA || scA > bestA.score)) {
      bestA = { site, score: scA };
    }
    const scB = scoreSiteMatch(site, meta.siteBName, meta.siteBCode, meta.siteBCid);
    if (scB >= 35 && (!bestB || scB > bestB.score)) {
      bestB = { site, score: scB };
    }
  }

  // Hindari Site A dan Site B menunjuk ke site yang sama
  if (bestA && bestB && bestA.site.id === bestB.site.id) {
    if (bestA.score >= bestB.score) bestB = null;
    else bestA = null;
  }

  // Cek kecocokan terhadap Segmen Backbone manual juga
  let matchedSeg: BackboneSegment | null = null;
  if (meta.siteAName && meta.siteBName) {
    const aCore = stripSiteSuffixes(normalizeMatchText(meta.siteAName));
    const bCore = stripSiteSuffixes(normalizeMatchText(meta.siteBName));
    if (aCore && bCore) {
      matchedSeg =
        backboneSegments.find((seg) => {
          const hay = normalizeMatchText(`${seg.name} ${seg.originName} ${seg.destinationName}`);
          return hay.includes(aCore) && hay.includes(bCore);
        }) || null;
    }
  }

  return {
    siteA: bestA?.site || null,
    siteB: bestB?.site || null,
    backboneSegment: matchedSeg,
  };
}
