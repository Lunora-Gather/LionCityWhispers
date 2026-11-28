import * as THREE from "three";
import {
  clothMaterial,
  fabricPatch,
  foldedRibbon,
  garmentPanel,
  shadedCloth,
  surfaceZ,
  topstitch,
  type PatternPoint,
} from "./garment";
import { getBatikFabricTexture, repeatMasonry } from "./World3DTextures";

function dressMesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function surfaceCord(
  shell: THREE.BufferGeometry,
  path: readonly PatternPoint[],
  radius: number,
  lift: number,
  yarn: THREE.Material,
) {
  const points = path.map(([x, y]) => new THREE.Vector3(x, y, surfaceZ(shell, x, y) + lift));
  return dressMesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), path.length * 3, radius, 5, false),
    yarn,
  );
}

export function curatorWardrobe(
  trench: THREE.MeshStandardMaterial,
  facing: THREE.MeshStandardMaterial,
  silk: THREE.MeshStandardMaterial,
  leather: THREE.Material,
  brass: THREE.Material,
  paper: THREE.Material,
  ink: THREE.Material,
) {
  const group = new THREE.Group();
  group.position.y = 1.06;
  const thread = clothMaterial(0xa38b68, "cotton");
  const skirtFabric = clothMaterial(0xe8bf9c, "silk");
  skirtFabric.map = repeatMasonry(getBatikFabricTexture(), 2.55, 2.55);
  const skirt = garmentPanel(
    [
      { y: -0.576, rx: 0.272, rz: 0.198 },
      { y: -0.57, rx: 0.275, rz: 0.201 },
      { y: -0.5, rx: 0.273, rz: 0.197 },
      { y: -0.28, rx: 0.264, rz: 0.185 },
      { y: -0.12, rx: 0.241, rz: 0.17 },
    ],
    [-2.9, -2.15, -1.55, -0.95, -0.28, 0.29, 0.92, 1.68, 2.36].map((angle, i) => ({
      angle,
      y: -0.56,
      height: 0.39,
      width: 0.19,
      depth: 0.023,
      tilt: i % 2 ? 0.26 : -0.34,
    })),
    56,
  );
  group.add(dressMesh(skirt, shadedCloth(skirtFabric)));

  const coat = garmentPanel(
    [
      { y: -0.245, rx: 0.287, rz: 0.197 },
      { y: -0.238, rx: 0.293, rz: 0.202 },
      { y: -0.17, rx: 0.28, rz: 0.197 },
      { y: -0.05, rx: 0.232, rz: 0.169 },
      { y: 0.034, rx: 0.216, rz: 0.159 },
      { y: 0.147, rx: 0.237, rz: 0.17 },
      { y: 0.29, rx: 0.258, rz: 0.184, z: 0.009 },
      { y: 0.405, rx: 0.26, rz: 0.168, z: 0.008 },
      { y: 0.443, rx: 0.236, rz: 0.147 },
      { y: 0.49, rx: 0.161, rz: 0.116 },
      { y: 0.537, rx: 0.091, rz: 0.082 },
    ],
    [
      { angle: -0.61, y: -0.16, height: 0.18, width: 0.19, depth: 0.017, tilt: -1.8 },
      { angle: 0.81, y: -0.16, height: 0.19, width: 0.18, depth: 0.019, tilt: 1.8 },
      { angle: -1.29, y: 0.202, height: 0.135, width: 0.27, depth: 0.015, tilt: 4.4 },
      { angle: 1.49, y: 0.19, height: 0.13, width: 0.25, depth: 0.017, tilt: -4.2 },
      { angle: -2.68, y: 0.16, height: 0.22, width: 0.23, depth: 0.013, tilt: -1.6 },
      { angle: 2.39, y: -0.16, height: 0.18, width: 0.23, depth: 0.019, tilt: 1.1 },
    ],
    44,
  );
  group.add(dressMesh(coat, shadedCloth(trench)));

  // The kerosang are pinned through the kebaya under the blazer. The three
  // settings step down in size, following the slope of the chest.
  group.add(
    fabricPatch(
      coat,
      [
        [-0.058, 0.526],
        [0.055, 0.526],
        [0.083, 0.385],
        [0.032, 0.163],
        [0, 0.108],
        [-0.057, 0.262],
        [-0.082, 0.399],
      ],
      silk,
      0.004,
    ),
  );
  for (const [y, r] of [
    [0.333, 0.014],
    [0.265, 0.012],
    [0.199, 0.01],
  ]) {
    const setting = dressMesh(new THREE.TorusGeometry(r, r * 0.23, 5, 14), brass);
    setting.scale.set(1.0, 0.77, 1);
    setting.position.set(0.004, y, surfaceZ(coat, 0.004, y) + 0.009);
    group.add(setting);
  }
  for (const sign of [-1, 1]) {
    const mirror = (p: readonly PatternPoint[]) => p.map(([x, y]) => [sign * x, y] as const);
    group.add(
      fabricPatch(
        coat,
        mirror([
          [0.052, 0.525],
          [0.145, 0.468],
          [0.17, 0.411],
          [0.127, 0.405],
          [0.15, 0.381],
          [0.029, 0.157],
          [0.065, 0.368],
        ]),
        facing,
        0.009,
      ),
    );
    group.add(
      topstitch(
        coat,
        mirror([
          [0.142, 0.46],
          [0.16, 0.418],
          [0.121, 0.411],
          [0.141, 0.38],
          [0.035, 0.174],
        ]),
        thread,
        0.011,
      ),
    );
    const pocket = mirror([
      [0.079, -0.103],
      [0.181, -0.065],
      [0.193, -0.088],
      [0.09, -0.127],
    ]);
    group.add(fabricPatch(coat, pocket, facing, 0.007));
    group.add(
      topstitch(
        coat,
        mirror([
          [0.089, -0.11],
          [0.183, -0.077],
        ]),
        thread,
        0.009,
      ),
    );
    group.add(
      topstitch(
        coat,
        mirror([
          [0.159, 0.28],
          [0.128, 0.167],
          [0.108, 0.055],
        ]),
        facing,
        0.0025,
      ),
    );
  }
  const yoke: PatternPoint[] = [
    [-0.207, 0.422],
    [-0.141, 0.487],
    [-0.071, 0.52],
    [0.067, 0.52],
    [0.138, 0.489],
    [0.208, 0.422],
    [0.203, 0.331],
    [0.103, 0.291],
    [0, 0.277],
    [-0.107, 0.294],
    [-0.203, 0.329],
  ];
  group.add(fabricPatch(coat, yoke, facing, 0.007, -1));
  group.add(
    topstitch(
      coat,
      [
        [-0.199, 0.338],
        [-0.103, 0.303],
        [0, 0.286],
        [0.104, 0.299],
        [0.196, 0.341],
      ],
      thread,
      0.009,
      -1,
    ),
  );

  const belt = garmentPanel(
    [
      { y: -0.023, rx: 0.23, rz: 0.17 },
      { y: -0.018, rx: 0.232, rz: 0.172 },
      { y: 0.016, rx: 0.225, rz: 0.168 },
      { y: 0.021, rx: 0.223, rz: 0.165 },
    ],
    [],
    40,
  );
  group.add(dressMesh(belt, leather));
  const buckle = dressMesh(new THREE.TorusGeometry(0.022, 0.0037, 6, 4), brass);
  buckle.geometry.rotateZ(Math.PI / 4);
  buckle.scale.set(1.65, 1.06, 1);
  buckle.position.set(0.018, 0, 0.175);
  group.add(buckle);

  // A small printed enamel identification pin sits on the coat, outside the lapel.
  const pin = new THREE.Group();
  pin.position.set(0.155, 0.303, surfaceZ(coat, 0.155, 0.303) + 0.012);
  pin.rotation.set(-0.09, 0.47, 0.045);
  pin.add(dressMesh(new THREE.BoxGeometry(0.068, 0.038, 0.004), brass));
  const face = dressMesh(new THREE.BoxGeometry(0.063, 0.033, 0.002), paper);
  face.position.z = 0.003;
  pin.add(face);
  for (const [x, y, w] of [
    [-0.017, 0.002, 0.012],
    [0.009, 0.006, 0.028],
    [0.005, -0.004, 0.02],
  ]) {
    const mark = dressMesh(new THREE.BoxGeometry(w, 0.003, 0.001), ink);
    mark.position.set(x, y, 0.005);
    pin.add(mark);
  }
  group.add(pin);

  const scarf = garmentPanel(
    [
      { y: 0.489, rx: 0.1, rz: 0.088 },
      { y: 0.5, rx: 0.105, rz: 0.092 },
      { y: 0.523, rx: 0.089, rz: 0.081 },
      { y: 0.541, rx: 0.082, rz: 0.078 },
      { y: 0.552, rx: 0.073, rz: 0.072 },
    ],
    [{ angle: 0.39, y: 0.513, height: 0.045, width: 0.37, depth: 0.011, tilt: 3.8 }],
    32,
  );
  group.add(dressMesh(scarf, shadedCloth(silk)));
  group.add(
    fabricPatch(
      coat,
      [
        [-0.019, 0.521],
        [0.031, 0.513],
        [0.053, 0.449],
        [0.048, 0.396],
        [0.016, 0.415],
        [-0.003, 0.48],
      ],
      silk,
      0.013,
    ),
  );
  return group;
}

export function boatmanTrouserLeg(direction: number, denim: THREE.MeshStandardMaterial) {
  const rings = [
    { y: 0.326, rx: 0.092, rz: 0.09 },
    { y: 0.331, rx: 0.105, rz: 0.101 },
    { y: 0.35, rx: 0.11, rz: 0.103 },
    { y: 0.361, rx: 0.108, rz: 0.103 },
    { y: 0.366, rx: 0.102, rz: 0.098 },
    { y: 0.375, rx: 0.109, rz: 0.104 },
    { y: 0.39, rx: 0.106, rz: 0.104 },
    { y: 0.399, rx: 0.099, rz: 0.097 },
    { y: 0.442, rx: 0.109, rz: 0.109, z: 0.006 },
    { y: 0.52, rx: 0.107, rz: 0.11, z: 0.014 },
    { y: 0.66, rx: 0.117, rz: 0.117 },
    { y: 0.84, rx: 0.123, rz: 0.134, x: -0.021 * direction },
  ];
  const leg = garmentPanel(
    rings,
    [
      { angle: direction * 0.48, y: 0.448, height: 0.082, width: 0.34, depth: 0.016, tilt: 7 },
      { angle: -direction * 0.64, y: 0.505, height: 0.1, width: 0.31, depth: 0.014, tilt: -4.1 },
      { angle: direction * 1.61, y: 0.65, height: 0.19, width: 0.24, depth: 0.012, tilt: 1.8 },
    ],
    30,
  );
  const mesh = dressMesh(leg, shadedCloth(denim));
  mesh.position.x = 0.155 * direction;
  return mesh;
}

export function dressBoatman(
  group: THREE.Group,
  linen: THREE.MeshStandardMaterial,
  sash: THREE.MeshStandardMaterial,
) {
  const facing = clothMaterial(0xcfc4aa, "linen");
  const linenThread = clothMaterial(0xae9980, "cotton");
  const cords = clothMaterial(0x76685c, "cotton");
  const shell = garmentPanel(
    [
      { y: -0.451, rx: 0.287, rz: 0.196 },
      { y: -0.443, rx: 0.29, rz: 0.201 },
      { y: -0.38, rx: 0.282, rz: 0.196 },
      { y: -0.299, rx: 0.262, rz: 0.183 },
      { y: -0.224, rx: 0.253, rz: 0.177 },
      { y: -0.144, rx: 0.264, rz: 0.19 },
      { y: -0.039, rx: 0.276, rz: 0.199, z: 0.007 },
      { y: 0.13, rx: 0.28, rz: 0.19, z: 0.009 },
      { y: 0.232, rx: 0.276, rz: 0.166 },
      { y: 0.283, rx: 0.246, rz: 0.144 },
      { y: 0.316, rx: 0.212, rz: 0.13 },
      { y: 0.348, rx: 0.162, rz: 0.119 },
      { y: 0.401, rx: 0.091, rz: 0.086 },
    ],
    [
      { angle: -0.48, y: -0.16, height: 0.14, width: 0.17, depth: 0.016, tilt: 2.8 },
      { angle: 0.39, y: -0.157, height: 0.15, width: 0.13, depth: 0.015, tilt: -2.1 },
      { angle: 1.21, y: 0.102, height: 0.15, width: 0.24, depth: 0.021, tilt: -5.7 },
      { angle: -1.15, y: 0.062, height: 0.15, width: 0.22, depth: 0.019, tilt: 5.1 },
      { angle: -2.6, y: 0.09, height: 0.22, width: 0.2, depth: 0.015, tilt: 1.7 },
      { angle: 2.39, y: -0.082, height: 0.22, width: 0.2, depth: 0.017, tilt: -2.5 },
      { angle: -0.89, y: -0.408, height: 0.1, width: 0.23, depth: 0.02, tilt: -1.7 },
    ],
    48,
  );
  group.add(dressMesh(shell, shadedCloth(linen)));
  const stand = garmentPanel(
    [
      { y: 0.379, rx: 0.112, rz: 0.101 },
      { y: 0.388, rx: 0.112, rz: 0.1 },
      { y: 0.434, rx: 0.086, rz: 0.083 },
      { y: 0.443, rx: 0.083, rz: 0.079 },
    ],
    [],
    36,
  );
  group.add(dressMesh(stand, linen));
  // Curved dajin overlap with bound edge. The cords follow the cloth surface
  // all the way to their stitched anchors.
  const overlap: PatternPoint[] = [
    [-0.019, 0.395],
    [0.012, 0.395],
    [0.057, 0.35],
    [0.127, 0.303],
    [0.157, 0.252],
    [0.153, 0.168],
    [0.135, -0.195],
    [0.112, -0.194],
    [0.13, 0.171],
    [0.132, 0.248],
    [0.109, 0.293],
    [0.044, 0.339],
  ];
  group.add(fabricPatch(shell, overlap, facing, 0.005));
  group.add(
    topstitch(
      shell,
      [
        [0.002, 0.39],
        [0.054, 0.342],
        [0.119, 0.296],
        [0.145, 0.249],
        [0.14, 0.166],
        [0.121, -0.19],
      ],
      linenThread,
      0.0075,
    ),
  );
  for (const [x, y] of [
    [0.111, 0.302],
    [0.144, 0.174],
    [0.137, 0.044],
  ]) {
    for (const s of [-1, 1]) {
      const knots: PatternPoint[] = [
        [x + s * 0.005, y],
        [x + s * 0.017, y + 0.004],
        [x + s * 0.032, y + 0.005],
        [x + s * 0.038, y],
        [x + s * 0.031, y - 0.004],
        [x + s * 0.016, y - 0.003],
        [x + s * 0.005, y],
      ];
      group.add(surfaceCord(shell, knots, 0.003, 0.01, cords));
    }
    const button = dressMesh(new THREE.SphereGeometry(0.009, 10, 7), cords);
    button.position.set(x, y, surfaceZ(shell, x, y) + 0.013);
    group.add(button);
  }
  // Single breast pocket with a turned mouth. The folded top takes on a
  // slightly darker value where its two layers meet.
  const pocket: PatternPoint[] = [
    [-0.191, 0.19],
    [-0.068, 0.183],
    [-0.068, 0.068],
    [-0.116, 0.046],
    [-0.188, 0.06],
  ];
  group.add(fabricPatch(shell, pocket, linen, 0.005));
  group.add(
    fabricPatch(
      shell,
      [
        [-0.193, 0.199],
        [-0.067, 0.192],
        [-0.068, 0.175],
        [-0.19, 0.181],
      ],
      facing,
      0.008,
    ),
  );
  group.add(
    topstitch(
      shell,
      [
        [-0.185, 0.179],
        [-0.183, 0.066],
        [-0.116, 0.052],
        [-0.073, 0.071],
        [-0.074, 0.174],
      ],
      linenThread,
      0.007,
    ),
  );
  const wrap = garmentPanel(
    [
      { y: -0.313, rx: 0.277, rz: 0.198 },
      { y: -0.303, rx: 0.279, rz: 0.198 },
      { y: -0.281, rx: 0.269, rz: 0.19 },
      { y: -0.273, rx: 0.274, rz: 0.196 },
      { y: -0.243, rx: 0.266, rz: 0.186 },
      { y: -0.23, rx: 0.271, rz: 0.19 },
      { y: -0.204, rx: 0.267, rz: 0.19 },
      { y: -0.196, rx: 0.265, rz: 0.187 },
    ],
    [{ angle: -0.69, y: -0.252, height: 0.083, width: 0.31, depth: 0.015, tilt: 6.8 }],
    44,
  );
  const wrapMesh = dressMesh(wrap, shadedCloth(sash));
  wrapMesh.rotation.z = 0.031;
  group.add(wrapMesh);
  const sashTails = [
    [
      [-0.13, -0.24, 0.175, 0.031, 0.5],
      [-0.148, -0.29, 0.185, 0.041, -0.32],
      [-0.187, -0.37, 0.172, 0.044, -0.62],
      [-0.2, -0.47, 0.164, 0.035, 0.22],
      [-0.225, -0.53, 0.154, 0.008, 0.49],
    ],
    [
      [-0.13, -0.253, 0.182, 0.032, 0.36],
      [-0.112, -0.3, 0.198, 0.036, -0.24],
      [-0.105, -0.367, 0.197, 0.031, 0.63],
      [-0.134, -0.429, 0.2, 0.027, 0.49],
      [-0.122, -0.454, 0.204, 0.006, 0.32],
    ],
  ] as const;
  for (const rows of sashTails) group.add(dressMesh(foldedRibbon(rows), sash));
  const knot = dressMesh(new THREE.SphereGeometry(0.033, 12, 8), sash);
  knot.scale.set(1.19, 0.81, 0.74);
  knot.position.set(-0.13, -0.255, 0.186);
  group.add(knot);
}
