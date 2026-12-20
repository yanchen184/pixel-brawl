using System;
using System.Collections.Generic;

namespace PixelBrawl.Sim
{
    public enum MatchPhase { Countdown, Fight, Ko, Over }

    public readonly struct HitEvent
    {
        public readonly int Target;
        public readonly float X;
        public readonly float Y;
        public readonly bool Strong;
        public readonly bool Ko;

        public HitEvent(int target, float x, float y, bool strong, bool ko)
        {
            Target = target;
            X = x;
            Y = y;
            Strong = strong;
            Ko = ko;
        }
    }

    // One 1v1 round. Advance with Tick(); everything is deterministic for the same inputs.
    public sealed class MatchSim
    {
        public readonly Fighter[] Fighters;
        public readonly List<HitEvent> Events = new List<HitEvent>();

        public MatchPhase Phase { get; private set; } = MatchPhase.Countdown;
        public int PhaseTick { get; private set; }
        public int Hitstop { get; private set; }
        public int Winner { get; private set; } = -1;
        public int FightTicks { get; private set; }

        public MatchSim(CharacterDef p1, CharacterDef p2, bool skipCountdown = false)
        {
            Fighters = new[] { new Fighter(p1, 0, -48f), new Fighter(p2, 1, 48f) };
            Fighters[1].Facing = -1;
            if (skipCountdown) Phase = MatchPhase.Fight;
        }

        public uint Hash()
        {
            uint h = SimHash.Seed;
            h = SimHash.Add(h, (int)Phase);
            h = SimHash.Add(h, PhaseTick);
            h = SimHash.Add(h, Hitstop);
            h = SimHash.Add(h, Winner);
            h = SimHash.Add(h, FightTicks);
            h = Fighters[0].Hash(h);
            return Fighters[1].Hash(h);
        }

        public int CountdownSecondsLeft =>
            Phase == MatchPhase.Countdown ? (SimConstants.CountdownTicks - PhaseTick + 59) / 60 : 0;

        public void Tick(FighterInput p1, FighterInput p2)
        {
            Events.Clear();
            PhaseTick++;

            if (Hitstop > 0)
            {
                Hitstop--;
                return;
            }

            if (Phase == MatchPhase.Countdown)
            {
                if (PhaseTick >= SimConstants.CountdownTicks) SetPhase(MatchPhase.Fight);
                p1 = default;
                p2 = default;
            }
            else if (Phase != MatchPhase.Fight)
            {
                p1 = default;
                p2 = default;
            }
            else
            {
                FightTicks++;
            }

            Fighters[0].Step(p1, Fighters[1]);
            Fighters[1].Step(p2, Fighters[0]);
            SeparateBodies();
            ResolveHits();
            UpdateOutcome();
        }

        void SetPhase(MatchPhase phase)
        {
            Phase = phase;
            PhaseTick = 0;
        }

        void ResolveHits()
        {
            for (int i = 0; i < 2; i++)
            {
                Fighter a = Fighters[i];
                Fighter t = Fighters[1 - i];
                if (a.MoveHit || !a.InActiveFrames || !t.CanBeHit) continue;
                MoveDef m = a.CurrentMove;
                if (!Overlaps(a, m, t)) continue;

                a.MoveHit = true;
                bool airborne = t.Airborne;
                t.TakeHit(m, a.Facing, airborne);
                bool ko = t.Hp <= 0;
                bool strong = m.Strong || ko || m.Knock == Knock.Down;
                Hitstop = Math.Max(Hitstop, strong ? SimConstants.HitstopStrong : SimConstants.HitstopLight);
                float hx = t.X - a.Facing * SimConstants.BodyHalfWidth;
                float hy = a.Y + (m.Low + m.High) * 0.5f;
                Events.Add(new HitEvent(t.Index, hx, hy, strong, ko));
            }
        }

        public static bool Overlaps(Fighter a, MoveDef m, Fighter t)
        {
            float dx = (t.X - a.X) * a.Facing;
            if (dx + SimConstants.BodyHalfWidth < m.ReachMin || dx - SimConstants.BodyHalfWidth > m.Reach) return false;
            float low = a.Y + m.Low;
            float high = a.Y + m.High;
            return high >= t.Y && low <= t.Y + SimConstants.BodyHeight;
        }

        // Grounded bodies push each other apart; the pair can never drift further apart than MaxSeparation.
        void SeparateBodies()
        {
            Fighter a = Fighters[0];
            Fighter b = Fighters[1];
            float dx = b.X - a.X;
            float min = SimConstants.BodyHalfWidth * 2f;
            bool bodiesTouch = a.Y < SimConstants.BodyHeight * 0.5f && b.Y < SimConstants.BodyHeight * 0.5f &&
                               a.CanBeHit && b.CanBeHit;
            if (bodiesTouch && Math.Abs(dx) < min)
            {
                float dir = dx == 0f ? (a.Facing > 0 ? 1f : -1f) : Math.Sign(dx);
                float overlap = (min - Math.Abs(dx)) * 0.5f;
                a.X -= dir * overlap;
                b.X += dir * overlap;
            }
            else if (Math.Abs(dx) > SimConstants.MaxSeparation)
            {
                float excess = (Math.Abs(dx) - SimConstants.MaxSeparation) * 0.5f * Math.Sign(dx);
                a.X += excess;
                b.X -= excess;
            }

            float limit = SimConstants.ArenaHalfWidth - SimConstants.BodyHalfWidth;
            a.X = Math.Clamp(a.X, -limit, limit);
            b.X = Math.Clamp(b.X, -limit, limit);
        }

        void UpdateOutcome()
        {
            if (Phase == MatchPhase.Fight)
            {
                for (int i = 0; i < 2; i++)
                {
                    if (Fighters[i].Hp > 0) continue;
                    Winner = 1 - i;
                    SetPhase(MatchPhase.Ko);
                    return;
                }
            }
            else if (Phase == MatchPhase.Ko)
            {
                Fighter loser = Fighters[1 - Winner];
                Fighter winner = Fighters[Winner];
                if (winner.Action != FighterAction.Victory && winner.Grounded &&
                    (winner.Actionable || winner.Action == FighterAction.Land))
                    winner.Win();
                if (PhaseTick >= SimConstants.KoSlowTicks && loser.IsKo) SetPhase(MatchPhase.Over);
            }
        }
    }
}
