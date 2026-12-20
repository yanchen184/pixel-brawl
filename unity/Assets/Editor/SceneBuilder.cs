using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using PixelBrawl.Game;
using PixelBrawl.View;
using UnityEngine;
using UnityEngine.U2D;

namespace PixelBrawl.EditorTools
{
    public static class SceneBuilder
    {
        public const string ScenePath = "Assets/Scenes/Main.unity";
        const string SpritePath = "Assets/Art/Square.png";
        const int SpritePixels = 8;

        const string MaterialPath = "Assets/Materials/SpriteFlash.mat";
        const string AtlasJsonPath = "Assets/Art/Fighters/fighters.json";
        const float StageBottom = -3.875f;

        // Top row of pier-far.png and bottom row of pier-floor.png.
        static readonly Color SkyColor = new Color32(150, 68, 69, 255);
        static readonly Color UnderFloorColor = new Color32(54, 46, 92, 255);

        [MenuItem("Pixel Brawl/Rebuild Main Scene")]
        public static void RebuildMainScene()
        {
            Sprite square = EnsureSquareSprite();
            Material flash = EnsureFlashMaterial();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            CameraRig rig = CreateCamera();
            rig.layers = new[]
            {
                StageLayer("pier-far", -30, 0.25f),
                StageLayer("pier-mid", -20, 0.55f),
                StageLayer("pier-floor", -10, 1f),
            };
            CreateFiller(square);

            var fighters = new GameObject("Fighters").transform;
            var views = new[] { CreateFighter("P1", fighters, flash), CreateFighter("P2", fighters, flash) };

            var director = new GameObject("Director").AddComponent<GameDirector>();
            director.atlasJson = Load<TextAsset>(AtlasJsonPath);
            director.atlasTexture = Load<Texture2D>(ArtImporter.FighterAtlas);
            director.square = square;
            director.views = views;
            director.rig = rig;

            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new IOException($"Failed to save {ScenePath}");
            AssetDatabase.SaveAssets();
        }

        static T Load<T>(string path) where T : Object
        {
            T asset = AssetDatabase.LoadAssetAtPath<T>(path);
            if (asset == null) throw new FileNotFoundException($"Missing asset {path}");
            return asset;
        }

        static Material EnsureFlashMaterial()
        {
            var material = AssetDatabase.LoadAssetAtPath<Material>(MaterialPath);
            if (material != null) return material;
            Shader shader = Shader.Find("PixelBrawl/SpriteFlash");
            if (shader == null) throw new FileNotFoundException("Shader PixelBrawl/SpriteFlash not found");
            Directory.CreateDirectory(Path.GetDirectoryName(MaterialPath));
            material = new Material(shader);
            AssetDatabase.CreateAsset(material, MaterialPath);
            return material;
        }

        static CameraRig CreateCamera()
        {
            var go = new GameObject("Main Camera") { tag = "MainCamera" };
            go.transform.position = new Vector3(0f, 2.5f, -10f);
            var camera = go.AddComponent<Camera>();
            camera.orthographic = true;
            camera.orthographicSize = 5f;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = SkyColor;
            var ppc = go.AddComponent<PixelPerfectCamera>();
            ppc.assetsPPU = (int)ArtImporter.PixelsPerUnit;
            ppc.refResolutionX = 640;
            ppc.refResolutionY = 320;
            ppc.upscaleRT = false;
            ppc.pixelSnapping = true;
            ppc.cropFrameX = false;
            ppc.cropFrameY = false;
            ppc.stretchFill = false;
            return go.AddComponent<CameraRig>();
        }

        static CameraRig.Layer StageLayer(string file, int order, float factor)
        {
            var go = new GameObject(file);
            go.transform.position = new Vector3(0f, StageBottom, 0f);
            var renderer = go.AddComponent<SpriteRenderer>();
            renderer.sprite = Load<Sprite>(ArtImporter.StageDir + file + ".png");
            renderer.sortingOrder = order;
            return new CameraRig.Layer { transform = go.transform, factor = factor };
        }

        static void CreateFiller(Sprite square)
        {
            const float height = 40f;
            var go = new GameObject("UnderFloor");
            go.transform.position = new Vector3(0f, StageBottom - height * 0.5f, 0f);
            go.transform.localScale = new Vector3(200f, height, 1f);
            var renderer = go.AddComponent<SpriteRenderer>();
            renderer.sprite = square;
            renderer.color = UnderFloorColor;
            renderer.sortingOrder = -9;
        }

        static FighterView CreateFighter(string name, Transform parent, Material flash)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var renderer = go.AddComponent<SpriteRenderer>();
            renderer.sharedMaterial = flash;
            return go.AddComponent<FighterView>();
        }

        static Sprite EnsureSquareSprite()
        {
            if (!File.Exists(SpritePath))
            {
                var texture = new Texture2D(SpritePixels, SpritePixels, TextureFormat.RGBA32, false);
                var pixels = new Color32[SpritePixels * SpritePixels];
                for (int i = 0; i < pixels.Length; i++) pixels[i] = new Color32(255, 255, 255, 255);
                texture.SetPixels32(pixels);
                Directory.CreateDirectory(Path.GetDirectoryName(SpritePath));
                File.WriteAllBytes(SpritePath, texture.EncodeToPNG());
                Object.DestroyImmediate(texture);
                AssetDatabase.ImportAsset(SpritePath);
            }

            var importer = (TextureImporter)AssetImporter.GetAtPath(SpritePath);
            importer.textureType = TextureImporterType.Sprite;
            importer.spriteImportMode = SpriteImportMode.Single;
            importer.spritePixelsPerUnit = SpritePixels;
            importer.filterMode = FilterMode.Point;
            importer.mipmapEnabled = false;
            importer.textureCompression = TextureImporterCompression.Uncompressed;
            importer.SaveAndReimport();

            return AssetDatabase.LoadAssetAtPath<Sprite>(SpritePath);
        }
    }
}
