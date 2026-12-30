import React, { Suspense, useEffect } from 'react';
import { APIProvider, Map as GoogleMap, useMap } from '@vis.gl/react-google-maps';
import type { MapMouseEvent } from '@vis.gl/react-google-maps';
import { Loader2 } from 'lucide-react';
import type {
  CustomMarker,
  Jointbox,
  LatLng,
  MapLayerFilter,
  MapPickTarget,
  MapTypeMode,
  OtdrResult,
  SavedRoute,
  Site,
} from '../../types/field';
import { DEFAULT_CORRIDOR_CENTER, DEFAULT_CORRIDOR_ZOOM } from '../../types/field';
import type { GpsPosition } from '../../hooks/useGeolocation';
import { MapMarkersLayer } from './MapMarkersLayer';
import { MapPolylinesLayer } from './MapPolylinesLayer';
import { MapControlsOverlay } from './MapControlsOverlay';

const FreeFieldMap = React.lazy(() => import('./FreeFieldMap'));

export type MapCameraCommand =
  | { type: 'focus'; lat: number; lng: number; zoom?: number; seq: number }
  | { type: 'fitBounds'; points: LatLng[]; seq: number }
  | null;

interface CameraControllerProps {
  command: MapCameraCommand;
  mapType: MapTypeMode;
}

const CameraController: React.FC<CameraControllerProps> = React.memo(({ command, mapType }) => {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);

  useEffect(() => {
    if (!map || !command) return;
    if (command.type === 'focus') {
      map.panTo({ lat: command.lat, lng: command.lng });
      if (typeof command.zoom === 'number') {
        map.setZoom(command.zoom);
      }
    } else if (command.type === 'fitBounds' && command.points.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      for (const p of command.points) {
        bounds.extend(p);
      }
      map.fitBounds(bounds, { top: 72, right: 56, bottom: 72, left: 56 });
    }
  }, [map, command]);

  return null;
});
CameraController.displayName = 'CameraController';

export interface FieldMapProps {
  sites: Site[];
  jointboxes: Jointbox[];
  markers: CustomMarker[];
  savedRoutes: SavedRoute[];
  showSavedRoutes: boolean;
  onToggleSavedRoutes: () => void;
  selectedSiteId: string | null;
  selectedJbId: string | null;
  selectedMarkerId: string | null;
  onSelectSite: (site: Site) => void;
  onSelectJb: (jb: Jointbox) => void;
  onSelectMarker: (marker: CustomMarker) => void;
  mapType: MapTypeMode;
  onChangeMapType: (mode: MapTypeMode) => void;
  mapFilter: MapLayerFilter;
  onChangeMapFilter: (filter: MapLayerFilter) => void;
  cameraCommand: MapCameraCommand;
  gpsPosition: GpsPosition | null;
  gpsLoading: boolean;
  onLocateGps: () => void;
  pickTarget: MapPickTarget | null;
  onCancelPick: () => void;
  onMapTap: (latLng: LatLng) => void;
  measureMode: boolean;
  onToggleMeasureMode: () => void;
  measurePoints: LatLng[];
  measureDistanceMeters: number;
  measureSnapped: boolean;
  measureBusy: boolean;
  onMeasureUndo: () => void;
  onMeasureClear: () => void;
  onMeasureSnapToRoad: () => void;
  onMeasureSaveRoute: () => void;
  otdrResult: OtdrResult | null;
  isDesktop: boolean;
  mobileSheetOpen: boolean;
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const GOOGLE_MAPS_MAP_ID = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID';

export const FieldMap: React.FC<FieldMapProps> = React.memo((props) => {
  const {
    sites,
    jointboxes,
    markers,
    savedRoutes,
    showSavedRoutes,
    onToggleSavedRoutes,
    selectedSiteId,
    selectedJbId,
    selectedMarkerId,
    onSelectSite,
    onSelectJb,
    onSelectMarker,
    mapType,
    onChangeMapType,
    mapFilter,
    onChangeMapFilter,
    cameraCommand,
    gpsPosition,
    gpsLoading,
    onLocateGps,
    pickTarget,
    onCancelPick,
    onMapTap,
    measureMode,
    onToggleMeasureMode,
    measurePoints,
    measureDistanceMeters,
    measureSnapped,
    measureBusy,
    onMeasureUndo,
    onMeasureClear,
    onMeasureSnapToRoad,
    onMeasureSaveRoute,
    otdrResult,
    isDesktop,
    mobileSheetOpen,
  } = props;

  const handleMapClick = (ev: MapMouseEvent) => {
    const latLng = ev.detail.latLng;
    if (!latLng) return;
    onMapTap({ lat: latLng.lat, lng: latLng.lng });
  };

  return (
    <div className="relative w-full h-full bg-slate-200">
      {GOOGLE_MAPS_API_KEY ? (
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} version="weekly" language="id" region="ID">
          <GoogleMap
            style={{ width: '100%', height: '100%' }}
            defaultCenter={DEFAULT_CORRIDOR_CENTER}
            defaultZoom={DEFAULT_CORRIDOR_ZOOM}
            mapId={GOOGLE_MAPS_MAP_ID}
            mapTypeId={mapType}
            gestureHandling="greedy"
            disableDefaultUI={true}
            clickableIcons={false}
            onClick={handleMapClick}
          >
            <CameraController command={cameraCommand} mapType={mapType} />

            <MapPolylinesLayer
              jointboxes={jointboxes}
              savedRoutes={savedRoutes}
              showSavedRoutes={showSavedRoutes}
              measurePoints={measurePoints}
              measureSnapped={measureSnapped}
              otdrResult={otdrResult}
            />

            <MapMarkersLayer
              sites={sites}
              jointboxes={jointboxes}
              markers={markers}
              selectedSiteId={selectedSiteId}
              selectedJbId={selectedJbId}
              selectedMarkerId={selectedMarkerId}
              gpsPosition={gpsPosition}
              measurePoints={measurePoints}
              measureSnapped={measureSnapped}
              otdrResult={otdrResult}
              onSelectSite={onSelectSite}
              onSelectJb={onSelectJb}
              onSelectMarker={onSelectMarker}
            />
          </GoogleMap>
        </APIProvider>
      ) : (
        <Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-700 gap-2 text-sm font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              Memuat peta koridor Sekadau...
            </div>
          }
        >
          <FreeFieldMap
            sites={sites}
            jointboxes={jointboxes}
            markers={markers}
            savedRoutes={savedRoutes}
            showSavedRoutes={showSavedRoutes}
            selectedSiteId={selectedSiteId}
            selectedJbId={selectedJbId}
            selectedMarkerId={selectedMarkerId}
            onSelectSite={onSelectSite}
            onSelectJb={onSelectJb}
            onSelectMarker={onSelectMarker}
            mapType={mapType}
            cameraCommand={cameraCommand}
            gpsPosition={gpsPosition}
            onMapTap={onMapTap}
            measurePoints={measurePoints}
            measureSnapped={measureSnapped}
            otdrResult={otdrResult}
          />
        </Suspense>
      )}

      <MapControlsOverlay
        mapType={mapType}
        onChangeMapType={onChangeMapType}
        mapFilter={mapFilter}
        onChangeMapFilter={onChangeMapFilter}
        gpsLoading={gpsLoading}
        onLocateGps={onLocateGps}
        pickTarget={pickTarget}
        onCancelPick={onCancelPick}
        measureMode={measureMode}
        onToggleMeasureMode={onToggleMeasureMode}
        measurePointCount={measurePoints.length}
        measureDistanceMeters={measureDistanceMeters}
        measureSnapped={measureSnapped}
        measureBusy={measureBusy}
        onMeasureUndo={onMeasureUndo}
        onMeasureClear={onMeasureClear}
        onMeasureSnapToRoad={onMeasureSnapToRoad}
        onMeasureSaveRoute={onMeasureSaveRoute}
        showSavedRoutes={showSavedRoutes}
        savedRoutesCount={savedRoutes.length}
        onToggleSavedRoutes={onToggleSavedRoutes}
        isDesktop={isDesktop}
        mobileSheetOpen={mobileSheetOpen}
      />
    </div>
  );
});

FieldMap.displayName = 'FieldMap';
