const API = {
  async register(name, city, phone) {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, city, phone }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    return data.player;
  },

  async saveScore(playerId, score) {
    const res = await fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, score }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to save score');
    return data.player;
  },

  async getLeaderboard() {
    const res = await fetch('/api/leaderboard');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load leaderboard');
    return data.leaderboard;
  },
};
