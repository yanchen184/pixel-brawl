using System;

namespace PixelBrawl.Game
{
    // Snapshot written to window.__pb every frame for the HTML HUD and browser automation.
    [Serializable]
    public sealed class PublishedFighter
    {
        public string id;
        public float x;
        public float y;
        public int hp;
        public int maxHp;
        public int facing;
        public string action;
    }

    [Serializable]
    public sealed class PublishedState
    {
        public string phase = "menu";
        public int countdown;
        public int winner = -1;
        public int fightTicks;
        public int hits;
        public string difficulty;
        // Online: local seat (0 or 1), relay ticks run and the lockstep state hash; seat is -1 offline.
        public int seat = -1;
        public int tick;
        public string hash;
        // Fighter body height (SimConstants.BodyHeight) as a fraction of the screen height.
        public float bodyScreen;
        public PublishedFighter[] p = { new PublishedFighter(), new PublishedFighter() };
    }

    [Serializable]
    public sealed class PublishedHit
    {
        public int target;
        public bool strong;
        public bool ko;
    }
}
