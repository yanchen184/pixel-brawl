using PixelBrawl.Sim;
using UnityEngine;

namespace PixelBrawl.Game
{
    // Samples keyboard and touch every rendered frame; presses are latched until the next sim tick consumes them.
    public sealed class LocalInput
    {
        bool jumpLatched;
        bool attackLatched;

        public void Sample()
        {
            if (Input.GetKeyDown(KeyCode.K) || Input.GetKeyDown(KeyCode.Space) ||
                Input.GetKeyDown(KeyCode.W) || Input.GetKeyDown(KeyCode.UpArrow))
                jumpLatched = true;
            if (Input.GetKeyDown(KeyCode.J) || Input.GetKeyDown(KeyCode.Z))
                attackLatched = true;
            if (WebBridge.TakeJumpPresses() > 0) jumpLatched = true;
            if (WebBridge.TakeAttackPresses() > 0) attackLatched = true;
        }

        public void Clear()
        {
            jumpLatched = false;
            attackLatched = false;
        }

        // Input for one tick; clears the latched presses so each press reaches exactly one tick.
        public FighterInput TakeTickInput()
        {
            int keys = 0;
            if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) keys -= 1;
            if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) keys += 1;
            bool jumpHeld = Input.GetKey(KeyCode.K) || Input.GetKey(KeyCode.Space) ||
                            Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow) || WebBridge.TouchJumpHeld();

            float axis = keys != 0 ? keys : WebBridge.TouchAxis();
            FighterInput input = FighterInput.FromAxis(axis, jumpLatched, jumpHeld || jumpLatched, attackLatched);
            Clear();
            return input;
        }
    }
}
