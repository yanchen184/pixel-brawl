using PixelBrawl.Sim;
using UnityEngine;

namespace PixelBrawl.View
{
    // Draws one Fighter from the sim state. Reads the sim; never writes to it.
    [RequireComponent(typeof(SpriteRenderer))]
    public sealed class FighterView : MonoBehaviour
    {
        const int FlashTicks = 6;
        static readonly int FlashId = Shader.PropertyToID("_Flash");

        SpriteRenderer sr;
        MaterialPropertyBlock block;
        FighterClips clips;
        string sheet;
        string anim;
        int animTick;
        int flashLeft;

        void Awake()
        {
            sr = GetComponent<SpriteRenderer>();
            block = new MaterialPropertyBlock();
        }

        public void Bind(FighterClips source, string sheetName)
        {
            clips = source;
            sheet = sheetName;
            anim = null;
            flashLeft = 0;
            ApplyFlash();
        }

        public void Flash() => flashLeft = FlashTicks;

        // Called once per sim tick that advanced (hitstop ticks included, so the flash still fades).
        public void OnTick(Fighter f, bool frozen)
        {
            if (flashLeft > 0) flashLeft--;
            if (!frozen) animTick++;
        }

        public void Draw(Fighter f)
        {
            if (clips == null) return;
            transform.localPosition = new Vector3(f.X / SimConstants.PixelsPerUnit, f.Y / SimConstants.PixelsPerUnit, 0f);
            sr.flipX = f.Facing < 0;
            sr.sortingOrder = IsAttacking(f) ? 2 : 1;

            (string name, int frame) = Pick(f);
            if (anim != name)
            {
                anim = name;
                animTick = 0;
            }
            FighterClips.Anim a = clips.Get(sheet, name);
            sr.sprite = a.Frames[Mathf.Clamp(frame, 0, a.Frames.Length - 1)];
            ApplyFlash();
        }

        static bool IsAttacking(Fighter f) => f.Action == FighterAction.Attack || f.Action == FighterAction.AirAttack;

        (string, int) Pick(Fighter f)
        {
            switch (f.Action)
            {
                case FighterAction.Idle: return Loop("idle", 3f);
                case FighterAction.Walk: return Loop("walk", 8f, f.Vx * f.Facing < 0f);
                case FighterAction.Run: return Loop("run", 12f * Mathf.Clamp01(Mathf.Abs(f.Vx) / f.Def.RunX));
                case FighterAction.Jump: return ("jump", f.Vy > 0f ? 0 : 1);
                case FighterAction.Land: return ("idle", 0);
                case FighterAction.Attack: return (ComboAnim(f.ComboStep), Phase(f, f.Def.Combo[f.ComboStep]));
                case FighterAction.AirAttack: return ("airKick", 0);
                case FighterAction.Hurt: return ("hurt", f.Stun > 12 ? 0 : 1);
                case FighterAction.Fall: return ("fall", 0);
                case FighterAction.Down:
                case FighterAction.Ko: return ("down", 0);
                case FighterAction.Getup: return ("getup", f.ActionTick < SimConstants.GetupTicks / 2 ? 0 : 1);
                case FighterAction.Victory: return Loop("victory", 3f);
                default: return ("idle", 0);
            }
        }

        static string ComboAnim(int step) => step switch { 0 => "punchA", 1 => "punchB", _ => "kick" };

        static int Phase(Fighter f, MoveDef m) =>
            f.ActionTick < m.Startup ? 0 : f.ActionTick < m.Startup + m.Active ? 1 : 2;

        (string, int) Loop(string name, float fps, bool reverse = false)
        {
            if (anim != name)
            {
                anim = name;
                animTick = 0;
            }
            int count = clips.Get(sheet, name).Frames.Length;
            int i = Mathf.FloorToInt(animTick * fps / SimConstants.TickRate) % count;
            return (name, reverse ? count - 1 - i : i);
        }

        void ApplyFlash()
        {
            if (sr == null) return;
            sr.GetPropertyBlock(block);
            block.SetFloat(FlashId, flashLeft > 0 ? 1f : 0f);
            sr.SetPropertyBlock(block);
        }
    }
}
