namespace PixelBrawl.Game
{
    // Decides how many relay frames to run this rendered frame: one per 1/60 s while `delay` frames stay buffered,
    // one extra per rendered frame while the buffer is above that, and all but `delay` at once when far behind.
    public sealed class FramePacer
    {
        public const int FastForwardFrames = 90;
        const float TickSeconds = 1f / 60f;
        const float MaxClockSeconds = 0.1f;

        readonly int delay;
        float clock;
        bool primed;

        public FramePacer(int delay)
        {
            this.delay = delay < 0 ? 0 : delay;
        }

        public int Steps(int available, float deltaSeconds, out bool fastForward)
        {
            fastForward = available >= FastForwardFrames;
            if (fastForward)
            {
                primed = true;
                clock = 0f;
                return available - delay;
            }
            if (!primed)
            {
                if (available < delay || available == 0) return 0;
                primed = true;
                clock = 0f;
            }

            clock += deltaSeconds;
            if (clock > MaxClockSeconds) clock = MaxClockSeconds;
            int due = (int)(clock / TickSeconds);
            clock -= due * TickSeconds;
            if (available - due > delay + 1) due++;
            if (due >= available)
            {
                // Buffer ran dry: wait until `delay` frames are queued again.
                due = available;
                primed = false;
            }
            return due;
        }
    }
}
