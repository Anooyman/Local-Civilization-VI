// 轻量级 3D 向量与列主序 4x4 矩阵数学库（WebGL 透视投影、相机视图、射线拾取与 3D->2D 屏幕投影）

export function vec3Sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
export function vec3Add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
export function vec3Scale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
export function vec3Dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
export function vec3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
export function vec3Normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

export function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(eye, center, up) {
  const z = vec3Normalize(vec3Sub(eye, center));
  const x = vec3Normalize(vec3Cross(up, z));
  const y = vec3Cross(z, x);
  const out = new Float32Array(16);
  out[0] = x[0]; out[1] = y[0]; out[2] = z[0]; out[3] = 0;
  out[4] = x[1]; out[5] = y[1]; out[6] = z[1]; out[7] = 0;
  out[8] = x[2]; out[9] = y[2]; out[10] = z[2]; out[11] = 0;
  out[12] = -vec3Dot(x, eye);
  out[13] = -vec3Dot(y, eye);
  out[14] = -vec3Dot(z, eye);
  out[15] = 1;
  return out;
}

export function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const c4 = c * 4;
    const b0 = b[c4], b1 = b[c4 + 1], b2 = b[c4 + 2], b3 = b[c4 + 3];
    out[c4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
    out[c4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
    out[c4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export function mat4ModelTRS(tx, ty, tz, rotY = 0, scale = 1) {
  const c = Math.cos(rotY) * scale;
  const s = Math.sin(rotY) * scale;
  const out = new Float32Array(16);
  out[0] = c;   out[1] = 0;     out[2] = -s;  out[3] = 0;
  out[4] = 0;   out[5] = scale; out[6] = 0;   out[7] = 0;
  out[8] = s;   out[9] = 0;     out[10] = c;  out[11] = 0;
  out[12] = tx; out[13] = ty;   out[14] = tz; out[15] = 1;
  return out;
}

export function mat4Invert(a) {
  const out = new Float32Array(16);
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return null;
  det = 1.0 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

export function mat4TransformVec4(m, v) {
  const x = v[0], y = v[1], z = v[2], w = v[3];
  return [
    m[0] * x + m[4] * y + m[8]  * z + m[12] * w,
    m[1] * x + m[5] * y + m[9]  * z + m[13] * w,
    m[2] * x + m[6] * y + m[10] * z + m[14] * w,
    m[3] * x + m[7] * y + m[11] * z + m[15] * w,
  ];
}

// 将 3D 世界坐标投影为 2D 屏幕坐标
export function projectWorldToScreen(vpMatrix, wx, wy, wz, viewW, viewH) {
  const clip = mat4TransformVec4(vpMatrix, [wx, wy, wz, 1]);
  if (clip[3] <= 0.001) return null;
  const ndcX = clip[0] / clip[3];
  const ndcY = clip[1] / clip[3];
  const ndcZ = clip[2] / clip[3];
  if (ndcZ < -1.1 || ndcZ > 1.1) return null;
  return {
    x: (ndcX * 0.5 + 0.5) * viewW,
    y: (0.5 - ndcY * 0.5) * viewH,
    depth: clip[3],
  };
}

// 从屏幕坐标发射 3D 射线，与水平面 y = groundY 求交点
export function unprojectScreenToPlane(invVP, sx, sy, viewW, viewH, groundY = 0) {
  if (!invVP) return null;
  const ndcX = (sx / viewW) * 2 - 1;
  const ndcY = 1 - (sy / viewH) * 2;
  const nearW = mat4TransformVec4(invVP, [ndcX, ndcY, -1, 1]);
  const farW = mat4TransformVec4(invVP, [ndcX, ndcY, 1, 1]);
  if (Math.abs(nearW[3]) < 1e-6 || Math.abs(farW[3]) < 1e-6) return null;

  const p0 = [nearW[0] / nearW[3], nearW[1] / nearW[3], nearW[2] / nearW[3]];
  const p1 = [farW[0] / farW[3], farW[1] / farW[3], farW[2] / farW[3]];
  const dir = vec3Sub(p1, p0);
  if (Math.abs(dir[1]) < 1e-6) return null;
  const t = (groundY - p0[1]) / dir[1];
  if (t < 0) return null;
  return { x: p0[0] + dir[0] * t, z: p0[2] + dir[2] * t };
}
