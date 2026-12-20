using System;
using System.Collections.Generic;
using PixelBrawl.Sim;

// Runs AI matches headless and prints win rate, match length, corner time and direction flips.
static class Program
{
    delegate FighterInput Bot(Fighter self, Fighter opp, bool fighting);

    sealed class Stats
    {
        public int Wins, Losses, Timeouts;
        public List<double> Seconds = new List<double>();
        public int MaxCornerTicks;
        public int MaxFreeCornerTicks;
        public double MaxFlipsPerSec;
        public int MaxStillTicks;
    }

    const int MaxTicks = 60 * 180;

    static void Main(string[] args)
    {
        if (args.Length > 0 && args[0] == "trace") { Trace(); return; }
        if (args.Length > 0 && args[0] == "replay") { Replay(); return; }
        foreach (AiDifficulty d in new[] { AiDifficulty.Easy, AiDifficulty.Normal })
        foreach (string c in new[] { "bram", "suzu" })
        {
            Run($"{d} {c} vs masher-0ms", d, c, "bram", seed => Pressure);
            Run($"{d} {c} vs masher-250ms", d, c, "bram", seed => HumanMasher(15));
            Run($"{d} {c} vs idle", d, c, "suzu", seed => Idle);
            Run($"{d} {c} vs mirror-normal", d, c, c == "bram" ? "suzu" : "bram",
                seed => { var b = new AiBrain(AiDifficulty.Normal, seed * 7919u + 1u); return b.Think; });
        }
    }

    // Plays AI vs AI, records the packed input bytes sent to Tick, then replays only those bytes
    // in a fresh MatchSim and compares the state every tick.
    static void Replay()
    {
        int mismatches = 0, matches = 0;
        for (uint seed = 1; seed <= 20; seed++)
        {
            var live = new MatchSim(Roster.ById("bram"), Roster.ById("suzu"));
            var a = new AiBrain(AiDifficulty.Normal, seed);
            var b = new AiBrain(AiDifficulty.Easy, seed * 31u + 7u);
            var log = new List<(byte, byte)>();
            var states = new List<string>();
            while (live.Phase != MatchPhase.Over && log.Count < MaxTicks)
            {
                FighterInput i1 = a.Think(live.Fighters[0], live.Fighters[1], live.Phase == MatchPhase.Fight);
                FighterInput i2 = b.Think(live.Fighters[1], live.Fighters[0], live.Phase == MatchPhase.Fight);
                log.Add((i1.Pack(), i2.Pack()));
                live.Tick(i1, i2);
                states.Add(Snapshot(live));
            }
            var replay = new MatchSim(Roster.ById("bram"), Roster.ById("suzu"));
            int firstDiff = -1;
            for (int t = 0; t < log.Count; t++)
            {
                replay.Tick(FighterInput.Unpack(log[t].Item1), FighterInput.Unpack(log[t].Item2));
                if (firstDiff < 0 && Snapshot(replay) != states[t]) firstDiff = t;
            }
            if (firstDiff >= 0) mismatches++; else matches++;
            Console.WriteLine($"seed {seed,2}: {log.Count,5} ticks, winner P{live.Winner + 1}, replay {(firstDiff < 0 ? "identical" : "diverged at tick " + firstDiff)}");
        }
        Console.WriteLine($"replay identical {matches}/{matches + mismatches}");
    }

    static string Snapshot(MatchSim s)
    {
        Fighter a = s.Fighters[0], b = s.Fighters[1];
        return $"{s.Phase}|{s.Hitstop}|{a.X:R},{a.Y:R},{a.Vx:R},{a.Vy:R},{a.Hp},{a.Action},{a.ActionTick}|{b.X:R},{b.Y:R},{b.Vx:R},{b.Vy:R},{b.Hp},{b.Action},{b.ActionTick}";
    }

    static void Trace()
    {
        var sim = new MatchSim(Roster.ById("bram"), Roster.ById("bram"), skipCountdown: true);
        var ai = new AiBrain(AiDifficulty.Normal, 3);
        string last = "";
        for (int t = 0; t < 1500 && sim.Phase != MatchPhase.Over; t++)
        {
            Fighter a = sim.Fighters[0], b = sim.Fighters[1];
            var ia = ai.Think(a, b, true);
            var ib = Pressure(b, a, true);
            sim.Tick(ia, ib);
            string line = $"A {a.Action}/{a.ComboStep} hp{a.Hp} x{a.X:F0} in[d{ia.Dir} at{(ia.AttackPressed ? 1 : 0)} j{(ia.JumpPressed ? 1 : 0)}] | B {b.Action}/{b.ComboStep} hp{b.Hp} x{b.X:F0}";
            string key = $"{a.Action}{a.ComboStep}{b.Action}{b.ComboStep}{ia.AttackPressed}{ia.JumpPressed}{a.Hp}{b.Hp}";
            if (key != last) Console.WriteLine($"{t,5} {line}");
            last = key;
        }
    }

    static FighterInput Idle(Fighter self, Fighter opp, bool fighting) => default;

    // Same as Pressure but reacts to where the opponent was `delay` ticks ago.
    static Bot HumanMasher(int delay)
    {
        var past = new Queue<float>();
        int t = 0;
        return (self, opp, fighting) =>
        {
            past.Enqueue(opp.X);
            float seenX = past.Count > delay ? past.Dequeue() : past.Peek();
            t++;
            int toward = seenX >= self.X ? 1 : -1;
            bool near = Math.Abs(seenX - self.X) < 34f;
            return new FighterInput
            {
                Dir = near ? 0 : toward,
                Full = true,
                AttackPressed = near && t % 6 == 0,
                JumpPressed = t % 240 == 0,
                JumpHeld = t % 240 < 20,
            };
        };
    }

    // Walks in and mashes attack, jumps now and then.
    static int pressureTick;
    static FighterInput Pressure(Fighter self, Fighter opp, bool fighting)
    {
        pressureTick++;
        int toward = opp.X >= self.X ? 1 : -1;
        bool near = Math.Abs(opp.X - self.X) < 34f;
        return new FighterInput
        {
            Dir = near ? 0 : toward,
            Full = true,
            AttackPressed = near && pressureTick % 6 == 0,
            JumpPressed = pressureTick % 240 == 0,
            JumpHeld = pressureTick % 240 < 20,
        };
    }

    static void Run(string label, AiDifficulty diff, string aiChar, string oppChar, Func<uint, Bot> makeOpp)
    {
        var st = new Stats();
        for (uint seed = 1; seed <= 40; seed++)
        {
            var sim = new MatchSim(Roster.ById(aiChar), Roster.ById(oppChar), skipCountdown: true);
            var ai = new AiBrain(diff, seed);
            Bot opp = makeOpp(seed);
            int corner = 0, freeCorner = 0, still = 0, flips = 0, lastDir = 0, ticks = 0;
            float lastX = sim.Fighters[0].X;
            while (sim.Phase != MatchPhase.Over && ticks < MaxTicks)
            {
                bool fighting = sim.Phase == MatchPhase.Fight;
                Fighter a = sim.Fighters[0], b = sim.Fighters[1];
                FighterInput ia = ai.Think(a, b, fighting);
                FighterInput ib = opp(b, a, fighting);
                sim.Tick(ia, ib);
                ticks++;
                if (ia.Dir != 0 && lastDir != 0 && ia.Dir != lastDir) flips++;
                if (ia.Dir != 0) lastDir = ia.Dir;
                corner = Math.Abs(a.X) > SimConstants.ArenaHalfWidth - 20f ? corner + 1 : 0;
                st.MaxCornerTicks = Math.Max(st.MaxCornerTicks, corner);
                // corner time counted only while the AI could act (not in hitstun, falling or down)
                freeCorner = corner > 0 && a.Actionable ? freeCorner + 1 : corner > 0 ? freeCorner : 0;
                st.MaxFreeCornerTicks = Math.Max(st.MaxFreeCornerTicks, freeCorner);
                still = a.Action == FighterAction.Idle && Math.Abs(a.X - lastX) < 0.01f ? still + 1 : 0;
                st.MaxStillTicks = Math.Max(st.MaxStillTicks, still);
                lastX = a.X;
            }
            if (ticks >= MaxTicks) st.Timeouts++;
            else if (sim.Winner == 0) st.Wins++;
            else st.Losses++;
            st.Seconds.Add(sim.FightTicks / 60.0);
            st.MaxFlipsPerSec = Math.Max(st.MaxFlipsPerSec, flips / Math.Max(1.0, sim.FightTicks / 60.0));
        }
        st.Seconds.Sort();
        Console.WriteLine($"{label,-30} AI win {st.Wins,2} lose {st.Losses,2} timeout {st.Timeouts}  " +
            $"median {st.Seconds[st.Seconds.Count / 2],5:F1}s  max corner {st.MaxCornerTicks / 60.0:F1}s (free {st.MaxFreeCornerTicks / 60.0:F1}s)  " +
            $"max idle-still {st.MaxStillTicks / 60.0:F1}s  max dir flips {st.MaxFlipsPerSec:F2}/s");
    }
}
