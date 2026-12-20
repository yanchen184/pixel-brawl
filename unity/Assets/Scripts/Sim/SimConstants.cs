namespace PixelBrawl.Sim
{
    // Ticks are 1/60 s; distances are TS world pixels. Values marked TS come from src/logic/constants.ts.
    public static class SimConstants
    {
        public const int TickRate = 60;
        public const float PixelsPerUnit = 16f;

        public const float Gravity = 0.25f;          // TS
        public const float JumpVelocity = 4.4f;      // TS
        public const float AirControl = 0.12f;
        public const float Friction = 0.8f;          // TS
        public const float FallVy = 2.8f;            // TS
        public const float FallVx = 2.4f;            // TS
        public const float LaunchJuggle = 0.75f;     // TS
        public const float LaunchStrong = 1f;        // TS
        public const float LaunchKo = 1.4f;          // TS
        public const int DownTicks = 44;             // TS
        public const int GetupTicks = 18;            // TS
        public const int GetupInvuln = 30;           // TS
        public const int LandingLag = 4;

        public const float BodyHalfWidth = 8f;       // TS
        public const float BodyHeight = 36f;         // TS
        public const float ArenaHalfWidth = 144f;
        public const float MaxSeparation = 176f;

        public const int HitstopLight = 4;           // TS HITSTOP_LIGHT, 67 ms
        public const int HitstopStrong = 6;          // 100 ms
        public const int CountdownTicks = 150;
        public const int KoSlowTicks = 60;
    }
}
