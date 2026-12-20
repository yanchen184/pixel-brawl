using UnityEditor;
using UnityEngine;

namespace PixelBrawl.EditorTools
{
    // Import settings for pixel art: point filtering, no compression, no mipmaps.
    // Stage layers become sprites (32 px per unit, pivot bottom centre); the fighter atlas stays a texture
    // that FighterClips slices at runtime.
    public sealed class ArtImporter : AssetPostprocessor
    {
        public const string StageDir = "Assets/Art/Stage/";
        public const string FighterAtlas = "Assets/Art/Fighters/fighters.png";
        public const float PixelsPerUnit = 32f;

        void OnPreprocessTexture()
        {
            bool stage = assetPath.StartsWith(StageDir);
            bool atlas = assetPath == FighterAtlas;
            if (!stage && !atlas) return;

            var importer = (TextureImporter)assetImporter;
            importer.filterMode = FilterMode.Point;
            importer.mipmapEnabled = false;
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.wrapMode = TextureWrapMode.Clamp;
            importer.npotScale = TextureImporterNPOTScale.None;
            importer.alphaIsTransparency = true;
            importer.maxTextureSize = 2048;

            if (atlas)
            {
                importer.textureType = TextureImporterType.Default;
                return;
            }

            importer.textureType = TextureImporterType.Sprite;
            importer.spriteImportMode = SpriteImportMode.Single;
            var settings = new TextureImporterSettings();
            importer.ReadTextureSettings(settings);
            settings.spritePixelsPerUnit = PixelsPerUnit;
            settings.spriteAlignment = (int)SpriteAlignment.BottomCenter;
            settings.spriteMeshType = SpriteMeshType.FullRect;
            importer.SetTextureSettings(settings);
        }
    }
}
