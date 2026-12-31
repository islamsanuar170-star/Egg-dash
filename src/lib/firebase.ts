import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SaveData } from '../game/types';

export const GMAIL_SCOPES = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
] as const;

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of GMAIL_SCOPES) {
  provider.addScope(scope);
}

// Keep OAuth access token strictly in memory (never localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connection check (non-blocking)
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function initAuth(
  onAuthChange: (user: User | null, accessToken: string | null) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if (!isSigningIn) {
        onAuthChange(user, cachedAccessToken);
      }
    } else {
      cachedAccessToken = null;
      onAuthChange(null, null);
    }
  });
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Sign-In');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export async function logout(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
}

function clampDisplayName(user: User): string {
  const raw = (user.displayName || user.email?.split('@')[0] || 'Player').trim();
  return (raw || 'Player').slice(0, 64);
}

export interface CloudLeaderboardRow {
  uid: string;
  displayName: string;
  coins: number;
  speedStat: number;
  rebirths: number;
  discoveredCount: number;
}

export async function syncCloudProfileAndSave(save: SaveData): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first.');
  if (!user.emailVerified) throw new Error('Google account email must be verified.');

  const uid = user.uid;
  const displayName = clampDisplayName(user);
  const safeCoins = Math.max(0, Number.isFinite(save.coins) ? save.coins : 0);
  const safeSpeed = Math.max(0, Number.isFinite(save.speedStat) ? save.speedStat : 0);
  const safeRebirths = Math.max(0, Number.isFinite(save.rebirths) ? Math.floor(save.rebirths) : 0);
  const discoveredCount = Math.min(200, Math.max(0, save.discoveredPets?.length ?? 0));

  const profilePath = `users/${uid}/public/profile`;
  try {
    const profileRef = doc(db, 'users', uid, 'public', 'profile');
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      await updateDoc(profileRef, { displayName, updatedAt: serverTimestamp() });
    } else {
      await setDoc(profileRef, { uid, displayName, updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  const savePath = `users/${uid}/private/save`;
  try {
    const saveRef = doc(db, 'users', uid, 'private', 'save');
    const snap = await getDoc(saveRef);
    const compactSave: Record<string, unknown> = {
      version: save.version,
      coins: safeCoins,
      totalCoinsEarned: Math.max(0, Number.isFinite(save.totalCoinsEarned) ? save.totalCoinsEarned : 0),
      speedStat: safeSpeed,
      rebirths: safeRebirths,
      treadmillId: save.treadmillId,
      ownedTreadmills: save.ownedTreadmills,
      trailId: save.trailId,
      ownedTrails: save.ownedTrails,
      mountId: save.mountId,
      ownedMounts: save.ownedMounts,
      ownedGear: save.ownedGear,
      equippedGearId: save.equippedGearId,
      penLevel: save.penLevel,
      baseUpgrades: save.baseUpgrades,
      pets: save.pets,
      hatchingEggs: save.hatchingEggs,
      discoveredPets: save.discoveredPets,
      claimedPetRewards: save.claimedPetRewards,
      claimedZoneRewards: save.claimedZoneRewards,
      calendarDay: save.calendarDay,
      lastCalendarClaimTime: save.lastCalendarClaimTime,
      highestSeenTime: save.highestSeenTime,
      playtimeSec: save.playtimeSec,
      claimedPlaytimeGifts: save.claimedPlaytimeGifts,
      lastSpinTime: save.lastSpinTime,
      usedCodes: save.usedCodes,
      quests: save.quests,
      lastQuestResetDay: save.lastQuestResetDay,
      stats: save.stats,
      customise: save.customise,
      tutorialDone: save.tutorialDone,
      lastSavedAt: Date.now(),
      snowBells: save.snowBells,
      candy: save.candy,
      bossTokens: save.bossTokens,
      stormCrystals: save.stormCrystals,
      pearls: save.pearls,
      relics: save.relics,
      mutationPotions: save.mutationPotions,
      ownedRods: save.ownedRods,
      equippedRodId: save.equippedRodId,
      alienShipRepaired: save.alienShipRepaired,
      bossWins: save.bossWins,
      catchesCount: save.catchesCount,
      ownedHats: save.ownedHats,
      ownedOutfits: save.ownedOutfits,
      ownedFloorColors: save.ownedFloorColors,
      ownedFenceColors: save.ownedFenceColors,
    };

    if (snap.exists()) {
      await updateDoc(saveRef, {
        email: (user.email ?? '').slice(0, 200),
        coins: safeCoins,
        speedStat: safeSpeed,
        rebirths: safeRebirths,
        discoveredCount,
        saveData: compactSave,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(saveRef, {
        ownerUid: uid,
        email: (user.email ?? '').slice(0, 200),
        coins: safeCoins,
        speedStat: safeSpeed,
        rebirths: safeRebirths,
        discoveredCount,
        saveData: compactSave,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }

  const lbPath = `leaderboard/${uid}`;
  try {
    const lbRef = doc(db, 'leaderboard', uid);
    const snap = await getDoc(lbRef);
    if (snap.exists()) {
      await updateDoc(lbRef, {
        displayName,
        coins: safeCoins,
        speedStat: safeSpeed,
        rebirths: safeRebirths,
        discoveredCount,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(lbRef, {
        uid,
        displayName,
        coins: safeCoins,
        speedStat: safeSpeed,
        rebirths: safeRebirths,
        discoveredCount,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function loadCloudSave(): Promise<Partial<SaveData> | null> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in with Google first.');
  const path = `users/${user.uid}/private/save`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid, 'private', 'save'));
    if (!snap.exists()) return null;
    const data = snap.data() as { saveData?: Partial<SaveData> };
    return data.saveData ?? null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCloudLeaderboard(): Promise<CloudLeaderboardRow[]> {
  if (!auth.currentUser) return [];
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy('coins', 'desc'), limit(20));
    const res = await getDocs(q);
    return res.docs.map((d) => {
      const data = d.data() as CloudLeaderboardRow;
      return {
        uid: data.uid,
        displayName: data.displayName,
        coins: data.coins,
        speedStat: data.speedStat,
        rebirths: data.rebirths,
        discoveredCount: data.discoveredCount,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
