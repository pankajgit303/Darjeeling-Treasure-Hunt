import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signOut,
  signInWithPopup,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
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
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AdventureMode,
  DestinationLocation,
  DifficultyLevel,
  FestivalEvent,
  LeaderboardEntry,
  PassportStamp,
  PlayerProfile,
  TeamInfo,
} from '../types/quest';
import { generatePassportId } from '../utils/questLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const BOOTSTRAP_ADMIN_EMAIL = 'pankajsingha480@gmail.com';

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
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testFirestoreConnection();

export async function signInWithGooglePopup(): Promise<User> {
  const provider = new GoogleAuthProvider();
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInWithEmailCredentials(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email, password);
  return result.user;
}

export async function registerWithEmailCredentials(
  email: string,
  password: string,
  username: string
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(result.user, { displayName: username.trim().slice(0, 48) });
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function uploadPlayerAvatar(uid: string, file: File): Promise<string> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const avatarRef = ref(storage, `avatars/${uid}/${Date.now()}_${safeName}`);
  await uploadBytes(avatarRef, file);
  const url = await getDownloadURL(avatarRef);
  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { photoURL: url });
  }
  return url;
}

const profileSyncInFlight = new Map<string, Promise<PlayerProfile>>();

export async function syncUserProfileToFirestore(profile: PlayerProfile): Promise<PlayerProfile> {
  if (!auth.currentUser || profile.isDemo) return profile;
  const uid = auth.currentUser.uid;

  const existingPromise = profileSyncInFlight.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const runSync = (async (): Promise<PlayerProfile> => {
    const safeUsername = profile.username.trim().slice(0, 48) || 'Himalayan Explorer';
    const publicPath = `users/${uid}`;
    const publicRef = doc(db, 'users', uid);
    let mergedProfile = { ...profile, username: safeUsername };

    try {
      let existingUserSnap;
      try {
        existingUserSnap = await getDocFromServer(publicRef);
      } catch {
        existingUserSnap = await getDoc(publicRef);
      }

      if (existingUserSnap.exists()) {
        const data = existingUserSnap.data();
        const persistedPassportId =
          typeof data.passportId === 'string' && data.passportId.length >= 4
            ? data.passportId
            : profile.passportId || generatePassportId(uid);
        const persistedXp =
          typeof data.xp === 'number' ? Math.max(profile.xp, Math.round(data.xp)) : Math.max(0, Math.round(profile.xp));
        const persistedLevel =
          typeof data.level === 'number' ? Math.max(profile.level, Math.round(data.level)) : Math.max(1, Math.round(profile.level));
        const persistedStreak =
          typeof data.streakDays === 'number' ? Math.max(profile.streakDays, Math.round(data.streakDays)) : Math.max(1, Math.round(profile.streakDays));

        mergedProfile = {
          ...mergedProfile,
          passportId: persistedPassportId,
          xp: persistedXp,
          level: persistedLevel,
          streakDays: persistedStreak,
          avatarUrl: mergedProfile.avatarUrl || String(data.avatarUrl || ''),
        };

        await updateDoc(publicRef, {
          username: mergedProfile.username,
          avatarUrl: (mergedProfile.avatarUrl || '').slice(0, 512),
          xp: persistedXp,
          level: persistedLevel,
          streakDays: persistedStreak,
          adventureMode: mergedProfile.adventureMode,
          difficulty: mergedProfile.difficulty,
          ...(mergedProfile.teamId ? { teamId: mergedProfile.teamId.slice(0, 128) } : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(publicRef, {
          uid,
          username: safeUsername,
          avatarUrl: (mergedProfile.avatarUrl || '').slice(0, 512),
          passportId: mergedProfile.passportId || generatePassportId(uid),
          xp: Math.max(0, Math.round(mergedProfile.xp)),
          level: Math.max(1, Math.round(mergedProfile.level)),
          streakDays: Math.max(0, Math.round(mergedProfile.streakDays)),
          adventureMode: mergedProfile.adventureMode,
          difficulty: mergedProfile.difficulty,
          ...(mergedProfile.teamId ? { teamId: mergedProfile.teamId.slice(0, 128) } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, publicPath);
    }

    if (auth.currentUser?.email) {
      const privatePath = `users/${uid}/private/info`;
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const safeEmail = auth.currentUser.email.slice(0, 254);

      try {
        let existingSnap;
        try {
          existingSnap = await getDocFromServer(privateRef);
        } catch {
          existingSnap = await getDoc(privateRef);
        }

        if (!existingSnap.exists()) {
          await setDoc(privateRef, {
            uid,
            email: safeEmail,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (existingSnap.data().email !== safeEmail) {
          await updateDoc(privateRef, {
            email: safeEmail,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, privatePath);
      }
    }

    return mergedProfile;
  })().finally(() => {
    profileSyncInFlight.delete(uid);
  });

  profileSyncInFlight.set(uid, runSync);
  return runSync;
}

export async function syncStampAndLeaderboardToFirestore(
  profile: PlayerProfile,
  stamp: PassportStamp | null,
  stampsCount: number
): Promise<void> {
  if (!auth.currentUser || profile.isDemo) return;
  const uid = auth.currentUser.uid;
  if (stamp) {
    const progressId = `${uid}_${stamp.locationId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const progressPath = `progress/${progressId}`;
    try {
      await setDoc(doc(db, 'progress', progressId), {
        id: progressId,
        uid,
        locationId: stamp.locationId,
        xpAwarded: Math.max(0, Math.round(stamp.xpAwarded)),
        stampCode: stamp.stampCode.slice(0, 64),
        unlockedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, progressPath);
    }
  }

  const leaderboardPath = `leaderboard/${uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      username: profile.username.trim().slice(0, 48) || 'Explorer',
      xp: Math.max(0, Math.round(profile.xp)),
      level: Math.max(1, Math.round(profile.level)),
      stampsCount: Math.max(0, Math.round(stampsCount)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, leaderboardPath);
  }
}

export async function fetchUserProgressFromFirestore(
  uid: string,
  locations: DestinationLocation[] = []
): Promise<PassportStamp[]> {
  const path = 'progress';
  try {
    const q = query(collection(db, path), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const locId = String(data.locationId || '');
      const loc = locations.find((l) => l.id === locId);
      const ts = data.unlockedAt instanceof Timestamp ? data.unlockedAt.toDate().toISOString() : new Date().toISOString();
      return {
        locationId: locId,
        locationName: loc?.name || locId,
        stampCode: String(data.stampCode || ''),
        unlockedAt: ts,
        xpAwarded: Number(data.xpAwarded || 0),
        method: 'riddle+gps',
        elevationMeters: loc?.elevationMeters ?? 2150,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchLeaderboardFromFirestore(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy('xp', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        username: String(data.username || 'Explorer'),
        xp: Number(data.xp || 0),
        level: Number(data.level || 1),
        stampsCount: Number(data.stampsCount || 0),
        mode: 'Expedition Challenge' as AdventureMode,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function syncLocationToFirestore(loc: DestinationLocation): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified || auth.currentUser.email !== BOOTSTRAP_ADMIN_EMAIL) {
    return;
  }
  const safeId = loc.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `locations/${safeId}`;
  try {
    await setDoc(doc(db, 'locations', safeId), {
      id: safeId,
      name: loc.name.slice(0, 120),
      lat: Number(loc.coords.lat),
      lng: Number(loc.coords.lng),
      elevationMeters: Math.round(loc.elevationMeters),
      difficulty: loc.difficulty,
      xpReward: Math.max(10, Math.round(loc.baseXp)),
      historySummary: loc.historySummary.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteLocationFromFirestore(locId: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified || auth.currentUser.email !== BOOTSTRAP_ADMIN_EMAIL) {
    return;
  }
  const safeId = locId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `locations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'locations', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncEventToFirestore(evt: FestivalEvent): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified || auth.currentUser.email !== BOOTSTRAP_ADMIN_EMAIL) {
    return;
  }
  const safeId = evt.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `events/${safeId}`;
  try {
    await setDoc(doc(db, 'events', safeId), {
      id: safeId,
      title: evt.title.slice(0, 120),
      venue: evt.venue.slice(0, 120),
      active: Boolean(evt.active),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncTeamToFirestore(team: TeamInfo): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = team.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `teams/${safeId}`;
  try {
    await setDoc(doc(db, 'teams', safeId), {
      id: safeId,
      name: team.name.slice(0, 64),
      leaderUid: auth.currentUser.uid,
      totalXp: Math.max(0, Math.round(team.totalXp)),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function buildProfileFromFirebaseUser(
  user: User,
  mode: AdventureMode = 'Expedition Challenge',
  difficulty: DifficultyLevel = 'Explorer'
): PlayerProfile {
  return {
    uid: user.uid,
    username: user.displayName || user.email?.split('@')[0] || 'Himalayan Explorer',
    email: user.email || '',
    avatarUrl: user.photoURL || '',
    passportId: generatePassportId(user.uid),
    xp: 0,
    level: 1,
    streakDays: 1,
    adventureMode: mode,
    difficulty,
    language: 'en',
    isDemo: false,
    isAdmin: Boolean(user.emailVerified && user.email === BOOTSTRAP_ADMIN_EMAIL),
  };
}
