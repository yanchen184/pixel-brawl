using System;

namespace PixelBrawl.Sim
{
    public enum FighterAction { Idle, Walk, Run, Jump, Attack, AirAttack, Land, Hurt, Fall, Down, Getup, Ko, Victory }

    public sealed class Fighter
    {
        public readonly CharacterDef Def;
        public readonly int Index;

        public float X;
        public float Y;
        public float Vx;
        public float Vy;
        public int Facing = 1;
        public int Hp;
        public FighterAction Action = FighterAction.Idle;
        public int ActionTick;
        public int ComboStep;
        public int Stun;
        public int Invuln;
        public bool MoveHit;
        public bool AirAttackUsed;

        bool comboBuffered;
        bool jumpCutAvailable;

        public Fighter(CharacterDef def, int index, float x)
        {
            Def = def;
            Index = index;
            X = x;
            Hp = def.MaxHp;
        }

        // Folds every field that changes during a match into an FNV-1a hash.
        public uint Hash(uint h)
        {
            h = SimHash.Add(h, X);
            h = SimHash.Add(h, Y);
            h = SimHash.Add(h, Vx);
            h = SimHash.Add(h, Vy);
            h = SimHash.Add(h, Facing);
            h = SimHash.Add(h, Hp);
            h = SimHash.Add(h, (int)Action);
            h = SimHash.Add(h, ActionTick);
            h = SimHash.Add(h, ComboStep);
            h = SimHash.Add(h, Stun);
            h = SimHash.Add(h, Invuln);
            h = SimHash.Add(h, (MoveHit ? 1 : 0) | (AirAttackUsed ? 2 : 0) | (comboBuffered ? 4 : 0) | (jumpCutAvailable ? 8 : 0));
            return h;
        }

        public bool Grounded => Y <= 0f;
        public bool IsKo => Action == FighterAction.Ko;
        public bool Airborne => !Grounded;

        public bool Actionable =>
            Action == FighterAction.Idle || Action == FighterAction.Walk || Action == FighterAction.Run;

        public bool CanBeHit =>
            Invuln == 0 && Action != FighterAction.Down && Action != FighterAction.Getup &&
            Action != FighterAction.Ko && Action != FighterAction.Victory;

        public MoveDef CurrentMove => Action switch
        {
            FighterAction.Attack => Def.Combo[ComboStep],
            FighterAction.AirAttack => Def.AirAttack,
            _ => null,
        };

        public bool InActiveFrames
        {
            get
            {
                MoveDef m = CurrentMove;
                return m != null && ActionTick >= m.Startup && ActionTick < m.Startup + m.Active;
            }
        }

        public void SetAction(FighterAction action)
        {
            Action = action;
            ActionTick = 0;
            MoveHit = false;
        }

        public void Step(FighterInput input, Fighter opponent)
        {
            if (Invuln > 0) Invuln--;
            ActionTick++;

            switch (Action)
            {
                case FighterAction.Idle:
                case FighterAction.Walk:
                case FighterAction.Run:
                    StepGround(input, opponent);
                    break;
                case FighterAction.Jump:
                    StepJump(input);
                    break;
                case FighterAction.Attack:
                    StepAttack(input);
                    break;
                case FighterAction.AirAttack:
                    StepAirAttack(input);
                    break;
                case FighterAction.Land:
                    Vx *= SimConstants.Friction;
                    if (ActionTick >= SimConstants.LandingLag) SetAction(FighterAction.Idle);
                    break;
                case FighterAction.Hurt:
                    Vx *= SimConstants.Friction;
                    if (--Stun <= 0) SetAction(FighterAction.Idle);
                    break;
                case FighterAction.Fall:
                    StepFall();
                    break;
                case FighterAction.Down:
                    Vx *= SimConstants.Friction;
                    if (ActionTick >= SimConstants.DownTicks) SetAction(FighterAction.Getup);
                    break;
                case FighterAction.Getup:
                    Vx = 0f;
                    if (ActionTick >= SimConstants.GetupTicks)
                    {
                        SetAction(FighterAction.Idle);
                        Invuln = SimConstants.GetupInvuln;
                    }
                    break;
                case FighterAction.Ko:
                case FighterAction.Victory:
                    Vx *= SimConstants.Friction;
                    ApplyGravity();
                    break;
            }

            X += Vx;
            ClampToArena();
        }

        void StepGround(FighterInput input, Fighter opponent)
        {
            FaceToward(opponent);

            if (input.AttackPressed)
            {
                StartCombo(0);
                return;
            }

            int move = input.Dir;
            if (input.JumpPressed)
            {
                Vx = TargetSpeed(input);
                Vy = SimConstants.JumpVelocity;
                Y = 0.01f;
                jumpCutAvailable = true;
                AirAttackUsed = false;
                SetAction(FighterAction.Jump);
                return;
            }

            Vx = TargetSpeed(input);
            FighterAction next = move == 0
                ? FighterAction.Idle
                : move == Facing && input.Full
                    ? FighterAction.Run
                    : FighterAction.Walk;
            if (next != Action) SetActionKeepTick(next);
        }

        // Switching between idle, walk and run keeps the animation clock so the loop does not restart.
        void SetActionKeepTick(FighterAction action)
        {
            int tick = ActionTick;
            SetAction(action);
            ActionTick = tick;
        }

        float TargetSpeed(FighterInput input)
        {
            if (input.Dir == 0) return 0f;
            bool run = input.Dir == Facing && input.Full;
            return input.Dir * (run ? Def.ForwardSpeed : Def.WalkX);
        }

        void StepJump(FighterInput input)
        {
            float target = input.Dir == 0 ? Vx : input.Dir * Def.ForwardSpeed;
            Vx = MoveTowards(Vx, target, SimConstants.AirControl);

            if (jumpCutAvailable && !input.JumpHeld && Vy > 0f)
            {
                Vy *= 0.5f;
                jumpCutAvailable = false;
            }

            if (input.AttackPressed && !AirAttackUsed)
            {
                AirAttackUsed = true;
                SetAction(FighterAction.AirAttack);
            }

            if (ApplyGravity()) SetAction(FighterAction.Land);
        }

        void StepAttack(FighterInput input)
        {
            MoveDef m = CurrentMove;
            Vx *= SimConstants.Friction;
            if (input.AttackPressed && ComboStep < Def.Combo.Length - 1 && ActionTick >= m.Startup)
                comboBuffered = true;

            if (comboBuffered && ActionTick >= m.Startup + m.Active)
            {
                StartCombo(ComboStep + 1);
                return;
            }
            if (ActionTick >= m.Total) SetAction(FighterAction.Idle);
        }

        void StartCombo(int step)
        {
            ComboStep = step;
            comboBuffered = false;
            Vx = 0f;
            SetAction(FighterAction.Attack);
        }

        void StepAirAttack(FighterInput input)
        {
            if (input.Dir != 0) Vx = MoveTowards(Vx, input.Dir * Def.ForwardSpeed, SimConstants.AirControl);
            if (ApplyGravity()) SetAction(FighterAction.Land);
        }

        void StepFall()
        {
            if (!ApplyGravity()) return;
            Vx *= 0.5f;
            SetAction(Hp <= 0 ? FighterAction.Ko : FighterAction.Down);
        }

        // Returns true on the tick the fighter lands.
        bool ApplyGravity()
        {
            if (Grounded && Vy <= 0f)
            {
                Y = 0f;
                Vy = 0f;
                return false;
            }
            Vy -= SimConstants.Gravity;
            Y += Vy;
            if (Y > 0f) return false;
            Y = 0f;
            Vy = 0f;
            return true;
        }

        public void TakeHit(MoveDef m, int attackerFacing, bool airborneHit)
        {
            Hp = Math.Max(0, Hp - m.Damage);
            Facing = -attackerFacing;
            ComboStep = 0;
            comboBuffered = false;

            if (Hp <= 0 || m.Knock == Knock.Down || airborneHit)
            {
                float power = Hp <= 0 ? SimConstants.LaunchKo
                    : m.Knock == Knock.Down ? SimConstants.LaunchStrong
                    : SimConstants.LaunchJuggle;
                power /= Def.Weight;
                SetAction(FighterAction.Fall);
                Vy = SimConstants.FallVy * power;
                Vx = attackerFacing * SimConstants.FallVx * power;
                Y = Math.Max(Y, 0.01f);
                return;
            }

            SetAction(FighterAction.Hurt);
            Stun = m.Stun;
            Vx = attackerFacing * m.Push / Def.Weight;
        }

        public void Win()
        {
            if (Grounded) SetAction(FighterAction.Victory);
        }

        public void FaceToward(Fighter other)
        {
            float dx = other.X - X;
            if (Math.Abs(dx) > 1f) Facing = Math.Sign(dx);
        }

        void ClampToArena()
        {
            float limit = SimConstants.ArenaHalfWidth - SimConstants.BodyHalfWidth;
            if (X < -limit) { X = -limit; if (Vx < 0f) Vx = 0f; }
            if (X > limit) { X = limit; if (Vx > 0f) Vx = 0f; }
        }

        static float MoveTowards(float value, float target, float step) =>
            Math.Abs(target - value) <= step ? target : value + Math.Sign(target - value) * step;
    }
}
