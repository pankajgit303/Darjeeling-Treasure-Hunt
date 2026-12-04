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
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { DARJEELING_LOCATIONS } from '../data/darjeelingLocations';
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
import {
  buildClueDocId,
  CLUE_COST_CREDITS,
  ClueNumber,
  sanitizeLocationDocSegment,
} from '../utils/clueCredits';
import {
  WELCOME_CREDITS,
  buildCluePurchaseTxId,
  buildDailyBonusTxId,
  buildMysteryRewardTxId,
  buildWelcomeTxId,
  evaluateWelcomeBonusClaimEligibility,
  evaluateWelcomeCreditsForProfile,
  getIstDateKey,
  isValidVerificationMethodForMysteryCredits,
} from '../utils/creditSystem';
import { calculateLevelFromXp, generatePassportId, normalizeDifficulty } from '../utils/questLogic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const BOOTSTRAP_ADMIN_EMAIL = 'barmanrakesh123ra@gmail.com';
export const BOOTSTRAP_ADMIN_EMAILS = [
  'barmanrakesh123ra@gmail.com',
  'pankajsingha303@gmail.com',
];

export const AVATAR_MAX_LENGTH = 24576;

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

  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
      if (parsed && typeof parsed.error === 'string') {
        const inner = parsed.error;
        if (inner.includes('Quota exceeded')) {
          return 'Firestore daily free-tier quota exceeded. Quota resets tomorrow; please try again later.';
        }
        if (inner.includes('Missing or insufficient permissions') || inner.includes('permission-denied')) {
          return `Signed in with Google, but Firestore denied access (${parsed.path || 'profile'}). Please check Firestore rules or contact the organizer.`;
        }
        if (inner.includes('the client is offline') || inner.includes('unavailable')) {
          return 'Signed in, but the Firestore database could not be reached right now. Check your connection and retry.';
        }
        return inner;
      }
    } catch {
      // Fall through to standard auth error matching
    }
  }

  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Email Sign In to log in.';
  }
  if (raw.includes('auth/account-exists-with-different-credential')) {
    return 'An account already exists with this email using Email & Password. Sign in with Email & Password instead.';
  }
  if (raw.includes('auth/credential-already-in-use')) {
    return 'This Google account is already linked to another explorer profile.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (raw.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (raw.includes('auth/user-disabled')) {
    return 'This account has been disabled. Contact the expedition organizer for assistance.';
  }
  if (raw.includes('auth/user-token-expired')) {
    return 'Your authentication session expired. Please sign in again.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google Sign-In popup was closed before completing authentication.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Browser blocked the Google Sign-In popup. Allow popups for this site (or open in a new browser tab) and retry.';
  }
  if (raw.includes('auth/cancelled-popup-request')) {
    return 'Sign-in popup was superseded by another request. Please click Continue with Google once more.';
  }
  if (raw.includes('auth/web-storage-unsupported')) {
    return 'Browser storage or third-party cookies required for Google Sign-In are blocked. Enable cookies/storage for this site or open in a new tab.';
  }
  if (raw.includes('auth/operation-not-supported-in-this-environment')) {
    return 'Google Sign-In popup is not supported in this browser environment. Try opening the app in a standard browser tab.';
  }
  if (
    raw.includes('auth/operation-not-allowed') ||
    raw.includes('auth/admin-restricted-operation') ||
    raw.includes('PASSWORD_LOGIN_DISABLED')
  ) {
    return 'Email/Password sign-in is not enabled yet in Firebase Authentication Console. Use "Continue with Google" above, or enable Email/Password under Firebase Console → Authentication → Sign-in method.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a moment before trying again.';
  }
  if (raw.includes('auth/unauthorized-domain') || raw.includes('auth/unauthorized-continue-uri')) {
    const host =
      typeof window !== 'undefined' && window.location?.hostname
        ? window.location.hostname
        : 'this domain';
    return `Domain "${host}" is not authorized for Firebase Authentication yet. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains, or click "Continue as Guest" below to play immediately.`;
  }
  if (raw.includes('auth/configuration-not-found') || raw.includes('CONFIGURATION_NOT_FOUND')) {
    return 'Firebase Authentication is not set up for this project yet. Open Firebase Console → Authentication → click "Get started", then under Sign-in method enable Google (and Email/Password). Or click "Continue as Guest" to play now.';
  }
  if (raw.includes('auth/invalid-api-key') || raw.includes('auth/app-not-authorized')) {
    return 'Firebase Authentication app configuration error. Verify your Firebase project API key and authorized web app settings.';
  }
  if (raw.includes('auth/internal-error')) {
    return 'Google Sign-In encountered a browser popup or iframe error (auth/internal-error). Allow popups and third-party cookies, or open the app in a new tab and try again.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error reaching Firebase Authentication. Check your internet connection.';
  }
  return raw || 'Authentication failed.';
}

export function warmUpGooglePopupResolver(): void {
  if (typeof window === 'undefined') return;
  const authInternal = auth as unknown as {
    _popupRedirectResolver?: {
      _initialize?: (authInstance: typeof auth) => Promise<unknown>;
    };
  };
  if (typeof authInternal._popupRedirectResolver?._initialize === 'function') {
    void authInternal._popupRedirectResolver._initialize(auth).catch(() => {});
  }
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
  const cleanName = username.trim().slice(0, 48) || email.split('@')[0] || 'Cloudspire Explorer';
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

async function compressAvatarFile(file: File): Promise<{ blob: Blob | null; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or unsupported image format.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable for image processing.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - minSide) / 2));
        const sy = Math.max(0, Math.floor((img.height - minSide) / 2));
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > AVATAR_MAX_LENGTH && quality > 0.3) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        canvas.toBlob(
          (blob) => {
            resolve({ blob, dataUrl: dataUrl.slice(0, AVATAR_MAX_LENGTH) });
          },
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadPlayerAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, or WEBP).');
  }

  const { blob, dataUrl } = await compressAvatarFile(file);

  if (!auth.currentUser) {
    if (dataUrl && dataUrl.length <= AVATAR_MAX_LENGTH) {
      return dataUrl;
    }
    throw new Error('Avatar image could not be compressed within size limits.');
  }

  try {
    const uploadTarget = blob || file;
    const avatarRef = ref(storage, `avatars/${uid}/${Date.now()}_avatar.jpg`);
    await Promise.race([
      uploadBytes(avatarRef, uploadTarget),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Storage upload timed out')), 7000)
      ),
    ]);
    const url = await getDownloadURL(avatarRef);
    if (auth.currentUser && url.length <= 1024) {
      await updateProfile(auth.currentUser, { photoURL: url }).catch(() => {});
    }
    return url;
  } catch (storageErr) {
    // Graceful persistent fallback: return compressed JPEG data URL bounded to AVATAR_MAX_LENGTH
    if (dataUrl && dataUrl.length <= AVATAR_MAX_LENGTH) {
      console.warn('Using compressed avatar fallback because Firebase Storage was unavailable:', storageErr);
      return dataUrl;
    }
    throw new Error('Avatar image could not be uploaded or compressed within size limits.');
  }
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

function sanitizeAvatarUrl(raw?: string | null): string {
  const clean = (raw || '').trim();
  if (!clean || clean.length > AVATAR_MAX_LENGTH) return '';
  return clean;
}

const profileSyncInFlight = new Map<string, Promise<PlayerProfile>>();
const userCreditTxQueues = new Map<string, Promise<unknown>>();

function enqueueUserCreditTx<T>(uid: string, task: () => Promise<T>): Promise<T> {
  const prev = userCreditTxQueues.get(uid) || Promise.resolve();
  const run = prev.then(task, task);
  const cleanup = run.then(
    () => {
      if (userCreditTxQueues.get(uid) === cleanup) {
        userCreditTxQueues.delete(uid);
      }
    },
    () => {
      if (userCreditTxQueues.get(uid) === cleanup) {
        userCreditTxQueues.delete(uid);
      }
    }
  );
  userCreditTxQueues.set(uid, cleanup);
  return run;
}

export async function syncUserProfileToFirestore(
  profile: PlayerProfile,
  options?: { preferIncomingSettings?: boolean; overwriteIdentity?: boolean }
): Promise<PlayerProfile> {
  if (!auth.currentUser) return profile;
  const uid = auth.currentUser.uid;

  const existingPromise = profileSyncInFlight.get(uid);
  if (existingPromise) {
    if (!options?.preferIncomingSettings && !options?.overwriteIdentity) {
      return existingPromise;
    }
    await existingPromise.catch(() => undefined);
  }

  const runSync = (async (): Promise<PlayerProfile> => {
    const rawUsername = profile.username.trim().slice(0, 48);
    const safeUsername = rawUsername.length >= 2 ? rawUsername : 'Cloudspire Explorer';
    const publicPath = `users/${uid}`;
    const publicRef = doc(db, 'users', uid);
    const welcomeTxId = buildWelcomeTxId();
    const welcomeRef = doc(db, 'users', uid, 'creditTransactions', welcomeTxId);
    const isAdmin = await resolveAdminStatus(auth.currentUser!);
    let mergedProfile: PlayerProfile = {
      ...profile,
      username: safeUsername,
      difficulty: normalizeDifficulty(profile.difficulty),
      avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
      emailVerified: Boolean(auth.currentUser?.emailVerified),
      isAdmin,
    };

    try {
      const txResult = await enqueueUserCreditTx(uid, () =>
        runTransaction(db, async (tx) => {
          const [existingUserSnap, welcomeSnap] = await Promise.all([
            tx.get(publicRef),
            tx.get(welcomeRef),
          ]);

          if (existingUserSnap.exists()) {
            const data = existingUserSnap.data();
            const persistedPassportId =
              typeof data.passportId === 'string' && data.passportId.length >= 4
                ? data.passportId
                : profile.passportId || generatePassportId(uid);
            const authoritativeXp =
              typeof data.xp === 'number' && Number.isFinite(data.xp)
                ? Math.min(1000000, Math.max(0, Math.round(data.xp)))
                : 0;
            const authoritativeLevel =
              typeof data.level === 'number' && Number.isFinite(data.level)
                ? Math.min(200, Math.max(1, Math.round(data.level)))
                : calculateLevelFromXp(authoritativeXp);
            const persistedStreak =
              typeof data.streakDays === 'number'
                ? Math.max(Math.round(profile.streakDays || 1), Math.round(data.streakDays))
                : Math.max(1, Math.round(profile.streakDays || 1));

            const normalizedMode: AdventureMode =
              options?.preferIncomingSettings
                ? mergedProfile.adventureMode
                : data.adventureMode === 'Solo Adventure' ||
                    data.adventureMode === 'Team Adventure' ||
                    data.adventureMode === 'Expedition Challenge'
                  ? data.adventureMode
                  : mergedProfile.adventureMode;
            const normalizedDifficulty: DifficultyLevel = options?.preferIncomingSettings
              ? normalizeDifficulty(mergedProfile.difficulty)
              : normalizeDifficulty(
                  typeof data.difficulty === 'string' ? data.difficulty : mergedProfile.difficulty
                );

            const storedName = String(data.username || '').trim().slice(0, 48);
            const safePersistedName =
              options?.overwriteIdentity && mergedProfile.username.trim().length >= 2
                ? mergedProfile.username.trim().slice(0, 48)
                : storedName.length >= 2
                  ? storedName
                  : safeUsername;
            const boundedStreak = Math.min(3650, Math.max(0, persistedStreak));

            const resolvedAvatar = options?.overwriteIdentity
              ? sanitizeAvatarUrl(mergedProfile.avatarUrl) ||
                sanitizeAvatarUrl(String(data.avatarUrl || ''))
              : sanitizeAvatarUrl(String(data.avatarUrl || '')) ||
                sanitizeAvatarUrl(mergedProfile.avatarUrl);

            const nextTeamId =
              mergedProfile.teamId ||
              (typeof data.teamId === 'string' ? data.teamId : undefined);

            const welcomeDecision = evaluateWelcomeCreditsForProfile({
              userExists: true,
              welcomeTxExists: welcomeSnap.exists(),
              welcomeBonusClaimedField:
                typeof data.welcomeBonusClaimed === 'boolean'
                  ? data.welcomeBonusClaimed
                  : undefined,
            });

            tx.update(publicRef, {
              username: safePersistedName.length >= 2 ? safePersistedName : 'Cloudspire Explorer',
              avatarUrl: sanitizeAvatarUrl(resolvedAvatar),
              xp: authoritativeXp,
              level: authoritativeLevel,
              streakDays: boundedStreak,
              adventureMode: normalizedMode,
              difficulty: normalizedDifficulty,
              ...(typeof data.welcomeBonusClaimed === 'boolean'
                ? { welcomeBonusClaimed: data.welcomeBonusClaimed }
                : {}),
              ...(nextTeamId ? { teamId: nextTeamId.slice(0, 128) } : {}),
              updatedAt: serverTimestamp(),
            });

            return {
              username: safePersistedName.length >= 2 ? safePersistedName : 'Cloudspire Explorer',
              passportId: persistedPassportId,
              xp: authoritativeXp,
              level: authoritativeLevel,
              streakDays: boundedStreak,
              adventureMode: normalizedMode,
              difficulty: normalizedDifficulty,
              avatarUrl: resolvedAvatar,
              welcomeBonusClaimed: welcomeDecision.welcomeBonusClaimed,
              teamId: nextTeamId,
            };
          }

          const welcomeDecision = evaluateWelcomeCreditsForProfile({
            userExists: false,
            welcomeTxExists: welcomeSnap.exists(),
          });
          const initialXp = welcomeDecision.initialXp;
          const initialLevel = 1;
          const boundedStreak = Math.min(3650, Math.max(1, Math.round(mergedProfile.streakDays || 1)));
          const resolvedPassportId = mergedProfile.passportId || generatePassportId(uid);
          const resolvedDifficulty = normalizeDifficulty(mergedProfile.difficulty);
          const resolvedAvatar = sanitizeAvatarUrl(mergedProfile.avatarUrl);

          tx.set(publicRef, {
            uid,
            username: safeUsername,
            avatarUrl: resolvedAvatar,
            passportId: resolvedPassportId,
            xp: initialXp,
            level: initialLevel,
            streakDays: boundedStreak,
            adventureMode: mergedProfile.adventureMode,
            difficulty: resolvedDifficulty,
            welcomeBonusClaimed: welcomeDecision.welcomeBonusClaimed,
            ...(mergedProfile.teamId ? { teamId: mergedProfile.teamId.slice(0, 128) } : {}),
            updatedAt: serverTimestamp(),
          });

          return {
            username: safeUsername,
            passportId: resolvedPassportId,
            xp: initialXp,
            level: initialLevel,
            streakDays: boundedStreak,
            adventureMode: mergedProfile.adventureMode,
            difficulty: resolvedDifficulty,
            avatarUrl: resolvedAvatar,
            welcomeBonusClaimed: welcomeDecision.welcomeBonusClaimed,
            teamId: mergedProfile.teamId,
          };
        })
      );

      mergedProfile = {
        ...mergedProfile,
        username: txResult.username,
        passportId: txResult.passportId,
        xp: txResult.xp,
        level: txResult.level,
        streakDays: txResult.streakDays,
        adventureMode: txResult.adventureMode,
        difficulty: txResult.difficulty,
        avatarUrl: txResult.avatarUrl,
        welcomeBonusClaimed: txResult.welcomeBonusClaimed,
        teamId: txResult.teamId,
      };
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

export async function claimWelcomeCreditsInFirestore(
  profile: PlayerProfile
): Promise<{ alreadyClaimed: boolean; newXp: number; newLevel: number }> {
  if (!auth.currentUser) {
    throw new Error('Sign in with Email or Google to claim your 50 welcome credits.');
  }
  const uid = auth.currentUser.uid;
  const welcomeTxId = buildWelcomeTxId();
  const userRef = doc(db, 'users', uid);
  const welcomeRef = doc(db, 'users', uid, 'creditTransactions', welcomeTxId);
  const path = `users/${uid}/creditTransactions/${welcomeTxId}`;

  try {
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      await syncUserProfileToFirestore(profile, { preferIncomingSettings: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  try {
    return await enqueueUserCreditTx(uid, () =>
      runTransaction(db, async (tx) => {
        const [userSnap, welcomeSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(welcomeRef),
        ]);
        const userData = userSnap.exists() ? userSnap.data() : undefined;
        const currentXp = Math.min(
          1000000,
          Math.max(0, Math.round(Number(userData?.xp ?? 0)))
        );
        const currentLevel = calculateLevelFromXp(currentXp);

        const eligibility = evaluateWelcomeBonusClaimEligibility({
          isSignedIn: Boolean(auth.currentUser),
          isGuest: Boolean(profile.isGuest),
          userExists: userSnap.exists(),
          welcomeTxExists: welcomeSnap.exists(),
          welcomeBonusClaimedField:
            typeof userData?.welcomeBonusClaimed === 'boolean'
              ? userData.welcomeBonusClaimed
              : undefined,
        });

        if (!eligibility.eligible) {
          return {
            alreadyClaimed: true,
            newXp: currentXp,
            newLevel: currentLevel,
          };
        }

        const nextXp = Math.min(1000000, currentXp + WELCOME_CREDITS);
        const nextLevel = calculateLevelFromXp(nextXp);

        tx.set(welcomeRef, {
          id: welcomeTxId,
          uid,
          type: 'welcome_bonus',
          amount: WELCOME_CREDITS,
          balanceAfter: nextXp,
          reason: 'First-time sign-up welcome credits claimed on Home page',
          createdAt: serverTimestamp(),
        });

        tx.update(userRef, {
          xp: nextXp,
          level: nextLevel,
          welcomeBonusClaimed: true,
          lastCreditTxId: welcomeTxId,
          updatedAt: serverTimestamp(),
        });

        return {
          alreadyClaimed: false,
          newXp: nextXp,
          newLevel: nextLevel,
        };
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function awardMysteryCreditsInFirestore(params: {
  profile: PlayerProfile;
  stamp: PassportStamp;
}): Promise<{ alreadyAwarded: boolean; newXp: number; newLevel: number }> {
  if (!auth.currentUser) {
    return {
      alreadyAwarded: false,
      newXp: params.profile.xp,
      newLevel: params.profile.level,
    };
  }
  if (!isValidVerificationMethodForMysteryCredits(params.stamp.method)) {
    throw new Error('Mystery credits require QR or photo verification at the location.');
  }

  const uid = auth.currentUser.uid;
  const safeLocId = sanitizeLocationDocSegment(params.stamp.locationId).slice(0, 64) || 'checkpoint';
  const progressId = `${uid}_${safeLocId}`;
  const txId = buildMysteryRewardTxId(safeLocId);
  const userRef = doc(db, 'users', uid);
  const progressRef = doc(db, 'progress', progressId);
  const txRef = doc(db, 'users', uid, 'creditTransactions', txId);
  const progressPath = `progress/${progressId}`;
  const rawStampCode = (params.stamp.stampCode || '').trim().slice(0, 64);
  const safeStampCode = rawStampCode.length >= 2 ? rawStampCode : 'CLD-STAMP';
  const safeAmount = Math.min(5000, Math.max(25, Math.round(params.stamp.xpAwarded)));

  try {
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      await syncUserProfileToFirestore(params.profile, { preferIncomingSettings: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  try {
    return await enqueueUserCreditTx(uid, () =>
      runTransaction(db, async (tx) => {
        const [userSnap, progressSnap, txSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(progressRef),
          tx.get(txRef),
        ]);
        const currentXp = Math.min(
          1000000,
          Math.max(0, Math.round(Number(userSnap.exists() ? userSnap.data()?.xp ?? 0 : 0)))
        );
        const currentLevel = calculateLevelFromXp(currentXp);

        if (progressSnap.exists() || txSnap.exists()) {
          return {
            alreadyAwarded: true,
            newXp: currentXp,
            newLevel: currentLevel,
          };
        }

        const nextXp = Math.min(1000000, currentXp + safeAmount);
        const nextLevel = calculateLevelFromXp(nextXp);

        tx.set(progressRef, {
          id: progressId,
          uid,
          locationId: safeLocId,
          xpAwarded: safeAmount,
          stampCode: safeStampCode,
          method: params.stamp.method,
          unlockedAt: serverTimestamp(),
        });

        tx.set(txRef, {
          id: txId,
          uid,
          type: 'mystery_reward',
          amount: safeAmount,
          balanceAfter: nextXp,
          locationId: safeLocId,
          method: params.stamp.method,
          reason: `Verified ${params.stamp.locationName.slice(0, 80)} (${
            params.stamp.method === 'qr' ? 'QR + 100m GPS' : 'Photo + 100m GPS'
          })`.slice(0, 200),
          createdAt: serverTimestamp(),
        });

        tx.update(userRef, {
          xp: nextXp,
          level: nextLevel,
          lastCreditTxId: txId,
          updatedAt: serverTimestamp(),
        });

        return {
          alreadyAwarded: false,
          newXp: nextXp,
          newLevel: nextLevel,
        };
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, progressPath);
  }
}

export async function awardDailyBonusInFirestore(params: {
  profile: PlayerProfile;
  challengeId: 'daily-scanner' | 'daily-questbot';
  amount: 40 | 100;
}): Promise<{ alreadyAwarded: boolean; newXp: number; newLevel: number }> {
  if (!auth.currentUser) {
    return {
      alreadyAwarded: false,
      newXp: params.profile.xp,
      newLevel: params.profile.level,
    };
  }
  const uid = auth.currentUser.uid;
  const dateKey = getIstDateKey();
  const txId = buildDailyBonusTxId(dateKey, params.challengeId);
  const userRef = doc(db, 'users', uid);
  const txRef = doc(db, 'users', uid, 'creditTransactions', txId);
  const dailyRef = doc(db, 'users', uid, 'daily', dateKey);
  const path = `users/${uid}/creditTransactions/${txId}`;

  try {
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      await syncUserProfileToFirestore(params.profile, { preferIncomingSettings: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  try {
    return await enqueueUserCreditTx(uid, () =>
      runTransaction(db, async (tx) => {
        const [userSnap, txSnap, dailySnap] = await Promise.all([
          tx.get(userRef),
          tx.get(txRef),
          tx.get(dailyRef),
        ]);
        const currentXp = Math.min(
          1000000,
          Math.max(0, Math.round(Number(userSnap.exists() ? userSnap.data()?.xp ?? 0 : 0)))
        );
        const currentLevel = calculateLevelFromXp(currentXp);

        if (txSnap.exists()) {
          return {
            alreadyAwarded: true,
            newXp: currentXp,
            newLevel: currentLevel,
          };
        }

        const nextXp = Math.min(1000000, currentXp + params.amount);
        const nextLevel = calculateLevelFromXp(nextXp);
        const existingDailyIds =
          dailySnap.exists() && Array.isArray(dailySnap.data()?.completedIds)
            ? (dailySnap.data()?.completedIds as unknown[])
                .filter((id): id is string => typeof id === 'string')
            : [];
        const nextDailyIds = Array.from(new Set([...existingDailyIds, params.challengeId])).slice(0, 10);

        tx.set(txRef, {
          id: txId,
          uid,
          type: 'daily_bonus',
          amount: params.amount,
          balanceAfter: nextXp,
          dailyId: params.challengeId,
          dateKey,
          reason:
            params.challengeId === 'daily-scanner'
              ? 'Daily 100m photo verification challenge bonus'
              : 'Daily Cloudspire AI Guide challenge bonus',
          createdAt: serverTimestamp(),
        });

        tx.set(dailyRef, {
          uid,
          dateKey,
          completedIds: nextDailyIds,
          updatedAt: serverTimestamp(),
        });

        tx.update(userRef, {
          xp: nextXp,
          level: nextLevel,
          lastCreditTxId: txId,
          updatedAt: serverTimestamp(),
        });

        return {
          alreadyAwarded: false,
          newXp: nextXp,
          newLevel: nextLevel,
        };
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchTodayDailyChallengesFromFirestore(uid: string): Promise<string[]> {
  const dateKey = getIstDateKey();
  const path = `users/${uid}/daily/${dateKey}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'daily', dateKey));
    if (!snap.exists()) return [];
    const ids = snap.data()?.completedIds;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function syncStampAndLeaderboardToFirestore(
  profile: PlayerProfile,
  stamp: PassportStamp | null,
  stampsCount: number
): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  let leaderboardXp = profile.xp;
  let leaderboardLevel = profile.level;

  if (stamp) {
    const txRes = await awardMysteryCreditsInFirestore({ profile, stamp });
    leaderboardXp = txRes.newXp;
    leaderboardLevel = txRes.newLevel;
  }

  const leaderboardPath = `leaderboard/${uid}`;
  const rawLeadName = profile.username.trim().slice(0, 48);
  const safeLeadName = rawLeadName.length >= 2 ? rawLeadName : 'Explorer';
  try {
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      username: safeLeadName,
      avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
      xp: Math.min(1000000, Math.max(0, Math.round(leaderboardXp))),
      level: Math.min(200, Math.max(1, Math.round(leaderboardLevel))),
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
        method: data.method === 'qr' ? 'qr' : 'scanner+gps',
        elevationMeters: loc?.elevationMeters ?? 2150,
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchUnlockedCluesFromFirestore(
  uid: string
): Promise<Record<string, number[]>> {
  const path = `users/${uid}/unlockedClues`;
  try {
    const q = query(collection(db, 'users', uid, 'unlockedClues'), where('uid', '==', uid));
    const snap = await getDocs(q);
    const map: Record<string, number[]> = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      const locId = String(data.locationId || '');
      const clueNum = Number(data.clueNumber);
      if (!locId || (clueNum !== 1 && clueNum !== 2 && clueNum !== 3)) return;
      const list = map[locId] || [];
      if (!list.includes(clueNum)) {
        list.push(clueNum);
        list.sort((a, b) => a - b);
        map[locId] = list;
      }
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function purchaseClueWithCreditsInFirestore(params: {
  profile: PlayerProfile;
  locationId: string;
  clueNumber: ClueNumber;
}): Promise<{ alreadyUnlocked: boolean; newXp: number; newLevel: number }> {
  if (!auth.currentUser) {
    throw new Error('Sign in required to save unlocked clues in Firebase.');
  }
  const uid = auth.currentUser.uid;
  const safeLocId = sanitizeLocationDocSegment(params.locationId).slice(0, 64) || 'checkpoint';
  const clueDocId = buildClueDocId(safeLocId, params.clueNumber);
  const txId = buildCluePurchaseTxId(safeLocId, params.clueNumber);
  const userRef = doc(db, 'users', uid);
  const clueRef = doc(db, 'users', uid, 'unlockedClues', clueDocId);
  const txRef = doc(db, 'users', uid, 'creditTransactions', txId);
  const path = `users/${uid}/unlockedClues/${clueDocId}`;

  try {
    const existingUser = await getDoc(userRef);
    if (!existingUser.exists()) {
      await syncUserProfileToFirestore(params.profile, { preferIncomingSettings: true });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  try {
    return await enqueueUserCreditTx(uid, () =>
      runTransaction(db, async (tx) => {
        const [userSnap, clueSnap, txSnap] = await Promise.all([
          tx.get(userRef),
          tx.get(clueRef),
          tx.get(txRef),
        ]);
        const currentXp = Math.max(
          0,
          Math.round(Number(userSnap.exists() ? userSnap.data()?.xp ?? 0 : 0))
        );

        if (clueSnap.exists() || txSnap.exists()) {
          return {
            alreadyUnlocked: true,
            newXp: currentXp,
            newLevel: calculateLevelFromXp(currentXp),
          };
        }

        if (currentXp < CLUE_COST_CREDITS) {
          throw new Error(
            `Insufficient credits. Clue ${params.clueNumber} costs ${CLUE_COST_CREDITS} Credits (you have ${currentXp} Credits).`
          );
        }

        const nextXp = currentXp - CLUE_COST_CREDITS;
        const nextLevel = calculateLevelFromXp(nextXp);

        tx.update(userRef, {
          xp: nextXp,
          level: nextLevel,
          lastCreditTxId: txId,
          updatedAt: serverTimestamp(),
        });

        tx.set(clueRef, {
          id: clueDocId,
          uid,
          locationId: safeLocId,
          clueNumber: params.clueNumber,
          costCredits: CLUE_COST_CREDITS,
          unlockedAt: serverTimestamp(),
        });

        tx.set(txRef, {
          id: txId,
          uid,
          type: 'clue_purchase',
          amount: -CLUE_COST_CREDITS,
          balanceAfter: nextXp,
          locationId: safeLocId,
          clueNumber: params.clueNumber,
          reason: `Unlocked Clue ${params.clueNumber} for ${safeLocId}`.slice(0, 200),
          createdAt: serverTimestamp(),
        });

        return {
          alreadyUnlocked: false,
          newXp: nextXp,
          newLevel: nextLevel,
        };
      })
    );
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Insufficient credits')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function redeemPartnerRewardInFirestore(params: {
  rewardId: string;
  rewardTitle: string;
  cost: number;
}): Promise<{ newXp: number; newLevel: number }> {
  if (!auth.currentUser) {
    throw new Error('Sign in required to redeem credits.');
  }
  const uid = auth.currentUser.uid;
  const safeCost = Math.min(1000, Math.max(50, Math.round(params.cost)));
  const safeRewardId = params.rewardId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'reward';
  const txId = `reward_${safeRewardId}_${Date.now()}`.slice(0, 96);
  const userRef = doc(db, 'users', uid);
  const txRef = doc(db, 'users', uid, 'creditTransactions', txId);

  try {
    return await enqueueUserCreditTx(uid, () =>
      runTransaction(db, async (tx) => {
        const userSnap = await tx.get(userRef);
        const currentXp = Math.max(
          0,
          Math.round(Number(userSnap.exists() ? userSnap.data()?.xp ?? 0 : 0))
        );
        if (currentXp < safeCost) {
          throw new Error(
            `Insufficient credits. This reward costs ${safeCost} Credits (you have ${currentXp} Credits).`
          );
        }
        const nextXp = currentXp - safeCost;
        const nextLevel = calculateLevelFromXp(nextXp);

        tx.update(userRef, {
          xp: nextXp,
          level: nextLevel,
          lastCreditTxId: txId,
          updatedAt: serverTimestamp(),
        });

        tx.set(txRef, {
          id: txId,
          uid,
          type: 'reward_redemption',
          amount: -safeCost,
          balanceAfter: nextXp,
          reason: `Redeemed ${params.rewardTitle}`.slice(0, 200),
          createdAt: serverTimestamp(),
        });

        return { newXp: nextXp, newLevel: nextLevel };
      })
    );
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Insufficient credits')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/creditTransactions/${txId}`);
  }
}

export async function fetchLeaderboardFromFirestore(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy('xp', 'desc'), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        username: String(data.username || 'Explorer'),
        avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : '',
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

const VALID_ARTWORK_VARIANTS: ReadonlySet<DestinationLocation['artworkVariant']> = new Set([
  'station',
  'batasia',
  'monastery',
  'tiger_hill',
  'chowrasta',
  'tea_estate',
  'museum',
  'pagoda',
  'rock_garden',
]);

function normalizeFirestoreLocationId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `site_${Date.now()}`;
}

function buildFirestoreLocationPayload(loc: DestinationLocation) {
  const safeId = normalizeFirestoreLocationId(loc.id);
  const rawName = (loc.name || '').trim().slice(0, 120);
  const safeName = rawName.length >= 2 ? rawName : 'Mystery Site';
  const safeDiff = normalizeDifficulty(loc.difficulty);
  const safeVariant: DestinationLocation['artworkVariant'] = VALID_ARTWORK_VARIANTS.has(
    loc.artworkVariant
  )
    ? loc.artworkVariant
    : 'station';
  const rawStamp = (loc.stampCode || '').trim().slice(0, 64);
  const safeStamp = rawStamp.length >= 2 ? rawStamp : 'CLD-STAMP';
  const rawQr = (loc.qrSecretToken || '').trim().slice(0, 64);
  const safeQr = rawQr.length >= 2 ? rawQr : 'CLD-QR';
  const rawRiddles = loc.defaultRiddles as unknown as Record<string, string> | undefined;

  return {
    id: safeId,
    order: Math.min(500, Math.max(1, Math.round(Number(loc.order) || 1))),
    name: safeName,
    subtitle: (loc.subtitle || 'Curated Heritage Mystery').slice(0, 200),
    lat: Math.max(-90, Math.min(90, Number(loc.coords.lat) || 27.036)),
    lng: Math.max(-180, Math.min(180, Number(loc.coords.lng) || 88.2627)),
    elevationMeters: Math.min(9000, Math.max(0, Math.round(Number(loc.elevationMeters) || 2100))),
    checkpointRadiusMeters: Math.min(
      10000,
      Math.max(20, Math.round(Number(loc.checkpointRadiusMeters) || 100))
    ),
    difficulty: safeDiff,
    xpReward: Math.min(5000, Math.max(10, Math.round(Number(loc.baseXp) || 200))),
    artworkVariant: safeVariant,
    historySummary: (loc.historySummary || `${safeName} mystery checkpoint.`).slice(0, 2000),
    culturalHighlight: (loc.culturalHighlight || 'Darjeeling heritage trail waypoint.').slice(
      0,
      500
    ),
    defaultRiddles: {
      Easy: String(rawRiddles?.Easy || rawRiddles?.Beginner || '').slice(0, 1000),
      Hard: String(rawRiddles?.Hard || rawRiddles?.Explorer || '').slice(0, 1000),
      Extreme: String(rawRiddles?.Extreme || rawRiddles?.Legendary || '').slice(0, 1000),
    },
    defaultHints: (Array.isArray(loc.defaultHints) ? loc.defaultHints : [])
      .slice(0, 5)
      .map((h) => String(h || '').slice(0, 300)),
    stampCode: safeStamp,
    qrSecretToken: safeQr,
    updatedAt: serverTimestamp(),
  };
}

function docToDestinationLocation(
  data: Record<string, unknown>,
  docId: string,
  fallbackIndex: number
): DestinationLocation {
  const id = String(data.id || docId);
  const fallback = DARJEELING_LOCATIONS.find((d) => d.id === id);
  const difficulty = normalizeDifficulty(
    typeof data.difficulty === 'string' ? data.difficulty : fallback?.difficulty
  );
  const variantRaw = data.artworkVariant as DestinationLocation['artworkVariant'] | undefined;
  const artworkVariant: DestinationLocation['artworkVariant'] =
    variantRaw && VALID_ARTWORK_VARIANTS.has(variantRaw)
      ? variantRaw
      : fallback?.artworkVariant || 'station';

  const riddlesRaw =
    data.defaultRiddles && typeof data.defaultRiddles === 'object'
      ? (data.defaultRiddles as Record<string, unknown>)
      : null;

  const hintsRaw = Array.isArray(data.defaultHints)
    ? data.defaultHints.map((h) => String(h))
    : fallback?.defaultHints || [
        'Observe the mountain elevation and surroundings.',
        'Check your GPS proximity and surrounding ridge terrain.',
        'Verify with a clear landmark photograph once within 100 metres.',
      ];

  const name = String(data.name || fallback?.name || id);
  const elev = Number(data.elevationMeters ?? fallback?.elevationMeters ?? 2100);

  return {
    id,
    order: Number(data.order ?? fallback?.order ?? fallbackIndex + 1),
    name,
    subtitle: String(data.subtitle || fallback?.subtitle || 'Heritage Mystery Checkpoint'),
    coords: {
      lat: Number(data.lat ?? fallback?.coords.lat ?? 27.036),
      lng: Number(data.lng ?? fallback?.coords.lng ?? 88.2627),
    },
    elevationMeters: elev,
    checkpointRadiusMeters: fallback
      ? 100
      : Math.min(100, Number(data.checkpointRadiusMeters ?? 100)),
    difficulty,
    baseXp: Number(data.xpReward ?? fallback?.baseXp ?? 200),
    imageUrl: fallback?.imageUrl,
    artworkVariant,
    historySummary: String(
      data.historySummary || fallback?.historySummary || `${name} (${elev} m) heritage checkpoint.`
    ),
    culturalHighlight: String(
      data.culturalHighlight || fallback?.culturalHighlight || 'Darjeeling heritage trail waypoint.'
    ),
    defaultRiddles: {
      Easy: String(
        riddlesRaw?.Easy ||
          riddlesRaw?.Beginner ||
          fallback?.defaultRiddles.Easy ||
          `Follow the mountain trail to this ${elev}m heritage landmark.`
      ),
      Hard: String(
        riddlesRaw?.Hard ||
          riddlesRaw?.Explorer ||
          fallback?.defaultRiddles.Hard ||
          `Decode the misty clues at ${elev}m in the Darjeeling hills.`
      ),
      Extreme: String(
        riddlesRaw?.Extreme ||
          riddlesRaw?.Legendary ||
          fallback?.defaultRiddles.Extreme ||
          `Seek the quiet guardian standing at ${elev}m above sea level.`
      ),
    },
    defaultHints: hintsRaw,
    stampCode: String(data.stampCode || fallback?.stampCode || `CLD-${id.toUpperCase().slice(0, 8)}`),
    qrSecretToken: String(
      data.qrSecretToken || fallback?.qrSecretToken || `CLD26-${id.toUpperCase().slice(0, 10)}`
    ),
  };
}

export function subscribeLocationsFromFirestore(
  onUpdate: (locations: DestinationLocation[]) => void
): () => void {
  const path = 'locations';
  let disposed = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let currentUnsub: (() => void) | null = null;

  const attach = (attempt: number) => {
    if (disposed) return;
    currentUnsub = onSnapshot(
      collection(db, path),
      (snap) => {
        if (snap.empty) return;
        const mapped = snap.docs.map((d, idx) => docToDestinationLocation(d.data(), d.id, idx));
        const mappedIds = new Set(mapped.map((m) => m.id));
        const missingDefaults = DARJEELING_LOCATIONS.filter((d) => !mappedIds.has(d.id));
        const merged = [...mapped, ...missingDefaults].sort((a, b) => a.order - b.order);
        onUpdate(merged);
      },
      (error) => {
        if (disposed) return;
        if (attempt < 2) {
          retryTimer = setTimeout(() => {
            if (!disposed) attach(attempt + 1);
          }, 2500);
          return;
        }
        console.warn('Firestore Locations Live Sync paused (using local/API locations):', error);
      }
    );
  };

  attach(0);

  return () => {
    disposed = true;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (currentUnsub) {
      currentUnsub();
      currentUnsub = null;
    }
  };
}

export async function seedDefaultLocationsIfEmptyInFirestore(
  currentLocations: DestinationLocation[]
): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  try {
    const existing = await getDocs(collection(db, 'locations'));
    const existingIds = new Set(existing.docs.map((d) => d.id));
    const missing = currentLocations.filter((l) => !existingIds.has(normalizeFirestoreLocationId(l.id)));
    if (existing.empty || missing.length > 0) {
      const batch = writeBatch(db);
      (existing.empty ? currentLocations : missing).forEach((loc) => {
        const payload = buildFirestoreLocationPayload(loc);
        batch.set(doc(db, 'locations', payload.id), payload);
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'locations');
  }
}

export async function syncLocationToFirestore(
  loc: DestinationLocation,
  allCurrentLocations?: DestinationLocation[]
): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  const payload = buildFirestoreLocationPayload(loc);
  const path = `locations/${payload.id}`;
  try {
    const existing = await getDocs(query(collection(db, 'locations'), limit(1)));
    if (existing.empty && allCurrentLocations && allCurrentLocations.length > 0) {
      const batch = writeBatch(db);
      allCurrentLocations.forEach((item) => {
        const itemPayload = buildFirestoreLocationPayload(item);
        batch.set(doc(db, 'locations', itemPayload.id), itemPayload);
      });
      batch.set(doc(db, 'locations', payload.id), payload);
      await batch.commit();
      return;
    }
    await setDoc(doc(db, 'locations', payload.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteLocationFromFirestore(
  locId: string,
  remainingLocations?: DestinationLocation[]
): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  const safeId = normalizeFirestoreLocationId(locId);
  const path = `locations/${safeId}`;
  try {
    const existing = await getDocs(query(collection(db, 'locations'), limit(1)));
    if (existing.empty && remainingLocations && remainingLocations.length > 0) {
      const batch = writeBatch(db);
      remainingLocations
        .filter((item) => normalizeFirestoreLocationId(item.id) !== safeId)
        .forEach((item) => {
          const itemPayload = buildFirestoreLocationPayload(item);
          batch.set(doc(db, 'locations', itemPayload.id), itemPayload);
        });
      await batch.commit();
      return;
    }
    await deleteDoc(doc(db, 'locations', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearCustomLocationsInFirestore(
  defaultLocations: DestinationLocation[]
): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  const defaultIds = new Set(defaultLocations.map((d) => normalizeFirestoreLocationId(d.id)));
  try {
    const snap = await getDocs(collection(db, 'locations'));
    const batch = writeBatch(db);
    let keptDefaultCount = 0;
    snap.docs.forEach((d) => {
      if (!defaultIds.has(d.id)) {
        batch.delete(d.ref);
      } else {
        keptDefaultCount += 1;
      }
    });
    if (snap.empty || keptDefaultCount === 0) {
      defaultLocations.forEach((item) => {
        const itemPayload = buildFirestoreLocationPayload(item);
        batch.set(doc(db, 'locations', itemPayload.id), itemPayload);
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'locations');
  }
}

export async function resetLocationsInFirestore(
  defaultLocations: DestinationLocation[]
): Promise<void> {
  if (!auth.currentUser) return;
  const canWrite = await resolveAdminStatus(auth.currentUser);
  if (!canWrite) return;
  const defaultIds = new Set(defaultLocations.map((d) => normalizeFirestoreLocationId(d.id)));
  try {
    const snap = await getDocs(collection(db, 'locations'));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      if (!defaultIds.has(d.id)) {
        batch.delete(d.ref);
      }
    });
    defaultLocations.forEach((item) => {
      const itemPayload = buildFirestoreLocationPayload(item);
      batch.set(doc(db, 'locations', itemPayload.id), itemPayload);
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'locations');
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

function normalizeTeamDocToInfo(data: Record<string, unknown>, fallbackId: string): TeamInfo {
  const id = typeof data.id === 'string' && data.id ? data.id : fallbackId;
  const codeFromId = id.startsWith('team_') ? id.slice(5) : id;
  const code =
    typeof data.code === 'string' && data.code.trim()
      ? data.code.trim().toUpperCase()
      : codeFromId.toUpperCase();
  const members = Array.isArray(data.members)
    ? (data.members as unknown[])
        .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        .slice(0, 30)
    : [];
  const memberUids = Array.isArray(data.memberUids)
    ? (data.memberUids as unknown[])
        .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        .slice(0, 30)
    : undefined;
  return {
    id,
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : 'Trail Team',
    code,
    leaderUid: typeof data.leaderUid === 'string' ? data.leaderUid : undefined,
    members,
    memberUids,
    totalXp:
      typeof data.totalXp === 'number' && Number.isFinite(data.totalXp)
        ? Math.max(0, Math.round(data.totalXp))
        : 0,
  };
}

function generateSquadInviteCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `CLD-${num}`;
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
      code: (team.code || safeId).trim().toUpperCase().slice(0, 32),
      name: safeTeamName,
      leaderUid: auth.currentUser.uid,
      members: team.members.slice(0, 30),
      memberUids: team.memberUids?.slice(0, 30) || [auth.currentUser.uid],
      totalXp: Math.min(10000000, Math.max(0, Math.round(team.totalXp))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createTeamInFirestore(params: {
  name: string;
  username: string;
  xp: number;
}): Promise<TeamInfo> {
  if (!auth.currentUser) {
    throw new Error('Sign in with Email or Google to create a squad.');
  }
  const uid = auth.currentUser.uid;
  const rawName = params.name.trim().slice(0, 64);
  const safeName = rawName.length >= 2 ? rawName : 'Trail Team';
  const safeUser = params.username.trim().slice(0, 48) || 'Explorer';
  const safeXp = Math.min(10000000, Math.max(0, Math.round(params.xp || 0)));

  let code = generateSquadInviteCode();
  let teamId = `team_${code}`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const existing = await getDoc(doc(db, 'teams', teamId));
    if (!existing.exists()) break;
    code = generateSquadInviteCode();
    teamId = `team_${code}`;
  }

  const teamRef = doc(db, 'teams', teamId);
  try {
    await setDoc(teamRef, {
      id: teamId,
      code,
      name: safeName,
      leaderUid: uid,
      members: [safeUser],
      memberUids: [uid],
      totalXp: safeXp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: teamId,
      name: safeName,
      code,
      leaderUid: uid,
      members: [safeUser],
      memberUids: [uid],
      totalXp: safeXp,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teams/${teamId}`);
  }
}

export async function fetchTeamFromFirestore(teamId: string): Promise<TeamInfo | null> {
  if (!auth.currentUser || !teamId.trim()) return null;
  const safeId = teamId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  try {
    let snap;
    try {
      snap = await getDocFromServer(doc(db, 'teams', safeId));
    } catch {
      snap = await getDoc(doc(db, 'teams', safeId));
    }
    if (!snap.exists()) return null;
    return normalizeTeamDocToInfo(snap.data(), safeId);
  } catch {
    return null;
  }
}

export async function joinTeamInFirestore(params: {
  codeOrName: string;
  username: string;
  xp: number;
}): Promise<TeamInfo | null> {
  if (!auth.currentUser) {
    throw new Error('Sign in with Email or Google to join a squad.');
  }
  const uid = auth.currentUser.uid;
  const raw = params.codeOrName.trim().slice(0, 64);
  if (!raw) return null;

  const upperCode = raw.toUpperCase();
  const safeUser = params.username.trim().slice(0, 48) || 'Explorer';
  const safeXp = Math.min(10000000, Math.max(0, Math.round(params.xp || 0)));

  let targetTeamId: string | null = null;
  const directCandidateId = `team_${upperCode.replace(/[^A-Z0-9_-]/g, '')}`;
  if (directCandidateId.length > 5) {
    const directSnap = await getDoc(doc(db, 'teams', directCandidateId)).catch(() => null);
    if (directSnap && directSnap.exists()) {
      targetTeamId = directSnap.id;
    }
  }

  if (!targetTeamId) {
    const byCode = await getDocs(
      query(collection(db, 'teams'), where('code', '==', upperCode), limit(1))
    ).catch(() => null);
    if (byCode && !byCode.empty) {
      targetTeamId = byCode.docs[0].id;
    }
  }

  if (!targetTeamId) {
    const byName = await getDocs(
      query(collection(db, 'teams'), where('name', '==', raw), limit(1))
    ).catch(() => null);
    if (byName && !byName.empty) {
      targetTeamId = byName.docs[0].id;
    }
  }

  if (!targetTeamId) return null;

  const teamRef = doc(db, 'teams', targetTeamId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(teamRef);
      if (!snap.exists()) return null;
      const data = snap.data();
      const info = normalizeTeamDocToInfo(data, targetTeamId!);
      const existingUids = info.memberUids ? [...info.memberUids] : [];
      const existingMembers = [...info.members];
      const alreadyMember = existingUids.includes(uid);

      if (!alreadyMember) {
        if (existingUids.length >= 30) {
          throw new Error('This squad is full (maximum 30 explorers).');
        }
        existingUids.push(uid);
        if (!existingMembers.includes(safeUser)) {
          existingMembers.push(safeUser);
        }
        const nextTotalXp = Math.min(10000000, info.totalXp + safeXp);
        tx.update(teamRef, {
          members: existingMembers.slice(0, 30),
          memberUids: existingUids.slice(0, 30),
          totalXp: nextTotalXp,
          updatedAt: serverTimestamp(),
        });
        return {
          ...info,
          members: existingMembers.slice(0, 30),
          memberUids: existingUids.slice(0, 30),
          totalXp: nextTotalXp,
        };
      }

      if (!existingMembers.includes(safeUser)) {
        existingMembers.push(safeUser);
        tx.update(teamRef, {
          members: existingMembers.slice(0, 30),
          updatedAt: serverTimestamp(),
        });
      }
      return {
        ...info,
        members: existingMembers.slice(0, 30),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teams/${targetTeamId}`);
  }
}

export async function leaveTeamInFirestore(params: {
  teamId: string;
  username: string;
  xp: number;
}): Promise<void> {
  if (!auth.currentUser) return;
  const uid = auth.currentUser.uid;
  const safeId = params.teamId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const teamRef = doc(db, 'teams', safeId);
  const userRef = doc(db, 'users', uid);
  const safeUser = params.username.trim().slice(0, 48);
  const safeXp = Math.max(0, Math.round(params.xp || 0));

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(teamRef);
      if (snap.exists()) {
        const info = normalizeTeamDocToInfo(snap.data(), safeId);
        const nextUids = (info.memberUids || []).filter((id) => id !== uid);
        const nextMembers = info.members.filter((m) => m !== safeUser);
        const nextTotalXp = Math.max(0, info.totalXp - safeXp);
        tx.update(teamRef, {
          members: nextMembers.slice(0, 30),
          memberUids: nextUids.slice(0, 30),
          totalXp: nextTotalXp,
          updatedAt: serverTimestamp(),
        });
      }
      tx.update(userRef, {
        teamId: deleteField(),
        adventureMode: 'Solo Adventure',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teams/${safeId}`);
  }
}

export async function syncTeamMemberXpInFirestore(params: {
  teamId: string;
  deltaXp: number;
}): Promise<number | null> {
  if (!auth.currentUser || !params.teamId || params.deltaXp === 0) return null;
  const safeId = params.teamId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const teamRef = doc(db, 'teams', safeId);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(teamRef);
      if (!snap.exists()) return null;
      const current = Number(snap.data()?.totalXp ?? 0);
      const next = Math.min(10000000, Math.max(0, Math.round(current + params.deltaXp)));
      tx.update(teamRef, {
        totalXp: next,
        updatedAt: serverTimestamp(),
      });
      return next;
    });
  } catch {
    return null;
  }
}

export async function resetAllUsersInFirestore(): Promise<{
  deletedUsers: number;
  deletedRecords: number;
}> {
  if (!auth.currentUser) {
    throw new Error('Admin sign-in is required to reset Firestore user records.');
  }
  const canReset = await resolveAdminStatus(auth.currentUser);
  if (!canReset) {
    throw new Error('Only authorized administrator accounts can reset Firestore users.');
  }

  const refsToDelete: Array<ReturnType<typeof doc>> = [];
  let deletedUsers = 0;

  for (const topCollection of ['leaderboard', 'progress', 'submissions', 'teams'] as const) {
    try {
      const snap = await getDocs(collection(db, topCollection));
      snap.docs.forEach((d) => refsToDelete.push(d.ref));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, topCollection);
    }
  }

  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    deletedUsers = usersSnap.size;
    for (const userDoc of usersSnap.docs) {
      const uid = userDoc.id;
      for (const subCol of ['unlockedClues', 'creditTransactions', 'daily'] as const) {
        try {
          const subSnap = await getDocs(collection(db, 'users', uid, subCol));
          subSnap.docs.forEach((sd) => refsToDelete.push(sd.ref));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, `users/${uid}/${subCol}`);
        }
      }
      refsToDelete.push(doc(db, 'users', uid, 'private', 'info'));
      refsToDelete.push(userDoc.ref);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  for (let i = 0; i < refsToDelete.length; i += 400) {
    const chunk = refsToDelete.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((refDoc) => batch.delete(refDoc));
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'users');
    }
  }

  return {
    deletedUsers,
    deletedRecords: refsToDelete.length,
  };
}

export function buildProfileFromFirebaseUser(
  user: User,
  mode: AdventureMode = 'Expedition Challenge',
  difficulty: DifficultyLevel = 'Hard'
): PlayerProfile {
  return {
    uid: user.uid,
    username: user.displayName || user.email?.split('@')[0] || 'Cloudspire Explorer',
    email: user.email || '',
    avatarUrl: sanitizeAvatarUrl(user.photoURL),
    passportId: generatePassportId(user.uid),
    xp: 0,
    level: 1,
    streakDays: 1,
    adventureMode: mode,
    difficulty: normalizeDifficulty(difficulty),
    language: 'en',
    emailVerified: Boolean(user.emailVerified),
    isAdmin: isBootstrapAdminEmail(user.email, user.emailVerified),
  };
}
