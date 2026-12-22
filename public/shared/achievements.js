/**
 * Crazy Games — Unlockable Badges / Achievements & Local Leaderboard helpers.
 */

export const BADGES = [
  {
    id: 'first_win',
    icon: '🥇',
    title: 'First Victory',
    desc: 'Win your first match',
    check: (st) => st.wins >= 1,
  },
  {
    id: 'streak_3',
    icon: '🔥',
    title: 'Hot Streak',
    desc: 'Win 3 games in a row',
    check: (st) => st.bestStreak >= 3,
  },
  {
    id: 'streak_5',
    icon: '👑',
    title: 'Unstoppable',
    desc: 'Win 5 games in a row',
    check: (st) => st.bestStreak >= 5,
  },
  {
    id: 'played_5',
    icon: '🎮',
    title: 'Regular Player',
    desc: 'Finish 5 matches',
    check: (st) => st.played >= 5,
  },
  {
    id: 'explorer_3',
    icon: '🧭',
    title: 'Game Explorer',
    desc: 'Play 3 different games',
    check: (st) => Object.keys(st.byGame || {}).length >= 3,
  },
  {
    id: 'card_shark',
    icon: '🃏',
    title: 'Card Shark',
    desc: 'Win Pusoy Dos or Crazy 8s',
    check: (st) => (st.byGame?.pusoy_dos?.wins || 0) + (st.byGame?.crazy8s?.wins || 0) >= 1,
  },
  {
    id: 'dama_master',
    icon: '🔴',
    title: 'Pinoy Pride',
    desc: 'Win Dama or Sungka',
    check: (st) => (st.byGame?.dama?.wins || 0) + (st.byGame?.sungka?.wins || 0) >= 1,
  },
  {
    id: 'hard_hero',
    icon: '🤖',
    title: 'Bot Crusher',
    desc: 'Win 10 total matches',
    check: (st) => st.wins >= 10,
  },
];

export function evaluateBadges(stats) {
  return BADGES.map((b) => ({
    ...b,
    unlocked: b.check(stats || {}),
  }));
}

export function getLeaderboardEntries(stats, getGameName) {
  const entries = Object.entries(stats?.byGame || {}).map(([gameId, data]) => ({
    gameId,
    name: getGameName(gameId),
    played: data.played || 0,
    wins: data.wins || 0,
    rate: data.played ? Math.round(((data.wins || 0) / data.played) * 100) : 0,
  }));
  return entries.sort((a, b) => b.wins - a.wins || b.played - a.played);
}
