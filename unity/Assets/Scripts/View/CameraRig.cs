using UnityEngine;
using UnityEngine.U2D;

namespace PixelBrawl.View
{
    // Frames both fighters, keeps the ground at a fixed screen fraction, shakes on hits, scrolls parallax layers.
    // Landscape uses the Pixel Perfect Camera; portrait turns it off and zooms on the fighters' span.
    [RequireComponent(typeof(Camera), typeof(PixelPerfectCamera))]
    public sealed class CameraRig : MonoBehaviour
    {
        const float GroundFractionLandscape = 0.25f;
        const float GroundFractionPortrait = 0.3f;
        const float PortraitMinHalfWidth = 2.2f;
        const float PortraitMaxOrthoSize = 6f;
        const float PortraitSpanMargin = 1.6f;
        const float ZoomRate = 4f;
        const float ArenaHalfWidthUnits = 11f;
        const float FollowRate = 8f;
        const float ShakeDecay = 0.18f;

        [System.Serializable]
        public struct Layer
        {
            public Transform transform;
            public float factor;
        }

        public Layer[] layers = new Layer[0];

        Camera cam;
        PixelPerfectCamera ppc;
        float focusX;
        float shake;
        float shakeLeft;
        float halfWidth = PortraitMinHalfWidth;
        bool portrait;

        void Awake()
        {
            cam = GetComponent<Camera>();
            ppc = GetComponent<PixelPerfectCamera>();
            ApplyAspect(true);
        }

        public void Shake(float amplitude)
        {
            if (amplitude < shake * (shakeLeft / ShakeDecay)) return;
            shake = amplitude;
            shakeLeft = ShakeDecay;
        }

        public void Snap(float x)
        {
            focusX = x;
            halfWidth = PortraitMinHalfWidth;
        }

        // targetX: midpoint of the fighters, span: distance between them, both in Unity units.
        public void Follow(float targetX, float span, float deltaTime)
        {
            ApplyAspect(false);
            if (portrait) Zoom(span, deltaTime);
            float halfH = cam.orthographicSize;
            float halfW = halfH * cam.aspect;
            float limit = Mathf.Max(0f, ArenaHalfWidthUnits - halfW);
            float goal = Mathf.Clamp(targetX, -limit, limit);
            focusX = Mathf.Lerp(focusX, goal, 1f - Mathf.Exp(-FollowRate * deltaTime));

            float fraction = portrait ? GroundFractionPortrait : GroundFractionLandscape;
            float y = halfH * 2f * (0.5f - fraction);

            Vector2 offset = Vector2.zero;
            if (shakeLeft > 0f)
            {
                shakeLeft = Mathf.Max(0f, shakeLeft - deltaTime);
                float a = shake * (shakeLeft / ShakeDecay);
                offset = new Vector2(Random.Range(-a, a), Random.Range(-a, a));
            }

            transform.position = new Vector3(focusX + offset.x, y + offset.y, -10f);
            foreach (Layer l in layers)
            {
                if (l.transform == null) continue;
                Vector3 p = l.transform.position;
                l.transform.position = new Vector3(focusX * (1f - l.factor), p.y, p.z);
            }
        }

        public float ScreenFraction(float heightUnits) => heightUnits / (2f * cam.orthographicSize);

        void Zoom(float span, float deltaTime)
        {
            float maxHalfWidth = Mathf.Min(ArenaHalfWidthUnits, PortraitMaxOrthoSize * cam.aspect);
            float goal = Mathf.Clamp(span * 0.5f + PortraitSpanMargin, PortraitMinHalfWidth, Mathf.Max(PortraitMinHalfWidth, maxHalfWidth));
            halfWidth = Mathf.Lerp(halfWidth, goal, 1f - Mathf.Exp(-ZoomRate * deltaTime));
            cam.orthographicSize = halfWidth / cam.aspect;
        }

        void ApplyAspect(bool force)
        {
            bool nowPortrait = Screen.height > Screen.width;
            if (!force && nowPortrait == portrait) return;
            portrait = nowPortrait;
            ppc.enabled = !portrait;
        }
    }
}
