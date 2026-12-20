namespace PixelBrawl.Sim
{
    // xorshift32: same sequence on every platform for the same seed.
    public sealed class SimRandom
    {
        uint state;

        public SimRandom(uint seed) { state = seed == 0 ? 0x9E3779B9u : seed; }

        public uint State => state;

        public uint NextUInt()
        {
            uint x = state;
            x ^= x << 13;
            x ^= x >> 17;
            x ^= x << 5;
            state = x;
            return x;
        }

        // Uniform in [0, 1).
        public float NextFloat() => (NextUInt() >> 8) * (1f / 16777216f);
    }
}
