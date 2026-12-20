using System;

namespace PixelBrawl.Sim
{
    public enum AiDifficulty { Easy, Normal }

    public sealed class AiProfile
    {
        public int ReactionTicks;     // how old the opponent snapshot the AI sees is
        public int DecisionTicks;     // minimum time an intent is kept
        public float AttackChance;
        public float DodgeChance;
        public float JumpInChance;
        public int MaxComboHits;
        public float WakeupAttackChance;
        public float PunishChance;

        public static AiProfile For(AiDifficulty d) => d == AiDifficulty.Easy
            ? new AiProfile { ReactionTicks = 20, DecisionTicks = 18, AttackChance = 0.5f, DodgeChance = 0.25f, JumpInChance = 0.05f, MaxComboHits = 2, WakeupAttackChance = 0.4f, PunishChance = 0.45f }
            : new AiProfile { ReactionTicks = 12, DecisionTicks = 12, AttackChance = 0.75f, DodgeChance = 0.55f, JumpInChance = 0.15f, MaxComboHits = 3, WakeupAttackChance = 0.65f, PunishChance = 0.8f };
    }

    // Computer opponent. It only sees the opponent's position and action as they were ReactionTicks ago.
    public sealed class AiBrain
    {
        enum Intent { Hold, Approach, Retreat, Attack, JumpIn, JumpAway, JumpOver }

        struct Snapshot
        {
            public float X;
            public FighterAction Action;
            public int ActionTick;
            public int ComboStep;
            public bool Airborne;
            public bool Recovering;
        }

        const float WallMargin = 28f;
        const float SpacingSlack = 14f;

        readonly AiProfile profile;
        readonly SimRandom rng;
        readonly Snapshot[] history;
        int historyCount;
        Intent intent = Intent.Hold;
        int intentTicks;
        int comboHits;
        bool jumpHeld;
        bool wasActionable = true;

        public AiBrain(AiDifficulty difficulty, uint seed)
        {
            profile = AiProfile.For(difficulty);
            rng = new SimRandom(seed);
            history = new Snapshot[profile.ReactionTicks + 1];
        }

        public FighterInput Think(Fighter self, Fighter opponent, bool fighting)
        {
            Record(opponent);
            if (!fighting) return default;

            Snapshot seen = Seen();
            intentTicks++;
            float dx = seen.X - self.X;
            float dist = Math.Abs(dx);
            int toward = dx >= 0f ? 1 : -1;
            float attackRange = self.Def.Combo[0].Reach + SimConstants.BodyHalfWidth - 2f;

            bool recovered = self.Actionable && !wasActionable;
            wasActionable = self.Actionable;
            if (recovered)
                DecideAfterRecovery(self, dist, toward, attackRange);
            else if (self.Actionable && (intentTicks >= profile.DecisionTicks || IntentDone(dist, attackRange)))
                Decide(self, seen, dist, toward, attackRange);

            return Act(self, dist, toward, attackRange);
        }

        void Record(Fighter f)
        {
            Array.Copy(history, 0, history, 1, history.Length - 1);
            history[0] = new Snapshot { X = f.X, Action = f.Action, ActionTick = f.ActionTick, ComboStep = f.ComboStep, Airborne = f.Airborne,
                Recovering = f.Action == FighterAction.Attack && f.ActionTick >= f.CurrentMove.Startup + f.CurrentMove.Active };
            historyCount = Math.Min(historyCount + 1, history.Length);
        }

        Snapshot Seen() => history[historyCount - 1];

        bool IntentDone(float dist, float attackRange) => intent switch
        {
            Intent.Approach => dist <= attackRange - 4f,
            Intent.Retreat => intentTicks >= profile.DecisionTicks / 2 && dist >= attackRange + SpacingSlack * 2f,
            _ => false,
        };

        void Decide(Fighter self, Snapshot seen, float dist, int toward, float attackRange)
        {
            intentTicks = 0;
            bool threatened = (seen.Action == FighterAction.Attack || seen.Action == FighterAction.AirAttack ||
                               (seen.Airborne && dist < 70f)) && dist < attackRange + 30f;
            bool cornered = Math.Abs(self.X) > SimConstants.ArenaHalfWidth - WallMargin && Math.Sign(self.X) == -toward;
            bool opponentDown = seen.Action == FighterAction.Down || seen.Action == FighterAction.Getup ||
                                seen.Action == FighterAction.Fall || seen.Action == FighterAction.Ko;

            if (seen.Recovering && dist <= attackRange + 6f && Roll(profile.PunishChance))
                Set(Intent.Attack);
            else if (cornered && dist < attackRange + 40f && Roll(0.6f))
                Set(Intent.JumpOver);
            else if (threatened && Roll(profile.DodgeChance))
                Set(cornered ? Intent.JumpOver : Roll(0.5f) ? Intent.JumpAway : Intent.Retreat);
            else if (opponentDown)
                Set(dist > attackRange + SpacingSlack ? Intent.Approach : Intent.Hold);
            else if (dist <= attackRange)
                Set(Roll(profile.AttackChance) ? Intent.Attack : cornered || Roll(0.5f) ? Intent.Hold : Intent.Retreat);
            else if (dist < 90f && dist > 50f && Roll(profile.JumpInChance))
                Set(Intent.JumpIn);
            else
                Set(Intent.Approach);
        }

        // Right after hitstun or getting up: hit back, or get out of the corner.
        void DecideAfterRecovery(Fighter self, float dist, int toward, float attackRange)
        {
            intentTicks = 0;
            bool cornered = Math.Abs(self.X) > SimConstants.ArenaHalfWidth - WallMargin && Math.Sign(self.X) == -toward;
            if (dist <= attackRange && Roll(profile.WakeupAttackChance))
                Set(Intent.Attack);
            else if (cornered)
                Set(Intent.JumpOver);
            else if (dist <= attackRange + 20f && Roll(profile.DodgeChance))
                Set(Intent.JumpAway);
            else
                Set(Intent.Hold);
        }

        void Set(Intent next)
        {
            intent = next;
            comboHits = 0;
        }

        FighterInput Act(Fighter self, float dist, int toward, float attackRange)
        {
            var input = new FighterInput();
            switch (intent)
            {
                case Intent.Approach:
                    input.Dir = dist > attackRange - 4f ? toward : 0;
                    input.Full = true;
                    break;
                case Intent.Retreat:
                    input.Dir = Math.Abs(self.X) > SimConstants.ArenaHalfWidth - WallMargin && Math.Sign(self.X) == -toward ? 0 : -toward;
                    break;
                case Intent.Attack:
                    if (comboHits == 0 && dist > attackRange - 2f)
                    {
                        input.Dir = toward;
                        input.Full = true;
                    }
                    else AttackInput(self, ref input);
                    break;
                case Intent.JumpIn:
                    input.Dir = toward;
                    input.Full = true;
                    Jump(self, ref input);
                    if (self.Action == FighterAction.Jump && self.Vy < 1f && dist < attackRange + 16f) input.AttackPressed = true;
                    break;
                case Intent.JumpAway:
                    input.Dir = -toward;
                    input.Full = true;
                    Jump(self, ref input);
                    break;
                case Intent.JumpOver:
                    input.Dir = toward;
                    input.Full = true;
                    Jump(self, ref input);
                    break;
            }

            if (self.Grounded && self.Actionable && intent >= Intent.JumpIn && intentTicks > 2)
                Set(Intent.Hold);
            return input;
        }

        void AttackInput(Fighter self, ref FighterInput input)
        {
            if (self.Actionable)
            {
                if (comboHits == 0) { input.AttackPressed = true; comboHits = 1; }
                else Set(Intent.Hold);
                return;
            }
            if (self.Action != FighterAction.Attack) return;
            MoveDef m = self.CurrentMove;
            bool chainWindow = self.ActionTick >= m.Startup + m.Active - 1;
            if (chainWindow && self.MoveHit && comboHits < profile.MaxComboHits && self.ComboStep == comboHits - 1)
            {
                input.AttackPressed = true;
                comboHits++;
            }
        }

        void Jump(Fighter self, ref FighterInput input)
        {
            if (self.Actionable && !jumpHeld)
            {
                input.JumpPressed = true;
                jumpHeld = true;
            }
            else if (self.Grounded && self.Actionable)
            {
                jumpHeld = false;
            }
            input.JumpHeld = self.Airborne;
        }

        bool Roll(float chance) => rng.NextFloat() < chance;
    }
}
