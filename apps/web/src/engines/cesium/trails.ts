import {
  Appearance,
  BlendingState,
  BoundingSphere,
  Cartesian3,
  ComponentDatatype,
  Geometry,
  GeometryAttribute,
  GeometryInstance,
  Material,
  Primitive,
  PrimitiveType,
} from "@cesium/engine";
import type { SyntheticTracks } from "@atlas/core";
import type { RGB } from "../palette";

const vertexShaderSource = `
in vec3 position3DHigh;
in vec3 position3DLow;
in float timestamp;
in float batchId;
out float v_timestamp;
void main() {
  v_timestamp = timestamp;
  gl_Position = czm_modelViewProjectionRelativeToEye * czm_computePosition();
}
`;

const fragmentShaderSource = `
void main() {
  czm_materialInput materialInput;
  czm_material material = czm_getMaterial(materialInput);
  if (material.alpha <= 0.0) discard;
  out_FragColor = vec4(material.diffuse * material.alpha, material.alpha);
}
`;

const materialSource = `
in float v_timestamp;
czm_material czm_getMaterial(czm_materialInput materialInput) {
  czm_material material = czm_getDefaultMaterial(materialInput);
  float age = currentTime - v_timestamp;
  float alpha = age < 0.0 || age > trailLength ? 0.0 : 1.0 - age / trailLength;
  material.diffuse = color.rgb;
  material.alpha = alpha * color.a;
  return material;
}
`;

export function createTrailPrimitive(tracks: SyntheticTracks, trailSeconds: number, [r, g, b]: RGB, opacity: number) {
  const { positions, timestamps, startIndices, phases, options } = tracks;
  const vertexCount = timestamps.length;
  const cartesian = new Float64Array(vertexCount * 3);
  const scratch = new Cartesian3();
  for (let i = 0; i < vertexCount; i++) {
    Cartesian3.fromDegrees(positions[i * 2]!, positions[i * 2 + 1]!, 0, undefined, scratch);
    cartesian[i * 3] = scratch.x;
    cartesian[i * 3 + 1] = scratch.y;
    cartesian[i * 3 + 2] = scratch.z;
  }
  const segmentsPerTrack = options.pointsPerTrack - 1;
  const indices = new Uint32Array(phases.length * segmentsPerTrack * 2);
  let k = 0;
  for (let track = 0; track < phases.length; track++) {
    const start = startIndices[track]!;
    for (let s = 0; s < segmentsPerTrack; s++) {
      indices[k++] = start + s;
      indices[k++] = start + s + 1;
    }
  }
  const geometry = new Geometry({
    attributes: {
      position: new GeometryAttribute({ componentDatatype: ComponentDatatype.DOUBLE, componentsPerAttribute: 3, values: cartesian }),
      timestamp: new GeometryAttribute({ componentDatatype: ComponentDatatype.FLOAT, componentsPerAttribute: 1, values: timestamps }),
    } as never,
    indices,
    primitiveType: PrimitiveType.LINES,
    boundingSphere: new BoundingSphere(Cartesian3.ZERO, 6.5e6),
  });
  const material = new Material({
    translucent: true,
    fabric: {
      uniforms: { currentTime: 0, trailLength: trailSeconds, color: { red: r / 255, green: g / 255, blue: b / 255, alpha: opacity } },
      source: materialSource,
    },
  });
  const primitive = new Primitive({
    geometryInstances: new GeometryInstance({ geometry }),
    appearance: new Appearance({
      material,
      translucent: true,
      vertexShaderSource,
      fragmentShaderSource,
      renderState: {
        blending: BlendingState.PRE_MULTIPLIED_ALPHA_BLEND,
        depthTest: { enabled: true },
        depthMask: false,
      },
    }),
    asynchronous: false,
    compressVertices: false,
    allowPicking: false,
    releaseGeometryInstances: true,
  });
  return {
    primitive,
    setTime(seconds: number) {
      material.uniforms.currentTime = seconds;
    },
  };
}
