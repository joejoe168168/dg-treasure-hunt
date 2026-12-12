// InputController uses +x for screen-left and +z for screen-up on both
// keyboards and the joystick. Only the camera supplies their world basis.
// Inverse ground projection: CSS angles are clockwise from screen-up.
export function bearingInView(dx, dz, forwardX, forwardZ) {
  if (Math.hypot(forwardX, forwardZ) <= 1e-6) return Math.atan2(-dx, dz);
  const right = forwardX * dz - forwardZ * dx;
  const up = forwardX * dx + forwardZ * dz;
  return Math.atan2(right, up);
}

export function movementInView(left, up, forwardX, forwardZ, distance) {
  const magnitude = Math.hypot(left, up);
  if (magnitude <= .15) return { x: 0, z: 0, strength: 0 };

  // Remove pitch; camera forward projected onto the ground sets screen-up.
  // The perpendicular (+fz, -fx) is screen-left in this world.
  const horizontal = Math.hypot(forwardX, forwardZ);
  const fx = horizontal > 1e-6 ? forwardX / horizontal : 0;
  const fz = horizontal > 1e-6 ? forwardZ / horizontal : 1;
  const strength = Math.min(1, magnitude);
  const scale = distance * strength / magnitude;
  return {
    x: (left * fz + up * fx) * scale,
    z: (up * fz - left * fx) * scale,
    strength,
  };
}
