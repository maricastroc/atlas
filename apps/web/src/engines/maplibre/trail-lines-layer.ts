import { Layer, project32, type DefaultProps, type LayerProps, type UpdateParameters } from "@deck.gl/core";
import { Model } from "@luma.gl/engine";
import type { ShaderModule } from "@luma.gl/shadertools";
import type { SyntheticTracks } from "@atlas/core";

const uniformBlock = `\
layout(std140) uniform trailUniforms {
  vec4 color;
  float currentTime;
  float trailLength;
} trail;
`;

type TrailModuleProps = { color: [number, number, number, number]; currentTime: number; trailLength: number };

const trailModule = {
  name: "trail",
  vs: uniformBlock,
  fs: uniformBlock,
  uniformTypes: { color: "vec4<f32>", currentTime: "f32", trailLength: "f32" },
} as const satisfies ShaderModule<TrailModuleProps>;

const vs = `\
#version 300 es
#define SHADER_NAME atlas-trail-lines-vertex
in vec3 positions;
in float timestamps;
out float vTime;
void main(void) {
  geometry.worldPosition = positions;
  geometry.pickingColor = vec3(0.0);
  vTime = timestamps;
  gl_Position = project_position_to_clipspace(positions, vec3(0.0), vec3(0.0), geometry.position);
  DECKGL_FILTER_GL_POSITION(gl_Position, geometry);
  vec4 color = vec4(0.0);
  DECKGL_FILTER_COLOR(color, geometry);
}
`;

const fs = `\
#version 300 es
#define SHADER_NAME atlas-trail-lines-fragment
precision highp float;
in float vTime;
out vec4 fragColor;
void main(void) {
  float age = trail.currentTime - vTime;
  if (age < 0.0 || age > trail.trailLength) discard;
  float alpha = (1.0 - age / trail.trailLength) * trail.color.a;
  fragColor = vec4(trail.color.rgb * alpha, alpha);
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;

export type TrailLinesLayerProps = {
  tracks: SyntheticTracks;
  currentTime: number;
  trailLength: number;
  color: [number, number, number, number];
  beforeId?: string;
} & LayerProps;

const defaultProps: DefaultProps<TrailLinesLayerProps> = {
  tracks: { type: "object", value: null as never, compare: false },
  currentTime: 0,
  trailLength: 1200,
  color: { type: "array", value: [255, 255, 255, 255], compare: true },
};

function buildGeometry(tracks: SyntheticTracks) {
  const { positions, timestamps, startIndices, phases, options } = tracks;
  const vertexCount = timestamps.length;
  const xyz = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    xyz[i * 3] = positions[i * 2]!;
    xyz[i * 3 + 1] = positions[i * 2 + 1]!;
  }
  const segments = options.pointsPerTrack - 1;
  const indices = new Uint32Array(phases.length * segments * 2);
  let k = 0;
  for (let track = 0; track < phases.length; track++) {
    const start = startIndices[track]!;
    for (let s = 0; s < segments; s++) {
      indices[k++] = start + s;
      indices[k++] = start + s + 1;
    }
  }
  return { xyz, timestamps, indices };
}

type TrailState = { model?: Model; geometry?: ReturnType<typeof buildGeometry> };

export class TrailLinesLayer extends Layer<TrailLinesLayerProps> {
  static layerName = "TrailLinesLayer";
  static defaultProps = defaultProps;
  declare state: TrailState;

  getShaders() {
    return super.getShaders({ vs, fs, modules: [project32, trailModule] });
  }

  initializeState() {
    const geometry = buildGeometry(this.props.tracks);
    this.setState({ geometry });
    this.getAttributeManager()!.add({
      indices: { size: 1, isIndexed: true, update: (a) => (a.value = geometry.indices), noAlloc: true },
      positions: { size: 3, type: "float32", update: (a) => (a.value = geometry.xyz), noAlloc: true },
      timestamps: { size: 1, type: "float32", update: (a) => (a.value = geometry.timestamps), noAlloc: true },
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
          topology: "line-list",
          isInstanced: false,
          vertexCount: this.state.geometry!.indices.length,
        }),
      });
      this.getAttributeManager()!.invalidateAll();
    }
  }

  draw() {
    const { model } = this.state;
    if (!model) return;
    const [r, g, b, a] = this.props.color;
    model.shaderInputs.setProps({ trail: { color: [r / 255, g / 255, b / 255, a / 255], currentTime: this.props.currentTime, trailLength: this.props.trailLength } });
    model.draw(this.context.renderPass);
  }

  finalizeState(context: Parameters<Layer["finalizeState"]>[0]) {
    super.finalizeState(context);
    this.state.model?.destroy();
  }
}
