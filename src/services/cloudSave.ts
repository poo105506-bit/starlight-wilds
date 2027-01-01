import {
  addDoc,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, signInWithGooglePopup } from '../firebase';
import { HeroineId, SerializedGameState, VowChronicleRecord } from '../game/types';

export interface CloudSaveSummary {
  updatedAt: string;
  playerName: string;
  level: number;
  dayCount: number;
  buildingCount: number;
  vowedHeroineIds: HeroineId[];
  state: SerializedGameState;
}

export async function ensureSignedInForCloud(): Promise<{ uid: string; displayName: string }> {
  let user = auth.currentUser;
  if (!user) {
    user = await signInWithGooglePopup();
  }
  if (!user) {
    throw new Error('请先完成 Google 登录以同步云端进度。');
  }
  return {
    uid: user.uid,
    displayName: (user.displayName || '星旅者').slice(0, 40),
  };
}

export async function saveGameToCloud(snapshot: SerializedGameState): Promise<string> {
  const { uid, displayName } = await ensureSignedInForCloud();
  const safeName = (snapshot.playerName.trim() || displayName).slice(0, 40);
  const vowedHeroineIds = (Object.keys(snapshot.heroines) as HeroineId[]).filter(
    (id) => snapshot.heroines[id].vowed
  );
  const updatedAt = new Date().toISOString();
  const serializedState = JSON.stringify(snapshot);
  if (serializedState.length > 118000) {
    throw new Error('世界存档体积超过上限，请减少部分冗余建筑后重试。');
  }

  const savePath = `saves/${uid}`;
  try {
    await setDoc(doc(db, 'saves', uid), {
      ownerId: uid,
      playerName: safeName,
      level: Math.max(1, Math.min(999, Math.floor(snapshot.level))),
      xp: Math.max(0, Math.floor(snapshot.xp)),
      dayCount: Math.max(1, Math.floor(snapshot.dayCount)),
      defeatedBosses: Math.max(0, Math.floor(snapshot.defeatedBosses)),
      buildingCount: Math.max(0, snapshot.buildings.length),
      activeHeroineId: snapshot.activeHeroineId,
      vowedHeroineIds,
      serializedState,
      updatedAt,
    });
    return updatedAt;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, savePath);
  }
}

export async function loadGameFromCloud(): Promise<CloudSaveSummary | null> {
  const { uid } = await ensureSignedInForCloud();
  const savePath = `saves/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'saves', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const parsed = JSON.parse(String(data.serializedState || '{}')) as SerializedGameState;
    return {
      updatedAt: String(data.updatedAt || ''),
      playerName: String(data.playerName || '星旅者'),
      level: Number(data.level || 1),
      dayCount: Number(data.dayCount || 1),
      buildingCount: Number(data.buildingCount || 0),
      vowedHeroineIds: Array.isArray(data.vowedHeroineIds)
        ? (data.vowedHeroineIds as HeroineId[])
        : [],
      state: parsed,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, savePath);
  }
}

export async function publishVowChronicle(input: {
  playerName: string;
  heroineId: HeroineId;
  heroineName: string;
  bondTitle: string;
  vowMessage: string;
  affection: number;
  buildingCount: number;
}): Promise<void> {
  const { uid, displayName } = await ensureSignedInForCloud();
  const path = 'vowChronicles';
  try {
    await addDoc(collection(db, 'vowChronicles'), {
      ownerId: uid,
      playerName: (input.playerName.trim() || displayName).slice(0, 40),
      heroineId: input.heroineId,
      heroineName: input.heroineName.slice(0, 24),
      bondTitle: input.bondTitle.slice(0, 40),
      vowMessage: input.vowMessage.trim().slice(0, 160),
      affection: Math.max(0, Math.min(9999, Math.floor(input.affection))),
      buildingCount: Math.max(0, Math.min(999, Math.floor(input.buildingCount))),
      isPublic: true,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribePublicVowChronicles(
  onUpdate: (items: VowChronicleRecord[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    collection(db, 'vowChronicles'),
    where('isPublic', '==', true),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: VowChronicleRecord[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId || ''),
            playerName: String(data.playerName || '星旅者'),
            heroineId: (data.heroineId as HeroineId) || 'liyue',
            heroineName: String(data.heroineName || '璃月'),
            bondTitle: String(data.bondTitle || '星海初遇'),
            vowMessage: String(data.vowMessage || ''),
            affection: Number(data.affection || 0),
            buildingCount: Number(data.buildingCount || 0),
            isPublic: Boolean(data.isPublic),
            createdAt: String(data.createdAt || ''),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'vowChronicles');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped.message : String(wrapped));
      }
    }
  );
}
