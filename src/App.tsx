import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Cloud,
  Database,
  Loader2,
  LogOut,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { JointboxIcon, TowerIcon } from './components/common/FieldIcons';
import type {
  ActiveTab,
  BackboneSegment,
  CoreSplice,
  CustomMarker,
  FieldDatabase,
  Jointbox,
  LatLng,
  MapLayerFilter,
  MapPickTarget,
  MapTypeMode,
  OtdrResult,
  OtdrTicket,
  SavedRoute,
  Site,
} from './types/field';
import { clearDatabase, loadDatabase, saveDatabase } from './services/storageService';
import {
  clearAllPhotos,
  deleteMultiplePhotos,
  flushPendingPhotoUploads,
} from './services/photoStorageService';
import { mergeDatabases } from './services/backupService';
import type { TeamAuthUser, TeamSyncStatus } from './services/teamSyncService';
import {
  getActiveTeamRoomId,
  getInitialAuthUser,
  isTeamSyncConfigured,
  pullTeamDatabase,
  pushTeamDatabase,
  setActiveTeamRoomId,
  signOutTeam,
  subscribeTeamAuth,
  subscribeTeamRealtime,
} from './services/teamSyncService';
import { computeRoadRoute } from './services/routesService';
import { computePathDistance, generateId } from './utils/geo';
import { useGeolocation } from './hooks/useGeolocation';
import { useMediaQuery } from './hooks/useMediaQuery';
import { FieldMap } from './components/map/FieldMap';
import type { MapCameraCommand } from './components/map/FieldMap';
import { SitePanel } from './components/panels/SitePanel';
import { JointboxPanel } from './components/panels/JointboxPanel';
import { OtdrPanel } from './components/panels/OtdrPanel';
import { MarkerPanel } from './components/panels/MarkerPanel';
import { TicketPanel } from './components/panels/TicketPanel';
import { BackupSyncModal } from './components/modals/BackupSyncModal';
import { SaveRouteModal } from './components/modals/SaveRouteModal';
import { PhotoLightbox } from './components/common/PhotoLightbox';
import type { LightboxPayload } from './components/common/PhotoPickerSection';
import { LoginScreen } from './components/auth/LoginScreen';
import { useConfirm } from './components/common/ConfirmDialogProvider';

export default function App() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { confirm } = useConfirm();

  // Authentication Gate (wajib login agar aman saat online di domain publik)
  const [authUser, setAuthUser] = useState<TeamAuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Primary Offline-First Database
  const [db, setDb] = useState<FieldDatabase>(() => loadDatabase());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Navigation & Responsive Panels
  const [activeTab, setActiveTab] = useState<ActiveTab>('sites');
  const [desktopDrawerOpen, setDesktopDrawerOpen] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileSheetTall, setMobileSheetTall] = useState(false);

  // Map State
  const [mapType, setMapType] = useState<MapTypeMode>('roadmap');
  const [mapFilter, setMapFilter] = useState<MapLayerFilter>('all');
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand>(null);
  const cameraSeqRef = useRef(0);
  const [showSavedRoutes, setShowSavedRoutes] = useState(true);

  // Selected entity IDs
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [selectedJbId, setSelectedJbId] = useState<string | null>(null);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  // Coordinate picking from map
  const [pickTarget, setPickTarget] = useState<MapPickTarget | null>(null);
  const [pickedCoords, setPickedCoords] = useState<LatLng | null>(null);
  const [pickedTargetType, setPickedTargetType] = useState<MapPickTarget['type'] | null>(null);

  // Measure Distance Tool
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<LatLng[]>([]);
  const [measureSnapped, setMeasureSnapped] = useState(false);
  const [measureBusy, setMeasureBusy] = useState(false);
  const [saveRouteModalOpen, setSaveRouteModalOpen] = useState(false);

  // OTDR Active Result & Preselection shortcuts
  const [otdrResult, setOtdrResult] = useState<OtdrResult | null>(null);
  const [otdrPreselectSiteAId, setOtdrPreselectSiteAId] = useState<string | null>(null);
  const [otdrPreselectSiteBId, setOtdrPreselectSiteBId] = useState<string | null>(null);
  const [otdrPreselectBackboneId, setOtdrPreselectBackboneId] = useState<string | null>(null);
  const [otdrPreselectRouteId, setOtdrPreselectRouteId] = useState<string | null>(null);

  // Backup / Sync Modal, Lightbox & Supabase Team Sync
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [lightboxPayload, setLightboxPayload] = useState<LightboxPayload | null>(null);
  const [teamRoomId, setTeamRoomId] = useState<string>(() => getActiveTeamRoomId());
  const [teamSyncStatus, setTeamSyncStatus] = useState<TeamSyncStatus>(() =>
    isTeamSyncConfigured() ? 'connecting' : 'unconfigured'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const suppressNextPushRef = useRef(false);
  const initialPullDoneRef = useRef(false);
  const lastRemoteTimestampRef = useRef<number>(0);
  const dbRef = useRef(db);
  dbRef.current = db;

  // Lightweight Toast
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'ok' | 'err' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'ok' | 'err' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  // Persist DB to localStorage
  useEffect(() => {
    const res = saveDatabase(db);
    if (!res.ok && res.error) {
      showToast(`Gagal simpan lokal: ${res.error}`, 'err');
    }
  }, [db, showToast]);

  // Check initial login session & subscribe to Supabase Auth changes
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;

    getInitialAuthUser()
      .then((user) => {
        if (!active) return;
        setAuthUser(user);
        setAuthChecking(false);
      })
      .catch(() => {
        if (active) setAuthChecking(false);
      });

    subscribeTeamAuth((user) => {
      if (active) setAuthUser(user);
    })
      .then((fn) => {
        unsub = fn;
      })
      .catch(() => {});

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  const handleTeamLogout = useCallback(async () => {
    const ok = await confirm({
      title: 'Keluar dari Aplikasi?',
      highlight: authUser ? `Akun: ${authUser.displayName}` : undefined,
      message: 'Anda perlu memasukkan username dan password lagi untuk membuka aplikasi.',
      confirmLabel: 'Ya, Keluar',
      tone: 'primary',
    });
    if (!ok) return;
    await signOutTeam();
    setAuthUser(null);
    setBackupModalOpen(false);
  }, [authUser, confirm]);

  // Network online/offline listener + auto-flush pending offline photos & team sync
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (isTeamSyncConfigured() && authUser) {
        void flushPendingPhotoUploads().then((cnt) => {
          if (cnt > 0) showToast(`${cnt} foto offline berhasil diunggah ke tim.`, 'ok');
        });
        void pushTeamDatabase(dbRef.current, teamRoomId, authUser.email)
          .then((ts) => {
            setLastSyncedAt(ts);
            setTeamSyncStatus('live');
          })
          .catch(() => {});
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      if (isTeamSyncConfigured()) setTeamSyncStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [teamRoomId, authUser, showToast]);

  // Shared Team Real-Time Sync (Supabase Free Tier — Database + Foto Bersama)
  useEffect(() => {
    if (!isTeamSyncConfigured()) {
      setTeamSyncStatus('unconfigured');
      return;
    }
    if (!authUser) return;

    let active = true;
    let unsubscribe: (() => void) | null = null;
    initialPullDoneRef.current = false;

    const initTeamSync = async () => {
      setTeamSyncStatus('connecting');
      try {
        const remote = await pullTeamDatabase(teamRoomId);
        if (!active) return;

        if (remote) {
          const local = dbRef.current;
          const localHasData =
            local.sites.length +
              local.jointboxes.length +
              local.markers.length +
              local.savedRoutes.length +
              local.tickets.length +
              local.backboneSegments.length >
            0;
          const remoteHasData =
            remote.db.sites.length +
              remote.db.jointboxes.length +
              remote.db.markers.length +
              remote.db.savedRoutes.length +
              remote.db.tickets.length +
              remote.db.backboneSegments.length >
            0;

          if (remoteHasData && !localHasData) {
            suppressNextPushRef.current = true;
            setDb(remote.db);
          } else if (remoteHasData && localHasData) {
            const merged =
              remote.updatedAt >= local.updatedAt
                ? mergeDatabases(local, remote.db)
                : mergeDatabases(remote.db, local);
            suppressNextPushRef.current = true;
            setDb(merged);
            // Jika perangkat punya data lokal lebih baru, langsung dorong hasil gabungan ke tim
            if (local.updatedAt > remote.updatedAt) {
              await pushTeamDatabase(merged, teamRoomId, authUser.email);
            }
          } else if (!remoteHasData && localHasData) {
            await pushTeamDatabase(local, teamRoomId, authUser.email);
          }
          lastRemoteTimestampRef.current = remote.updatedAt;
          setLastSyncedAt(remote.updatedAt);
        } else {
          const ts = await pushTeamDatabase(dbRef.current, teamRoomId, authUser.email);
          lastRemoteTimestampRef.current = ts;
          setLastSyncedAt(ts);
        }

        initialPullDoneRef.current = true;
        void flushPendingPhotoUploads();

        unsubscribe = await subscribeTeamRealtime(
          teamRoomId,
          (remoteDb, updatedBy) => {
            if (!active) return;
            suppressNextPushRef.current = true;
            lastRemoteTimestampRef.current = remoteDb.updatedAt;
            setDb(remoteDb);
            setLastSyncedAt(Date.now());
            showToast(`Auto-sinkron dari ${updatedBy}.`, 'info');
          },
          (status) => {
            if (active) setTeamSyncStatus(status);
          }
        );
      } catch {
        if (active) setTeamSyncStatus(navigator.onLine ? 'error' : 'offline');
      }
    };

    void initTeamSync();

    // Auto-pull ringan saat layar HP/tab kembali dibuka (antisipasi WebSocket tidur di background)
    const pullIfNewer = async () => {
      if (!active || !navigator.onLine || !initialPullDoneRef.current) return;
      try {
        await flushPendingPhotoUploads();
        const remote = await pullTeamDatabase(teamRoomId);
        if (!active || !remote) return;
        if (remote.updatedAt > lastRemoteTimestampRef.current) {
          suppressNextPushRef.current = true;
          lastRemoteTimestampRef.current = remote.updatedAt;
          setDb(remote.db);
          setLastSyncedAt(remote.updatedAt);
        }
      } catch {
        // silent background check
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void pullIfNewer();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void pullIfNewer();
      }
    }, 30000);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
      unsubscribe?.();
    };
  }, [teamRoomId, authUser, showToast]);

  // Debounced auto-push local edits to shared team database
  useEffect(() => {
    if (!isTeamSyncConfigured() || !authUser || !initialPullDoneRef.current) return;
    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }
    if (!isOnline) {
      setTeamSyncStatus('offline');
      return;
    }

    const timer = window.setTimeout(() => {
      setTeamSyncStatus('syncing');
      void pushTeamDatabase(db, teamRoomId, authUser.email)
        .then((ts) => {
          lastRemoteTimestampRef.current = ts;
          setLastSyncedAt(ts);
          setTeamSyncStatus('live');
        })
        .catch(() => {
          setTeamSyncStatus(navigator.onLine ? 'error' : 'offline');
        });
    }, 650);

    return () => window.clearTimeout(timer);
  }, [db, teamRoomId, authUser, isOnline]);

  const handleManualTeamSync = useCallback(async () => {
    if (!isTeamSyncConfigured() || !authUser) return;
    setTeamSyncStatus('syncing');
    try {
      await flushPendingPhotoUploads();
      const remote = await pullTeamDatabase(teamRoomId);
      const nextDb = remote ? mergeDatabases(dbRef.current, remote.db) : dbRef.current;
      suppressNextPushRef.current = true;
      setDb(nextDb);
      const ts = await pushTeamDatabase(nextDb, teamRoomId, authUser.email);
      setLastSyncedAt(ts);
      setTeamSyncStatus('live');
      showToast('Sinkronisasi tim berhasil (data & foto).', 'ok');
    } catch (err) {
      setTeamSyncStatus(navigator.onLine ? 'error' : 'offline');
      showToast(err instanceof Error ? err.message : 'Gagal sinkronisasi tim.', 'err');
    }
  }, [teamRoomId, authUser, showToast]);

  const handleChangeTeamRoom = useCallback(
    (newRoom: string) => {
      const saved = setActiveTeamRoomId(newRoom);
      setTeamRoomId(saved);
      showToast(`Beralih ke ruang tim: ${saved}`, 'info');
    },
    [showToast]
  );

  // Geolocation
  const { position: gpsPosition, loading: gpsLoading, requestCurrentPosition } = useGeolocation();

  const focusMap = useCallback((lat: number, lng: number, zoom = 16) => {
    cameraSeqRef.current += 1;
    setCameraCommand({ type: 'focus', lat, lng, zoom, seq: cameraSeqRef.current });
  }, []);

  const fitMapBounds = useCallback((points: LatLng[]) => {
    if (points.length === 0) return;
    cameraSeqRef.current += 1;
    setCameraCommand({ type: 'fitBounds', points, seq: cameraSeqRef.current });
  }, []);

  const handleLocateGps = useCallback(async () => {
    try {
      const pos = await requestCurrentPosition();
      focusMap(pos.lat, pos.lng, 16);
      showToast(
        `GPS ditemukan${pos.accuracy ? ` (±${Math.round(pos.accuracy)} m)` : ''}`,
        'ok'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membaca GPS.', 'err');
    }
  }, [requestCurrentPosition, focusMap, showToast]);

  const handleRequestGpsForForm = useCallback(async (): Promise<LatLng | null> => {
    try {
      const pos = await requestCurrentPosition();
      showToast(
        `Koordinat GPS diambil${pos.accuracy ? ` (±${Math.round(pos.accuracy)} m)` : ''}`,
        'ok'
      );
      return { lat: pos.lat, lng: pos.lng };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengambil GPS.', 'err');
      return null;
    }
  }, [requestCurrentPosition, showToast]);

  // Map Tap Handler (Pick Location OR Measure Points)
  const handleMapTap = useCallback(
    (latLng: LatLng) => {
      if (pickTarget) {
        setPickedCoords(latLng);
        setPickedTargetType(pickTarget.type);
        setPickTarget(null);
        if (!isDesktop) {
          setMobileSheetOpen(true);
        } else {
          setDesktopDrawerOpen(true);
        }
        showToast('Koordinat dari peta berhasil diambil.', 'ok');
        return;
      }

      if (measureMode) {
        setMeasurePoints((prev) => [...prev, latLng]);
        setMeasureSnapped(false);
      }
    },
    [pickTarget, measureMode, isDesktop, showToast]
  );

  // Start Pick Location Mode
  const startMapPick = useCallback(
    (type: MapPickTarget['type'], label: string) => {
      setMeasureMode(false);
      setPickTarget({ type, label });
      if (!isDesktop) {
        setMobileSheetOpen(false);
      }
    },
    [isDesktop]
  );

  const cancelMapPick = useCallback(() => {
    setPickTarget(null);
    if (!isDesktop) setMobileSheetOpen(true);
  }, [isDesktop]);

  const consumePickedCoords = useCallback(() => {
    setPickedCoords(null);
    setPickedTargetType(null);
  }, []);

  // Measure Distance Handlers
  const measureDistanceMeters = useMemo(() => computePathDistance(measurePoints), [measurePoints]);

  const handleToggleMeasureMode = useCallback(() => {
    setPickTarget(null);
    setMeasureMode((prev) => {
      const next = !prev;
      if (next && !isDesktop) {
        setMobileSheetOpen(false);
      }
      return next;
    });
  }, [isDesktop]);

  const handleMeasureUndo = useCallback(() => {
    setMeasurePoints((prev) => prev.slice(0, -1));
    setMeasureSnapped(false);
  }, []);

  const handleMeasureClear = useCallback(() => {
    setMeasurePoints([]);
    setMeasureSnapped(false);
  }, []);

  const handleMeasureSnapToRoad = useCallback(async () => {
    if (measurePoints.length < 2) return;
    setMeasureBusy(true);
    try {
      const origin = measurePoints[0];
      const dest = measurePoints[measurePoints.length - 1];
      const via = measurePoints.slice(1, -1);
      const res = await computeRoadRoute(origin, dest, via);
      setMeasurePoints(res.path);
      setMeasureSnapped(true);
      showToast('Jalur disesuaikan mengikuti jalan raya.', 'ok');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyesuaikan jalur ke jalan raya.',
        'err'
      );
    } finally {
      setMeasureBusy(false);
    }
  }, [measurePoints, showToast]);

  const handleConfirmSaveRoute = useCallback(
    (name: string, notes: string) => {
      if (measurePoints.length < 2) return;
      const newRoute: SavedRoute = {
        id: generateId('route'),
        name,
        points: measurePoints,
        distanceMeters: computePathDistance(measurePoints),
        isSnappedToRoad: measureSnapped,
        notes,
        createdAt: Date.now(),
      };
      setDb((prev) => ({
        ...prev,
        savedRoutes: [newRoute, ...prev.savedRoutes],
      }));
      setSaveRouteModalOpen(false);
      setMeasureMode(false);
      setMeasurePoints([]);
      setMeasureSnapped(false);
      setShowSavedRoutes(true);
      showToast(`Jalur "${name}" disimpan.`, 'ok');
    },
    [measurePoints, measureSnapped, showToast]
  );

  // CRUD Callbacks
  const handleSaveSite = useCallback(
    (site: Site, isEdit: boolean) => {
      setDb((prev) => ({
        ...prev,
        sites: isEdit
          ? prev.sites.map((s) => (s.id === site.id ? site : s))
          : [site, ...prev.sites],
      }));
      setSelectedSiteId(site.id);
      focusMap(site.lat, site.lng, 16);
      showToast(isEdit ? `Site "${site.name}" diperbarui.` : `Site "${site.name}" ditambahkan.`, 'ok');
    },
    [focusMap, showToast]
  );

  const handleDeleteSite = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.sites.find((s) => s.id === id);
        if (target?.photos && target.photos.length > 0) {
          void deleteMultiplePhotos(target.photos.map((p) => p.id));
        }
        return {
          ...prev,
          sites: prev.sites.filter((s) => s.id !== id),
        };
      });
      if (selectedSiteId === id) setSelectedSiteId(null);
      showToast('Site dihapus.', 'info');
    },
    [selectedSiteId, showToast]
  );

  const handleSaveBackboneSegment = useCallback(
    (segment: BackboneSegment, isEdit: boolean) => {
      setDb((prev) => ({
        ...prev,
        backboneSegments: isEdit
          ? prev.backboneSegments.map((b) => (b.id === segment.id ? segment : b))
          : [segment, ...prev.backboneSegments],
      }));
      showToast(`Segmen Backbone "${segment.name}" disimpan.`, 'ok');
    },
    [showToast]
  );

  const handleDeleteBackboneSegment = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        backboneSegments: prev.backboneSegments.filter((b) => b.id !== id),
      }));
      showToast('Segmen Backbone dihapus.', 'info');
    },
    [showToast]
  );

  const handleSaveJb = useCallback(
    (jb: Jointbox, isEdit: boolean) => {
      setDb((prev) => ({
        ...prev,
        jointboxes: isEdit
          ? prev.jointboxes.map((j) => (j.id === jb.id ? jb : j))
          : [jb, ...prev.jointboxes],
      }));
      setSelectedJbId(jb.id);
      if (!isEdit) {
        focusMap(jb.lat, jb.lng, 16);
      }
      showToast(isEdit ? `JB "${jb.code}" diperbarui.` : `JB "${jb.code}" ditambahkan.`, 'ok');
    },
    [focusMap, showToast]
  );

  const handleDeleteJb = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.jointboxes.find((j) => j.id === id);
        if (target?.photos && target.photos.length > 0) {
          void deleteMultiplePhotos(target.photos.map((p) => p.id));
        }
        return {
          ...prev,
          jointboxes: prev.jointboxes
            .filter((j) => j.id !== id)
            .map((j) => {
              const hasRef = j.cores.some((c) => c.pairedJbId === id);
              if (!hasRef) return j;
              return {
                ...j,
                cores: j.cores.map((c) =>
                  c.pairedJbId === id ? { ...c, pairedJbId: undefined } : c
                ),
                updatedAt: Date.now(),
              };
            }),
        };
      });
      if (selectedJbId === id) setSelectedJbId(null);
      showToast('Jointbox dihapus.', 'info');
    },
    [selectedJbId, showToast]
  );

  const handleSaveCoreWithPartnerSync = useCallback(
    (
      jbId: string,
      coreEntry: CoreSplice,
      isEdit: boolean,
      options: { autoSyncPartner: boolean; previousGroupId?: string; previousPairedJbId?: string }
    ) => {
      const now = Date.now();
      let toastMessage = isEdit ? 'Catatan core diperbarui.' : 'Catatan core ditambahkan.';

      setDb((prev) => {
        const sourceJb = prev.jointboxes.find((j) => j.id === jbId);
        if (!sourceJb) return prev;

        const isLinkedChangeCore =
          coreEntry.status === 'Change-Core' && Boolean(coreEntry.pairedJbId);

        const groupId = isLinkedChangeCore
          ? coreEntry.changeCoreGroupId || options.previousGroupId || generateId('ccgrp')
          : undefined;

        const finalEntry: CoreSplice = isLinkedChangeCore
          ? {
              ...coreEntry,
              changeCoreGroupId: groupId,
              changeCoreRole: coreEntry.changeCoreRole || 'awal',
              pairedJbId: coreEntry.pairedJbId,
              updatedAt: now,
            }
          : {
              ...coreEntry,
              changeCoreGroupId: undefined,
              changeCoreRole: undefined,
              pairedJbId: undefined,
              updatedAt: now,
            };

        const partnerJbId = isLinkedChangeCore ? coreEntry.pairedJbId : undefined;
        const partnerJb = partnerJbId
          ? prev.jointboxes.find((j) => j.id === partnerJbId)
          : undefined;

        if (isLinkedChangeCore && partnerJb && options.autoSyncPartner) {
          toastMessage = `Change-Core tersimpan & dibalik otomatis di ${partnerJb.code}.`;
        }

        const nextJbs = prev.jointboxes.map((jb) => {
          // 1. Update current JB
          if (jb.id === jbId) {
            const nextCores = isEdit
              ? jb.cores.map((c) => (c.id === finalEntry.id ? finalEntry : c))
              : [...jb.cores, finalEntry];
            return { ...jb, cores: nextCores, updatedAt: now };
          }

          // 2. Clean up old partner if unlinked or partner changed
          if (
            options.previousGroupId &&
            options.previousPairedJbId &&
            jb.id === options.previousPairedJbId &&
            jb.id !== partnerJbId &&
            options.autoSyncPartner
          ) {
            const filtered = jb.cores.filter(
              (c) => c.changeCoreGroupId !== options.previousGroupId
            );
            if (filtered.length !== jb.cores.length) {
              return { ...jb, cores: filtered, updatedAt: now };
            }
          }

          // 3. Create or update reversed mirror core in Partner JB
          if (isLinkedChangeCore && partnerJbId && jb.id === partnerJbId && options.autoSyncPartner) {
            const existingMirror = jb.cores.find((c) => c.changeCoreGroupId === groupId);
            const mirrorEntry: CoreSplice = {
              id: existingMirror?.id || generateId('core'),
              sfpType: finalEntry.sfpType,
              sfpWavelength: finalEntry.sfpWavelength,
              isDualCore: finalEntry.isDualCore,
              // Core dibalik otomatis di JB pasangan agar kembali ke warna asal
              fromTube: finalEntry.toTube,
              fromCore: finalEntry.toCore,
              toTube: finalEntry.fromTube,
              toCore: finalEntry.fromCore,
              rxFromTube: finalEntry.isDualCore ? finalEntry.rxToTube : undefined,
              rxFromCore: finalEntry.isDualCore ? finalEntry.rxToCore : undefined,
              rxToTube: finalEntry.isDualCore ? finalEntry.rxFromTube : undefined,
              rxToCore: finalEntry.isDualCore ? finalEntry.rxFromCore : undefined,
              linkName: finalEntry.linkName,
              status: 'Change-Core',
              changeCoreGroupId: groupId,
              changeCoreRole: finalEntry.changeCoreRole === 'awal' ? 'akhir' : 'awal',
              pairedJbId: jbId,
              notes: finalEntry.notes,
              updatedAt: now,
            };

            const nextCores = existingMirror
              ? jb.cores.map((c) => (c.id === existingMirror.id ? mirrorEntry : c))
              : [...jb.cores, mirrorEntry];
            return { ...jb, cores: nextCores, updatedAt: now };
          }

          return jb;
        });

        return { ...prev, jointboxes: nextJbs };
      });

      showToast(toastMessage, 'ok');
    },
    [showToast]
  );

  const handleDeleteCoreWithPartnerSync = useCallback(
    (jbId: string, core: CoreSplice, alsoDeletePartner: boolean) => {
      const now = Date.now();
      setDb((prev) => ({
        ...prev,
        jointboxes: prev.jointboxes.map((jb) => {
          if (jb.id === jbId) {
            return {
              ...jb,
              cores: jb.cores.filter((c) => c.id !== core.id),
              updatedAt: now,
            };
          }
          if (
            alsoDeletePartner &&
            core.changeCoreGroupId &&
            core.pairedJbId &&
            jb.id === core.pairedJbId
          ) {
            return {
              ...jb,
              cores: jb.cores.filter((c) => c.changeCoreGroupId !== core.changeCoreGroupId),
              updatedAt: now,
            };
          }
          if (
            !alsoDeletePartner &&
            core.changeCoreGroupId &&
            core.pairedJbId &&
            jb.id === core.pairedJbId
          ) {
            return {
              ...jb,
              cores: jb.cores.map((c) =>
                c.changeCoreGroupId === core.changeCoreGroupId
                  ? { ...c, pairedJbId: undefined }
                  : c
              ),
              updatedAt: now,
            };
          }
          return jb;
        }),
      }));
      showToast(
        alsoDeletePartner ? 'Core & pasangan Change-Core dihapus.' : 'Catatan core dihapus.',
        'info'
      );
    },
    [showToast]
  );

  const handleSaveMarker = useCallback(
    (marker: CustomMarker, isEdit: boolean) => {
      setDb((prev) => ({
        ...prev,
        markers: isEdit
          ? prev.markers.map((m) => (m.id === marker.id ? marker : m))
          : [marker, ...prev.markers],
      }));
      setSelectedMarkerId(marker.id);
      focusMap(marker.lat, marker.lng, 16);
      showToast(isEdit ? 'Marker diperbarui.' : `Marker "${marker.title}" ditambahkan.`, 'ok');
    },
    [focusMap, showToast]
  );

  const handleDeleteMarker = useCallback(
    (id: string) => {
      setDb((prev) => {
        const target = prev.markers.find((m) => m.id === id);
        if (target?.photos && target.photos.length > 0) {
          void deleteMultiplePhotos(target.photos.map((p) => p.id));
        }
        return {
          ...prev,
          markers: prev.markers.filter((m) => m.id !== id),
        };
      });
      if (selectedMarkerId === id) setSelectedMarkerId(null);
      showToast('Marker dihapus.', 'info');
    },
    [selectedMarkerId, showToast]
  );

  const handleDeleteRoute = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        savedRoutes: prev.savedRoutes.filter((r) => r.id !== id),
      }));
      showToast('Jalur tersimpan dihapus.', 'info');
    },
    [showToast]
  );

  // Selection from Map Pins
  const handleSelectSiteFromMap = useCallback(
    (site: Site) => {
      setSelectedSiteId(site.id);
      setActiveTab('sites');
      if (isDesktop) setDesktopDrawerOpen(true);
      else setMobileSheetOpen(true);
      focusMap(site.lat, site.lng, 16);
    },
    [isDesktop, focusMap]
  );

  const handleSelectJbFromMap = useCallback(
    (jb: Jointbox) => {
      setSelectedJbId(jb.id);
      setActiveTab('jointboxes');
      if (isDesktop) setDesktopDrawerOpen(true);
      else setMobileSheetOpen(true);
      focusMap(jb.lat, jb.lng, 16);
    },
    [isDesktop, focusMap]
  );

  const handleSelectMarkerFromMap = useCallback(
    (marker: CustomMarker) => {
      setSelectedMarkerId(marker.id);
      setActiveTab('markers');
      if (isDesktop) setDesktopDrawerOpen(true);
      else setMobileSheetOpen(true);
      focusMap(marker.lat, marker.lng, 16);
    },
    [isDesktop, focusMap]
  );

  // Focus helpers from panel cards
  const handleFocusSite = useCallback(
    (site: Site) => {
      setSelectedSiteId(site.id);
      focusMap(site.lat, site.lng, 16);
      if (!isDesktop) setMobileSheetOpen(false);
    },
    [focusMap, isDesktop]
  );

  const handleFocusJb = useCallback(
    (jb: Jointbox) => {
      setSelectedJbId(jb.id);
      focusMap(jb.lat, jb.lng, 16);
      if (!isDesktop) setMobileSheetOpen(false);
    },
    [focusMap, isDesktop]
  );

  const handleFocusMarker = useCallback(
    (marker: CustomMarker) => {
      setSelectedMarkerId(marker.id);
      focusMap(marker.lat, marker.lng, 16);
      if (!isDesktop) setMobileSheetOpen(false);
    },
    [focusMap, isDesktop]
  );

  const handleFocusRoute = useCallback(
    (route: SavedRoute) => {
      setShowSavedRoutes(true);
      fitMapBounds(route.points);
      if (!isDesktop) setMobileSheetOpen(false);
    },
    [fitMapBounds, isDesktop]
  );

  // Shortcuts to OTDR
  const handleStartOtdrFromSite = useCallback(
    (site: Site) => {
      setOtdrPreselectSiteAId(site.id);
      setActiveTab('otdr');
      if (isDesktop) setDesktopDrawerOpen(true);
      else setMobileSheetOpen(true);
    },
    [isDesktop]
  );

  const handleUseRouteInOtdr = useCallback(
    (route: SavedRoute) => {
      setOtdrPreselectRouteId(route.id);
      setActiveTab('otdr');
      if (isDesktop) setDesktopDrawerOpen(true);
      else setMobileSheetOpen(true);
    },
    [isDesktop]
  );

  const handleConsumeOtdrPreselect = useCallback(() => {
    setOtdrPreselectSiteAId(null);
    setOtdrPreselectSiteBId(null);
    setOtdrPreselectBackboneId(null);
    setOtdrPreselectRouteId(null);
  }, []);

  const handleStartOtdrFromTicketSpan = useCallback(
    (target: { siteAId?: string; siteBId?: string; backboneSegmentId?: string }) => {
      if (target.backboneSegmentId) {
        setOtdrPreselectBackboneId(target.backboneSegmentId);
      } else {
        if (target.siteAId) setOtdrPreselectSiteAId(target.siteAId);
        if (target.siteBId) setOtdrPreselectSiteBId(target.siteBId);
      }
      setActiveTab('otdr');
      if (isDesktop) setDesktopDrawerOpen(true);
      else setMobileSheetOpen(true);
    },
    [isDesktop]
  );

  const handleSetOtdrResult = useCallback(
    (result: OtdrResult | null, autoFocus = true) => {
      setOtdrResult(result);
      if (result && autoFocus) {
        focusMap(result.faultPoint.lat, result.faultPoint.lng, 16);
      }
    },
    [focusMap]
  );

  // Tickets CRUD
  const handleSaveTicket = useCallback(
    (ticket: OtdrTicket) => {
      setDb((prev) => ({
        ...prev,
        tickets: [ticket, ...prev.tickets],
      }));
      showToast('Tiket gangguan tersimpan.', 'ok');
    },
    [showToast]
  );

  const handleUpdateTicket = useCallback(
    (updated: OtdrTicket) => {
      setDb((prev) => ({
        ...prev,
        tickets: prev.tickets.map((t) => (t.id === updated.id ? updated : t)),
      }));
      showToast('CIR & foto tiket tersimpan.', 'ok');
    },
    [showToast]
  );

  const handleToggleTicketStatus = useCallback((ticketId: string) => {
    setDb((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: t.status === 'Aktif' ? 'Selesai' : 'Aktif',
              resolvedAt: t.status === 'Aktif' ? Date.now() : undefined,
            }
          : t
      ),
    }));
  }, []);

  const handleDeleteTicket = useCallback(
    (ticketId: string) => {
      setDb((prev) => {
        const target = prev.tickets.find((t) => t.id === ticketId);
        if (target?.photos && target.photos.length > 0) {
          void deleteMultiplePhotos(target.photos.map((p) => p.id));
        }
        return {
          ...prev,
          tickets: prev.tickets.filter((t) => t.id !== ticketId),
        };
      });
      showToast('Tiket dihapus.', 'info');
    },
    [showToast]
  );

  const handleMobileTabPress = (tab: ActiveTab) => {
    if (activeTab === tab && mobileSheetOpen) {
      setMobileSheetOpen(false);
    } else {
      setActiveTab(tab);
      setMobileSheetOpen(true);
    }
  };

  const activeTicketCount = useMemo(
    () => db.tickets.filter((t) => t.status === 'Aktif').length,
    [db.tickets]
  );

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    Icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'sites', label: 'Site', Icon: TowerIcon, badge: db.sites.length },
    {
      id: 'jointboxes',
      label: 'Jointbox',
      Icon: JointboxIcon,
      badge: db.jointboxes.length,
    },
    { id: 'otdr', label: 'OTDR', Icon: Activity },
    { id: 'markers', label: 'Marker', Icon: MapPin, badge: db.markers.length },
    { id: 'tickets', label: 'Tiket', Icon: ClipboardList, badge: db.tickets.length },
  ];

  const visibleSites = useMemo(() => {
    if (mapFilter === 'all' || mapFilter === 'site' || mapFilter === 'site_jb') return db.sites;
    return [];
  }, [db.sites, mapFilter]);

  const visibleJointboxes = useMemo(() => {
    if (mapFilter === 'all' || mapFilter === 'jb' || mapFilter === 'site_jb') return db.jointboxes;
    return [];
  }, [db.jointboxes, mapFilter]);

  const visibleMarkers = useMemo(() => {
    if (mapFilter === 'all' || mapFilter === 'marker') return db.markers;
    return [];
  }, [db.markers, mapFilter]);

  const renderActivePanel = () => {
    switch (activeTab) {
      case 'sites':
        return (
          <SitePanel
            sites={db.sites}
            selectedSiteId={selectedSiteId}
            onSelectSiteId={setSelectedSiteId}
            pickedCoords={pickedTargetType === 'site' ? pickedCoords : null}
            onConsumePickedCoords={consumePickedCoords}
            onRequestMapPick={() => startMapPick('site', 'Site / ODP')}
            onRequestGps={handleRequestGpsForForm}
            gpsLoading={gpsLoading}
            onSaveSite={handleSaveSite}
            onDeleteSite={handleDeleteSite}
            onFocusSite={handleFocusSite}
            onStartOtdrFromSite={handleStartOtdrFromSite}
            onOpenPhotoLightbox={setLightboxPayload}
          />
        );
      case 'jointboxes':
        return (
          <JointboxPanel
            jointboxes={db.jointboxes}
            selectedJbId={selectedJbId}
            onSelectJbId={setSelectedJbId}
            pickedCoords={pickedTargetType === 'jointbox' ? pickedCoords : null}
            onConsumePickedCoords={consumePickedCoords}
            onRequestMapPick={() => startMapPick('jointbox', 'Jointbox (JB)')}
            onRequestGps={handleRequestGpsForForm}
            gpsLoading={gpsLoading}
            onSaveJb={handleSaveJb}
            onDeleteJb={handleDeleteJb}
            onSaveCoreWithPartnerSync={handleSaveCoreWithPartnerSync}
            onDeleteCoreWithPartnerSync={handleDeleteCoreWithPartnerSync}
            onFocusJb={handleFocusJb}
            onOpenPhotoLightbox={setLightboxPayload}
          />
        );
      case 'otdr':
        return (
          <OtdrPanel
            sites={db.sites}
            backboneSegments={db.backboneSegments}
            jointboxes={db.jointboxes}
            savedRoutes={db.savedRoutes}
            ticketsCount={db.tickets.length}
            activeTicketsCount={activeTicketCount}
            activeResult={otdrResult}
            preselectedSiteAId={otdrPreselectSiteAId}
            preselectedSiteBId={otdrPreselectSiteBId}
            preselectedBackboneId={otdrPreselectBackboneId}
            preselectedRouteId={otdrPreselectRouteId}
            onConsumePreselect={handleConsumeOtdrPreselect}
            pickedCoords={
              pickedTargetType === 'backbone-origin' || pickedTargetType === 'backbone-dest'
                ? pickedCoords
                : null
            }
            pickedTargetType={
              pickedTargetType === 'backbone-origin' || pickedTargetType === 'backbone-dest'
                ? pickedTargetType
                : null
            }
            onConsumePickedCoords={consumePickedCoords}
            onRequestMapPickBackbone={(which) =>
              startMapPick(
                which,
                which === 'backbone-origin' ? 'Titik Asal Backbone' : 'Titik Tujuan Backbone'
              )
            }
            onRequestGps={handleRequestGpsForForm}
            gpsLoading={gpsLoading}
            onSaveBackboneSegment={handleSaveBackboneSegment}
            onDeleteBackboneSegment={handleDeleteBackboneSegment}
            onSetOtdrResult={handleSetOtdrResult}
            onSaveTicket={handleSaveTicket}
            onOpenTicketsTab={() => setActiveTab('tickets')}
            onFocusPoint={(lat, lng, zoom) => {
              focusMap(lat, lng, zoom ?? 16);
              if (!isDesktop) setMobileSheetOpen(false);
            }}
          />
        );
      case 'markers':
        return (
          <MarkerPanel
            markers={db.markers}
            savedRoutes={db.savedRoutes}
            selectedMarkerId={selectedMarkerId}
            pickedCoords={pickedTargetType === 'marker' ? pickedCoords : null}
            onConsumePickedCoords={consumePickedCoords}
            onRequestMapPick={() => startMapPick('marker', 'Pin Kustom')}
            onRequestGps={handleRequestGpsForForm}
            gpsLoading={gpsLoading}
            onSaveMarker={handleSaveMarker}
            onDeleteMarker={handleDeleteMarker}
            onFocusMarker={handleFocusMarker}
            onStartMeasure={handleToggleMeasureMode}
            onFocusRoute={handleFocusRoute}
            onUseRouteInOtdr={handleUseRouteInOtdr}
            onDeleteRoute={handleDeleteRoute}
            onOpenPhotoLightbox={setLightboxPayload}
          />
        );
      case 'tickets':
        return (
          <TicketPanel
            tickets={db.tickets}
            sites={db.sites}
            backboneSegments={db.backboneSegments}
            onSaveTicket={handleSaveTicket}
            onUpdateTicket={handleUpdateTicket}
            onToggleTicketStatus={handleToggleTicketStatus}
            onDeleteTicket={handleDeleteTicket}
            onOpenTicketOnMap={(res) => {
              handleSetOtdrResult(res, true);
              if (!isDesktop) setMobileSheetOpen(false);
            }}
            onStartOtdrForSpan={handleStartOtdrFromTicketSpan}
            onOpenPhotoLightbox={setLightboxPayload}
          />
        );
    }
  };

  if (authChecking) {
    return (
      <div className="w-full h-full bg-[#EFF6FF] flex items-center justify-center gap-2 text-[#00386B] text-sm font-bold">
        <Loader2 className="w-5 h-5 animate-spin text-[#005BAC]" />
        Memuat sesi tim iForte...
      </div>
    );
  }

  if (!authUser) {
    return <LoginScreen onLoggedIn={setAuthUser} />;
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-gray-100 select-none">
      {/* FULL-SCREEN MAP CANVAS */}
      <div className="absolute inset-0">
        <FieldMap
          sites={visibleSites}
          jointboxes={visibleJointboxes}
          markers={visibleMarkers}
          savedRoutes={db.savedRoutes}
          showSavedRoutes={showSavedRoutes}
          onToggleSavedRoutes={() => setShowSavedRoutes((s) => !s)}
          selectedSiteId={selectedSiteId}
          selectedJbId={selectedJbId}
          selectedMarkerId={selectedMarkerId}
          onSelectSite={handleSelectSiteFromMap}
          onSelectJb={handleSelectJbFromMap}
          onSelectMarker={handleSelectMarkerFromMap}
          mapType={mapType}
          onChangeMapType={setMapType}
          mapFilter={mapFilter}
          onChangeMapFilter={setMapFilter}
          cameraCommand={cameraCommand}
          gpsPosition={gpsPosition}
          gpsLoading={gpsLoading}
          onLocateGps={handleLocateGps}
          pickTarget={pickTarget}
          onCancelPick={cancelMapPick}
          onMapTap={handleMapTap}
          measureMode={measureMode}
          onToggleMeasureMode={handleToggleMeasureMode}
          measurePoints={measurePoints}
          measureDistanceMeters={measureDistanceMeters}
          measureSnapped={measureSnapped}
          measureBusy={measureBusy}
          onMeasureUndo={handleMeasureUndo}
          onMeasureClear={handleMeasureClear}
          onMeasureSnapToRoad={handleMeasureSnapToRoad}
          onMeasureSaveRoute={() => setSaveRouteModalOpen(true)}
          otdrResult={otdrResult}
          isDesktop={isDesktop}
          mobileSheetOpen={mobileSheetOpen}
        />
      </div>

      {/* DESKTOP / TABLET LANDSCAPE: Collapsible Left Drawer */}
      {isDesktop && (
        <>
          <aside
            className="fixed top-0 left-0 bottom-0 z-30 w-[396px] bg-[#F3F7FC] border-r border-[#BFDBFE] shadow-lg flex flex-col gpu-drawer select-text"
            style={{
              transform: desktopDrawerOpen ? 'translateX(0)' : 'translateX(-100%)',
            }}
          >
            <header className="px-4 py-3 iforte-header-bg text-white flex items-center justify-between gap-2 shrink-0 border-b-2 border-[#38BDF8]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-white text-[#005BAC] text-xs font-bold tracking-tight shadow-xs">
                    iForte
                  </span>
                  <h1 className="text-sm font-bold truncate">Field FO - Area Sekadau</h1>
                </div>
                <p className="text-[11px] text-sky-100 truncate mt-1">
                  Koridor Backbone Sanggau - Sekadau
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  title={isOnline ? 'Online' : 'Offline — Data tersimpan lokal'}
                  className={`w-8 h-8 rounded flex items-center justify-center ${
                    isOnline ? 'bg-white/15 text-emerald-200' : 'bg-amber-400/25 text-amber-200'
                  }`}
                >
                  {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                </span>

                <button
                  type="button"
                  onClick={() => setBackupModalOpen(true)}
                  title="Sinkronisasi Tim Real-Time & Backup KML/JSON"
                  className="min-h-[34px] px-2.5 rounded bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {teamSyncStatus === 'live' ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  ) : teamSyncStatus === 'syncing' ? (
                    <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
                  ) : null}
                  {teamSyncStatus === 'live' || teamSyncStatus === 'syncing' ? (
                    <Cloud className="w-3.5 h-3.5 text-sky-200" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  <span>{teamSyncStatus === 'live' ? 'Tim Live' : 'Data'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleTeamLogout()}
                  title={`Keluar (${authUser.displayName})`}
                  className="w-8 h-8 rounded hover:bg-red-500/30 text-white flex items-center justify-center cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setDesktopDrawerOpen(false)}
                  title="Tutup Panel"
                  className="w-8 h-8 rounded hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>
            </header>

            <nav className="grid grid-cols-5 border-b border-blue-200 bg-white shrink-0 shadow-2xs">
              {navItems.map(({ id, label, Icon, badge }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`relative min-h-[54px] flex flex-col items-center justify-center gap-1 text-[10.5px] font-bold border-b-[3px] cursor-pointer transition-colors ${
                      active
                        ? 'border-[#005BAC] text-[#005BAC] bg-[#EFF6FF]'
                        : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-[#005BAC]'
                    }`}
                  >
                    <span className="relative">
                      <Icon className="w-4 h-4" />
                      {typeof badge === 'number' && badge > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#005BAC] text-white text-[9px] font-extrabold font-mono-num flex items-center justify-center">
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex-1 overflow-y-auto scroll-area bg-[#F3F7FC]">{renderActivePanel()}</div>
          </aside>

          {!desktopDrawerOpen && (
            <button
              type="button"
              onClick={() => setDesktopDrawerOpen(true)}
              className="fixed top-3 left-3 z-30 min-h-[42px] px-3.5 rounded-md iforte-header-bg text-white border border-sky-300/40 shadow-md flex items-center gap-2 text-xs font-bold cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
              <span>iForte FO</span>
            </button>
          )}
        </>
      )}

      {/* MOBILE & TABLET PORTRAIT */}
      {!isDesktop && (
        <>
          {/* Unified Sleek Floating Top App Bar */}
          <div className="fixed top-2.5 left-3 right-3 z-20 pointer-events-none">
            <div className="min-h-[52px] px-3 py-1.5 rounded-2xl iforte-header-bg text-white border border-white/20 shadow-[0_8px_24px_rgba(0,40,85,0.3)] flex items-center justify-between gap-2.5 pointer-events-auto">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-1 rounded-xl bg-white text-[#005BAC] text-[11px] font-extrabold tracking-tight shadow-xs shrink-0">
                  iForte
                </span>
                <div className="leading-tight min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13px] font-bold tracking-tight truncate">
                      Field FO - Area Sekadau
                    </p>
                    {!isOnline && <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                  </div>
                  <p className="text-[10.5px] text-sky-100/90 truncate mt-0.5">
                    Koridor Sanggau - Sekadau
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setBackupModalOpen(true)}
                title="Sinkronisasi Tim Real-Time & Backup KML/JSON"
                className="min-h-[36px] px-2.5 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 transition-transform text-white border border-white/25 flex items-center gap-1.5 text-[11px] font-bold shrink-0 cursor-pointer touch-manipulation"
              >
                {teamSyncStatus === 'live' ? (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)] shrink-0" />
                ) : teamSyncStatus === 'syncing' ? (
                  <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
                ) : null}
                {teamSyncStatus === 'live' || teamSyncStatus === 'syncing' ? (
                  <Cloud className="w-3.5 h-3.5 text-sky-100" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-sky-100" />
                )}
                <span>{teamSyncStatus === 'live' ? 'Tim' : 'Data'}</span>
              </button>
            </div>
          </div>

          {/* Native Rounded Mobile Bottom Sheet */}
          <section
            aria-hidden={!mobileSheetOpen}
            className={`fixed inset-x-0 z-30 bg-[#F3F7FC] rounded-t-[24px] border-t border-sky-300/30 shadow-[0_-12px_36px_rgba(0,20,45,0.34)] flex flex-col overflow-hidden gpu-sheet select-text ${
              mobileSheetTall ? 'h-[78vh]' : 'h-[54vh]'
            }`}
            style={{
              bottom: 'calc(64px + env(safe-area-inset-bottom, 0px))',
              transform: mobileSheetOpen ? 'translateY(0)' : 'translateY(115%)',
              pointerEvents: mobileSheetOpen ? 'auto' : 'none',
            }}
          >
            {/* Dark Navy-Blue Gradient Sheet Header */}
            <div className="iforte-header-bg text-white shrink-0 border-b border-sky-300/25">
              {/* Drag Handle Bar (tap to toggle height) */}
              <button
                type="button"
                onClick={() => setMobileSheetTall((t) => !t)}
                aria-label={mobileSheetTall ? 'Perkecil Panel' : 'Perbesar Panel'}
                className="w-full pt-2.5 pb-1 flex justify-center cursor-pointer touch-manipulation"
              >
                <span className="w-10 h-1 rounded-full bg-white/40" />
              </button>

              <div className="px-4 pb-2.5 pt-0.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[13px] font-extrabold text-white truncate">
                    {activeTab === 'sites' && 'Daftar Site / ODP'}
                    {activeTab === 'jointboxes' && 'Jointbox & Core'}
                    {activeTab === 'otdr' && 'Pelacak Titik Putus OTDR'}
                    {activeTab === 'markers' && 'Marker & Jalur'}
                    {activeTab === 'tickets' && 'Riwayat Tiket & NOC'}
                  </span>
                  {activeTab === 'sites' && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-sky-100 text-[10px] font-extrabold font-mono-num">
                      {db.sites.length}
                    </span>
                  )}
                  {activeTab === 'jointboxes' && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-sky-100 text-[10px] font-extrabold font-mono-num">
                      {db.jointboxes.length}
                    </span>
                  )}
                  {activeTab === 'markers' && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-sky-100 text-[10px] font-extrabold font-mono-num">
                      {db.markers.length}
                    </span>
                  )}
                  {activeTab === 'tickets' && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-sky-100 text-[10px] font-extrabold font-mono-num">
                      {db.tickets.length}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMobileSheetTall((t) => !t)}
                    title={mobileSheetTall ? 'Perkecil Panel' : 'Perbesar Panel'}
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    {mobileSheetTall ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(false)}
                    title="Tutup Panel"
                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-red-500/40 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto scroll-area">{renderActivePanel()}</div>
          </section>

          {/* Modern Native Dark Navy-Blue Bottom Navigation Dock (menyatu dengan Gesture Bar HP) */}
          <nav
            className={`fixed bottom-0 inset-x-0 z-40 iforte-nav-dark-bg border-t border-sky-300/25 shadow-[0_-8px_28px_rgba(0,20,45,0.36)] safe-bottom ${
              mobileSheetOpen ? '' : 'rounded-t-[20px]'
            }`}
          >
            <div className="grid grid-cols-5 h-[64px] px-1">
              {navItems.map(({ id, label, Icon, badge }) => {
                const active = activeTab === id && mobileSheetOpen;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleMobileTabPress(id)}
                    className="relative flex flex-col items-center justify-center gap-1 touch-manipulation cursor-pointer active:scale-95 transition-transform"
                  >
                    <span
                      className={`relative w-11 h-7 rounded-full flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-white text-[#00356B] shadow-[0_2px_10px_rgba(56,189,248,0.4)]'
                          : 'text-sky-100/80'
                      }`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                      {typeof badge === 'number' && badge > 0 && (
                        <span
                          className={`absolute -top-1 right-0 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-extrabold font-mono-num flex items-center justify-center ring-2 ${
                            active
                              ? 'bg-[#0074D4] text-white ring-white'
                              : 'bg-[#38BDF8] text-[#001B38] ring-[#002850]'
                          }`}
                        >
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[10px] leading-none tracking-tight ${
                        active ? 'font-extrabold text-white' : 'font-semibold text-sky-100/80'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}

      {/* Lightweight Floating Pill Toast */}
      {toast && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full shadow-lg border text-xs font-bold max-w-[90vw] text-center pointer-events-none ${
            isDesktop ? 'bottom-5' : 'bottom-[78px]'
          } ${
            toast.tone === 'ok'
              ? 'bg-emerald-700 text-white border-emerald-600'
              : toast.tone === 'err'
              ? 'bg-red-700 text-white border-red-600'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Modals */}
      <BackupSyncModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        db={db}
        onReplaceDatabase={(next) => {
          setDb(next);
          showToast('Data berhasil diperbarui.', 'ok');
        }}
        onClearAll={() => {
          void clearAllPhotos();
          setDb(clearDatabase());
          setOtdrResult(null);
          setSelectedSiteId(null);
          setSelectedJbId(null);
          setSelectedMarkerId(null);
        }}
        teamRoomId={teamRoomId}
        teamSyncStatus={teamSyncStatus}
        lastSyncedAt={lastSyncedAt}
        onChangeTeamRoom={handleChangeTeamRoom}
        onManualTeamSync={handleManualTeamSync}
        authUser={authUser}
        onTeamLogout={handleTeamLogout}
      />

      <SaveRouteModal
        open={saveRouteModalOpen}
        distanceMeters={measureDistanceMeters}
        pointCount={measurePoints.length}
        isSnappedToRoad={measureSnapped}
        onClose={() => setSaveRouteModalOpen(false)}
        onConfirm={handleConfirmSaveRoute}
      />

      <PhotoLightbox payload={lightboxPayload} onClose={() => setLightboxPayload(null)} />
    </div>
  );
}
