import * as THREE from "three";
import { quay } from "./riverfrontLayout";

// Orthographic elevations stay fixed in world space. A reflected eye ray finds
// its sightline on either bank, so orbiting never swaps or snaps a captured view.
const width = quay.width + 6;
const height = 29;
const planes = new THREE.Vector2(quay.northWater - 10, quay.southWater + 12);

export class RiverReflections {
  private north = new THREE.WebGLRenderTarget(512, 144, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  private south = this.north.clone();
  readonly time = { value: 0 };
  readonly sky = { value: null as THREE.Texture | null };
  readonly bankTint = { value: new THREE.Color(1, 1, 1) };

  attach(material: THREE.MeshStandardMaterial) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        riverNorth: { value: this.north.texture }, riverSouth: { value: this.south.texture },
        riverTime: this.time, riverSky: this.sky, riverTint: this.bankTint,
        riverPlanes: { value: planes }, riverBounds: { value: new THREE.Vector3(quay.centerX, width, height) }
      });
      shader.vertexShader = `varying vec3 vRiverPoint;\n${shader.vertexShader}`.replace(
        "#include <project_vertex>", "#include <project_vertex>\nvRiverPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;"
      );
      shader.fragmentShader = `
        varying vec3 vRiverPoint;
        uniform sampler2D riverNorth, riverSouth, riverSky;
        uniform float riverTime;
        uniform vec2 riverPlanes;
        uniform vec3 riverBounds, riverTint;
      ${shader.fragmentShader}`.replace("#include <opaque_fragment>", `
        vec3 sight = normalize(vRiverPoint - cameraPosition);
        vec2 p = vRiverPoint.xz;
        // Attenuate the short wind waves when their footprint drops below two pixels.
        float footprint = max(length(dFdx(p)), length(dFdy(p)));
        float shortWave = 1.0 - smoothstep(0.12, 0.56, footprint);
        vec2 ripples = vec2(
          0.009 * sin(dot(p, vec2(0.91, 1.04)) + riverTime * 0.64),
          0.015 * cos(dot(p, vec2(0.66, 2.36)) + riverTime * 0.83));
        ripples += shortWave * vec2(0.007 * cos(dot(p, vec2(1.3, -4.2)) - riverTime),
                                    0.014 * sin(dot(p, vec2(-1.6, 6.8)) + riverTime * 1.2));
        vec3 surfaceNormal = normalize(vec3(ripples.x, 1.0, ripples.y));
        vec3 ray = reflect(sight, surfaceNormal);
        bool south = ray.z > 0.0;
        float bankZ = south ? riverPlanes.y : riverPlanes.x;
        float travel = abs(bankZ - p.y) / max(abs(ray.z), 0.015);
        vec3 hit = vRiverPoint + ray * travel;
        vec2 uv = vec2(0.5 + (south ? -1.0 : 1.0) * (hit.x - riverBounds.x) / riverBounds.y,
                       hit.y / riverBounds.z);
        // The captured silhouettes have transparent sky. Fade the finite camera
        // rectangle out at its sides, including views looking down the channel.
        vec2 edge = min(uv, 1.0 - uv);
        float bankMask = smoothstep(0.0, 0.025, min(edge.x, edge.y));
        vec4 bank = south ? texture2D(riverSouth, clamp(uv, 0.0, 1.0)) : texture2D(riverNorth, clamp(uv, 0.0, 1.0));
        vec2 skyUV = vec2(fract(atan(ray.z, -ray.x) / 6.2831853 + 1.0), 0.5 + asin(clamp(ray.y, 0.0, 1.0)) / 3.1415927);
        vec3 sky = texture2D(riverSky, skyUV).rgb;
        vec3 reflected = mix(sky, bank.rgb * riverTint, bankMask * bank.a);
        float fresnel = 0.15 + 0.57 * pow(1.0 - clamp(dot(-sight, surfaceNormal), 0.0, 1.0), 2.3);
        outgoingLight = mix(outgoingLight, reflected, fresnel);
        #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => "river-bank-reflections-v1";
  }

  capture(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.02, 40);
    // Bake only diffuse silhouettes. Compiling the full scene's PBR lights,
    // shadows and normal maps for two tiny elevations would stall first paint.
    const elevation = new THREE.ShaderMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      uniforms: { tint: { value: new THREE.Color() }, leafMap: { value: null }, cutout: { value: 0 } },
      vertexShader: `
        varying vec2 vLeafUV;
        varying vec3 vTint;
        uniform vec3 tint;
        void main() {
          vec4 p = vec4(position, 1.0);
          vec3 n = normal;
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
            n = mat3(instanceMatrix) * n;
          #endif
          float light = 0.55 + 0.37 * max(dot(normalize(mat3(modelMatrix) * n), normalize(vec3(-0.42, 0.82, 0.38))), 0.0);
          vLeafUV = uv;
          vTint = tint * light;
          #ifdef USE_COLOR
            vTint *= color;
          #endif
          gl_Position = projectionMatrix * modelViewMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 vLeafUV;
        varying vec3 vTint;
        uniform sampler2D leafMap;
        uniform float cutout;
        void main() {
          vec3 tint = vTint;
          if (cutout > 0.0) {
            vec4 leaf = texture2D(leafMap, vLeafUV);
            if (leaf.a < cutout) discard;
            tint *= leaf.rgb;
          }
          gl_FragColor = vec4(tint, 1.0);
        }`
    });
    elevation.onBeforeRender = (_renderer, _scene, _camera, _geometry, object) => {
      const mesh = object as THREE.Mesh;
      const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const finish = material as THREE.MeshStandardMaterial;
      elevation.uniforms.tint.value.copy(finish.color ?? defaultColor);
      elevation.uniforms.leafMap.value = finish.alphaTest > 0 ? finish.map : null;
      elevation.uniforms.cutout.value = finish.map ? finish.alphaTest : 0;
      elevation.uniformsNeedUpdate = true;
    };
    const defaultColor = new THREE.Color(0x96816a);
    const hidden: THREE.Object3D[] = [];
    scene.traverse(object => {
      if (!object.visible) return;
      if (object instanceof THREE.Points || object instanceof THREE.Sprite || (object instanceof THREE.Mesh &&
          !Array.isArray(object.material) && object.material.transparent && object.material.opacity < 0.9)) {
        hidden.push(object);
        object.visible = false;
      }
    });
    const override = scene.overrideMaterial;
    const background = scene.background;
    const target = renderer.getRenderTarget();
    const clear = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    const shadows = renderer.shadowMap.enabled;
    try {
      scene.background = null;
      scene.overrideMaterial = elevation;
      renderer.setClearColor(0, 0);
      renderer.shadowMap.enabled = false;
      for (const south of [false, true]) {
        const z = south ? quay.southWater : quay.northWater;
        camera.position.set(quay.centerX, height / 2, z);
        camera.lookAt(quay.centerX, height / 2, z + (south ? 1 : -1));
        renderer.setRenderTarget(south ? this.south : this.north);
        renderer.clear();
        renderer.render(scene, camera);
      }
    } finally {
      renderer.setRenderTarget(target);
      renderer.setClearColor(clear, alpha);
      renderer.shadowMap.enabled = shadows;
      scene.background = background;
      scene.overrideMaterial = override;
      for (const object of hidden) object.visible = true;
      elevation.dispose();
    }
  }

  dispose() {
    this.north.dispose();
    this.south.dispose();
  }
}
