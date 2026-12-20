using System.Runtime.InteropServices;

namespace PixelBrawl.Game
{
    // Online relay calls into Assets/Plugins/WebGL/PixelBrawl.jslib; the page's net.js owns the WebSocket.
    // A frame is packed as seat0 input | seat1 input << 8 | computer-controlled seat mask << 16.
    public static class NetBridge
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        [DllImport("__Internal")] static extern int PB_NetFrameCount();
        [DllImport("__Internal")] static extern int PB_NetFrame(int index);
        [DllImport("__Internal")] static extern void PB_NetDrop(int count);
        [DllImport("__Internal")] static extern void PB_NetSendInput(int keys);
        [DllImport("__Internal")] static extern void PB_NetHash(int tick, int hash);
        [DllImport("__Internal")] static extern void PB_NetOver(int tick, int winner);

        public static int FrameCount() => PB_NetFrameCount();
        public static int Frame(int index) => PB_NetFrame(index);
        public static void Drop(int count) => PB_NetDrop(count);
        public static void SendInput(byte keys) => PB_NetSendInput(keys);
        public static void Hash(int tick, uint hash) => PB_NetHash(tick, unchecked((int)hash));
        public static void Over(int tick, int winner) => PB_NetOver(tick, winner);
#else
        public static int FrameCount() => 0;
        public static int Frame(int index) => 0;
        public static void Drop(int count) { }
        public static void SendInput(byte keys) { }
        public static void Hash(int tick, uint hash) { }
        public static void Over(int tick, int winner) { }
#endif
    }
}
