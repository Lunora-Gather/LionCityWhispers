import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { assetPath } from "../../../utils/assetPath";
import head from "./portraitHead.json";

type Portrait = "explorer" | "curator" | "boatman" | "porter" | "foreman" | "teaGuest" | "teaElder";
type SkinPlate = "adult" | "curator" | "elder";
type Build = {
  female: number; age: number; jaw: number; cheeks: number; nose: number;
  brow: number; mouth: number; plate: SkinPlate; tint: number; hair: number; part: number;
};

// The working and resting characters have different jawlines, cheek volume,
// brows and resting mouth corners. Dimensions here are in metres.
const people: Record<Portrait, Build> = {
  explorer: {female: .08, age: .08, jaw: .03, cheeks: -.001, nose: .003, brow: .001, mouth: .0007, plate: "adult", tint: 0xfff4e7, hair: 0x34291e, part: -.52},
  curator:  {female: 1, age: 0, jaw: -.055, cheeks: .002, nose: -.001, brow: .0018, mouth: .0008, plate: "curator", tint: 0xffedde, hair: 0x2f2524, part: -.32},
  boatman:  {female: 0, age: .84, jaw: .075, cheeks: -.004, nose: .002, brow: -.0015, mouth: -.0013, plate: "elder", tint: 0xf6e4d0, hair: 0x777266, part: -.69},
  porter:   {female: 0, age: .06, jaw: .10, cheeks: .001, nose: -.0025, brow: -.0018, mouth: -.0008, plate: "adult", tint: 0xe7bf9e, hair: 0x2b2520, part: -.79},
  foreman:  {female: 0, age: .36, jaw: .12, cheeks: -.002, nose: .002, brow: -.0025, mouth: -.0014, plate: "adult", tint: 0xd9b69d, hair: 0x31261f, part: .62},
  teaGuest: {female: .12, age: .02, jaw: -.065, cheeks: .003, nose: -.003, brow: -.0002, mouth: .0011, plate: "adult", tint: 0xffefdb, hair: 0x30251e, part: -.78},
  teaElder: {female: 0, age: 1, jaw: -.055, cheeks: -.002, nose: .004, brow: .001, mouth: -.0008, plate: "elder", tint: 0xfff2df, hair: 0x928d7f, part: .42}
};

// Cropped hm08 head, young male and two delta shapes. Topology, source
// targets and UV skin plates are CC0, MakeHuman Project, September 2020.
// https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md
// The lower neck tapers to a common ring inside the collars, while the jaw
// and upper neck retain the individual morphs. Positions use 10-micron units
// and shape differences use 0.4-millimetre steps.
function bytes(encoded: string) {
  return Uint8Array.from(atob(encoded), c => c.charCodeAt(0)).buffer;
}
const neutral = new Int16Array(bytes(head.position));
const feminine = new Int8Array(bytes(head.female));
const older = new Int8Array(bytes(head.older));
const triangles = new Uint16Array(bytes(head.index));
const coordinates = new Uint16Array(bytes(head.uv));
const tau = 2 * Math.PI;
const tone = (rgb: number) => new THREE.Color(rgb);
const gaussian = (v: number) => Math.exp(-v * v);
const smooth = THREE.MathUtils.smoothstep;

function buildFace(p: Build, role: Portrait) {
  const positions = new Float32Array(neutral.length);
  const bareNeck = role === "porter" || role === "foreman";
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = i; k < i + 3; k++) {
      positions[k] = neutral[k] * .00001 + (p.female * feminine[k] + p.age * older[k]) * .0004;
    }
    const x = positions[i], y = positions[i + 1], z = positions[i + 2];
    // The garment rigs use different collar depths. Keep the upper neck
    // anatomical, then draw the lower edge inside the moving neckline.
    const blend = 1 - smooth(y, -.162, -.107);
    if (blend > 0) {
      const centerZ = -.018;
      const radius = Math.hypot(x, (z - centerZ) * .91);
      const width = role === "boatman" ? .070 : role === "curator" ? .050 : .057;
      const narrow = 1 - blend * Math.max(0, 1 - width / Math.max(radius, .001));
      positions[i] *= narrow;
      positions[i + 2] = centerZ + (z - centerZ) * narrow;
      if (role === "boatman") positions[i + 1] -= blend * .036;
    }
    const cheek = gaussian((Math.abs(x) - .046) / .026) * gaussian((y + .018) / .023);
    const front = smooth(z, .014, .066);
    positions[i] += x * p.jaw * gaussian((y + .069) / .031) + Math.sign(x) * p.cheeks * cheek;
    positions[i + 1] += front * (p.brow * gaussian((y-.038)/.010) * gaussian((Math.abs(x)-.032)/.025)
      + p.mouth * gaussian((Math.abs(x)-.023)/.014) * gaussian((y+.052)/.008));
    positions[i + 2] += front * (p.nose * gaussian(x/.014) * gaussian((y+.023)/.021) + p.cheeks * cheek);
    if (bareNeck && y < -.095) {
      // The workmen turn about the centre of the round throat opening.
      // Its two overlapping shells meet tangentially on a 52 mm radius.
      const radius = .049 + .003 * smooth(y, -.16, -.135);
      const scale = radius / Math.max(.001, Math.hypot(x,z));
      const weight = 1 - smooth(y, -.126, -.095);
      positions[i] = THREE.MathUtils.lerp(positions[i], x * scale, weight);
      positions[i+2] = THREE.MathUtils.lerp(positions[i+2], z * scale, weight);
    }
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  result.setAttribute("uv", new THREE.BufferAttribute(coordinates, 2, true));
  result.setIndex(new THREE.BufferAttribute(triangles, 1));
  result.computeVertexNormals();
  const normals = result.getAttribute("normal");
  const normal = new THREE.Vector3(), direction = new THREE.Vector3();
  // A skin vertex may occur on two UV islands. Give both copies the same
  // lighting normal after the shape changes, especially at the nape and jaw.
  for (const seam of head.uvSeams) {
    normal.set(0,0,0);
    for (const i of seam) normal.add(direction.fromBufferAttribute(normals,i));
    normal.normalize();
    for (const i of seam) normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  if (bareNeck) {
    for (let i = 0; i < normals.count; i++) {
      const y = positions[3*i+1];
      if (y >= -.10) continue;
      direction.set(positions[3*i], 0, positions[3*i+2]).normalize();
      normal.fromBufferAttribute(normals,i).lerp(direction,1-smooth(y,-.126,-.10)).normalize();
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
  }
  return result;
}

const skinMaps = new Map<SkinPlate, THREE.Texture>();
function skinMaterial(p: Build, exposedChest?: THREE.MeshStandardMaterial) {
  let map = skinMaps.get(p.plate);
  if (!map && typeof Image !== "undefined") {
    map = new THREE.TextureLoader().load(assetPath(`/assets/materials/portrait-${p.plate}.webp`));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    skinMaps.set(p.plate, map);
  }
  const material = new THREE.MeshStandardMaterial({
    color: map ? p.tint : 0xc89474,
    roughness: .76,
  });
  if (map) material.map = map;
  if (exposedChest) {
    // A vest leaves the join in direct light. Blend the portrait albedo into
    // the chest's skin tone before the lighting pass, including at night.
    material.roughness = exposedChest.roughness;
    material.metalness = exposedChest.metalness;
    material.onBeforeCompile = shader => {
      shader.uniforms.chestTone = { value: exposedChest.color };
      shader.vertexShader = 'varying float neckBlend;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nneckBlend = 1.0 - smoothstep(-0.134, -0.084, position.y);',
      );
      shader.fragmentShader = 'uniform vec3 chestTone;\nvarying float neckBlend;\n' +
        shader.fragmentShader.replace('#include <map_fragment>',
          '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, chestTone, neckBlend);');
    };
    material.customProgramCacheKey = () => 'portrait-with-exposed-chest';
  }
  return material;
}

// Intersect a horizontal ray with the head surface. Hairlines, brows and
// spectacle bridges can then follow the actual shape of the individual skull.
function rayProfile(geometry: THREE.BufferGeometry) {
  const v = geometry.getAttribute("position");
  const bins: number[][] = Array.from({length: 62}, () => []);
  const bin = (y: number) => Math.max(0, Math.min(61, Math.floor((y + .16) * 200)));
  for (let i = 0; i < triangles.length; i += 3) {
    const a = v.getY(triangles[i]), b = v.getY(triangles[i+1]), c = v.getY(triangles[i+2]);
    for (let k = bin(Math.min(a,b,c)); k <= bin(Math.max(a,b,c)); k++) bins[k].push(i);
  }
  return (x: number, y: number, z: number, dx: number, dz: number) => {
    let furthest = 0;
    for (const i of bins[bin(y)]) {
      let count = 0, sideA = 0, sideB = 0, alongA = 0, alongB = 0;
      for (let e = 0; e < 3; e++) {
        const a = triangles[i + e], b = triangles[i + (e + 1) % 3];
        const ya = v.getY(a), yb = v.getY(b);
        if ((ya <= y) === (yb <= y)) continue;
        const t = (y - ya) / (yb - ya);
        const px = THREE.MathUtils.lerp(v.getX(a),v.getX(b),t) - x;
        const pz = THREE.MathUtils.lerp(v.getZ(a),v.getZ(b),t) - z;
        const side = px * dz - pz * dx, along = px * dx + pz * dz;
        if (!count++) { sideA = side; alongA = along; }
        else { sideB = side; alongB = along; }
      }
      if (count === 2 && (sideA <= 0) !== (sideB <= 0)) {
        furthest = Math.max(furthest, THREE.MathUtils.lerp(alongA,alongB,sideA/(sideA-sideB)));
      }
    }
    return furthest;
  };
}

type Sample = (u: number, v: number) => [number, number, number, THREE.Color];
function surface(columns: number, rows: number, sample: Sample) {
  const xyz: number[] = [], colors: number[] = [], ix: number[] = [];
  for (let j=0; j<=rows; j++) for (let i=0; i<=columns; i++) {
    const [x,y,z,color] = sample(i/columns,j/rows);
    xyz.push(x,y,z);
    colors.push(color.r,color.g,color.b);
    if (i && j) {
      const d = j*(columns+1)+i, a = d-columns-2;
      ix.push(a,a+1,d, a,d,d-1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

function fittedHair(profile: ReturnType<typeof rayProfile>, p: Build, role: Portrait, crownZ: number) {
  const grey = p.age, female = role === "curator";
  const root = tone(p.hair), ends = root.clone().lerp(tone(0xa79b88), .15 + grey*.20);
  return surface(100,23,(u,v) => {
    const a = tau*u-Math.PI, dx = Math.sin(a), dz = Math.cos(a);
    const side = Math.abs(a);
    const hairline = -.029 + .088*smooth(dz,-.53,.88)
      + .021*gaussian((side-1.25)/.40) - .023*gaussian((side-1.20)/.13)
      + .040*gaussian((side-1.73)/.43) + .017*gaussian((side-2.10)/.38)
      + .0045*Math.sin(a*2.7+p.part)*smooth(dz,.1,.9)
      + .0011*Math.sin(16*a+.8)*smooth(dz,.1,.8)
      + .013*grey*gaussian((side-.84)/.43) + .005*gaussian((a-p.part)/.18);
    // Close the last ring at the actual tip of this skull. It is visible
    // from above when the tea guest bows over his cup.
    const y = THREE.MathUtils.lerp(hairline,.120,v);
    const z0 = THREE.MathUtils.lerp(-.012, crownZ, smooth(v, .72, 1));
    const radius = profile(0,y,z0,dx,dz);
    const flow = a + (female ? .45 : .70)*v + .24*Math.sin(a-p.part)*v;
    const lock = .5 + .5*Math.sin(flow*37 + 1.8*Math.sin(3*flow));
    const collect = Math.sin(Math.PI*v);
    const part = gaussian((flow-p.part)/.068)*smooth(dz,-.34,.7);
    const thickness = (.0023 + .007*collect + (.0006 + .0017*collect)*lock - .0032*collect*part)
      * (.18 + .82*smooth(v,0,.085)) * (1-smooth(v,.91,1));
    const crest = (.003+ .007*(.5+.5*Math.sin(a-p.part))*collect)*smooth(v,0,.36);
    const greyTemple = grey*.20*gaussian((side-1.35)/.66)*(1-v);
    const color = root.clone().lerp(ends, .16 + .19*lock + greyTemple).multiplyScalar(.94 + .06*Math.sin(79*flow));
    return [dx*(radius+thickness), y+crest, z0+dz*(radius+thickness), color];
  });
}

function cornea(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, grey: number) {
  const rings = [0,.09,.154,.164,.20,.30,.397,.427,.449,.455,.56,.80,1.10,1.50,2.0,2.60,Math.PI];
  const pupil = tone(0x191717), limbus = tone(0x44382f), iris = tone(grey > .65 ? 0x665245 : 0x624535);
  const sclera = tone(0xd2c7b8);
  return surface(40,rings.length-1,(u,v) => {
    const a = -tau*u, angle = rings[Math.round(v*(rings.length-1))];
    const radial = Math.sin(angle);
    const x = rx*radial*Math.cos(a), y=ry*radial*Math.sin(a);
    const bulge = .00125 * (1-smooth(angle,0,.54));
    let c: THREE.Color;
    if (angle <= .154) c = pupil;
    else if (angle < .449) {
      c = iris.clone().lerp(limbus,smooth(angle,.36,.44)).multiplyScalar(1+.10*Math.sin(19*a)+.08*Math.cos(13*a-.4));
    } else c = sclera.clone().multiplyScalar(.95-.18*Math.abs(x/rx));
    return [cx+x,cy+y,cz+rz*Math.cos(angle)+bulge,c];
  });
}

// Sample the margins of the hm08 eye opening from inner to outer canthus.
// Reading the morphed vertices keeps the older guest's lid fold and aperture.
const upperLid = [3503, 3502, 3515, 3518, 3499, 3486, 3485, 3497, 3495, 3493, 3490];
const lowerLid = [3503, 3501, 3500, 3508, 3507, 3512, 3535, 3536, 3539, 3540, 3524, 3528, 3490];

function addLidMorphs(face: THREE.BufferGeometry, cy: number, cz: number) {
  const vertices = face.getAttribute("position");
  function heightAt(margin: number[], x: number) {
    for (let k = 1; k < margin.length; k++) {
      const a = margin[k - 1], b = margin[k];
      const x0 = vertices.getX(a), x1 = vertices.getX(b);
      if (x <= x1) return THREE.MathUtils.lerp(vertices.getY(a), vertices.getY(b),
        THREE.MathUtils.clamp((x - x0) / Math.max(.00001, x1 - x0), 0, 1));
    }
    return vertices.getY(margin[margin.length - 1]);
  }
  const lowered = vertices.clone(), closed = vertices.clone();
  function bendLid(shape: typeof vertices, i: number, dy: number) {
    if (!dy) return;
    const y = vertices.getY(i), z = vertices.getZ(i);
    const depth = Math.sqrt(Math.max(0, (z - cz) ** 2 + (y - cy) ** 2 - (y + dy - cy) ** 2));
    shape.setXYZ(i, vertices.getX(i), y + dy, cz + depth);
  }
  for (let i = 0; i < vertices.count; i++) {
    const x = Math.abs(vertices.getX(i)), y = vertices.getY(i), z = vertices.getZ(i);
    if (x <= vertices.getX(upperLid[0]) || x >= vertices.getX(upperLid[upperLid.length - 1])
        || Math.abs(y - cy) > .024 || z < cz + .002) continue;
    const top = heightAt(upperLid, x), bottom = heightAt(lowerLid, x);
    const gap = Math.max(0, top - bottom);
    const upper = y > (top + bottom) * .5;
    const weight = (1 - smooth(upper ? y - top : bottom - y, .001, upper ? .014 : .015))
      * smooth(z - cz, .002, .009);
    // Both lids descend with the iris. In a blink the lower lid rises instead.
    bendLid(lowered, i, (upper ? -.94 : -.53) * gap * weight);
    bendLid(closed, i, (upper ? -.84 : .23) * gap * weight);
  }
  face.morphTargetsRelative = true;
  face.morphAttributes.position = [];
  face.morphAttributes.normal = [];
  const normals = face.getAttribute("normal");
  for (const pose of [lowered, closed]) {
    const shape = new THREE.BufferGeometry();
    shape.setIndex(face.index);
    shape.setAttribute("position", pose);
    shape.computeVertexNormals();
    const normalDelta = shape.getAttribute("normal");
    for (let i = 0; i < vertices.count; i++) {
      const dy = pose.getY(i) - vertices.getY(i), dz = pose.getZ(i) - vertices.getZ(i);
      pose.setXYZ(i, 0, dy, dz);
      normalDelta.setXYZ(i,
        dy ? normalDelta.getX(i) - normals.getX(i) : 0,
        dy ? normalDelta.getY(i) - normals.getY(i) : 0,
        dy ? normalDelta.getZ(i) - normals.getZ(i) : 0);
    }
    face.morphAttributes.position.push(pose);
    face.morphAttributes.normal.push(normalDelta);
    shape.dispose();
  }
}

// Each globe rotates inside a fixed ellipsoidal socket. The skin around it
// follows vertical gaze and can blink independently.
export class PortraitGaze {
  private readonly eyes: THREE.Mesh[] = [];
  readonly eyeLine = new THREE.Group();
  private readonly rim = new THREE.Vector3();
  private readonly companion = new THREE.Vector3();
  private skin!: THREE.Mesh;

  bind(skin: THREE.Mesh, cy: number, cz: number) {
    this.skin = skin;
    this.eyeLine.name = "Eye line";
    this.eyeLine.position.set(0, cy, cz);
    skin.parent!.add(this.eyeLine);
  }

  addEye(eye: THREE.Mesh, x: number, width: number, height: number) {
    const socket = new THREE.Group();
    socket.position.x = x;
    socket.scale.set(width, height, 1);
    socket.add(eye);
    this.eyeLine.add(socket);
    this.eyes.push(eye);
  }

  lookAt(faceWorld: THREE.Vector3, rimWorld: THREE.Vector3, cupWeight: number, blink: number) {
    this.eyeLine.worldToLocal(this.companion.copy(faceWorld));
    this.eyeLine.worldToLocal(this.rim.copy(rimWorld));
    const rimYaw = Math.atan2(this.rim.x, this.rim.z);
    const near = 1 - smooth(this.rim.length(), .12, .26);
    const maxPitch = THREE.MathUtils.lerp(.57, .25, near);
    let depression = 0;
    for (let i = 0; i < this.eyes.length; i++) {
      const eye = this.eyes[i];
      const socket = eye.parent!;
      const x = socket.position.x;
      const faceYaw = Math.atan2(this.companion.x - x, this.companion.z);
      const facePitch = Math.atan2(-this.companion.y, Math.hypot(this.companion.x - x, this.companion.z));
      // At sipping distance the rim is inside comfortable binocular focus.
      // Keep following its bearing but let the eyes settle beyond the porcelain.
      const eyeYaw = Math.atan2(this.rim.x - x, this.rim.z);
      const toeIn = THREE.MathUtils.clamp(eyeYaw - rimYaw, -.105, .105) * (1 - .64 * near);
      const rimPitch = Math.atan2(-this.rim.y, Math.hypot(this.rim.x - x, this.rim.z));
      // Limit after blending so the eyes can lead, then counter-rotate as the head catches up.
      const yaw = THREE.MathUtils.clamp(THREE.MathUtils.lerp(faceYaw, rimYaw + toeIn, cupWeight), -.53, .53);
      const pitch = THREE.MathUtils.clamp(THREE.MathUtils.lerp(facePitch, rimPitch, cupWeight),
        -.23, maxPitch);
      // Convert the desired optical axis into the unscaled globe's frame.
      const sinYaw = Math.sin(yaw) / socket.scale.x, cosYaw = Math.cos(yaw);
      eye.rotation.set(Math.atan2(Math.tan(pitch) / socket.scale.y, Math.hypot(sinYaw, cosYaw)),
        Math.atan2(sinYaw, cosYaw), 0, "YXZ");
      depression += pitch * .5;
    }
    const lids = this.skin.morphTargetInfluences!;
    lids[0] = (smooth(depression, .005, .58) - .25 * smooth(-depression, .01, .30)) * (1 - blink);
    lids[1] = blink;
  }
}

export function createHumanPortrait(role: Portrait, exposedChest?: THREE.MeshStandardMaterial, gaze?: PortraitGaze) {
  const p = people[role], group = new THREE.Group();
  group.name = `${role} portrait`;
  const face = buildFace(p, role), profile = rayProfile(face);
  const eyes=head.maleEye.map((value,i)=>value + (head.femaleEye[i]-value)*p.female + (head.olderEye[i]-value)*p.age);
  const [centreX,cy,cz,rx,ry,rz]=eyes;
  if (gaze) addLidMorphs(face, cy, cz);
  const skin = new THREE.Mesh(face,skinMaterial(p, exposedChest));
  skin.name="portraitSkin";
  skin.castShadow=skin.receiveShadow=true;
  group.add(skin);
  gaze?.bind(skin, cy, cz);

  const details: THREE.BufferGeometry[] = [];
  const scalp = face.getAttribute("position");
  let crown = 0;
  for (let i = 1; i < scalp.count; i++) {
    if (scalp.getY(i) > scalp.getY(crown)) crown = i;
  }
  const hair = fittedHair(profile, p, role, scalp.getZ(crown));
  details.push(hair.toNonIndexed());
  hair.dispose();
  function add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, pos?: number[], scale?: number[], rot?: number[]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    const tint=new THREE.Color(color);
    const rgb = new Float32Array(g.getAttribute("position").count*3);
    for (let i=0;i<rgb.length;i+=3) tint.toArray(rgb,i);
    g.setAttribute("color",new THREE.BufferAttribute(rgb,3));
    g.deleteAttribute("uv");
    if (scale) g.scale(scale[0],scale[1],scale[2]);
    if (rot) {g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);}
    if(pos) g.translate(pos[0],pos[1],pos[2]);
    details.push(g);
  }
  const stroke=(points:number[][],radius:number,color:THREE.ColorRepresentation) => {
    const path = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2])));
    add(new THREE.TubeGeometry(path,Math.max(8,points.length*2),radius,6,false),color);
  };
  // Back the slight opening between the lips with the warm, dark oral cavity.
  add(new THREE.SphereGeometry(1,24,12),0x452c29,[0,-.047,.063],[.029,.014,.013]);
  const ocular: THREE.BufferGeometry[] = [];
  const eyeMaterial = new THREE.MeshStandardMaterial({vertexColors:true, roughness: gaze ? .23 : .33});
  for (const sign of [-1,1]) {
    const cx=sign*centreX;
    if (gaze) {
      const eye = new THREE.Mesh(cornea(0, 0, 0, rz, rz, rz, p.age), eyeMaterial);
      eye.name = sign < 0 ? "Left globe" : "Right globe";
      gaze.addEye(eye, cx, rx / rz, ry / rz);
    } else {
      ocular.push(cornea(cx,cy,cz,rx,ry,rz,p.age));
    }
    // Discrete strands grow upward on the inner brow and taper laterally.
    for (let h=0;h<38;h++) {
      const u=h/37, taper=Math.pow(Math.sin(Math.PI*(.06+.93*u)),.67);
      const x=sign*(centreX-.020+.041*u);
      const y=cy+.0175+.004*Math.sin(Math.PI*u)-.0028*u + p.brow;
      const endX=x+sign*(.0014+.0037*u)*taper;
      const endY=y+(.0045-.0022*u)*taper;
      const z=(xx:number,yy:number)=>profile(xx, yy, 0, 0, 1)+.00036;
      const radius=(.00023+.00025*taper)*(1-.27*p.age);
      stroke([[x,y,z(x,y)],[(x+endX)/2,(y+endY)/2+.0006,z((x+endX)/2,(y+endY)/2+.0006)],
        [endX,endY,z(endX,endY)]],radius, tone(p.hair).multiplyScalar(1.06+.30*(.5+.5*Math.sin(h*13.4))));
    }
    // One small reflection in the same light direction in both eyes.
    if (!gaze) add(new THREE.SphereGeometry(1,10,7),0xd7d2bf,[cx-.0016,cy+.0024,cz+rz+.00104],[.0007,.0006,.0002]);
  }

  if (role==="curator" || role==="teaElder") {
    const metal = role === "curator" ? 0x7a6040 : 0x98815a;
    const front=profile(0,cy+.010,0,0,1)+.004;
    for (const side of [-1,1]) {
      const px=side*(centreX+.0015);
      add(new THREE.TorusGeometry(.0236,.00105,7,46),metal,[px,cy+.0008,front-.005],[1.09,.83,1],[0,side*.18,0]);
      stroke([[side*(centreX+.026),cy+.005,front-.009],[side*.067,cy+.006,.046],
        [side*.077,cy+.005,-.011],[side*.076,cy-.006,-.022]],.0010,metal);
    }
    stroke([[-.008,cy+.004,front-.001],[-.003,cy+.008,front+.002],
      [.003,cy+.008,front+.002],[.008,cy+.004,front-.001]],.0012,metal);
  }
  if (role==="curator") {
    add(new THREE.SphereGeometry(1,26,16),p.hair,[0,.010,-.102],[.044,.035,.037]);
    stroke([[-.043,-.004,-.110],[0,.016,-.130],[.044,.032,-.110]],.0016,0x856637);
    add(new THREE.SphereGeometry(.004,12,8),0x385d51,[.044,.032,-.110]);
  }
  if (ocular.length) {
    const eyesMesh = new THREE.Mesh(mergeGeometries(ocular)!, eyeMaterial);
    ocular.forEach(g => g.dispose());
    eyesMesh.name = "eyes";
    group.add(eyesMesh);
  }
  const merged=mergeGeometries(details)!;
  details.forEach(g=>g.dispose());
  const grooming = new THREE.Mesh(merged,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74, side:THREE.DoubleSide}));
  grooming.name="hair and frames";
  grooming.castShadow=true;
  group.add(grooming);
  return group;
}
