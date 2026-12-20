using System.Runtime.InteropServices;

namespace PixelBrawl.Game
{
    // Calls into Assets/Plugins/WebGL/PixelBrawl.jslib. Outside WebGL builds every call is a no-op.
    public static class WebBridge
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern void PB_Publish(string json);
        [DllImport("__Internal")] static extern void PB_Emit(string name, string json);
        [DllImport("__Internal")] static extern float PB_TouchAxis();
        [DllImport("__Internal")] static extern int PB_TouchJumpHeld();
        [DllImport("__Internal")] static extern int PB_TakeJumpPresses();
        [DllImport("__Internal")] static extern int PB_TakeAttackPresses();

        public static void Publish(string json) => PB_Publish(json);
        public static void Emit(string name, string json) => PB_Emit(name, json);
        public static float TouchAxis() => PB_TouchAxis();
        public static bool TouchJumpHeld() => PB_TouchJumpHeld() != 0;
        public static int TakeJumpPresses() => PB_TakeJumpPresses();
        public static int TakeAttackPresses() => PB_TakeAttackPresses();
#else
        public static void Publish(string json) { }
        public static void Emit(string name, string json) { }
        public static float TouchAxis() => 0f;
        public static bool TouchJumpHeld() => false;
        public static int TakeJumpPresses() => 0;
        public static int TakeAttackPresses() => 0;
#endif
    }
}
