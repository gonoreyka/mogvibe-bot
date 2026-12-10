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

export interface OneTimeProduct {
  id: 'boost_24h' | 'superlikes_5' | 'unlock_likes';
  name: string;
  description: string;
  rub: number;
  stars: number;
}

export interface IncomingLikeItem {
  profile: Profile;
  message: string | null;
  isSuperlike: boolean;
  createdAt: string;
}

export interface MatchItem {
  matchId: number;
  profile: Profile;
  myShared: boolean;
  theirShared: boolean;
  bothShared: boolean;
  source: 'swipe' | 'blind' | 'room';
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
  };
  feed: Profile[];
  totalCandidatesCount: number;
  incomingLikes: IncomingLikeItem[];
  matches: MatchItem[];
  leaderboard: Profile[];
}
