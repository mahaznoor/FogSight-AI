const vertexShaderSource = `#version 300 es
in vec2 position;
in vec2 textureCoordinate;
out vec2 uv;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
  uv = textureCoordinate;
}`;

const fragmentShaderSource = `#version 300 es
precision highp float;
uniform sampler2D frameTexture;
uniform sampler2D sourceFrame;
uniform int restoration;
in vec2 uv;
out vec4 color;
void main() {
  if (restoration == 0) {
    color = texture(frameTexture, uv);
    return;
  }
  // Packed map stores signed RGB changes and the matching source luminance.
  vec3 src = texture(sourceFrame, uv).rgb;
  float y = dot(src, vec3(.25,.5,.25));
  vec3 correction;
  if (restoration == 1) {
    vec4 map = texture(frameTexture, uv);
    correction = (map.rgb - vec3(128./255.)) / (1. + 32.*(y-map.a)*(y-map.a));
  } else {
    ivec2 size = textureSize(frameTexture,0);
    vec2 xy = uv*vec2(size) - .5;
    vec2 f = fract(xy);
    vec3 sum = vec3(0.);
    float weights = 0.;
    for(int j=0;j<2;++j) for(int i=0;i<2;++i) {
      ivec2 p = clamp(ivec2(floor(xy))+ivec2(i,j),ivec2(0),size-1);
      vec4 map = texelFetch(frameTexture,p,0);
      vec2 w = 1.-abs(f-vec2(i,j));
      float d = y-map.a;
      float weight = w.x*w.y/(1.+96.*d*d);
      sum += weight*(map.rgb-vec3(128./255.));
      weights += weight;
    }
    // Attenuate mismatches along fine edges rather than darkening markings.
    correction = sum / max(.42,weights);
  }
  color = vec4(clamp(src+correction,0.,1.),1.);
}`;

export class WebGlPresenter {
  private readonly program: WebGLProgram;
  private readonly buffer: WebGLBuffer;
  private sourceWidth = 0;
  private sourceHeight = 0;
  private allocated = false;
  private readonly source: WebGLTexture;
  private readonly restoration: WebGLUniformLocation | null;
  private mapWidth = 0;
  private mapHeight = 0;
  private readonly gl: WebGL2RenderingContext;
  private readonly texture: WebGLTexture;
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, desynchronized: true });
    if (!gl) throw new Error("WebGL2 is not available.");
    this.canvas = canvas;
    this.gl = gl;
    const vertexShader = this.compile(gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = this.compile(gl.FRAGMENT_SHADER, fragmentShaderSource);
    const program = gl.createProgram();
    if (!program) throw new Error("Unable to create the WebGL2 rendering program.");
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program) || "WebGL2 program linking failed.";
      gl.deleteProgram(program);
      throw new Error(message);
    }
    const buffer = gl.createBuffer();
    const texture = gl.createTexture();
    if (!buffer || !texture) throw new Error("Unable to allocate WebGL2 frame resources.");
    this.program = program;
    this.buffer = buffer;
    this.texture = texture;
    const source = gl.createTexture();
    if (!source) throw new Error("Cannot allocate source frame");
    this.source = source;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    const coordinate = gl.getAttribLocation(program, "textureCoordinate");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(coordinate);
    gl.vertexAttribPointer(coordinate, 2, gl.FLOAT, false, 16, 8);
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program, "frameTexture"), 0);
    this.restoration = gl.getUniformLocation(program,"restoration");
    gl.uniform1i(gl.getUniformLocation(program,"sourceFrame"),1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,source);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  render(data: Uint8ClampedArray, width: number, height: number, source?: HTMLCanvasElement, method=0): void {
    const gl = this.gl;
    const w = source?.width ?? width, h = source?.height ?? height;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.uniform1i(this.restoration, source ? method : 0);
    if (source) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,this.source);
      if (this.sourceWidth !== w || this.sourceHeight !== h) {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
        this.sourceWidth = w;
        this.sourceHeight = h;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
      }
    }
    gl.viewport(0, 0, w, h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    if (!this.allocated || this.mapWidth !== width || this.mapHeight !== height) {
      this.mapWidth = width;
      this.mapHeight = height;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      this.allocated = true;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose(): void {
    const gl = this.gl;
    gl.useProgram(null);
    gl.deleteBuffer(this.buffer);
    gl.deleteTexture(this.texture);
    gl.deleteTexture(this.source);
    gl.deleteProgram(this.program);
  }

  private compile(type: number, source: string): WebGLShader {
    const shader = this.gl.createShader(type);
    if (!shader) throw new Error("Unable to create a WebGL2 shader.");
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    if (!this.gl.getShaderParameter(shader, this.gl.COMPILE_STATUS)) {
      const message = this.gl.getShaderInfoLog(shader) || "WebGL2 shader compilation failed.";
      this.gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }
}
