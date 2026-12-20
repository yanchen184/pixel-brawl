using System;
using PixelBrawl.Sim;
using PixelBrawl.View;
using UnityEngine;

namespace PixelBrawl.Game
{
    // Runs the match at a fixed 60 ticks/s from real frame time and draws the result.
    // The sim only receives FighterInput; all timing, randomness for visuals and drawing live here.
    public sealed class GameDirector : MonoBehaviour
    {
        const float TickSeconds = 1f / SimConstants.TickRate;
        const float MaxFrameSeconds = 0.25f;
        const float ShakeLight = 0.06f;
        const float ShakeStrong = 0.15f;
        const float ShakeKo = 0.25f;

        public TextAsset atlasJson;
        public Texture2D atlasTexture;
        public Sprite square;
        public FighterView[] views = new FighterView[2];
        public CameraRig rig;
        [Tooltip("Starts a bram vs suzu match on Play in the Editor, where no HTML menu exists.")]
        public bool autoStartInEditor = true;

        FighterClips clips;
        MatchSim sim;
        AiBrain ai;
        readonly LocalInput input = new LocalInput();
        readonly PublishedState state = new PublishedState();
        string p1Id;
        string p2Id;
        AiDifficulty difficulty;
        uint nextSeed;
        float accumulator;
        bool resultSent;

        void Awake()
        {
            clips = new FighterClips(atlasTexture, atlasJson);
            nextSeed = (uint)Environment.TickCount;
            SetViewsVisible(false);
        }

        void Start()
        {
            if (Application.isEditor && autoStartInEditor) StartMatch("bram,suzu,normal");
            Publish();
        }

        // Called from the page: "<p1>,<p2>,<easy|normal>[,<seed>]".
        public void StartMatch(string config)
        {
            string[] parts = (config ?? "").Split(',');
            if (parts.Length < 3)
            {
                Debug.LogError($"StartMatch expects \"p1,p2,difficulty[,seed]\", got \"{config}\"");
                return;
            }
            p1Id = Roster.ById(parts[0].Trim()).Id;
            p2Id = Roster.ById(parts[1].Trim()).Id;
            difficulty = parts[2].Trim() == "easy" ? AiDifficulty.Easy : AiDifficulty.Normal;
            if (parts.Length > 3 && uint.TryParse(parts[3].Trim(), out uint seed)) nextSeed = seed;
            Begin();
        }

        public void Rematch()
        {
            if (p1Id == null) return;
            Begin();
        }

        public void BackToMenu()
        {
            sim = null;
            ai = null;
            SetViewsVisible(false);
            Publish();
        }

        void Begin()
        {
            sim = new MatchSim(Roster.ById(p1Id), Roster.ById(p2Id));
            ai = new AiBrain(difficulty, nextSeed);
            nextSeed = nextSeed * 1664525u + 1013904223u;
            views[0].Bind(clips, p1Id + "-0");
            views[1].Bind(clips, p2Id + (p1Id == p2Id ? "-1" : "-0"));
            SetViewsVisible(true);
            input.Clear();
            accumulator = 0f;
            resultSent = false;
            state.hits = 0;
            rig.Snap(0f);
        }

        void SetViewsVisible(bool visible)
        {
            foreach (FighterView v in views) v.gameObject.SetActive(visible);
        }

        void Update()
        {
            input.Sample();
            if (sim == null)
            {
                rig.Follow(0f, Time.unscaledDeltaTime);
                return;
            }

            accumulator = Mathf.Min(accumulator + Time.unscaledDeltaTime, MaxFrameSeconds);
            while (accumulator >= TickSeconds)
            {
                accumulator -= TickSeconds;
                Step();
            }

            Fighter a = sim.Fighters[0], b = sim.Fighters[1];
            views[0].Draw(a);
            views[1].Draw(b);
            rig.Follow((a.X + b.X) * 0.5f / SimConstants.PixelsPerUnit, Time.unscaledDeltaTime);
            Publish();
        }

        void Step()
        {
            Fighter a = sim.Fighters[0], b = sim.Fighters[1];
            bool frozen = sim.Hitstop > 0;
            // Presses made during hitstop stay latched until the first tick that can use them.
            FighterInput p1 = frozen ? default : input.TakeTickInput();
            FighterInput p2 = ai.Think(b, a, sim.Phase == MatchPhase.Fight);
            sim.Tick(p1, p2);

            views[0].OnTick(a, frozen);
            views[1].OnTick(b, frozen);
            foreach (HitEvent e in sim.Events) OnHit(e);

            if (sim.Phase == MatchPhase.Over && !resultSent)
            {
                resultSent = true;
                Publish();
                WebBridge.Emit("result", JsonUtility.ToJson(state));
            }
        }

        void OnHit(HitEvent e)
        {
            state.hits++;
            views[e.Target].Flash();
            HitSpark.Spawn(square, new Vector2(e.X, e.Y) / SimConstants.PixelsPerUnit, e.Strong);
            rig.Shake(e.Ko ? ShakeKo : e.Strong ? ShakeStrong : ShakeLight);
            var hit = new PublishedHit { target = e.Target, strong = e.Strong, ko = e.Ko };
            WebBridge.Emit("hit", JsonUtility.ToJson(hit));
        }

        void Publish()
        {
            if (sim == null)
            {
                state.phase = "menu";
                state.winner = -1;
                WebBridge.Publish(JsonUtility.ToJson(state));
                return;
            }

            state.phase = sim.Phase.ToString().ToLowerInvariant();
            state.countdown = sim.CountdownSecondsLeft;
            state.winner = sim.Winner;
            state.fightTicks = sim.FightTicks;
            state.difficulty = difficulty == AiDifficulty.Easy ? "easy" : "normal";
            for (int i = 0; i < 2; i++)
            {
                Fighter f = sim.Fighters[i];
                PublishedFighter p = state.p[i];
                p.id = f.Def.Id;
                p.x = f.X;
                p.y = f.Y;
                p.hp = Mathf.Max(0, f.Hp);
                p.maxHp = f.Def.MaxHp;
                p.facing = f.Facing;
                p.action = f.Action.ToString();
            }
            WebBridge.Publish(JsonUtility.ToJson(state));
        }
    }
}
