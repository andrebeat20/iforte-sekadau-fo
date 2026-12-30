import React from 'react';
import { AdvancedMarker } from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Crosshair,
  MapPin,
} from 'lucide-react';
import { JointboxIcon, TowerIcon } from '../common/FieldIcons';
import type {
  CustomMarker,
  Jointbox,
  LatLng,
  OtdrResult,
  Site,
} from '../../types/field';
import { jbHasChangeCore } from '../../types/field';
import type { GpsPosition } from '../../hooks/useGeolocation';

interface SitePinProps {
  site: Site;
  isSelected: boolean;
  onSelect: (site: Site) => void;
}

const SitePin = React.memo<SitePinProps>(({ site, isSelected, onSelect }) => (
  <AdvancedMarker
    position={{ lat: site.lat, lng: site.lng }}
    zIndex={isSelected ? 60 : 20}
    onClick={() => onSelect(site)}
    title={site.name}
  >
    <div className="flex flex-col items-center cursor-pointer select-none origin-bottom">
      <div
        className={`flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-md border-2 shadow-md transition-transform origin-bottom ${
          isSelected
            ? 'bg-[#003E78] text-white border-yellow-300 scale-105'
            : 'bg-[#005BAC] text-white border-white'
        }`}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#00478A] text-sky-100 shrink-0">
          <TowerIcon className="w-3.5 h-3.5" />
        </span>
        <span className="text-[11px] font-bold whitespace-nowrap max-w-[120px] truncate">
          {site.name}
        </span>
      </div>
      <div
        className={`w-2.5 h-2.5 -mt-1.5 rotate-45 border-r-2 border-b-2 ${
          isSelected ? 'bg-[#003E78] border-yellow-300' : 'bg-[#005BAC] border-white'
        }`}
      />
    </div>
  </AdvancedMarker>
));
SitePin.displayName = 'SitePin';

interface JointboxPinProps {
  jb: Jointbox;
  isSelected: boolean;
  onSelect: (jb: Jointbox) => void;
}

const JointboxPin = React.memo<JointboxPinProps>(({ jb, isSelected, onSelect }) => {
  const hasCC = jbHasChangeCore(jb);
  return (
    <AdvancedMarker
      position={{ lat: jb.lat, lng: jb.lng }}
      zIndex={isSelected ? 65 : hasCC ? 35 : 22}
      onClick={() => onSelect(jb)}
      title={`${jb.code} - ${jb.locationName}`}
    >
      <div className="relative flex flex-col items-center cursor-pointer select-none origin-bottom">
        {hasCC && (
          <div
            className="absolute -top-2.5 -right-2 z-10 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold leading-none border border-yellow-300 shadow"
            title="Ada Change-Core di JB ini"
          >
            CC
          </div>
        )}
        <div
          className={`flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-md border-2 shadow-md transition-transform origin-bottom ${
            hasCC
              ? isSelected
                ? 'bg-amber-700 text-white border-red-600 scale-105'
                : 'bg-amber-600 text-white border-red-600'
              : isSelected
              ? 'bg-[#0F2942] text-white border-yellow-300 scale-105'
              : 'bg-[#1E3A5F] text-white border-white'
          }`}
        >
          <span
            className={`inline-flex items-center justify-center w-5 h-5 rounded shrink-0 ${
              hasCC ? 'bg-amber-900 text-white' : 'bg-[#005BAC] text-white'
            }`}
          >
            <JointboxIcon className="w-3.5 h-3.5" />
          </span>
          <span className="text-[11px] font-bold whitespace-nowrap max-w-[95px] truncate">
            {jb.code}
          </span>
        </div>
        <div
          className={`w-2.5 h-2.5 -mt-1.5 rotate-45 border-r-2 border-b-2 ${
            hasCC
              ? 'bg-amber-600 border-red-600'
              : isSelected
              ? 'bg-[#0F2942] border-yellow-300'
              : 'bg-[#1E3A5F] border-white'
          }`}
        />
      </div>
    </AdvancedMarker>
  );
});
JointboxPin.displayName = 'JointboxPin';

interface CustomPinProps {
  marker: CustomMarker;
  isSelected: boolean;
  onSelect: (marker: CustomMarker) => void;
}

const CustomPin = React.memo<CustomPinProps>(({ marker, isSelected, onSelect }) => (
  <AdvancedMarker
    position={{ lat: marker.lat, lng: marker.lng }}
    zIndex={isSelected ? 55 : 18}
    onClick={() => onSelect(marker)}
    title={`[${marker.category}] ${marker.title}`}
  >
    <div className="flex flex-col items-center cursor-pointer select-none">
      <div
        style={{ backgroundColor: marker.color }}
        className={`flex items-center gap-1 px-2 py-1 rounded-full text-white border-2 shadow-md transition-transform ${
          isSelected ? 'border-yellow-300 scale-110' : 'border-white'
        }`}
      >
        <MapPin className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[11px] font-semibold whitespace-nowrap max-w-[95px] truncate">
          {marker.title}
        </span>
      </div>
    </div>
  </AdvancedMarker>
));
CustomPin.displayName = 'CustomPin';

interface MapMarkersLayerProps {
  sites: Site[];
  jointboxes: Jointbox[];
  markers: CustomMarker[];
  selectedSiteId: string | null;
  selectedJbId: string | null;
  selectedMarkerId: string | null;
  gpsPosition: GpsPosition | null;
  measurePoints: LatLng[];
  measureSnapped: boolean;
  otdrResult: OtdrResult | null;
  onSelectSite: (site: Site) => void;
  onSelectJb: (jb: Jointbox) => void;
  onSelectMarker: (marker: CustomMarker) => void;
}

export const MapMarkersLayer: React.FC<MapMarkersLayerProps> = React.memo(
  ({
    sites,
    jointboxes,
    markers,
    selectedSiteId,
    selectedJbId,
    selectedMarkerId,
    gpsPosition,
    measurePoints,
    measureSnapped,
    otdrResult,
    onSelectSite,
    onSelectJb,
    onSelectMarker,
  }) => {
    return (
      <>
        {sites.map((site) => (
          <SitePin
            key={site.id}
            site={site}
            isSelected={site.id === selectedSiteId}
            onSelect={onSelectSite}
          />
        ))}

        {jointboxes.map((jb) => (
          <JointboxPin
            key={jb.id}
            jb={jb}
            isSelected={jb.id === selectedJbId}
            onSelect={onSelectJb}
          />
        ))}

        {markers.map((m) => (
          <CustomPin
            key={m.id}
            marker={m}
            isSelected={m.id === selectedMarkerId}
            onSelect={onSelectMarker}
          />
        ))}

        {/* Measure vertices (only show endpoints when snapped to road so map stays super lightweight) */}
        {measurePoints.length > 0 &&
          (measureSnapped
            ? [measurePoints[0], measurePoints[measurePoints.length - 1]]
            : measurePoints
          ).map((pt, idx) => (
            <AdvancedMarker
              key={`measure_${idx}_${pt.lat.toFixed(5)}_${pt.lng.toFixed(5)}`}
              position={pt}
              zIndex={45}
            >
              <div className="w-6 h-6 rounded-full bg-orange-600 text-white border-2 border-white shadow font-mono-num text-[11px] font-bold flex items-center justify-center">
                {measureSnapped ? (idx === 0 ? 'A' : 'B') : idx + 1}
              </div>
            </AdvancedMarker>
          ))}

        {/* User GPS Live Dot */}
        {gpsPosition && (
          <AdvancedMarker
            position={{ lat: gpsPosition.lat, lng: gpsPosition.lng }}
            zIndex={50}
            title="Lokasi GPS Anda"
          >
            <div className="relative flex items-center justify-center">
              <span className="w-8 h-8 rounded-full bg-sky-500/30 border border-sky-500/50 absolute" />
              <span className="w-4 h-4 rounded-full bg-sky-600 border-2 border-white shadow-md relative" />
            </div>
          </AdvancedMarker>
        )}

        {/* Active OTDR Fault Marker */}
        {otdrResult && (
          <AdvancedMarker
            position={otdrResult.faultPoint}
            zIndex={80}
            title="Titik Putus OTDR"
          >
            <div className="flex flex-col items-center select-none">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-600 text-white border-2 border-white shadow-lg">
                <AlertTriangle className="w-4 h-4 text-yellow-300 shrink-0" />
                <span className="text-xs font-extrabold tracking-wide whitespace-nowrap">
                  TITIK PUTUS OTDR
                </span>
              </div>
              <div className="w-3 h-3 -mt-1.5 rotate-45 bg-red-600 border-r-2 border-b-2 border-white" />
              <div className="mt-0.5 w-6 h-6 rounded-full bg-red-600/20 border-2 border-red-600 flex items-center justify-center">
                <Crosshair className="w-3.5 h-3.5 text-red-700" />
              </div>
            </div>
          </AdvancedMarker>
        )}
      </>
    );
  }
);

MapMarkersLayer.displayName = 'MapMarkersLayer';
