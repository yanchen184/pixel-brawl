namespace PixelBrawl.Sim
{
    // Values copied from src/logic/data/characters.ts (bram, suzu).
    public static class Roster
    {
        public static readonly CharacterDef Bram = new CharacterDef
        {
            Id = "bram",
            Name = "岩拳 布拉姆",
            MaxHp = 450,
            Weight = 1.25f,
            WalkX = 1.1f,
            RunX = 2.5f,
            Combo = new[]
            {
                new MoveDef { Damage = 12, Stun = 22 },
                new MoveDef { Damage = 13, Startup = 5, Stun = 22 },
                new MoveDef { Damage = 22, Startup = 7, Active = 4, Recovery = 16, Reach = 27, Knock = Knock.Down, Strong = true, Push = 2f },
            },
            AirAttack = new MoveDef { Damage = 18, Startup = 3, Active = 10, Recovery = 4, Low = 0f, High = 30f, Reach = 24f, Stun = 20 },
        };

        public static readonly CharacterDef Suzu = new CharacterDef
        {
            Id = "suzu",
            Name = "風鈴 小鈴",
            MaxHp = 430,
            Weight = 0.85f,
            WalkX = 1.45f,
            RunX = 3f,
            Combo = new[]
            {
                new MoveDef { Damage = 11, Startup = 3, Recovery = 7, Stun = 18 },
                new MoveDef { Damage = 10, Startup = 3, Recovery = 7, Stun = 18 },
                new MoveDef { Damage = 18, Startup = 5, Active = 4, Recovery = 13, Reach = 29, Low = 8f, High = 30f, Knock = Knock.Down, Strong = true, Push = 2.2f },
            },
            AirAttack = new MoveDef { Damage = 15, Startup = 2, Active = 10, Recovery = 3, Low = 0f, High = 30f, Reach = 26f, Stun = 18 },
        };

        public static CharacterDef ById(string id) => id == Suzu.Id ? Suzu : Bram;
    }
}
