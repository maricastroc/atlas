import { Layer, project32, type DefaultProps, type LayerProps, type UpdateParameters } from "@deck.gl/core";
import type { Texture } from "@luma.gl/core";
import { Model } from "@luma.gl/engine";
import type { ShaderModule } from "@luma.gl/shadertools";
import { CLEAR_SKY_LOG_LUX } from "@atlas/core";
import { NIGHT_SHADING, PALETTE, type RGB } from "../palette";

const glslFloat = (value: number) => (Number.isInteger(value) ? `${value}.0` : String(value));

function logIlluminanceGlsl() {
  const table = CLEAR_SKY_LOG_LUX;
  const lines = [`float logIlluminance(float e) {`, `  if (e >= ${glslFloat(table[table.length - 1]![0])}) return ${glslFloat(table[table.length - 1]![1])};`];
  for (let i = table.length - 1; i > 0; i--) {
    const [e0, l0] = table[i - 1]!;
    const [e1, l1] = table[i]!;
    lines.push(`  if (e >= ${glslFloat(e0)}) return mix(${glslFloat(l0)}, ${glslFloat(l1)}, (e - ${glslFloat(e0)}) / ${glslFloat(e1 - e0)});`);
  }
  lines.push(`  return ${glslFloat(table[0]![1])};`, `}`);
  return lines.join("\n");
}

const uniformBlock = `\
layout(std140) uniform nightUniforms {
  vec3 sunDirection;
  float dayEdge;
  float fullNight;
  float lightsOn;
  float lightsFull;
  float lightsGain;
  float lightsThreshold;
  float goldenTop;
  float maxDarkness;
  vec3 nightColor;
  vec3 lightsColor;
  vec3 goldenColor;
} night;
`;

type NightModuleProps = {
  sunDirection: [number, number, number];
  dayEdge: number;
  fullNight: number;
  lightsOn: number;
  lightsFull: number;
  lightsGain: number;
  lightsThreshold: number;
  goldenTop: number;
  maxDarkness: number;
  nightColor: [number, number, number];
  lightsColor: [number, number, number];
  goldenColor: [number, number, number];
  nightLights: Texture;
};

const nightModule = {
  name: "night",
  vs: uniformBlock,
  fs: uniformBlock,
  uniformTypes: {
    sunDirection: "vec3<f32>",
    dayEdge: "f32",
    fullNight: "f32",
    lightsOn: "f32",
    lightsFull: "f32",
    lightsGain: "f32",
    lightsThreshold: "f32",
    goldenTop: "f32",
    maxDarkness: "f32",
    nightColor: "vec3<f32>",
    lightsColor: "vec3<f32>",
    goldenColor: "vec3<f32>",
  },
} as const satisfies ShaderModule<NightModuleProps>;

const vs = `\
#version 300 es
#define SHADER_NAME atlas-night-vertex
in vec3 positions;
in vec3 positions64Low;
out vec2 vLngLat;
void main(void) {
  geometry.worldPosition = positions;
  geometry.pickingColor = vec3(0.0);
  vLngLat = positions.xy;
  gl_Position = project_position_to_clipspace(positions, positions64Low, vec3(0.0), geometry.position);
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  vec4 color = vec4(0.0);
  DECKGL_FILTER_COLOR(color, geometry);
}
`;

const fs = `\
#version 300 es
#define SHADER_NAME atlas-night-fragment
precision highp float;
uniform sampler2D nightLights;
in vec2 vLngLat;
out vec4 fragColor;
const float DEG = 0.017453292519943295;
${logIlluminanceGlsl()}
void main(void) {
  float lon = vLngLat.x * DEG;
  float lat = vLngLat.y * DEG;
  vec3 normal = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat));
  float elevation = asin(clamp(dot(normal, night.sunDirection), -1.0, 1.0)) / DEG;
  float darkness = clamp((night.dayEdge - logIlluminance(elevation)) / (night.dayEdge - night.fullNight), 0.0, 1.0) * night.maxDarkness;
  vec2 uv = vec2((vLngLat.x + 180.0) / 360.0, (90.0 - vLngLat.y) / 180.0);
  vec3 texel = texture(nightLights, uv).rgb;
  float luminance = dot(texel, vec3(0.2126, 0.7152, 0.0722));
  float glow = max(0.0, luminance - night.lightsThreshold) / (1.0 - night.lightsThreshold);
  float lightsOn = 1.0 - smoothstep(night.lightsFull, night.lightsOn, elevation);
  vec3 emission = night.lightsColor * pow(glow, 1.15) * night.lightsGain * lightsOn;
  float golden = (1.0 - smoothstep(0.0, night.goldenTop, elevation)) * smoothstep(-4.0, 0.0, elevation) * 0.14;
  float alpha = max(darkness, golden);
  vec3 base = mix(night.goldenColor, night.nightColor, clamp(darkness / max(alpha, 0.0001), 0.0, 1.0));
  fragColor = vec4(base * alpha + emission, alpha);
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;

function createSphereMesh(step: number, elevation: number) {
  const columns = Math.round(360 / step) + 1;
  const rows = Math.round(180 / step) + 1;
  const positions = new Float64Array(columns * rows * 3);
  const indices = new Uint32Array((columns - 1) * (rows - 1) * 6);
  let p = 0;
  let k = 0;
  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows; r++) {
      positions[p++] = -180 + c * step;
      positions[p++] = -90 + r * step;
      positions[p++] = elevation;
      if (c > 0 && r > 0) {
        const v = c * rows + r;
        indices[k++] = v - rows - 1;
        indices[k++] = v;
        indices[k++] = v - rows;
        indices[k++] = v - rows - 1;
        indices[k++] = v - 1;
        indices[k++] = v;
      }
    }
  }
  return { positions, indices, vertexCount: indices.length };
}

const unit = ([r, g, b]: RGB): [number, number, number] => [r / 255, g / 255, b / 255];

export type NightLayerProps = {
  image: ImageBitmap | Texture | null;
  sunDirection: [number, number, number];
  resolution?: number;
  elevation?: number;
  beforeId?: string;
} & LayerProps;

const defaultProps: DefaultProps<NightLayerProps> = {
  image: { type: "image", value: null, async: true },
  sunDirection: { type: "array", value: [1, 0, 0], compare: true },
  resolution: 2,
  elevation: 0,
};

type NightState = {
  model?: Model;
  mesh?: ReturnType<typeof createSphereMesh>;
};

export class NightLayer extends Layer<NightLayerProps> {
  static layerName = "NightLayer";
  static defaultProps = defaultProps;
  declare state: NightState;

  getShaders() {
    return super.getShaders({ vs, fs, modules: [project32, nightModule] });
  }

  initializeState() {
    const mesh = createSphereMesh(this.props.resolution ?? 2, this.props.elevation ?? 0);
    this.setState({ mesh });
    this.getAttributeManager()!.add({
      indices: { size: 1, isIndexed: true, update: (a) => (a.value = mesh.indices), noAlloc: true },
      positions: {
        size: 3,
        type: "float64",
        fp64: this.use64bitPositions(),
        update: (a) => (a.value = mesh.positions),
        noAlloc: true,
      },
    });
  }

  updateState({ changeFlags }: UpdateParameters<this>) {
    if (changeFlags.extensionsChanged || !this.state.model) {
      this.state.model?.destroy();
      this.setState({ model: this.createModel() });
      this.getAttributeManager()!.invalidateAll();
    }
  }

  createModel() {
    return new Model(this.context.device, {
      ...this.getShaders(),
      id: this.props.id,
      bufferLayout: this.getAttributeManager()!.getBufferLayouts(),
      topology: "triangle-list",
      isInstanced: false,
      vertexCount: this.state.mesh!.vertexCount,
    });
  }

  draw() {
    const { model } = this.state;
    const image = this.props.image as Texture | null;
    if (!model || !image) return;
    const props: NightModuleProps = {
      sunDirection: this.props.sunDirection,
      ...NIGHT_SHADING,
      maxDarkness: 0.93,
      nightColor: unit(PALETTE.night),
      lightsColor: unit(PALETTE.lights),
      goldenColor: unit(PALETTE.golden),
      nightLights: image,
    };
    model.shaderInputs.setProps({ night: props });
    model.draw(this.context.renderPass);
  }

  finalizeState(context: Parameters<Layer["finalizeState"]>[0]) {
    super.finalizeState(context);
    this.state.model?.destroy();
  }
}
