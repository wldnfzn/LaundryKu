import AsyncStorage from '@react-native-async-storage/async-storage';

const DRAFT_KEY = 'lk_pos_local_draft_v1';
const QUEUE_KEY = 'lk_sync_retry_queue_v1';

export interface QueuedMutation {
  idempotencyKey: string;
  path: string;
  method: 'POST' | 'PATCH';
  body: unknown;
  createdAt: string;
}

/** Layer 1: Autosave in-progress POS form locally so input is never lost. */
export async function saveLocalDraft(draft: unknown): Promise<void> {
  await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export async function loadLocalDraft<T>(): Promise<T | null> {
  const raw = await AsyncStorage.getItem(DRAFT_KEY);
  return raw ? (JSON.parse(raw) as T) : null;
}

export async function clearLocalDraft(): Promise<void> {
  await AsyncStorage.removeItem(DRAFT_KEY);
}

/** Layer 2: FIFO retry queue for mutations when network drops temporarily. */
export async function enqueueMutation(item: QueuedMutation): Promise<QueuedMutation[]> {
  const queue = await getRetryQueue();
  const next = [...queue, item];
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export async function getRetryQueue(): Promise<QueuedMutation[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? (JSON.parse(raw) as QueuedMutation[]) : [];
}

export async function flushRetryQueue(
  sender: (item: QueuedMutation) => Promise<boolean>,
): Promise<{ sent: number; remaining: number }> {
  const queue = await getRetryQueue();
  const remaining: QueuedMutation[] = [];
  let sent = 0;

  for (let i = 0; i < queue.length; i++) {
    const ok = await sender(queue[i]);
    if (ok) {
      sent++;
    } else {
      remaining.push(...queue.slice(i));
      break;
    }
  }

  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { sent, remaining: remaining.length };
}
