namespace PixelBrawl.Sim
{
    public enum Knock { Stun, Down }

    // Frame data in 60 Hz ticks and distances in TS world pixels (16 px = 1 Unity unit).
    public sealed class MoveDef
    {
        public int Startup = 4;
        public int Active = 3;
        public int Recovery = 9;
        public int Damage = 10;
        public float ReachMin = 2f;
        public float Reach = 24f;
        public float Low = 14f;
        public float High = 32f;
        public Knock Knock = Knock.Stun;
        public int Stun = 16;
        public float Push = 1.2f;
        public bool Strong;

        public int Total => Startup + Active + Recovery;
    }

    public sealed class CharacterDef
    {
        public string Id;
        public string Name;
        public int MaxHp;
        public float Weight;
        public float WalkX;
        public float RunX;
        public MoveDef[] Combo;
        public MoveDef AirAttack;

        // Speed with the stick fully pushed toward the opponent: halfway between TS walk and run.
        public float ForwardSpeed => (WalkX + RunX) * 0.5f;
    }
}
