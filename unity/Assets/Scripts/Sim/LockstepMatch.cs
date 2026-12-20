namespace PixelBrawl.Sim
{
    // An online 1v1 driven by one shared input stream: each tick carries one packed input byte per seat
    // and a mask of seats the computer plays. Both clients feed the same stream and stay identical.
    public sealed class LockstepMatch
    {
        public const byte PressBits = 8 | 32;
        public const int HashEvery = 60;

        public readonly MatchSim Sim;
        public readonly uint Seed;
        public int Tick { get; private set; }

        readonly AiBrain[] brains;
        readonly byte[] carry = new byte[2];

        public LockstepMatch(CharacterDef p1, CharacterDef p2, uint seed)
        {
            Sim = new MatchSim(p1, p2);
            Seed = seed;
            brains = new[]
            {
                new AiBrain(AiDifficulty.Normal, seed * 2654435761u + 1u),
                new AiBrain(AiDifficulty.Normal, seed * 2246822519u + 2u),
            };
        }

        // Both brains think every tick so their state is the same whichever seat the computer takes over.
        public void Step(byte k0, byte k1, int aiMask)
        {
            Fighter a = Sim.Fighters[0], b = Sim.Fighters[1];
            bool fighting = Sim.Phase == MatchPhase.Fight;
            FighterInput ai0 = brains[0].Think(a, b, fighting);
            FighterInput ai1 = brains[1].Think(b, a, fighting);
            FighterInput i0 = (aiMask & 1) != 0 ? ai0 : Human(0, k0);
            FighterInput i1 = (aiMask & 2) != 0 ? ai1 : Human(1, k1);
            Sim.Tick(i0, i1);
            Tick++;
        }

        // MatchSim ignores input during hitstop, so presses made then are carried to the first tick that runs.
        FighterInput Human(int seat, byte k)
        {
            if (Sim.Hitstop > 0)
            {
                carry[seat] |= (byte)(k & PressBits);
                return default;
            }
            byte merged = (byte)(k | carry[seat]);
            carry[seat] = 0;
            return FighterInput.Unpack(merged);
        }

        public uint Hash()
        {
            uint h = SimHash.Add(Sim.Hash(), Tick);
            return SimHash.Add(h, carry[0] | (carry[1] << 8));
        }
    }
}
