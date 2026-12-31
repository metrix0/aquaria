// Render in painting coordinates so light sources track the same landmarks at every crop.
const vertex = `#version 300 es
out vec2 screen;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  screen = vec2(p.x, 1. - p.y);
  gl_Position = vec4(2. * p - 1., 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D painting;
uniform vec2 crop, anchor, camera;
uniform float time;
in vec2 screen;
out vec4 color;

float glow(vec2 delta, float size) {
  return exp(-dot(delta, delta) / (size * size));
}

// Refracted sunlight concentrates along the folds of intersecting wave fronts.
float caustics(vec2 p, float t) {
  p += .72 * sin(p.yx * 1.65 + vec2(t, -t * .73));
  p += .33 * cos(p.yx * 2.24 - t * .66);
  float fold = abs(sin(p.x + t * .4) + cos(p.y - t * .32) + .45 * sin(p.x + p.y - t));
  return 1. - smoothstep(.0, .18, fold);
}

void main() {
  vec2 uv = (1. - crop) * anchor + (screen - .5) * crop / 1.06 + .5 * crop;
  // The reef rises towards the right edge. Keep the arch rigid between depth bands.
  float slope = uv.y + .59 * uv.x;
  float temple = smoothstep(.41, .76, slope);
  float reef = smoothstep(1.03, 1.40, slope);
  uv += camera * crop * (.004 + .008 * temple + .013 * reef);

  float t = time;
  vec2 p = uv * vec2(1.777, 1.);
  float surface = 1. - smoothstep(.0, .21, p.y);
  float wave = sin(p.x * 35. + t * 1.6) + .55 * sin(p.y * 77. - t * 1.15);
  uv += vec2(sin(p.y * 32. + t + wave), wave) * (.00032 + .00155 * surface);
  vec3 base = texture(painting, uv).rgb;

  // Fan of sunbeams with different drifting widths and phases.
  float x = (p.x - 1.13 + .78 * p.y) / (.48 + p.y);
  float beam = .48 + .24 * sin(x * 18. + t * .76) + .19 * sin(x * 41. - t * .54)
                  + .09 * sin(x * 105. + 1.45 * t);
  float rays = exp(-3.6 * x * x - 2.6 * p.y) * beam * beam;
  float shimmer = caustics(p * vec2(24., 47.), t * .77);
  vec3 light = vec3(.32, .95, 1.) * (rays * .88 + surface * shimmer * .17 * base.g);
  base *= .96 + .10 * beam + .28 * shimmer * (base.g + .12);
  light += vec3(.08, .85, 1.) * glow(p - vec2(1.367, .216), .086) * (.24 + .13 * sin(t * 1.4));
  vec2 flame = p - vec2(1.395, .483);
  float flicker = .69 + .13 * sin(t * 6.) + .08 * sin(t * 14.) + .10 * sin(t * 3.4);
  light += vec3(1., .49, .08) * flicker * (glow(flame, .046) + .26 * glow(flame, .115));
  color = vec4(base + light * (1. - base), 1.);
}`;

// The underlying image stays available on browsers without WebGL or during context loss.
export function renderRuins(canvas, image) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  if (image.naturalWidth > limit || image.naturalHeight > limit) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (gl.getError() !== gl.NO_ERROR) return null;
  const uniform = name => gl.getUniformLocation(program, name);
  const camera = uniform('camera'), crop = uniform('crop'), anchor = uniform('anchor'), time = uniform('time');
  return (t, x, y, mobile, verify) => {
    const aspect = canvas.width / canvas.height * image.naturalHeight / image.naturalWidth;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(crop, Math.min(1, aspect), Math.min(1, 1 / aspect));
    gl.uniform2f(anchor, mobile ? .76 : 1, mobile ? 0 : .5);
    gl.uniform2f(camera, x, y);
    gl.uniform1f(time, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (verify) {
      // Some drivers report success but return a solid white or empty frame.
      // Sample the shadowed lower reef only when exposing a new drawing buffer.
      const pixel = new Uint8Array(4);
      gl.readPixels(Math.floor(canvas.width / 2), Math.floor(canvas.height / 8),
        1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const [r, g, b, a] = pixel;
      return gl.getError() === gl.NO_ERROR && a === 255 &&
        Math.min(r, g, b) < 250 && Math.max(r, g, b) > 0;
    }
    return true;
  };
}
