import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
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

export const BOOTSTRAP_ADMIN_EMAIL = 'pankajsingha303@gmail.com';
export const BOOTSTRAP_ADMIN_EMAILS = ['pankajsingha303@gmail.com'];

export function isBootstrapAdminEmail(email?: string | null, emailVerified?: boolean): boolean {
  if (!emailVerified || !email) return false;
  return BOOTSTRAP_ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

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

export function formatFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Email Sign In to log in.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google Sign-In popup was closed before completing authentication.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Browser blocked the Google Sign-In popup. Please allow popups for this site and retry.';
  }
  if (raw.includes('auth/cancelled-popup-request')) {
    return 'Sign-in popup was superseded. Please try again.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'This sign-in provider is not enabled yet in Firebase Authentication Console (enable Email/Password and Google sign-in methods).';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'this domain';
    return `Domain "${host}" is not authorized for Firebase Authentication yet. Complete AI Studio Firebase setup or add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error reaching Firebase Authentication. Check your internet connection.';
  }
  return raw || 'Authentication failed.';
}

export async function signInWithGooglePopup(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInWithEmailCredentials(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmailCredentials(
  email: string,
  password: string,
  username: string
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = username.trim().slice(0, 48) || email.split('@')[0] || 'Himalayan Explorer';
  await updateProfile(result.user, { displayName: cleanName });
  await sendEmailVerification(result.user).catch(() => {});
  return result.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Sign in first to resend a verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function refreshFirebaseUser(): Promise<User | null> {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  return auth.currentUser;
}

export async function updateFirebaseDisplayName(displayName: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanName = displayName.trim().slice(0, 48);
  if (!cleanName) return;
  await updateProfile(auth.currentUser, { displayName: cleanName }).catch(() => {});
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

export async function resolveAdminStatus(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (isBootstrapAdminEmail(user.email, user.emailVerified)) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

const profileSyncInFlight = new Map<string, Promise<PlayerProfile>>();

export async function syncUserProfileToFirestore(profile: PlayerProfile): Promise<PlayerProfile> {
  if (!auth.currentUser) return profile;
  const uid = auth.currentUser.uid;

  const existingPromise = profileSyncInFlight.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const runSync = (async (): Promise<PlayerProfile> => {
    const rawUsername = profile.username.trim().slice(0, 48);
    const safeUsername = rawUsername.length >= 2 ? rawUsername : 'Himalayan Explorer';
    const publicPath = `users/${uid}`;
    const publicRef = doc(db, 'users', uid);
    const isAdmin = await resolveAdminStatus(auth.currentUser!);
    let mergedProfile: PlayerProfile = {
      ...profile,
      username: safeUsername,
      emailVerified: Boolean(auth.currentUser?.emailVerified),
      isAdmin,
    };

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

        const normalizedMode: AdventureMode =
          data.adventureMode === 'Solo Adventure' ||
          data.adventureMode === 'Team Adventure' ||
          data.adventureMode === 'Expedition Challenge'
            ? data.adventureMode
            : mergedProfile.adventureMode;
        const normalizedDifficulty: DifficultyLevel =
          data.difficulty === 'Beginner' ||
          data.difficulty === 'Explorer' ||
          data.difficulty === 'Legendary'
            ? data.difficulty
            : mergedProfile.difficulty;

        const safePersistedName =
          mergedProfile.username.trim().length >= 2
            ? mergedProfile.username.trim().slice(0, 48)
            : String(data.username || safeUsername).trim().slice(0, 48) || 'Himalayan Explorer';
        const boundedXp = Math.min(1000000, Math.max(0, persistedXp));
        const boundedLevel = Math.min(200, Math.max(1, persistedLevel));
        const boundedStreak = Math.min(3650, Math.max(0, persistedStreak));

        mergedProfile = {
          ...mergedProfile,
          username: safePersistedName.length >= 2 ? safePersistedName : 'Himalayan Explorer',
          passportId: persistedPassportId,
          xp: boundedXp,
          level: boundedLevel,
          streakDays: boundedStreak,
          adventureMode: normalizedMode,
          difficulty: normalizedDifficulty,
          avatarUrl: mergedProfile.avatarUrl || String(data.avatarUrl || ''),
          teamId: mergedProfile.teamId || (typeof data.teamId === 'string' ? data.teamId : undefined),
        };

        await updateDoc(publicRef, {
          username: mergedProfile.username,
          avatarUrl: (mergedProfile.avatarUrl || '').slice(0, 512),
          xp: boundedXp,
          level: boundedLevel,
          streakDays: boundedStreak,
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
          xp: Math.min(1000000, Math.max(0, Math.round(mergedProfile.xp))),
          level: Math.min(200, Math.max(1, Math.round(mergedProfile.level))),
          streakDays: Math.min(3650, Math.max(0, Math.round(mergedProfile.streakDays))),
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
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  if (stamp) {
    const safeLocId = stamp.locationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'checkpoint';
    const progressId = `${uid}_${safeLocId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
    const progressPath = `progress/${progressId}`;
    const rawStampCode = (stamp.stampCode || '').trim().slice(0, 64);
    const safeStampCode = rawStampCode.length >= 2 ? rawStampCode : 'DQ-STAMP';
    try {
      await setDoc(doc(db, 'progress', progressId), {
        id: progressId,
        uid,
        locationId: safeLocId,
        xpAwarded: Math.min(5000, Math.max(0, Math.round(stamp.xpAwarded))),
        stampCode: safeStampCode,
        unlockedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, progressPath);
    }
  }

  const leaderboardPath = `leaderboard/${uid}`;
  const rawLeadName = profile.username.trim().slice(0, 48);
  const safeLeadName = rawLeadName.length >= 2 ? rawLeadName : 'Explorer';
  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      username: safeLeadName,
      xp: Math.min(1000000, Math.max(0, Math.round(profile.xp))),
      level: Math.min(200, Math.max(1, Math.round(profile.level))),
      stampsCount: Math.min(100, Math.max(0, Math.round(stampsCount))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, leaderboardPath);
  }
}

export async function logSubmissionToFirestore(params: {
  locationId: string;
  method: 'riddle' | 'gps' | 'scanner' | 'qr';
  status: 'verified' | 'rejected' | 'flagged';
  distanceMeters?: number | null;
}): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const cleanLoc = params.locationId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const subId = `${uid}_${cleanLoc}_${Date.now()}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `submissions/${subId}`;
  try {
    await setDoc(doc(db, 'submissions', subId), {
      id: subId,
      uid,
      locationId: cleanLoc,
      method: params.method,
      status: params.status,
      ...(typeof params.distanceMeters === 'number' && Number.isFinite(params.distanceMeters)
        ? { distanceMeters: Math.max(0, Math.min(25000000, params.distanceMeters)) }
        : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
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
        method: 'scanner+gps',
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
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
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
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  const safeId = locId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `locations/${safeId}`;
  try {
    await deleteDoc(doc(db, 'locations', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncEventToFirestore(evt: FestivalEvent): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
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

export async function deleteEventFromFirestore(eventId: string): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  const safeId = eventId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `events/${safeId}`;
  try {
    await deleteDoc(doc(db, 'events', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncTeamToFirestore(team: TeamInfo): Promise<void> {
  if (!auth.currentUser) return;
  const safeId = team.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `teams/${safeId}`;
  const rawTeamName = team.name.trim().slice(0, 64);
  const safeTeamName = rawTeamName.length >= 2 ? rawTeamName : 'Trail Team';
  try {
    await setDoc(doc(db, 'teams', safeId), {
      id: safeId,
      name: safeTeamName,
      leaderUid: auth.currentUser.uid,
      totalXp: Math.min(10000000, Math.max(0, Math.round(team.totalXp))),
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
    emailVerified: Boolean(user.emailVerified),
    isAdmin: isBootstrapAdminEmail(user.email, user.emailVerified),
  };
}
