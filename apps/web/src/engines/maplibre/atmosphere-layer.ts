import { Layer, project32, type DefaultProps, type LayerProps, type UpdateParameters } from "@deck.gl/core";
import { Model } from "@luma.gl/engine";
import type { ShaderModule } from "@luma.gl/shadertools";
import type { RGB } from "../palette";
import { createSphereMesh } from "./night-layer";

const EARTH_RADIUS_M = 6370972;
const COMMON_RADIUS = 256;

const uniformBlock = `\
layout(std140) uniform airUniforms {
  vec3 camera;
  float top;
  vec3 sunDirection;
  float scale;
  vec3 dayColor;
  float strength;
  vec3 duskColor;
  float haze;
  vec3 glowColor;
  float glow;
} air;
`;

type AirModuleProps = {
  camera: [number, number, number];
  top: number;
  sunDirection: [number, number, number];
  scale: number;
  dayColor: [number, number, number];
  strength: number;
  duskColor: [number, number, number];
  haze: number;
  glowColor: [number, number, number];
  glow: number;
};

const airModule = {
  name: "air",
  vs: uniformBlock,
  fs: uniformBlock,
  uniformTypes: {
    camera: "vec3<f32>",
    top: "f32",
    sunDirection: "vec3<f32>",
    scale: "f32",
    dayColor: "vec3<f32>",
    strength: "f32",
    duskColor: "vec3<f32>",
    haze: "f32",
    glowColor: "vec3<f32>",
    glow: "f32",
  },
} as const satisfies ShaderModule<AirModuleProps>;

const vs = `\
#version 300 es
#define SHADER_NAME atlas-air-vertex
in vec3 positions;
in vec3 positions64Low;
out vec3 vPosition;
const float DEG = 0.017453292519943295;
void main(void) {
  geometry.worldPosition = positions;
  geometry.pickingColor = vec3(0.0);
  float lon = positions.x * DEG;
  float lat = positions.y * DEG;
  vPosition = vec3(cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)) * (1.0 + air.top);
  gl_Position = project_position_to_clipspace(positions, positions64Low, vec3(0.0), geometry.position);
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  vec4 color = vec4(0.0);
  DECKGL_FILTER_COLOR(color, geometry);
}
`;

const fs = `\
#version 300 es
#define SHADER_NAME atlas-air-fragment
precision highp float;
in vec3 vPosition;
out vec4 fragColor;
const float DEG = 0.017453292519943295;
void main(void) {
  vec3 ray = normalize(vPosition - air.camera);
  float along = -dot(air.camera, ray);
  vec3 closest = air.camera + ray * along;
  float rho = length(closest);
  float forward = dot(ray, air.sunDirection);
  float phase = 0.62 + 0.38 * forward * forward;
  float height = 0.0;
  float amount;
  vec3 point;
  if (rho >= 1.0) {
    float altitude = rho - 1.0;
    height = clamp(altitude / air.top, 0.0, 1.0);
    amount = exp(-altitude / air.scale) * (1.0 - smoothstep(0.55, 1.0, height));
    point = closest / rho;
  } else {
    point = air.camera + ray * (along - sqrt(1.0 - rho * rho));
    float slant = clamp(dot(point, -ray), 0.0, 1.0);
    amount = (1.0 - exp(-air.haze / (slant + 0.03))) / (1.0 - exp(-air.haze / 0.03));
  }
  float elevation = asin(clamp(dot(point, air.sunDirection), -1.0, 1.0)) / DEG;
  float lit = smoothstep(-9.0, 5.0, elevation + height * 7.0);
  float dusk = (1.0 - smoothstep(-3.0, 9.0, elevation)) * (1.0 - 0.7 * height);
  float glare = pow(max(forward, 0.0), 10.0) * dusk;
  vec3 color = mix(air.dayColor, air.duskColor, clamp(dusk + glare, 0.0, 1.0));
  float intensity = air.strength * amount * lit * (phase + 1.4 * glare);
  float layer = exp(-pow((height - 0.78) / 0.09, 2.0)) * step(1.0, rho) * (1.0 - lit) * air.glow;
  vec3 rgb = color * intensity + air.glowColor * layer;
  float alpha = clamp(intensity * 0.42 + layer * 0.3, 0.0, 1.0);
  fragColor = vec4(rgb, alpha);
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;

const unit = ([r, g, b]: RGB): [number, number, number] => [r / 255, g / 255, b / 255];

export type AtmosphereLayerProps = {
  sunDirection: [number, number, number];
  air: { heightKm: number; scaleKm: number; strength: number; haze: number; day: RGB; dusk: RGB; glow: number; glowColor: RGB };
  beforeId?: string;
} & LayerProps;

const defaultProps: DefaultProps<AtmosphereLayerProps> = {
  sunDirection: { type: "array", value: [1, 0, 0], compare: true },
  air: { type: "object", value: { heightKm: 120, scaleKm: 26, strength: 1, haze: 0.045, day: [112, 168, 255], dusk: [255, 148, 92], glow: 0, glowColor: [150, 220, 170] }, compare: true },
};

type AtmosphereState = { model?: Model; mesh?: ReturnType<typeof createSphereMesh>; heightKm?: number };

export class AtmosphereLayer extends Layer<AtmosphereLayerProps> {
  static layerName = "AtmosphereLayer";
  static defaultProps = defaultProps;
  declare state: AtmosphereState;

  getShaders() {
    return super.getShaders({ vs, fs, modules: [project32, airModule] });
  }

  initializeState() {
    const heightKm = this.props.air.heightKm;
    const mesh = createSphereMesh(2, heightKm * 1000);
    this.setState({ mesh, heightKm });
    this.getAttributeManager()!.add({
      indices: { size: 1, isIndexed: true, update: (a) => (a.value = mesh.indices), noAlloc: true },
      positions: { size: 3, type: "float64", fp64: this.use64bitPositions(), update: (a) => (a.value = mesh.positions), noAlloc: true },
    });
  }

  updateState({ changeFlags }: UpdateParameters<this>) {
    if (changeFlags.extensionsChanged || !this.state.model) {
      this.state.model?.destroy();
      this.setState({
        model: new Model(this.context.device, {
          ...this.getShaders(),
          id: this.props.id,
          bufferLayout: this.getAttributeManager()!.getBufferLayouts(),
          topology: "triangle-list",
          isInstanced: false,
          vertexCount: this.state.mesh!.vertexCount,
        }),
      });
      this.getAttributeManager()!.invalidateAll();
    }
  }

  draw() {
    const { model, heightKm } = this.state;
    if (!model) return;
    const { air, sunDirection } = this.props;
    const [x, y, z] = this.context.viewport.cameraPosition as [number, number, number];
    const props: AirModuleProps = {
      camera: [-y / COMMON_RADIUS, x / COMMON_RADIUS, z / COMMON_RADIUS],
      top: ((heightKm ?? air.heightKm) * 1000) / EARTH_RADIUS_M,
      sunDirection,
      scale: (air.scaleKm * 1000) / EARTH_RADIUS_M,
      dayColor: unit(air.day),
      strength: air.strength,
      duskColor: unit(air.dusk),
      haze: air.haze,
      glowColor: unit(air.glowColor),
      glow: air.glow,
    };
    model.shaderInputs.setProps({ air: props });
    model.draw(this.context.renderPass);
  }

  finalizeState(context: Parameters<Layer["finalizeState"]>[0]) {
    super.finalizeState(context);
    this.state.model?.destroy();
  }
}
