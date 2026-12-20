using UnityEngine;

namespace PixelBrawl.View
{
    // Short-lived square burst at a hit point; expands and fades, then destroys itself.
    [RequireComponent(typeof(SpriteRenderer))]
    public sealed class HitSpark : MonoBehaviour
    {
        const float Lifetime = 0.15f;

        SpriteRenderer sr;
        float age;
        float size;

        public static void Spawn(Sprite square, Vector2 at, bool strong)
        {
            var go = new GameObject("HitSpark");
            go.transform.position = new Vector3(at.x, at.y, 0f);
            go.transform.rotation = Quaternion.Euler(0f, 0f, 45f);
            var renderer = go.AddComponent<SpriteRenderer>();
            renderer.sprite = square;
            renderer.sortingOrder = 5;
            renderer.color = strong ? new Color(1f, 0.85f, 0.35f) : Color.white;
            go.AddComponent<HitSpark>().size = strong ? 1.1f : 0.7f;
        }

        void Awake() => sr = GetComponent<SpriteRenderer>();

        void Update()
        {
            age += Time.deltaTime;
            float t = age / Lifetime;
            if (t >= 1f)
            {
                Destroy(gameObject);
                return;
            }
            transform.localScale = Vector3.one * size * (0.5f + t);
            Color c = sr.color;
            c.a = 1f - t;
            sr.color = c;
        }
    }
}
