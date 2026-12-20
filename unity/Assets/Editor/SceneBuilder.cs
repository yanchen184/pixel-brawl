using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace PixelBrawl.EditorTools
{
    public static class SceneBuilder
    {
        public const string ScenePath = "Assets/Scenes/Main.unity";
        const string SpritePath = "Assets/Art/Square.png";
        const int SpritePixels = 8;

        static readonly Color BackgroundColor = new Color32(0x1d, 0x1b, 0x2e, 0xff);
        static readonly Color FloorColor = new Color32(0x4a, 0x3f, 0x5c, 0xff);
        static readonly Color PlayerColor = new Color32(0xf2, 0xb1, 0x3c, 0xff);

        [MenuItem("Pixel Brawl/Rebuild Main Scene")]
        public static void RebuildMainScene()
        {
            Sprite square = EnsureSquareSprite();

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            CreateCamera();
            CreateBlock("Floor", square, FloorColor, new Vector2(0f, -3.5f), new Vector2(18f, 1f));
            CreateBlock("WallLeft", square, FloorColor, new Vector2(-9.5f, 0f), new Vector2(1f, 10f));
            CreateBlock("WallRight", square, FloorColor, new Vector2(9.5f, 0f), new Vector2(1f, 10f));
            CreatePlayer(square);

            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new IOException($"Failed to save {ScenePath}");
            AssetDatabase.SaveAssets();
        }

        public static void EnsureMainScene()
        {
            if (!File.Exists(ScenePath)) RebuildMainScene();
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

        static void CreateCamera()
        {
            var go = new GameObject("Main Camera") { tag = "MainCamera" };
            go.transform.position = new Vector3(0f, 0f, -10f);
            var camera = go.AddComponent<Camera>();
            camera.orthographic = true;
            camera.orthographicSize = 5f;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = BackgroundColor;
            go.AddComponent<CameraFit>();
        }

        static GameObject CreateBlock(string name, Sprite sprite, Color color, Vector2 position, Vector2 size)
        {
            var go = new GameObject(name);
            go.transform.position = position;
            go.transform.localScale = new Vector3(size.x, size.y, 1f);
            var renderer = go.AddComponent<SpriteRenderer>();
            renderer.sprite = sprite;
            renderer.color = color;
            go.AddComponent<BoxCollider2D>();
            return go;
        }

        static void CreatePlayer(Sprite sprite)
        {
            var go = CreateBlock("Player", sprite, PlayerColor, new Vector2(0f, 0f), Vector2.one);
            var body = go.AddComponent<Rigidbody2D>();
            body.gravityScale = 3f;
            body.freezeRotation = true;
            body.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
            body.interpolation = RigidbodyInterpolation2D.Interpolate;
            go.AddComponent<PlayerController>();
        }
    }
}
