namespace PixelBrawl.Sim
{
    // One tick of one player's input. Discrete so it packs into a byte for network sync.
    public struct FighterInput
    {
        public int Dir;            // -1 left, 0 none, 1 right
        public bool Full;          // stick pushed past RunThreshold (keyboard is always full); runs when moving forward
        public bool JumpPressed;
        public bool JumpHeld;
        public bool AttackPressed;

        public const float DeadZone = 0.2f;
        public const float RunThreshold = 0.7f;

        public static FighterInput FromAxis(float x, bool jumpPressed, bool jumpHeld, bool attackPressed)
        {
            float ax = x < 0f ? -x : x;
            return new FighterInput
            {
                Dir = ax < DeadZone ? 0 : x < 0f ? -1 : 1,
                Full = ax >= RunThreshold,
                JumpPressed = jumpPressed,
                JumpHeld = jumpHeld,
                AttackPressed = attackPressed,
            };
        }

        public byte Pack() => (byte)(
            (Dir < 0 ? 1 : 0) | (Dir > 0 ? 2 : 0) | (Full ? 4 : 0) |
            (JumpPressed ? 8 : 0) | (JumpHeld ? 16 : 0) | (AttackPressed ? 32 : 0));

        public static FighterInput Unpack(byte b) => new FighterInput
        {
            Dir = (b & 1) != 0 ? -1 : (b & 2) != 0 ? 1 : 0,
            Full = (b & 4) != 0,
            JumpPressed = (b & 8) != 0,
            JumpHeld = (b & 16) != 0,
            AttackPressed = (b & 32) != 0,
        };
    }
}
