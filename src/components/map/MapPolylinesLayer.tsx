import React, { useEffect, useRef } from 'react';
import { useMap } from '@vis.gl/react-google-maps';
import type { Jointbox, LatLng, OtdrResult, SavedRoute } from '../../types/field';
import { getLinkedChangeCoreSpans } from '../../types/field';
import { computeRoadRoute } from '../../services/routesService';

interface MapPolylinesLayerProps {
  jointboxes: Jointbox[];
  savedRoutes: SavedRoute[];
  showSavedRoutes: boolean;
  measurePoints: LatLng[];
  measureSnapped: boolean;
  otdrResult: OtdrResult | null;
}

export const MapPolylinesLayer: React.FC<MapPolylinesLayerProps> = React.memo(
  ({ jointboxes, savedRoutes, showSavedRoutes, measurePoints, measureSnapped, otdrResult }) => {
    const map = useMap();

    const savedPolylinesRef = useRef<google.maps.Polyline[]>([]);
    const ccSpanPolylinesRef = useRef<google.maps.Polyline[]>([]);
    const measurePolylineRef = useRef<google.maps.Polyline | null>(null);
    const otdrGreenRef = useRef<google.maps.Polyline | null>(null);
    const otdrRedRef = useRef<google.maps.Polyline | null>(null);
    const otdrCircleRef = useRef<google.maps.Circle | null>(null);

    // 0. Linked Change-Core Segment Lines (JB Awal <-> JB Akhir) following real road curves
    useEffect(() => {
      ccSpanPolylinesRef.current.forEach((p) => p.setMap(null));
      ccSpanPolylinesRef.current = [];
      if (!map) return;

      const spans = getLinkedChangeCoreSpans(jointboxes);
      if (spans.length === 0) return;

      let cancelled = false;
      const created: google.maps.Polyline[] = [];

      const dashSymbol: google.maps.Symbol = {
        path: 'M 0,-1 0,1',
        strokeColor: '#DC2626',
        strokeOpacity: 1,
        strokeWeight: 3.5,
        scale: 3,
      };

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
            path = [
              { lat: span.awalJb.lat, lng: span.awalJb.lng },
              { lat: span.akhirJb.lat, lng: span.akhirJb.lng },
            ];
          }

          if (cancelled) return;

          const baseLine = new google.maps.Polyline({
            map,
            path,
            strokeColor: '#F59E0B',
            strokeOpacity: 0.55,
            strokeWeight: 6,
            clickable: false,
            zIndex: 17,
          });
          const dashLine = new google.maps.Polyline({
            map,
            path,
            strokeColor: '#DC2626',
            strokeOpacity: 0,
            strokeWeight: 4,
            icons: [{ icon: dashSymbol, offset: '0', repeat: '15px' }],
            clickable: false,
            zIndex: 18,
          });
          created.push(baseLine, dashLine);
          ccSpanPolylinesRef.current.push(baseLine, dashLine);
        })
      );

      return () => {
        cancelled = true;
        created.forEach((p) => p.setMap(null));
      };
    }, [map, jointboxes]);

    // 1. Saved Routes polylines
    useEffect(() => {
      savedPolylinesRef.current.forEach((p) => p.setMap(null));
      savedPolylinesRef.current = [];

      if (!map || !showSavedRoutes || savedRoutes.length === 0) return;

      const created = savedRoutes
        .filter((r) => r.points.length >= 2)
        .map(
          (r) =>
            new google.maps.Polyline({
              map,
              path: r.points,
              strokeColor: '#4F46E5',
              strokeOpacity: 0.72,
              strokeWeight: 4,
              clickable: false,
              zIndex: 10,
            })
        );

      savedPolylinesRef.current = created;

      return () => {
        created.forEach((p) => p.setMap(null));
      };
    }, [map, savedRoutes, showSavedRoutes]);

    // 2. Active Measure tool polyline
    useEffect(() => {
      if (measurePolylineRef.current) {
        measurePolylineRef.current.setMap(null);
        measurePolylineRef.current = null;
      }

      if (!map || measurePoints.length < 2) return;

      const lineSymbol: google.maps.Symbol = {
        path: 'M 0,-1 0,1',
        strokeOpacity: 1,
        scale: 3,
      };

      const poly = new google.maps.Polyline({
        map,
        path: measurePoints,
        strokeColor: measureSnapped ? '#2563EB' : '#EA580C',
        strokeOpacity: measureSnapped ? 0.92 : 0,
        strokeWeight: measureSnapped ? 5 : 4,
        icons: measureSnapped
          ? undefined
          : [
              {
                icon: lineSymbol,
                offset: '0',
                repeat: '14px',
              },
            ],
        clickable: false,
        zIndex: 25,
      });

      measurePolylineRef.current = poly;

      return () => {
        poly.setMap(null);
      };
    }, [map, measurePoints, measureSnapped]);

    // 3. Active OTDR Result: Green solid (Origin -> Fault), Red dashed (Fault -> Destination), Tolerance Circle
    useEffect(() => {
      if (otdrGreenRef.current) {
        otdrGreenRef.current.setMap(null);
        otdrGreenRef.current = null;
      }
      if (otdrRedRef.current) {
        otdrRedRef.current.setMap(null);
        otdrRedRef.current = null;
      }
      if (otdrCircleRef.current) {
        otdrCircleRef.current.setMap(null);
        otdrCircleRef.current = null;
      }

      if (!map || !otdrResult) return;

      if (otdrResult.greenPath.length >= 2) {
        otdrGreenRef.current = new google.maps.Polyline({
          map,
          path: otdrResult.greenPath,
          strokeColor: '#16A34A',
          strokeOpacity: 0.95,
          strokeWeight: 6,
          clickable: false,
          zIndex: 40,
        });
      }

      if (otdrResult.redPath.length >= 2) {
        const dashSymbol: google.maps.Symbol = {
          path: 'M 0,-1 0,1',
          strokeColor: '#DC2626',
          strokeOpacity: 1,
          strokeWeight: 4,
          scale: 3,
        };

        otdrRedRef.current = new google.maps.Polyline({
          map,
          path: otdrResult.redPath,
          strokeColor: '#DC2626',
          strokeOpacity: 0,
          strokeWeight: 5,
          icons: [
            {
              icon: dashSymbol,
              offset: '0',
              repeat: '16px',
            },
          ],
          clickable: false,
          zIndex: 41,
        });
      }

      otdrCircleRef.current = new google.maps.Circle({
        map,
        center: otdrResult.faultPoint,
        radius: Math.max(10, otdrResult.toleranceMeters),
        fillColor: '#DC2626',
        fillOpacity: 0.16,
        strokeColor: '#DC2626',
        strokeOpacity: 0.85,
        strokeWeight: 2,
        clickable: false,
        zIndex: 35,
      });

      return () => {
        otdrGreenRef.current?.setMap(null);
        otdrRedRef.current?.setMap(null);
        otdrCircleRef.current?.setMap(null);
      };
    }, [map, otdrResult]);

    return null;
  }
);

MapPolylinesLayer.displayName = 'MapPolylinesLayer';
