import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {
  CustomMarker,
  Jointbox,
  LatLng,
  MapTypeMode,
  OtdrResult,
  SavedRoute,
  Site,
} from '../../types/field';
import {
  DEFAULT_CORRIDOR_CENTER,
  DEFAULT_CORRIDOR_ZOOM,
  getLinkedChangeCoreSpans,
  jbHasChangeCore,
} from '../../types/field';
import type { GpsPosition } from '../../hooks/useGeolocation';
import type { MapCameraCommand } from './FieldMap';
import { computeRoadRoute } from '../../services/routesService';
import {
  FAULT_PIN_SVG,
  JOINTBOX_PIN_SVG,
  MARKER_PIN_SVG,
  TOWER_PIN_SVG,
} from '../common/FieldIcons';

interface FreeFieldMapProps {
  sites: Site[];
  jointboxes: Jointbox[];
  markers: CustomMarker[];
  savedRoutes: SavedRoute[];
  showSavedRoutes: boolean;
  selectedSiteId: string | null;
  selectedJbId: string | null;
  selectedMarkerId: string | null;
  onSelectSite: (site: Site) => void;
  onSelectJb: (jb: Jointbox) => void;
  onSelectMarker: (marker: CustomMarker) => void;
  mapType: MapTypeMode;
  cameraCommand: MapCameraCommand;
  gpsPosition: GpsPosition | null;
  onMapTap: (latLng: LatLng) => void;
  measurePoints: LatLng[];
  measureSnapped: boolean;
  otdrResult: OtdrResult | null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createSiteIcon(site: Site, isSelected: boolean): L.DivIcon {
  const bg = isSelected ? '#003E78' : '#005BAC';
  const badgeBg = isSelected ? '#0077D9' : '#00478A';
  const border = isSelected ? '#FACC15' : '#FFFFFF';
  const ring = isSelected
    ? 'box-shadow:0 0 0 2.5px #FACC15,0 3px 8px rgba(0,58,112,.45);'
    : 'box-shadow:0 2px 6px rgba(0,58,112,.4);';
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div style="position:relative;width:0;height:0;overflow:visible;font-family:'Plus Jakarta Sans',Arial,sans-serif;">
      <div style="position:absolute;left:0;bottom:8px;transform:translateX(-50%);width:max-content;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="display:flex;align-items:center;gap:5px;padding:3px 8px 3px 5px;border-radius:6px;background:${bg};color:#fff;border:2px solid ${border};${ring}font-size:11px;font-weight:700;white-space:nowrap;max-width:165px;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:4px;background:${badgeBg};color:#E0F2FE;flex-shrink:0;">${TOWER_PIN_SVG}</span>
          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(site.name)}</span>
        </div>
        <div style="width:8px;height:8px;margin-top:-5px;transform:rotate(45deg);background:${bg};border-right:2px solid ${border};border-bottom:2px solid ${border};"></div>
      </div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:11px;height:11px;border-radius:999px;background:#005BAC;border:2px solid ${border};box-shadow:0 1px 4px rgba(0,0,0,.6);cursor:pointer;"></div>
    </div>`,
  });
}

function createJbIcon(jb: Jointbox, isSelected: boolean): L.DivIcon {
  const hasCC = jbHasChangeCore(jb);
  const bg = hasCC ? (isSelected ? '#B45309' : '#D97706') : isSelected ? '#0F2942' : '#1E3A5F';
  const iconBg = hasCC ? '#92400E' : '#005BAC';
  const border = hasCC ? '#DC2626' : isSelected ? '#FACC15' : '#FFFFFF';
  const ccBadge = hasCC
    ? `<span style="position:absolute;top:-9px;right:-8px;padding:1px 5px;border-radius:4px;background:#DC2626;color:#fff;font-size:9px;font-weight:700;border:1.5px solid #FACC15;line-height:1.1;box-shadow:0 1px 3px rgba(0,0,0,.4);">CC</span>`
    : '';
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div style="position:relative;width:0;height:0;overflow:visible;font-family:'Plus Jakarta Sans',Arial,sans-serif;">
      <div style="position:absolute;left:0;bottom:8px;transform:translateX(-50%);width:max-content;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="position:relative;">
          ${ccBadge}
          <div style="display:flex;align-items:center;gap:5px;padding:3px 8px 3px 5px;border-radius:6px;background:${bg};color:#fff;border:2px solid ${border};box-shadow:0 2px 6px rgba(15,23,42,.4);font-size:11px;font-weight:700;white-space:nowrap;max-width:135px;">
            <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:4px;background:${iconBg};color:#FFFFFF;flex-shrink:0;">${JOINTBOX_PIN_SVG}</span>
            <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(jb.code)}</span>
          </div>
        </div>
        <div style="width:8px;height:8px;margin-top:-5px;transform:rotate(45deg);background:${bg};border-right:2px solid ${border};border-bottom:2px solid ${border};"></div>
      </div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:10px;height:10px;border-radius:2px;background:${bg};border:2px solid ${border};box-shadow:0 1px 3px rgba(0,0,0,.6);cursor:pointer;"></div>
    </div>`,
  });
}

function createMarkerIcon(m: CustomMarker, isSelected: boolean): L.DivIcon {
  const border = isSelected ? '#FACC15' : '#FFFFFF';
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div style="position:relative;width:0;height:0;overflow:visible;font-family:'Plus Jakarta Sans',Arial,sans-serif;">
      <div style="position:absolute;left:0;bottom:7px;transform:translateX(-50%);width:max-content;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
        <div style="display:flex;align-items:center;gap:4px;padding:3px 8px 3px 6px;border-radius:6px;background:${m.color};color:#fff;border:1.5px solid ${border};box-shadow:0 2px 5px rgba(0,0,0,.35);font-size:11px;font-weight:700;white-space:nowrap;max-width:140px;">
          ${MARKER_PIN_SVG}
          <span style="overflow:hidden;text-overflow:ellipsis;">${escapeHtml(m.title)}</span>
        </div>
        <div style="width:6px;height:6px;margin-top:-4px;transform:rotate(45deg);background:${m.color};border-right:1.5px solid ${border};border-bottom:1.5px solid ${border};"></div>
      </div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:9px;height:9px;border-radius:999px;background:${m.color};border:2px solid ${border};box-shadow:0 1px 3px rgba(0,0,0,.55);cursor:pointer;"></div>
    </div>`,
  });
}

function createMeasureDotIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:999px;background:#EA580C;color:#fff;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);font-family:'Plus Jakarta Sans',Arial,sans-serif;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">${escapeHtml(
      label
    )}</div>`,
  });
}

function createGpsIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;width:28px;height:28px;border-radius:999px;background:rgba(0,119,217,0.28);border:1px solid rgba(0,119,217,0.65);"></span>
      <span style="position:relative;width:13px;height:13px;border-radius:999px;background:#0077D9;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);"></span>
    </div>`,
  });
}

function createOtdrFaultIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div style="position:relative;width:0;height:0;overflow:visible;font-family:'Plus Jakarta Sans',Arial,sans-serif;">
      <div style="position:absolute;left:0;bottom:10px;transform:translateX(-50%);width:max-content;display:flex;flex-direction:column;align-items:center;">
        <div style="display:flex;align-items:center;gap:5px;padding:4px 9px;border-radius:6px;background:#B91C1C;color:#fff;border:2px solid #fff;box-shadow:0 3px 8px rgba(185,28,28,.45);font-size:11px;font-weight:700;white-space:nowrap;">
          ${FAULT_PIN_SVG}
          <span>TITIK PUTUS OTDR</span>
        </div>
        <div style="width:8px;height:8px;margin-top:-5px;transform:rotate(45deg);background:#B91C1C;border-right:2px solid #fff;border-bottom:2px solid #fff;"></div>
      </div>
      <div style="position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:14px;height:14px;border-radius:999px;background:#DC2626;border:2.5px solid #fff;box-shadow:0 0 0 3px rgba(220,38,38,0.4);"></div>
    </div>`,
  });
}

const FreeFieldMap: React.FC<FreeFieldMapProps> = React.memo(
  ({
    sites,
    jointboxes,
    markers,
    savedRoutes,
    showSavedRoutes,
    selectedSiteId,
    selectedJbId,
    selectedMarkerId,
    onSelectSite,
    onSelectJb,
    onSelectMarker,
    mapType,
    cameraCommand,
    gpsPosition,
    onMapTap,
    measurePoints,
    measureSnapped,
    otdrResult,
  }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);

    const tileLayersRef = useRef<L.TileLayer[]>([]);
    const sitesLayerRef = useRef<L.LayerGroup | null>(null);
    const jbsLayerRef = useRef<L.LayerGroup | null>(null);
    const markersLayerRef = useRef<L.LayerGroup | null>(null);
    const routesLayerRef = useRef<L.LayerGroup | null>(null);
    const ccSpansLayerRef = useRef<L.LayerGroup | null>(null);
    const measureLayerRef = useRef<L.LayerGroup | null>(null);
    const gpsLayerRef = useRef<L.LayerGroup | null>(null);
    const otdrLayerRef = useRef<L.LayerGroup | null>(null);

    const onMapTapRef = useRef(onMapTap);
    onMapTapRef.current = onMapTap;

    // 1. Initialize Leaflet Map once (60fps GPU-friendly canvas renderer)
    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: [DEFAULT_CORRIDOR_CENTER.lat, DEFAULT_CORRIDOR_CENTER.lng],
        zoom: DEFAULT_CORRIDOR_ZOOM,
        zoomControl: false,
        preferCanvas: true,
        attributionControl: true,
      });

      map.attributionControl.setPrefix('');

      routesLayerRef.current = L.layerGroup().addTo(map);
      ccSpansLayerRef.current = L.layerGroup().addTo(map);
      measureLayerRef.current = L.layerGroup().addTo(map);
      otdrLayerRef.current = L.layerGroup().addTo(map);
      markersLayerRef.current = L.layerGroup().addTo(map);
      sitesLayerRef.current = L.layerGroup().addTo(map);
      jbsLayerRef.current = L.layerGroup().addTo(map);
      gpsLayerRef.current = L.layerGroup().addTo(map);

      map.on('click', (ev: L.LeafletMouseEvent) => {
        onMapTapRef.current({ lat: ev.latlng.lat, lng: ev.latlng.lng });
      });

      mapRef.current = map;

      return () => {
        map.remove();
        mapRef.current = null;
      };
    }, []);

    // 2. Switch Tile Layers (Peta OSM | Satelit Esri + Labels | Kontur OpenTopoMap)
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;

      tileLayersRef.current.forEach((layer) => map.removeLayer(layer));
      tileLayersRef.current = [];

      if (mapType === 'hybrid') {
        const sat = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          {
            maxNativeZoom: 17,
            maxZoom: 20,
            attribution: 'Esri Imagery',
          }
        ).addTo(map);
        const labels = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          {
            maxNativeZoom: 17,
            maxZoom: 20,
            opacity: 0.9,
          }
        ).addTo(map);
        tileLayersRef.current = [sat, labels];
      } else if (mapType === 'terrain') {
        const topo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
          maxNativeZoom: 17,
          maxZoom: 20,
          attribution: 'OpenTopoMap',
        }).addTo(map);
        tileLayersRef.current = [topo];
      } else {
        const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxNativeZoom: 19,
          maxZoom: 20,
          attribution: '© OpenStreetMap',
        }).addTo(map);
        tileLayersRef.current = [osm];
      }
    }, [mapType]);

    // 3. Camera Commands (Imperative pan/zoom/fitBounds)
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !cameraCommand) return;

      if (cameraCommand.type === 'focus') {
        map.setView([cameraCommand.lat, cameraCommand.lng], cameraCommand.zoom ?? 16, {
          animate: true,
        });
      } else if (cameraCommand.type === 'fitBounds' && cameraCommand.points.length > 0) {
        const bounds = L.latLngBounds(
          cameraCommand.points.map((p) => [p.lat, p.lng] as [number, number])
        );
        map.fitBounds(bounds, { padding: [56, 56] });
      }
    }, [cameraCommand]);

    // 4. Sites Pins
    useEffect(() => {
      const group = sitesLayerRef.current;
      if (!group) return;
      group.clearLayers();
      for (const site of sites) {
        const m = L.marker([site.lat, site.lng], {
          icon: createSiteIcon(site, site.id === selectedSiteId),
          zIndexOffset: site.id === selectedSiteId ? 600 : 200,
        });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectSite(site);
        });
        m.addTo(group);
      }
    }, [sites, selectedSiteId, onSelectSite]);

    // 5. Jointboxes Pins (with CC badge)
    useEffect(() => {
      const group = jbsLayerRef.current;
      if (!group) return;
      group.clearLayers();
      for (const jb of jointboxes) {
        const hasCC = jbHasChangeCore(jb);
        const m = L.marker([jb.lat, jb.lng], {
          icon: createJbIcon(jb, jb.id === selectedJbId),
          zIndexOffset: jb.id === selectedJbId ? 650 : hasCC ? 350 : 220,
        });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectJb(jb);
        });
        m.addTo(group);
      }
    }, [jointboxes, selectedJbId, onSelectJb]);

    // 5b. Linked Change-Core Spans following real road curves (cached via computeRoadRoute)
    useEffect(() => {
      const spanGroup = ccSpansLayerRef.current;
      if (!spanGroup) return;

      let cancelled = false;
      spanGroup.clearLayers();

      const spans = getLinkedChangeCoreSpans(jointboxes);
      if (spans.length === 0) return;

      void Promise.all(
        spans.map(async (span) => {
          let path: LatLng[];
          try {
            const routed = await computeRoadRoute(
              { lat: span.awalJb.lat, lng: span.awalJb.lng },
              { lat: span.akhirJb.lat, lng: span.akhirJb.lng }
            );
            path = routed.path;
          } catch {
            // Fallback ke garis lurus hanya jika offline / routing gagal
            path = [
              { lat: span.awalJb.lat, lng: span.awalJb.lng },
              { lat: span.akhirJb.lat, lng: span.akhirJb.lng },
            ];
          }

          if (cancelled) return;

          // Garis dasar oranye + garis putus-putus merah agar segmen Change-Core jelas di sepanjang jalan
          const latLngs = path.map((p) => [p.lat, p.lng] as [number, number]);
          L.polyline(latLngs, {
            color: '#F59E0B',
            weight: 6,
            opacity: 0.55,
            interactive: false,
          }).addTo(spanGroup);

          L.polyline(latLngs, {
            color: '#DC2626',
            weight: 3.5,
            opacity: 0.95,
            dashArray: '10 7',
            interactive: false,
          }).addTo(spanGroup);
        })
      );

      return () => {
        cancelled = true;
      };
    }, [jointboxes]);

    // 6. Custom Markers Pins
    useEffect(() => {
      const group = markersLayerRef.current;
      if (!group) return;
      group.clearLayers();
      for (const item of markers) {
        const m = L.marker([item.lat, item.lng], {
          icon: createMarkerIcon(item, item.id === selectedMarkerId),
          zIndexOffset: item.id === selectedMarkerId ? 550 : 180,
        });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          onSelectMarker(item);
        });
        m.addTo(group);
      }
    }, [markers, selectedMarkerId, onSelectMarker]);

    // 7. Saved Routes Polylines
    useEffect(() => {
      const group = routesLayerRef.current;
      if (!group) return;
      group.clearLayers();
      if (!showSavedRoutes) return;
      for (const r of savedRoutes) {
        if (r.points.length < 2) continue;
        L.polyline(
          r.points.map((p) => [p.lat, p.lng] as [number, number]),
          {
            color: '#4F46E5',
            weight: 4,
            opacity: 0.75,
            interactive: false,
          }
        ).addTo(group);
      }
    }, [savedRoutes, showSavedRoutes]);

    // 8. Measure Path & Vertices
    useEffect(() => {
      const group = measureLayerRef.current;
      if (!group) return;
      group.clearLayers();
      if (measurePoints.length === 0) return;

      if (measurePoints.length >= 2) {
        L.polyline(
          measurePoints.map((p) => [p.lat, p.lng] as [number, number]),
          {
            color: measureSnapped ? '#2563EB' : '#EA580C',
            weight: measureSnapped ? 5 : 4,
            opacity: 0.92,
            dashArray: measureSnapped ? undefined : '10 8',
            interactive: false,
          }
        ).addTo(group);
      }

      const displayPts = measureSnapped
        ? [
            { pt: measurePoints[0], label: 'A' },
            { pt: measurePoints[measurePoints.length - 1], label: 'B' },
          ]
        : measurePoints.map((pt, idx) => ({ pt, label: String(idx + 1) }));

      for (const { pt, label } of displayPts) {
        L.marker([pt.lat, pt.lng], {
          icon: createMeasureDotIcon(label),
          interactive: false,
          zIndexOffset: 450,
        }).addTo(group);
      }
    }, [measurePoints, measureSnapped]);

    // 9. User GPS Live Dot
    useEffect(() => {
      const group = gpsLayerRef.current;
      if (!group) return;
      group.clearLayers();
      if (!gpsPosition) return;
      L.marker([gpsPosition.lat, gpsPosition.lng], {
        icon: createGpsIcon(),
        interactive: false,
        zIndexOffset: 500,
      }).addTo(group);
    }, [gpsPosition]);

    // 10. OTDR Split Road Path (Green Solid + Red Dashed + Tolerance Circle + Fault Marker)
    useEffect(() => {
      const group = otdrLayerRef.current;
      if (!group) return;
      group.clearLayers();
      if (!otdrResult) return;

      if (otdrResult.greenPath.length >= 2) {
        L.polyline(
          otdrResult.greenPath.map((p) => [p.lat, p.lng] as [number, number]),
          {
            color: '#16A34A',
            weight: 6,
            opacity: 0.95,
            interactive: false,
          }
        ).addTo(group);
      }

      if (otdrResult.redPath.length >= 2) {
        L.polyline(
          otdrResult.redPath.map((p) => [p.lat, p.lng] as [number, number]),
          {
            color: '#DC2626',
            weight: 5,
            opacity: 0.95,
            dashArray: '10 10',
            interactive: false,
          }
        ).addTo(group);
      }

      L.circle([otdrResult.faultPoint.lat, otdrResult.faultPoint.lng], {
        radius: Math.max(10, otdrResult.toleranceMeters),
        color: '#DC2626',
        weight: 2,
        fillColor: '#DC2626',
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(group);

      L.marker([otdrResult.faultPoint.lat, otdrResult.faultPoint.lng], {
        icon: createOtdrFaultIcon(),
        interactive: false,
        zIndexOffset: 800,
      }).addTo(group);
    }, [otdrResult]);

    return <div ref={containerRef} className="w-full h-full relative z-0 isolate" />;
  }
);

FreeFieldMap.displayName = 'FreeFieldMap';
export default FreeFieldMap;
