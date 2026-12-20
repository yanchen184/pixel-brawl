using UnityEngine;

namespace PixelBrawl
{
    [RequireComponent(typeof(Rigidbody2D), typeof(BoxCollider2D))]
    public sealed class PlayerController : MonoBehaviour
    {
        [SerializeField] float moveSpeed = 7f;
        [SerializeField] float groundAcceleration = 70f;
        [SerializeField] float airAcceleration = 40f;
        [SerializeField] float jumpVelocity = 14f;
        [SerializeField] float jumpCutMultiplier = 0.5f;
        [SerializeField] float coyoteTime = 0.08f;
        [SerializeField] float jumpBufferTime = 0.1f;
        [SerializeField] LayerMask groundMask = ~0;

        const float GroundProbeDistance = 0.05f;

        readonly RaycastHit2D[] groundHits = new RaycastHit2D[4];
        Rigidbody2D body;
        BoxCollider2D box;
        ContactFilter2D groundFilter;
        float lastGroundedTime = float.NegativeInfinity;
        float lastJumpPressedTime = float.NegativeInfinity;
        bool jumpHeld;
        bool jumpCutAvailable;
        float moveInput;

        public bool IsGrounded { get; private set; }

        void Awake()
        {
            body = GetComponent<Rigidbody2D>();
            box = GetComponent<BoxCollider2D>();
            groundFilter = new ContactFilter2D { useTriggers = false };
            groundFilter.SetLayerMask(groundMask);
            groundFilter.SetNormalAngle(45f, 135f);
        }

        void Update()
        {
            moveInput = ReadHorizontal();
            if (JumpPressed()) lastJumpPressedTime = Time.time;
            jumpHeld = JumpHeld();
        }

        void FixedUpdate()
        {
            IsGrounded = ProbeGround();
            if (IsGrounded) lastGroundedTime = Time.time;

            Vector2 velocity = body.linearVelocity;
            float accel = IsGrounded ? groundAcceleration : airAcceleration;
            velocity.x = Mathf.MoveTowards(velocity.x, moveInput * moveSpeed, accel * Time.fixedDeltaTime);

            bool canJump = Time.time - lastGroundedTime <= coyoteTime;
            bool wantsJump = Time.time - lastJumpPressedTime <= jumpBufferTime;
            if (canJump && wantsJump)
            {
                velocity.y = jumpVelocity;
                lastGroundedTime = float.NegativeInfinity;
                lastJumpPressedTime = float.NegativeInfinity;
                jumpCutAvailable = true;
            }
            else if (jumpCutAvailable && !jumpHeld && velocity.y > 0f)
            {
                velocity.y *= jumpCutMultiplier;
                jumpCutAvailable = false;
            }

            body.linearVelocity = velocity;
        }

        bool ProbeGround() =>
            box.Cast(Vector2.down, groundFilter, groundHits, GroundProbeDistance) > 0;

        static float ReadHorizontal()
        {
            float x = 0f;
            if (Input.GetKey(KeyCode.A) || Input.GetKey(KeyCode.LeftArrow)) x -= 1f;
            if (Input.GetKey(KeyCode.D) || Input.GetKey(KeyCode.RightArrow)) x += 1f;
            return x;
        }

        static bool JumpPressed() =>
            Input.GetKeyDown(KeyCode.Space) || Input.GetKeyDown(KeyCode.W) ||
            Input.GetKeyDown(KeyCode.UpArrow) || Input.GetKeyDown(KeyCode.K);

        static bool JumpHeld() =>
            Input.GetKey(KeyCode.Space) || Input.GetKey(KeyCode.W) ||
            Input.GetKey(KeyCode.UpArrow) || Input.GetKey(KeyCode.K);
    }
}
