import { useCallback, useState } from 'react';
import type { LatLng } from '../types/field';

export interface GpsPosition extends LatLng {
  accuracy?: number;
  timestamp: number;
}

export function useGeolocation() {
  const [position, setPosition] = useState<GpsPosition | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestCurrentPosition = useCallback((): Promise<GpsPosition> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        const msg = 'Perangkat/browser tidak mendukung GPS.';
        setError(msg);
        reject(new Error(msg));
        return;
      }

      setLoading(true);
      setError(null);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const result: GpsPosition = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            timestamp: pos.timestamp,
          };
          setPosition(result);
          setLoading(false);
          resolve(result);
        },
        (err) => {
          let msg = 'Gagal mengambil lokasi GPS.';
          if (err.code === err.PERMISSION_DENIED) {
            msg = 'Izin lokasi GPS ditolak. Aktifkan izin lokasi di browser.';
          } else if (err.code === err.POSITION_UNAVAILABLE) {
            msg = 'Sinyal GPS tidak tersedia saat ini.';
          } else if (err.code === err.TIMEOUT) {
            msg = 'Waktu tunggu GPS habis. Coba lagi di area terbuka.';
          }
          setError(msg);
          setLoading(false);
          reject(new Error(msg));
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 5000,
        }
      );
    });
  }, []);

  return { position, loading, error, requestCurrentPosition };
}
