import type {
  AnonRoomMessage,
  BillingCycle,
  BlindMode,
  BlindSessionState,
  BootstrapResponse,
  ChatMessage,
  OneTimeProductId,
  Profile,
  SubscriptionTier,
  TopicKey,
  UserFilters,
  WheelReward,
} from '../types';

export interface ExtendedBootstrapResponse extends BootstrapResponse {
  likesUnlocked: boolean;
}

let tgInitData = '';

export function setApiInitData(initData: string): void {
  tgInitData = initData;
}

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (tgInitData) {
    headers['X-Telegram-Init-Data'] = tgInitData;
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options?.headers as Record<string, string> | undefined),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Ошибка запроса') as Error & { code?: string; status?: number };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function fetchBootstrap(): Promise<ExtendedBootstrapResponse> {
  return apiFetch<ExtendedBootstrapResponse>('/api/bootstrap');
}

export function sendSwipe(payload: {
  targetId: number;
  action: 'like' | 'skip' | 'superlike' | 'anon_like';
  message?: string;
}): Promise<{ matched: boolean; matchedProfile: Profile | null; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/swipe', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function rewindLastSkip(): Promise<{ restoredId: number; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/rewind', { method: 'POST' });
}

export function saveFilters(filters: UserFilters): Promise<{ bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/filters', {
    method: 'POST',
    body: JSON.stringify(filters),
  });
}

export function saveProfile(profile: Partial<Profile>): Promise<{ bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/profile', {
    method: 'POST',
    body: JSON.stringify(profile),
  });
}

export function activateSubscription(
  tier: SubscriptionTier,
  cycle: BillingCycle
): Promise<{ activated: SubscriptionTier; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/subscribe', {
    method: 'POST',
    body: JSON.stringify({ tier, cycle }),
  });
}

export function buyOneTimeItem(
  itemId: OneTimeProductId
): Promise<{ purchased: string; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/buy-item', {
    method: 'POST',
    body: JSON.stringify({ itemId }),
  });
}

export function startDirectChat(
  targetId: number,
  initialMessage?: string
): Promise<{
  match: { matchId: number; partnerId: number };
  usedStars: number;
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch('/api/direct-chat', {
    method: 'POST',
    body: JSON.stringify({ targetId, initialMessage }),
  });
}

export function respondDirectRequest(
  partnerId: number,
  action: 'accept' | 'delete'
): Promise<{ action: 'accept' | 'delete'; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch(`/api/matches/${partnerId}/request-action`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}

export function reviveArcadeGame(): Promise<{
  revived: boolean;
  starsBalance: number;
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch('/api/games/revive', {
    method: 'POST',
  });
}

export function respondIncomingLike(
  fromId: number,
  action: 'like' | 'skip'
): Promise<{ matched: boolean; matchedProfile: Profile | null; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/incoming-likes/respond', {
    method: 'POST',
    body: JSON.stringify({ fromId, action }),
  });
}

export function fetchMatchMessages(partnerId: number): Promise<{ messages: ChatMessage[] }> {
  return apiFetch(`/api/matches/${partnerId}/messages`);
}

export function sendMatchMessage(
  partnerId: number,
  text: string
): Promise<{ messages: ChatMessage[]; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch(`/api/matches/${partnerId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export function sendMatchGift(
  partnerId: number,
  giftId: string
): Promise<{ messages: ChatMessage[]; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch(`/api/matches/${partnerId}/gift`, {
    method: 'POST',
    body: JSON.stringify({ giftId }),
  });
}

export function shareMatchContact(partnerId: number): Promise<{ bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch(`/api/matches/${partnerId}/share-contact`, { method: 'POST' });
}

export function startBlindChat(
  topic: TopicKey,
  mode: BlindMode = 'spark',
  excludePartnerId?: number
): Promise<{ session: BlindSessionState }> {
  return apiFetch('/api/blind/start', {
    method: 'POST',
    body: JSON.stringify({ topic, mode, excludePartnerId }),
  });
}

export function sendBlindMessage(
  sessionId: string,
  text: string
): Promise<{ session: BlindSessionState }> {
  return apiFetch('/api/blind/message', {
    method: 'POST',
    body: JSON.stringify({ sessionId, text }),
  });
}

export function requestBlindReveal(sessionId: string): Promise<{ session: BlindSessionState }> {
  return apiFetch('/api/blind/reveal', {
    method: 'POST',
    body: JSON.stringify({ sessionId }),
  });
}

export function voteBlindReveal(
  sessionId: string,
  action: 'like' | 'skip'
): Promise<{ matched: boolean; session: BlindSessionState; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/blind/vote', {
    method: 'POST',
    body: JSON.stringify({ sessionId, action }),
  });
}

export function fetchAnonRoom(
  topic: Exclude<TopicKey, 'all'>
): Promise<{ messages: AnonRoomMessage[]; messagesLeft: number }> {
  return apiFetch(`/api/rooms/${topic}`);
}

export function postAnonRoomMessage(
  topic: Exclude<TopicKey, 'all'>,
  text: string
): Promise<{ messages: AnonRoomMessage[]; messagesLeft: number; bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch(`/api/rooms/${topic}/message`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export function sendRoomSecretLike(
  topic: Exclude<TopicKey, 'all'>,
  targetUserId: number
): Promise<{
  matched: boolean;
  matchedProfile: Profile | null;
  messages: AnonRoomMessage[];
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch(`/api/rooms/${topic}/secret-like`, {
    method: 'POST',
    body: JSON.stringify({ targetUserId }),
  });
}

export function spinDailyWheel(): Promise<{
  reward: WheelReward;
  spinsLeft: number;
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch('/api/wheel/spin', { method: 'POST' });
}

export function createPost(payload: {
  topic: Exclude<TopicKey, 'all'>;
  text: string;
  moodTheme: string;
}): Promise<{ bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/posts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function likePost(
  postId: string,
  anonymous = false
): Promise<{
  matched: boolean;
  matchedProfile: Profile | null;
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch(`/api/posts/${postId}/like`, {
    method: 'POST',
    body: JSON.stringify({ anonymous }),
  });
}

export function claimMiniGameReward(
  gameId: 'coop_duel' | 'heart_catcher' | 'vibe_memory' | 'vibe_blitz',
  score: number,
  partnerName?: string
): Promise<{
  awarded: boolean;
  rewardLabel: string;
  isNewRecord: boolean;
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch('/api/games/reward', {
    method: 'POST',
    body: JSON.stringify({ gameId, score, partnerName }),
  });
}

export function sendSpecialGift(payload: {
  targetUserId: number;
  giftId: string;
  isHidden?: boolean;
  isTgRelay?: boolean;
  note?: string;
}): Promise<{
  giftRecordId: string;
  tgRelayDispatched: boolean;
  messages?: ChatMessage[];
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch('/api/gifts/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function unboxGift(giftRecordId: string): Promise<{
  giftName: string;
  senderRevealed: string;
  bootstrap: ExtendedBootstrapResponse;
}> {
  return apiFetch(`/api/gifts/${giftRecordId}/unbox`, {
    method: 'POST',
  });
}

export function claimReferralDemo(): Promise<{ bootstrap: ExtendedBootstrapResponse }> {
  return apiFetch('/api/referral/claim', { method: 'POST' });
}
