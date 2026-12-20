using System;
using System.Collections.Generic;
using UnityEngine;

namespace PixelBrawl.View
{
    // Sprites of every fighter sheet, built at load time from fighters.png and the rects in fighters.json.
    public sealed class FighterClips
    {
        public const float PixelsPerUnit = 32f;

        [Serializable] class Frame { public int x, y, w, h, pivotX, pivotY; }
        [Serializable] class Clip { public string sheet, anim; public int fps; public Frame[] frames; }
        [Serializable] class Atlas { public Clip[] clips; }

        public sealed class Anim
        {
            public readonly Sprite[] Frames;
            public readonly int Fps;
            public Anim(Sprite[] frames, int fps) { Frames = frames; Fps = fps; }
        }

        readonly Dictionary<string, Dictionary<string, Anim>> sheets = new Dictionary<string, Dictionary<string, Anim>>();

        public FighterClips(Texture2D texture, TextAsset json)
        {
            if (texture == null || json == null) throw new ArgumentNullException(texture == null ? nameof(texture) : nameof(json));
            Atlas atlas = JsonUtility.FromJson<Atlas>(json.text);
            foreach (Clip clip in atlas.clips)
            {
                var sprites = new Sprite[clip.frames.Length];
                for (int i = 0; i < sprites.Length; i++)
                {
                    Frame f = clip.frames[i];
                    var pivot = new Vector2((float)f.pivotX / f.w, (float)f.pivotY / f.h);
                    sprites[i] = Sprite.Create(texture, new Rect(f.x, f.y, f.w, f.h), pivot, PixelsPerUnit, 0, SpriteMeshType.FullRect);
                    sprites[i].name = $"{clip.sheet}/{clip.anim}/{i}";
                }
                if (!sheets.TryGetValue(clip.sheet, out var anims)) sheets[clip.sheet] = anims = new Dictionary<string, Anim>();
                anims[clip.anim] = new Anim(sprites, clip.fps);
            }
        }

        public bool HasSheet(string sheet) => sheets.ContainsKey(sheet);

        public Anim Get(string sheet, string anim) =>
            sheets.TryGetValue(sheet, out var anims) && anims.TryGetValue(anim, out var a)
                ? a
                : throw new KeyNotFoundException($"{sheet}/{anim}");
    }
}
