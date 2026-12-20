using System;

namespace PixelBrawl.Sim
{
    // 32-bit FNV-1a over the bytes of ints and the bit patterns of floats.
    public static class SimHash
    {
        public const uint Seed = 2166136261u;
        const uint Prime = 16777619u;

        public static uint Add(uint h, int value)
        {
            uint v = (uint)value;
            for (int i = 0; i < 4; i++)
            {
                h ^= v & 0xFFu;
                h *= Prime;
                v >>= 8;
            }
            return h;
        }

        public static uint Add(uint h, float value) => Add(h, BitConverter.SingleToInt32Bits(value));
    }
}
