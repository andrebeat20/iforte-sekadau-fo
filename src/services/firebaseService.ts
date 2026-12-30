import type { FieldDatabase } from '../types/field';
import { DB_VERSION } from './storageService';

export interface FirebaseUserInfo {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

// Lazy singleton so Firebase SDK is never loaded/initialized unless configured and requested
let initPromise: Promise<{
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
}> | null = null;

async function getFirebaseClients() {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Konfigurasi Firebase belum diisi di file .env (VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, dll).'
    );
  }
  if (!initPromise) {
    initPromise = (async () => {
      const [{ initializeApp, getApps }, { getAuth }, { getFirestore }] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);
      const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
      return {
        auth: getAuth(app),
        db: getFirestore(app),
      };
    })();
  }
  return initPromise;
}

export async function subscribeAuthState(
  callback: (user: FirebaseUserInfo | null) => void
): Promise<() => void> {
  if (!isFirebaseConfigured()) {
    callback(null);
    return () => {};
  }
  const { auth } = await getFirebaseClients();
  const { onAuthStateChanged } = await import('firebase/auth');
  return onAuthStateChanged(auth, (u) => {
    if (!u) {
      callback(null);
    } else {
      callback({
        uid: u.uid,
        displayName: u.displayName,
        email: u.email,
        photoURL: u.photoURL,
      });
    }
  });
}

export async function signInWithGoogle(): Promise<FirebaseUserInfo> {
  const { auth } = await getFirebaseClients();
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  const u = cred.user;
  return {
    uid: u.uid,
    displayName: u.displayName,
    email: u.email,
    photoURL: u.photoURL,
  };
}

export async function signOutFirebase(): Promise<void> {
  const { auth } = await getFirebaseClients();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
}

export async function pushDatabaseToCloud(uid: string, data: FieldDatabase): Promise<void> {
  const { db } = await getFirebaseClients();
  const { doc, setDoc } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'fieldData', 'sekadau_koridor');
  await setDoc(ref, {
    ...data,
    version: DB_VERSION,
    updatedAt: Date.now(),
  });
}

export async function pullDatabaseFromCloud(uid: string): Promise<FieldDatabase | null> {
  const { db } = await getFirebaseClients();
  const { doc, getDoc } = await import('firebase/firestore');
  const ref = doc(db, 'users', uid, 'fieldData', 'sekadau_koridor');
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const raw = snap.data() as Partial<FieldDatabase>;
  return {
    version: typeof raw.version === 'number' ? raw.version : DB_VERSION,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    sites: Array.isArray(raw.sites) ? raw.sites : [],
    backboneSegments: Array.isArray(raw.backboneSegments) ? raw.backboneSegments : [],
    jointboxes: Array.isArray(raw.jointboxes) ? raw.jointboxes : [],
    markers: Array.isArray(raw.markers) ? raw.markers : [],
    savedRoutes: Array.isArray(raw.savedRoutes) ? raw.savedRoutes : [],
    tickets: Array.isArray(raw.tickets) ? raw.tickets : [],
  };
}
