export type Gender = 'm' | 'f';
export type LookFor = 'm' | 'f' | 'all';
export type GoalKey = 'love' | 'tonight' | 'friends' | 'any';
export type TopicKey =
  | 'all'
  | 'romance'
  | 'cinema_games'
  | 'night_vibe'
  | 'sport'
  | 'creative'
  | 'tech'
  | 'travel';

export type SubscriptionTier = 'free' | 'lite' | 'plus' | 'premium';
export type BillingCycle = 'month' | 'quarter' | 'year';

export type SmokingHabit = 'Не курю' | 'Иногда' | 'Вейп' | 'Курю';
export type DrinkingHabit = 'Не пью' | 'По праздникам' | 'Иногда' | 'Часто';

export type Language = 'ru' | 'en';
export type CardFrameId = 'classic' | 'mint' | 'holo' | 'gold';
export type BlindMode = 'spark' | 'blitz' | 'truth_dare';

export interface PixelGift {
  id: string;
  name: string;
  minTier: SubscriptionTier;
  likesBoost: number;
  accent: string;
  tagline: string;
}

export interface WheelReward {
  id: string;
  label: string;
  kind: 'swipes' | 'superlike' | 'rewind' | 'likes' | 'boost';
  amount: number;
  color: string;
}

export interface UserFilters {
  lookFor: LookFor;
  minAge: number;
  maxAge: number;
  cityOnly: boolean;
  maxDistanceKm: number;
  searchCity: string;
  topic: TopicKey;
  minHeight: number;
  maxHeight: number;
  minWeight: number;
  maxWeight: number;
  zodiac: string;
  smoking: string;
  drinking: string;
  verifiedOnly: boolean;
}

export interface Profile {
  userId: number;
  username: string;
  name: string;
  age: number;
  birthDate: string;
  gender: Gender;
  lookFor: LookFor;
  goal: GoalKey;
  topic: Exclude<TopicKey, 'all'>;
  city: string;
  distanceKm: number;
  bio: string;
  photos: string[];
  accentHue: string;
  zodiac: string;
  heightCm: number;
  weightKg: number;
  bodyType: string;
  smoking: SmokingHabit;
  drinking: DrinkingHabit;
  occupation: string;
  interests: string[];
  isVerified: boolean;
  isActive: boolean;
  isOnline: boolean;
  isIncognito: boolean;
  likesCount: number;
  subscriptionTier: SubscriptionTier;
  boostUntil: string | null;
  streakDays: number;
  bonusSwipes: number;
  referralCount: number;
  superlikesLeft: number;
  boostsLeft: number;
  rewindsLeft: number;
  starsBalance: number;
  moodStatus: string;
  cardFrame: CardFrameId;
  filters: UserFilters;
}

export interface RankTier {
  id: string;
  name: string;
  minLikes: number;
  perk: string;
  accent: string;
  shortDesc: string;
}

export interface SubscriptionPlan {
  id: SubscriptionTier;
  name: string;
  tagline: string;
  monthlyRub: number;
  monthlyStars: number;
  dailySwipes: number;
  badge: string;
  highlighted?: boolean;
  features: string[];
}

export type OneTimeProductId =
  | 'direct_pass_1'
  | 'boost_24h'
  | 'superlikes_5'
  | 'unlock_likes'
  | 'stars_50'
  | 'stars_150'
  | 'stars_500';

export interface OneTimeProduct {
  id: OneTimeProductId;
  name: string;
  description: string;
  rub: number;
  stars: number;
  badge?: string;
}

export interface TelegramGiftItem {
  id: string;
  name: string;
  emoji: string;
  stars: number;
  likesBoost: number;
  accent: string;
  tagline: string;
  tgGiftCode: string;
}

export interface GiftInboxItem {
  id: string;
  fromUserId: number;
  toUserId: number;
  senderName: string;
  senderAvatar: string;
  giftId: string;
  giftName: string;
  isHidden: boolean;
  isTgRelay: boolean;
  isUnboxed: boolean;
  starsCost: number;
  note: string;
  createdAt: string;
}

export interface IncomingLikeItem {
  profile: Profile;
  message: string | null;
  isSuperlike: boolean;
  isAnonymous?: boolean;
  createdAt: string;
}

export interface MatchItem {
  matchId: number;
  profile: Profile;
  myShared: boolean;
  theirShared: boolean;
  bothShared: boolean;
  source: 'swipe' | 'blind' | 'room' | 'post' | 'direct';
  isDirectRequest?: boolean;
  directInitiatorId?: number | null;
  requestStatus?: 'accepted' | 'pending';
  lastMessage: string | null;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderId: number;
  text: string;
  createdAt: string;
  isSystem?: boolean;
  giftId?: string;
  isHiddenGift?: boolean;
  isTgRelay?: boolean;
  isUnboxed?: boolean;
  giftRecordId?: string;
}

export interface BlindSessionState {
  sessionId: string;
  topic: TopicKey;
  mode: BlindMode;
  status: 'idle' | 'searching' | 'chatting' | 'revealed' | 'matched' | 'ended';
  partner: Profile | null;
  myReveal: boolean;
  partnerReveal: boolean;
  messages: ChatMessage[];
  vibeScore: number;
  secondsLeft?: number;
}

export interface AnonRoomMessage {
  id: string;
  topic: Exclude<TopicKey, 'all'>;
  senderId: number;
  alias: string;
  maskHue: string;
  text: string;
  isVip: boolean;
  createdAt: string;
  likedByMe?: boolean;
}

export type PostMoodTheme = 'sunset' | 'neon' | 'arcade' | 'mint' | 'gold' | 'violet';

export interface PostItem {
  id: string;
  userId: number;
  authorName: string;
  authorAge: number;
  authorCity: string;
  authorAvatar: string;
  authorVerified: boolean;
  authorLikesCount: number;
  authorCardFrame: CardFrameId;
  topic: Exclude<TopicKey, 'all'>;
  text: string;
  moodTheme: PostMoodTheme;
  likesCount: number;
  anonLikesCount: number;
  likedByMe: boolean;
  anonLikedByMe: boolean;
  createdAt: string;
}

export type MiniGameId = 'coop_duel' | 'heart_catcher' | 'vibe_memory' | 'vibe_blitz';

export interface GameLeaderboardEntry {
  userId: number;
  name: string;
  age: number;
  city: string;
  avatar: string;
  cardFrame: CardFrameId;
  bestScore: number;
  totalWins: number;
  topGame: MiniGameId;
  partnerName?: string;
}

export interface BootstrapResponse {
  me: Profile;
  stats: {
    swipesToday: number;
    swipeLimit: number;
    totalSwipes: number;
    likesIn: number;
    matchesCount: number;
    streakDays: number;
    referrals: number;
    wheelSpinsLeft: number;
    wheelSpinsMax: number;
    roomMessagesLeft: number;
    gamesRewardsLeft: number;
  };
  feed: Profile[];
  posts: PostItem[];
  totalCandidatesCount: number;
  incomingLikes: IncomingLikeItem[];
  matches: MatchItem[];
  leaderboard: Profile[];
  gameLeaderboard: GameLeaderboardEntry[];
  receivedGifts: GiftInboxItem[];
  needsOnboarding?: boolean;
}
