using UnityEngine;

namespace PixelBrawl
{
    // Sizes the orthographic camera so the whole arena stays visible at any aspect ratio,
    // keeping the arena's bottom edge on the bottom of the screen.
    [RequireComponent(typeof(Camera))]
    public sealed class CameraFit : MonoBehaviour
    {
        [SerializeField] Vector2 arenaMin = new Vector2(-10f, -4f);
        [SerializeField] Vector2 arenaMax = new Vector2(10f, 5f);

        Camera cam;
        float lastAspect = -1f;

        void Awake()
        {
            cam = GetComponent<Camera>();
        }

        void LateUpdate()
        {
            if (Mathf.Approximately(cam.aspect, lastAspect)) return;
            lastAspect = cam.aspect;

            float halfWidth = (arenaMax.x - arenaMin.x) * 0.5f;
            float halfHeight = (arenaMax.y - arenaMin.y) * 0.5f;
            float size = Mathf.Max(halfHeight, halfWidth / cam.aspect);
            cam.orthographicSize = size;

            Vector3 p = transform.position;
            transform.position = new Vector3((arenaMin.x + arenaMax.x) * 0.5f, arenaMin.y + size, p.z);
        }
    }
}
