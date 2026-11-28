import { batchRigidParts } from "./batchArchitecture";
import { createHumanPortrait } from "./humanPortrait";
import { createHumanHand } from "./humanHand";
import { bridge, groundHeight, inStepColumn, quay, riverCenterZ, stepsWalkEnd, treadHeight, treadIndex, walkLimits, waterSteps } from "./riverfrontLayout";
import * as THREE from "three";
import { foldedRibbon, shadedCloth, clothMaterial, garmentPanel, type GarmentRing, cuffedSleeve, dressFieldCoat, fabricPatch, surfaceZ, topstitch } from "./garment";
import { getSoftParticleTexture } from "./World3DTextures";
import { playFootstep } from "../../audio";

const SCRATCH_V3_A = new THREE.Vector3();
const SCRATCH_V3_B = new THREE.Vector3();
const SCRATCH_V2 = new THREE.Vector2();

export class World3DPlayer {
  public root = new THREE.Group();
  public position = new THREE.Vector3(-12, 1.0, -3.6); // Start on North Bank quay near Cavenagh Bridge
  public targetPosition: THREE.Vector3 | null = null;
  public isMoving = false;

  public get rotation(): THREE.Euler {
    return this.root.rotation;
  }

  // Hierarchy nodes
  private bodyGroup = new THREE.Group();
  private pelvisGroup = new THREE.Group();
  private hemWeights: number[][] = [];

  // Multi-joint leg hierarchy
  private leftThighGroup = new THREE.Group();
  private rightThighGroup = new THREE.Group();
  private leftKneeGroup = new THREE.Group();
  private rightKneeGroup = new THREE.Group();
  private leftShankGroup = new THREE.Group();
  private rightShankGroup = new THREE.Group();
  private leftAnkleGroup = new THREE.Group();
  private rightAnkleGroup = new THREE.Group();
  private leftFootGroup = new THREE.Group();
  private rightFootGroup = new THREE.Group();

  // Spine & Torso hierarchy
  private torsoSpineGroup = new THREE.Group();
  private thoraxGroup = new THREE.Group();
  private headGroup = new THREE.Group();

  // Articulated arms hierarchy
  private leftShoulderGroup = new THREE.Group();
  private rightShoulderGroup = new THREE.Group();
  private leftUpperArmGroup = new THREE.Group();
  private rightUpperArmGroup = new THREE.Group();
  private leftElbowGroup = new THREE.Group();
  private rightElbowGroup = new THREE.Group();
  private leftForearmGroup = new THREE.Group();
  private rightForearmGroup = new THREE.Group();

  // Secondary dynamic props
  private satchelGroup = new THREE.Group();
  private canteenGroup = new THREE.Group();
  private scarfTailGroup = new THREE.Group();

  // Decals & UI Markers
  private destinationMarker!: THREE.Mesh;
  private shadowDecal!: THREE.Mesh;

  // Particle & Ripple Object Pools
  private static readonly DUST_POOL_SIZE = 24;
  private dustPoints!: THREE.Points;
  private dustPositions = new Float32Array(World3DPlayer.DUST_POOL_SIZE * 3);
  private dustVx = new Float32Array(World3DPlayer.DUST_POOL_SIZE);
  private dustVy = new Float32Array(World3DPlayer.DUST_POOL_SIZE);
  private dustVz = new Float32Array(World3DPlayer.DUST_POOL_SIZE);
  private dustLife = new Float32Array(World3DPlayer.DUST_POOL_SIZE);
  private dustMaxLife = new Float32Array(World3DPlayer.DUST_POOL_SIZE);
  private dustActive = new Uint8Array(World3DPlayer.DUST_POOL_SIZE);
  private nextDustIndex = 0;

  private static readonly RIPPLE_POOL_SIZE = 6;
  private rippleGroup = new THREE.Group();
  private ripplePool: THREE.Mesh[] = [];
  private rippleLife = new Float32Array(World3DPlayer.RIPPLE_POOL_SIZE);
  private rippleActive = new Uint8Array(World3DPlayer.RIPPLE_POOL_SIZE);
  private nextRippleIndex = 0;
  private soleMarks: Array<{ mesh: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>; world: THREE.Vector3; life: number; strength: number }> = [];
  private nextSole = 0;
  private wetStepsLeft = 0;

  // Locomotion & Inertia Physics State
  private moveSpeed = 7.5;
  private walkCycle = 0;
  private prevWalkCycle = 0;
  private elapsedTime = 0;
  private currentFacingAngle = 0;
  private currentSpeed = 0;
  private currentBankAngle = 0;
  private currentAccelPitch = 0;
  private settleTimer = -1;
  private settleY = 0;
  private wasMoving = false;

  private internalTarget = new THREE.Vector3();
  private bridgeStops: THREE.Vector3[] = [];
  private nextStop = 0;
  private prngSeed = 192837465;

  private readonly raisedFloors: THREE.Box3[];

  constructor(walkableMeshes: readonly THREE.Mesh[] = []) {
    // The shop thresholds, museum stairs and pier each have a static horizontal
    // top. Cache their world bounds once instead of raycasting while walking.
    this.raisedFloors = walkableMeshes
      .filter(mesh => mesh.geometry instanceof THREE.BoxGeometry)
      .map(mesh => new THREE.Box3().setFromObject(mesh))
      .filter(bounds => bounds.max.y > 1.005);
    this.buildCharacterMesh();
    this.buildFeedbackPools();
    this.buildDestinationMarker();
    this.root.position.copy(this.position);
  }

  private nextPrng(): number {
    this.prngSeed = (this.prngSeed * 1664525 + 1013904223) >>> 0;
    return this.prngSeed / 4294967296;
  }

  private buildCharacterMesh() {
    this.bodyGroup.userData.garmentDetail = true;
    this.bodyGroup.scale.set(0.74, 0.86, 0.82);
    this.root.add(this.bodyGroup);
    this.bodyGroup.add(this.pelvisGroup);

    const coatMat = clothMaterial(0xa39b7c, "twill");
    const coatDarkMat = clothMaterial(0x8b8168, "twill");
    const trousersMat = clothMaterial(0x695f51, "cotton");
    const topThread = clothMaterial(0xc8b694, "linen");
    const shirtMat = clothMaterial(0xe4ded0, "linen");
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0ae84, roughness: 0.52 });
    const hatMat = clothMaterial(0x584838, "twill");
    const scarfMat = clothMaterial(0x416b62, "silk");
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.72 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x593c2d, roughness: 0.73 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc3a266, roughness: 0.49, metalness: 0.64 });
    const canteenMat = new THREE.MeshStandardMaterial({ color: 0x3d6659, roughness: 0.36, metalness: 0.30 });
    const corkMat = new THREE.MeshStandardMaterial({ color: 0xc28e58, roughness: 0.85 });

    const thoraxGeo = garmentPanel([
      {y:0,rx:.237,rz:.168},{y:.045,rx:.245,rz:.172},{y:.16,rx:.261,rz:.185,z:.004},
      {y:.32,rx:.276,rz:.198,z:.009},{y:.49,rx:.290,rz:.208,z:.009},
      {y:.60,rx:.296,rz:.204,z:.006},{y:.67,rx:.267,rz:.173},
      {y:.723,rx:.191,rz:.133},{y:.78,rx:.116,rz:.094}
    ], [
      {angle:-.8,y:.17,height:.18,width:.19,depth:.022,tilt:-2.3},
      {angle: .83,y:.18,height:.25,width:.18,depth:.018,tilt:2.4},
      {angle:-.20,y:.11,height:.14,width:.13,depth:.010,tilt:1.3},
      {angle:1.03,y:.473,height:.167,width:.23,depth:.032,tilt:5.25},
      {angle:.99,y:.547,height:.088,width:.20,depth:-.019,tilt:7.4},
      {angle:-1.01,y:.494,height:.148,width:.23,depth:.027,tilt:-5.0},
      {angle:-1.22,y:.545,height:.074,width:.19,depth:-.016,tilt:-7.8},
      {angle:2.64,y:.31,height:.25,width:.18,depth:.017,tilt:-1.8},
      {angle:-2.49,y:.23,height:.22,width:.19,depth:.018,tilt:2.2}
    ], 56);

    // A belted jacket opens over the hips. Offset its front facing and press a
    // pair of directional folds into the hem to carry the weight of the pockets.
    const skirtGeo = garmentPanel([
      {y:.887,rx:.287,rz:.207},{y:.893,rx:.291,rz:.210},{y:.920,rx:.288,rz:.208},
      {y:1.016,rx:.272,rz:.197},{y:1.098,rx:.242,rz:.174},{y:1.13,rx:.239,rz:.172}
    ], [
      {angle:.67,y:.91,height:.16,width:.24,depth:.020,tilt:-1.8},
      {angle:-.84,y:.903,height:.14,width:.21,depth:.019,tilt:1.7},
      {angle:-2.35,y:.944,height:.20,width:.23,depth:.015,tilt:1.3},
      {angle:2.84,y:.92,height:.16,width:.20,depth:.018}
    ]);
    const coatSkirt = new THREE.Mesh(skirtGeo, shadedCloth(coatMat));
    coatSkirt.castShadow = coatSkirt.receiveShadow = true;
    const hem = new THREE.Group();
    hem.add(coatSkirt,
      fabricPatch(skirtGeo,[[-.04,.895],[.025,.895],[.032,1.119],[-.018,1.119]],coatMat,.006),
      topstitch(skirtGeo,[[-.227,.905],[-.14,.905],[.015,.903],[.151,.905],[.23,.906]],topThread,.002));

    // The jacket is belted above the hips. Let its lower edge follow each
    // thigh independently, including the placket and hem stitching.
    for (const part of hem.children as THREE.Mesh[]) {
      const geometry = part.geometry;
      const positions = geometry.getAttribute("position");
      geometry.morphTargetsRelative = true;
      geometry.morphAttributes.position = [-1,1].map(side => {
        const offsets = new Float32Array(positions.count * 3);
        for (let i = 0; i < positions.count; i++) {
          const x = positions.getX(i), y = positions.getY(i);
          const weight = THREE.MathUtils.smoothstep(side * x,-.065,.065);
          offsets[3*i+2] = -1.12 * Math.max(0,1.087-y) * weight;
        }
        return new THREE.BufferAttribute(offsets,3);
      });
      part.updateMorphTargets();
      this.hemWeights.push(part.morphTargetInfluences!);
    }
    this.pelvisGroup.add(hem);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.254, 0.072, 28), leatherMat);
    belt.scale.set(1.03, 1.0, 0.75);
    belt.position.set(0, 1.10, 0);
    this.pelvisGroup.add(belt);

    const beltFrame = new THREE.Group();
    beltFrame.position.set(.004,1.10,.197);
    for (const x of [-.033,.033]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(.007,.046,.008), brassMat);
      edge.position.x=x; beltFrame.add(edge);
    }
    for (const y of [-.020,.020]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(.065,.007,.008), brassMat);
      edge.position.y=y; beltFrame.add(edge);
    }
    const beltTongue = new THREE.Mesh(new THREE.BoxGeometry(.039,.006,.009), brassMat);
    beltTongue.position.set(.011,-.002,.003);
    beltFrame.add(beltTongue);
    this.pelvisGroup.add(beltFrame);

    // 2. Multi-Joint Articulated Legs & Field Boots (Left & Right)
    const tailoredLimb = (profile: number[][], depth: number, fold: number) => {
      const geo = new THREE.LatheGeometry(profile.map(([y, radius]) => new THREE.Vector2(radius, y)), 28);
      const attr = geo.getAttribute("position");
      for (let i = 0; i < attr.count; i++) {
        const x = attr.getX(i), y = attr.getY(i), z = attr.getZ(i);
        const angle = Math.atan2(x, z);
        const ridge = fold * (Math.cos(angle * 5 + 12 * y) + .35 * Math.sin(3 * angle - y * 8));
        attr.setXYZ(i, x * (1 + ridge), y, z * (1 + ridge) * depth);
      }
      geo.computeVertexNormals();
      return geo;
    };
    const thighRings: GarmentRing[] = [
      {y:-.527,rx:.09,rz:.108},{y:-.49,rx:.095,rz:.113},{y:-.41,rx:.104,rz:.122},
      {y:-.25,rx:.111,rz:.122},{y:-.18,rx:.107,rz:.121},{y:-.09,rx:.088,rz:.111},{y:0,rx:.073,rz:.099}
    ];
    const thighGeo = garmentPanel(thighRings, [
      {angle:.14,y:-.372,height:.19,width:.19,depth:.013,tilt:.8},
      {angle:-1.1,y:-.436,height:.074,width:.37,depth:.017,tilt:8.7},
      {angle:1.41,y:-.466,height:.080,width:.33,depth:.015,tilt:-9.2},
      {angle:2.9,y:-.173,height:.24,width:.22,depth:.009,tilt:-.7}
    ],32);
    const hipJointGeo = new THREE.SphereGeometry(0.096, 14, 12);
    const kneeCapGeo = new THREE.SphereGeometry(0.078, 14, 12);

    const shankGeo = tailoredLimb([
      [-.46,.072],[-.40,.075],[-.35,.071],[-.31,.074],[-.28,.081],[-.21,.098],
      [-.14,.102],[-.07,.095],[0,.093]
    ], 1.15, .025);

    const gaiterCuffGeo = new THREE.CylinderGeometry(0.098, 0.093, 0.062, 18);
    const gaiterWrapGeo = new THREE.TorusGeometry(0.085, 0.008, 8, 18);
    gaiterWrapGeo.rotateX(Math.PI / 2);

    const buildArtisanFoot = (footGroup: THREE.Group) => {
      // Ankle boot collar
      const ankleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.080, 0.08, 16), bootMat);
      ankleShaft.position.set(0, -0.02, 0);
      ankleShaft.castShadow = true;
      footGroup.add(ankleShaft);

      // Sculpted leather vamp & instep
      const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.11, 8, 16), bootMat);
      vamp.rotation.x = Math.PI / 2;
      vamp.scale.set(1.06, 1.0, 0.78);
      vamp.position.set(0, -0.045, 0.055);
      vamp.castShadow = true;
      footGroup.add(vamp);

      // Domed explorer boot toe cap
      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 12), leatherMat);
      toeCap.scale.set(1.06, 0.72, 1.15);
      toeCap.position.set(0, -0.048, 0.13);
      toeCap.castShadow = true;
      footGroup.add(toeCap);

      // Lugged sole & stacked heel
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.022, 0.25), coatDarkMat);
      sole.position.set(0, -0.072, 0.055);
      footGroup.add(sole);

      const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.070, 0.032, 14), bootMat);
      heel.position.set(0, -0.068, -0.025);
      footGroup.add(heel);
    };

    // Left Leg
    this.leftThighGroup.position.set(-0.146, 1.075, 0);
    this.pelvisGroup.add(this.leftThighGroup);

    const leftHipSph = new THREE.Mesh(hipJointGeo, trousersMat);
    this.leftThighGroup.add(leftHipSph);

    const leftThighMesh = new THREE.Mesh(thighGeo, shadedCloth(trousersMat));
    leftThighMesh.castShadow = true;
    this.leftThighGroup.add(leftThighMesh);

    this.leftKneeGroup.position.set(0, -0.52, 0);
    this.leftThighGroup.add(this.leftKneeGroup);
    this.leftKneeGroup.add(this.leftShankGroup);

    const leftKneeSph = new THREE.Mesh(kneeCapGeo, trousersMat);
    this.leftShankGroup.add(leftKneeSph);

    const leftShankMesh = new THREE.Mesh(shankGeo, bootMat);
    leftShankMesh.castShadow = true;
    this.leftShankGroup.add(leftShankMesh);

    const leftCuffMesh = new THREE.Mesh(gaiterCuffGeo, leatherMat);
    leftCuffMesh.position.set(0, -0.05, 0);
    this.leftShankGroup.add(leftCuffMesh);

    for (const wy of [-0.17, -0.25, -0.33]) {
      const wrap = new THREE.Mesh(gaiterWrapGeo, leatherMat);
      wrap.position.set(0, wy, 0);
      wrap.scale.set(wy > -.2 ? 1.15 : wy > -.3 ? 1.05 : .87, 1, wy > -.2 ? 1.31 : wy > -.3 ? 1.18 : 1.02);
      this.leftShankGroup.add(wrap);
    }

    this.leftAnkleGroup.position.set(0, -0.455, 0);
    this.leftShankGroup.add(this.leftAnkleGroup);
    this.leftAnkleGroup.add(this.leftFootGroup);
    buildArtisanFoot(this.leftFootGroup);

    // Right Leg
    this.rightThighGroup.position.set(0.146, 1.075, 0);
    this.pelvisGroup.add(this.rightThighGroup);

    const rightHipSph = new THREE.Mesh(hipJointGeo, trousersMat);
    this.rightThighGroup.add(rightHipSph);

    const rightThighMesh = new THREE.Mesh(thighGeo, shadedCloth(trousersMat));
    rightThighMesh.castShadow = true;
    this.rightThighGroup.add(rightThighMesh);

    this.rightKneeGroup.position.set(0, -0.52, 0);
    this.rightThighGroup.add(this.rightKneeGroup);
    this.rightKneeGroup.add(this.rightShankGroup);

    const rightKneeSph = new THREE.Mesh(kneeCapGeo, trousersMat);
    this.rightShankGroup.add(rightKneeSph);

    const rightShankMesh = new THREE.Mesh(shankGeo, bootMat);
    rightShankMesh.castShadow = true;
    this.rightShankGroup.add(rightShankMesh);

    const rightCuffMesh = new THREE.Mesh(gaiterCuffGeo, leatherMat);
    rightCuffMesh.position.set(0, -0.05, 0);
    this.rightShankGroup.add(rightCuffMesh);

    for (const wy of [-0.17, -0.25, -0.33]) {
      const wrap = new THREE.Mesh(gaiterWrapGeo, leatherMat);
      wrap.position.set(0, wy, 0);
      wrap.scale.set(wy > -.2 ? 1.15 : wy > -.3 ? 1.05 : .87, 1, wy > -.2 ? 1.31 : wy > -.3 ? 1.18 : 1.02);
      this.rightShankGroup.add(wrap);
    }

    this.rightAnkleGroup.position.set(0, -0.455, 0);
    this.rightShankGroup.add(this.rightAnkleGroup);
    this.rightAnkleGroup.add(this.rightFootGroup);
    buildArtisanFoot(this.rightFootGroup);

    // 3. Sculpted Torso Spine & Continuous Multi-Ring Lofted Safari Coat Thorax
    this.torsoSpineGroup.position.set(0, 1.10, 0);
    this.pelvisGroup.add(this.torsoSpineGroup);
    this.torsoSpineGroup.add(this.thoraxGroup);
    this.thoraxGroup.scale.y = 0.82;

    const thoraxMesh = new THREE.Mesh(thoraxGeo, shadedCloth(coatMat));
    thoraxMesh.castShadow = true;
    thoraxMesh.receiveShadow = true;
    this.thoraxGroup.add(thoraxMesh);

    dressFieldCoat(this.thoraxGroup, thoraxGeo, coatMat, coatDarkMat, brassMat, topThread, shirtMat);

    // The flat leather strap crosses the front and continues over the back.
    // Its ends meet the satchel's loops, and the buckle sits on the ribbon.
    const strapLine = [[-.125,.691],[-.09,.57],[-.018,.456],[.079,.318],[.16,.197],[.226,.072]] as const;
    for (const side of [1,-1] as const) {
      const edge = strapLine.map(([x,y]) => [x-.022,y] as const);
      const other = strapLine.map(([x,y]) => [x+.022,y] as const);
      this.thoraxGroup.add(fabricPatch(thoraxGeo,[...edge,...other.reverse()],leatherMat,.019,side));
      this.thoraxGroup.add(topstitch(thoraxGeo,strapLine.map(([x,y]) => [x+.017,y] as const),coatDarkMat,.0208,side));
    }
    const shoulderStrap = foldedRibbon([
      [-.125,.689,surfaceZ(thoraxGeo,-.125,.689)+.019,.022,.0],[-.137,.739,.093,.022,.20],
      [-.139,.761,.043,.022,.17],[-.139,.770,0,.022,.10],[-.14,.755,-.056,.022,-.22],
      [-.134,.729,-.10,.022,-.21],[-.125,.689,surfaceZ(thoraxGeo,-.125,.689,-1)-.019,.022,.0]
    ]);
    this.thoraxGroup.add(new THREE.Mesh(shoulderStrap,leatherMat));
    const buckle = new THREE.Group();
    buckle.position.set(-.020,.465,surfaceZ(thoraxGeo,-.020,.465)+.031);
    buckle.rotation.z=.54;
    for (const x of [-.025,.025]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(.006,.050,.008),brassMat);
      bar.position.x=x; buckle.add(bar);
    }
    for (const y of [-.022,.022,0]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(.054,.006,.008),brassMat);
      bar.position.y=y; buckle.add(bar);
    }
    this.thoraxGroup.add(buckle);

    // Beveled Saddle-Leather Field Satchel Bag + Rolled Map Scroll Tube
    this.satchelGroup.position.set(0.30, 0.02, 0.04);
    const satchelShape = new THREE.Shape();
    satchelShape.moveTo(-0.055, -0.12);
    satchelShape.lineTo(0.055, -0.12);
    satchelShape.quadraticCurveTo(0.072, -0.12, 0.072, -0.09);
    satchelShape.lineTo(0.066, 0.11);
    satchelShape.quadraticCurveTo(0.066, 0.135, 0.04, 0.135);
    satchelShape.lineTo(-0.04, 0.135);
    satchelShape.quadraticCurveTo(-0.066, 0.135, -0.066, 0.11);
    satchelShape.lineTo(-0.072, -0.09);
    satchelShape.quadraticCurveTo(-0.072, -0.12, -0.055, -0.12);
    const satchelGeo = new THREE.ExtrudeGeometry(satchelShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2
    });
    satchelGeo.translate(0, 0, -0.11);
    satchelGeo.rotateY(Math.PI / 2);
    const satchelBagMesh = new THREE.Mesh(satchelGeo, leatherMat);
    satchelBagMesh.castShadow = true;
    this.satchelGroup.add(satchelBagMesh);

    const flapOutline = new THREE.Shape();
    flapOutline.moveTo(-.117,.111);
    flapOutline.lineTo(.117,.111);
    flapOutline.quadraticCurveTo(.127,.005,.093,-.035);
    flapOutline.quadraticCurveTo(0,-.070,-.093,-.035);
    flapOutline.quadraticCurveTo(-.127,.005,-.117,.111);
    const flapGeo = new THREE.ExtrudeGeometry(flapOutline,{depth:.01,bevelThickness:.005,bevelSize:.004,bevelSegments:2});
    const satchelFlap = new THREE.Mesh(flapGeo, leatherMat);
    satchelFlap.position.set(0, .017, .086);
    this.satchelGroup.add(satchelFlap);

    for (const x of [-0.070, 0.070]) {
      const sStrap = new THREE.Mesh(new THREE.BoxGeometry(.018, .074, .008), coatDarkMat);
      sStrap.position.set(x, -.052, .102);
      this.satchelGroup.add(sStrap);

      const sBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.042, 0.030), brassMat);
      sBuckle.scale.set(.88,.55,.29);
      sBuckle.position.set(x, -.044, .109);
      this.satchelGroup.add(sBuckle);
    }

    const mapScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 12), shirtMat);
    mapScroll.rotation.x = Math.PI / 2;
    mapScroll.position.set(0.02, 0.16, 0);
    this.satchelGroup.add(mapScroll);
    this.thoraxGroup.add(this.satchelGroup);

    // Vintage Traveler Canteen with secondary inertia node
    this.canteenGroup.position.set(-0.29, 0.02, 0.03);
    const canteenBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.10, 18), canteenMat);
    canteenBody.rotation.z = Math.PI / 2;
    canteenBody.castShadow = true;
    this.canteenGroup.add(canteenBody);

    const canteenNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.06, 12), brassMat);
    canteenNeck.position.y = 0.095;
    this.canteenGroup.add(canteenNeck);

    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.045, 10), corkMat);
    cork.position.y = 0.135;
    this.canteenGroup.add(cork);

    const canteenStrap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.014, 8, 20), leatherMat);
    canteenStrap.rotation.y = Math.PI / 2;
    this.canteenGroup.add(canteenStrap);
    this.thoraxGroup.add(this.canteenGroup);

    // Tailored Neckerchief Collar & Subtle Fluttering Tails
    const scarfGroup = new THREE.Group();
    scarfGroup.position.set(0, 0.77, 0.01);

    const wrap = garmentPanel([
      {y:-.044,rx:.117,rz:.118},{y:-.036,rx:.146,rz:.14},{y:-.016,rx:.155,rz:.146},
      {y:-.004,rx:.146,rz:.139},{y:.009,rx:.152,rz:.141},{y:.035,rx:.132,rz:.12},
      {y:.045,rx:.113,rz:.112}
    ],[{angle:-.70,y:-.001,height:.056,width:.38,depth:.009,tilt:8.7}],40);
    const cloth = wrap.getAttribute("position");
    for (let i = 0; i < cloth.count; i++) {
      const x = cloth.getX(i), y = cloth.getY(i), z = cloth.getZ(i);
      const front = Math.max(0,z/.147);
      const opening = THREE.MathUtils.clamp((.045-y)/.09,0,1);
      const drapedY = y + x*.13 - front**3*(.031+.086*opening);
      cloth.setY(i,drapedY);
      if (z > .025 && drapedY + .77 < .78) {
        const clearance = surfaceZ(thoraxGeo,x,drapedY+.77) - .01 + .008;
        cloth.setZ(i,THREE.MathUtils.lerp(z,Math.max(z,clearance),THREE.MathUtils.smoothstep(z,.025,.072)));
      }
    }
    wrap.computeVertexNormals();
    scarfGroup.add(new THREE.Mesh(wrap,shadedCloth(scarfMat)));
    const scarfKnot = new THREE.Mesh(foldedRibbon([
      [-.022,.025,-.119,.018,.6],[-.014,.007,-.147,.028,.41],
      [.007,-.016,-.153,.027,-.63],[.021,-.036,-.141,.015,-.47]
    ]),scarfMat);
    scarfGroup.add(scarfKnot);
    this.scarfTailGroup.position.set(0,-.016,-.138);
    const tails = [
      [[.01,.012,.002,.014,.3],[.023,-.032,-.027,.025,-.53],[.032,-.11,-.052,.034,.21],
       [.051,-.19,-.062,.030,.56],[.058,-.202,-.047,.013,.78]],
      [[-.015,.014,0,.013,-.46],[-.032,-.041,-.026,.027,.31],[-.052,-.105,-.043,.030,-.36],
       [-.061,-.16,-.046,.022,-.62],[-.074,-.166,-.052,.012,-.54]]
    ] as const;
    for (const rows of tails) this.scarfTailGroup.add(new THREE.Mesh(foldedRibbon(rows), scarfMat));

    scarfGroup.add(this.scarfTailGroup);
    this.thoraxGroup.add(scarfGroup);

    // Head and headwear use metre dimensions; counter the garment rig's local scaling.
    this.headGroup.position.set(0, 0.97, 0.012);
    this.headGroup.scale.set(1 / 0.74, 1 / (0.86 * 0.82), 1 / 0.82);
    this.headGroup.add(createHumanPortrait("explorer"));

    // Sculpted Saddle-Brim & Pinched-Crown Explorer Fedora Hat (LatheGeometry + organic brim saddle curve!)
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.063, -0.006);
    hatGroup.scale.set(0.40, 0.49, 0.42);
    hatGroup.rotation.x = -0.07;

    const hatProfile = [
      new THREE.Vector2(0.415, 0.005),
      new THREE.Vector2(0.395, 0.022),
      new THREE.Vector2(0.335, 0.014),
      new THREE.Vector2(0.258, 0.020),
      new THREE.Vector2(0.242, 0.105),
      new THREE.Vector2(0.215, 0.195),
      new THREE.Vector2(0.165, 0.225),
      new THREE.Vector2(0.075, 0.205),
      new THREE.Vector2(0.001, 0.195)
    ];
    const fedoraGeo = new THREE.LatheGeometry(hatProfile, 36);
    const fedoraPos = fedoraGeo.attributes.position;
    for (let i = 0; i < fedoraPos.count; i++) {
      let vx = fedoraPos.getX(i);
      let vy = fedoraPos.getY(i);
      let vz = fedoraPos.getZ(i);
      const r = Math.hypot(vx, vz);
      // Elongate front-to-back & sculpt classic safari saddle-brim (curled up on sides, dipped front/back)
      vx *= 0.92;
      vz *= 1.07;
      if (r > 0.27) {
        const brimT = (r - 0.27) / 0.15;
        const sideTurnUp = (vx * vx) / Math.max(0.01, r * r);
        const frontDip = (vz * vz) / Math.max(0.01, r * r);
        vy += brimT * (0.042 * sideTurnUp - 0.026 * frontDip);
      } else if (vy > 0.11 && vz > 0.02) {
        // Front teardrop pinch dents on crown
        const pinch = Math.max(0, 1 - Math.abs(vy - 0.165) / 0.065) * Math.min(1, vz / 0.18);
        vx *= 1 - 0.18 * pinch;
      }
      fedoraPos.setXYZ(i, vx, vy, vz);
    }
    fedoraGeo.computeVertexNormals();

    const fedoraMesh = new THREE.Mesh(fedoraGeo, hatMat);
    fedoraMesh.castShadow = true;
    fedoraMesh.receiveShadow = true;
    hatGroup.add(fedoraMesh);

    // Grosgrain leather hatband & brass buckle
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.250, 0.260, 0.044, 32), leatherMat);
    hatBand.scale.set(0.93, 1.0, 1.08);
    hatBand.position.y = 0.042;
    hatGroup.add(hatBand);

    const hatBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.048, 0.020), brassMat);
    hatBuckle.position.set(0, 0.042, 0.278);
    hatGroup.add(hatBuckle);

    // Kingfisher-teal explorer feather tucked into hatband
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.17, 8), scarfMat);
    feather.scale.set(0.35, 1.0, 1.0);
    feather.position.set(-0.24, 0.11, -0.02);
    feather.rotation.x = -0.48;
    feather.rotation.z = 0.20;
    hatGroup.add(feather);

    this.headGroup.add(hatGroup);
    this.thoraxGroup.add(this.headGroup);

    // 5. Sleek Tapered Articulated Sleeves, Rolled Cuffs & Sculpted Hands
    const shoulderCapGeo = new THREE.SphereGeometry(0.081, 18, 14);
    shoulderCapGeo.scale(1,.65,1.04);
    shoulderCapGeo.translate(0,-.013,0);
    const upperArmGeo = cuffedSleeve(.29,.085,.071,3.8);
    const elbowJointGeo = new THREE.SphereGeometry(0.067, 14, 12);
    const forearmGeo = cuffedSleeve(.244,.070,.054,-4.5);

    const buildArtisanHand = (forearmGroup: THREE.Group, side: -1 | 1) => {
      const cuff = fabricPatch(forearmGeo, [[-.031,-.236],[.032,-.236],[.037,-.211],[-.033,-.209]],coatDarkMat,.0025);
      forearmGroup.add(cuff,topstitch(forearmGeo,[[-.030,-.229],[.029,-.229]],topThread,.004));
      const cuffButton = new THREE.Mesh(new THREE.SphereGeometry(.007,8,6),brassMat);
      cuffButton.scale.z=.42;
      cuffButton.position.set(side*.020,-.222,surfaceZ(forearmGeo,side*.020,-.222)+.006);
      forearmGroup.add(cuffButton);

      const hand = createHumanHand(skinMat, side, "relaxed");
      // The sleeve rig lengthens the whole arm. Bring the wrist and digits
      // back to adult proportions, with the thumb towards the trouser seam.
      hand.scale.set(1.19, .83, 1.08);
      hand.position.set(side * .002, -.239, .002);
      hand.rotation.set(-.065, -side * 1.30, -side * .035);
      forearmGroup.add(hand);
    };

    // Left Arm (tucked seamlessly into sloping jacket shoulder at x = -0.262, y = 0.615)
    this.leftShoulderGroup.position.set(-0.262, 0.615, 0);
    this.leftShoulderGroup.scale.y = 1.46;
    this.leftShoulderGroup.add(this.leftUpperArmGroup);

    const leftShoulderCap = new THREE.Mesh(shoulderCapGeo, coatMat);
    this.leftUpperArmGroup.add(leftShoulderCap);

    const leftUpperArmMesh = new THREE.Mesh(upperArmGeo, shadedCloth(coatMat));
    leftUpperArmMesh.castShadow = true;
    this.leftUpperArmGroup.add(leftUpperArmMesh);

    this.leftElbowGroup.position.set(0, -0.29, 0);
    this.leftUpperArmGroup.add(this.leftElbowGroup);
    this.leftElbowGroup.add(this.leftForearmGroup);

    const leftElbowSph = new THREE.Mesh(elbowJointGeo, coatMat);
    this.leftForearmGroup.add(leftElbowSph);

    const leftForearmMesh = new THREE.Mesh(forearmGeo, shadedCloth(coatMat));
    leftForearmMesh.castShadow = true;
    this.leftForearmGroup.add(leftForearmMesh);

    buildArtisanHand(this.leftForearmGroup, -1);

    this.leftUpperArmGroup.rotation.z = -0.07;
    this.leftForearmGroup.rotation.x = 0.18;
    this.thoraxGroup.add(this.leftShoulderGroup);

    // Right Arm (tucked seamlessly into sloping jacket shoulder at x = +0.262, y = 0.615)
    this.rightShoulderGroup.position.set(0.262, 0.615, 0);
    this.rightShoulderGroup.scale.y = 1.46;
    this.rightShoulderGroup.add(this.rightUpperArmGroup);

    const rightShoulderCap = new THREE.Mesh(shoulderCapGeo, coatMat);
    this.rightUpperArmGroup.add(rightShoulderCap);

    const rightUpperArmMesh = new THREE.Mesh(upperArmGeo, shadedCloth(coatMat));
    rightUpperArmMesh.castShadow = true;
    this.rightUpperArmGroup.add(rightUpperArmMesh);

    this.rightElbowGroup.position.set(0, -0.29, 0);
    this.rightUpperArmGroup.add(this.rightElbowGroup);
    this.rightElbowGroup.add(this.rightForearmGroup);

    const rightElbowSph = new THREE.Mesh(elbowJointGeo, coatMat);
    this.rightForearmGroup.add(rightElbowSph);

    const rightForearmMesh = new THREE.Mesh(forearmGeo, shadedCloth(coatMat));
    rightForearmMesh.castShadow = true;
    this.rightForearmGroup.add(rightForearmMesh);

    buildArtisanHand(this.rightForearmGroup, 1);

    this.rightUpperArmGroup.rotation.z = 0.07;
    this.rightForearmGroup.rotation.x = 0.18;
    this.thoraxGroup.add(this.rightShoulderGroup);

    batchRigidParts(this.pelvisGroup, hem, this.leftThighGroup, this.rightThighGroup,
      this.leftShankGroup, this.rightShankGroup, this.leftFootGroup, this.rightFootGroup,
      this.thoraxGroup, this.headGroup, this.leftUpperArmGroup, this.rightUpperArmGroup,
      this.leftForearmGroup, this.rightForearmGroup, this.satchelGroup, this.canteenGroup,
      this.scarfTailGroup);

    // Ground Shadow Decal
    this.shadowDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.91, 0.69),
      new THREE.MeshBasicMaterial({ map: getSoftParticleTexture(), color: 0x30291e, transparent: true, opacity: 0.36, depthWrite: false })
    );
    this.shadowDecal.rotation.x = -Math.PI / 2;
    this.shadowDecal.position.y = 0.02;
    this.root.add(this.shadowDecal);
  }

  private buildFeedbackPools() {
    // 1. Stone Dust Particles Pool (24 particles in a single THREE.Points)
    for (let i = 0; i < World3DPlayer.DUST_POOL_SIZE; i++) {
      this.dustPositions[i * 3 + 0] = 0;
      this.dustPositions[i * 3 + 1] = -999.0;
      this.dustPositions[i * 3 + 2] = 0;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(this.dustPositions, 3));

    const dustMat = new THREE.PointsMaterial({
      color: 0x9e9484,
      map: getSoftParticleTexture(),
      alphaTest: 0.04,
      size: 0.095,
      transparent: true,
      opacity: 0.65,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.root.add(this.dustPoints);

    // Toe and heel of a wet leather shoe, in metres. Keep the impression on its original tread.
    const toe = new THREE.Shape();
    toe.moveTo(-0.044, -0.018);
    toe.bezierCurveTo(-0.063, 0.035, -0.060, 0.135, -0.018, 0.144);
    toe.bezierCurveTo(0.058, 0.160, 0.068, 0.050, 0.034, -0.023);
    toe.closePath();
    const heel = new THREE.Shape();
    heel.moveTo(-0.039, -0.05);
    heel.lineTo(0.033, -0.053);
    heel.bezierCurveTo(0.056, -0.14, -0.054, -0.143, -0.039, -0.05);
    const sole = new THREE.ShapeGeometry([toe, heel], 6);
    sole.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const material = new THREE.MeshBasicMaterial({ color: 0x394843, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      const mesh = new THREE.Mesh(sole, material);
      mesh.visible = false;
      this.root.add(mesh);
      this.soleMarks.push({ mesh, world: new THREE.Vector3(), life: 0, strength: 0 });
    }

    // 2. Concentric Water Ripple Pool (6 THREE.RingGeometry meshes)
    this.root.add(this.rippleGroup);
    const ringGeo = new THREE.RingGeometry(0.08, 0.16, 24);
    for (let i = 0; i < World3DPlayer.RIPPLE_POOL_SIZE; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x6ee5d6,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.03;
      mesh.visible = false;
      this.rippleGroup.add(mesh);
      this.ripplePool.push(mesh);
    }
  }

  private buildDestinationMarker() {
    const markerGeo = new THREE.RingGeometry(0.45, 0.6, 24);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0x3de0c8,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide
    });
    this.destinationMarker = new THREE.Mesh(markerGeo, markerMat);
    this.destinationMarker.rotation.x = -Math.PI / 2;
    this.destinationMarker.position.y = 0.05;
    this.destinationMarker.visible = false;
    this.root.add(this.destinationMarker);
  }

  private standingHeight(x: number, z: number) {
    let height = groundHeight(x, z);
    for (const floor of this.raisedFloors) {
      if (x >= floor.min.x && x <= floor.max.x && z >= floor.min.z && z <= floor.max.z) {
        height = Math.max(height, floor.max.y);
      }
    }
    return height;
  }

  public setDestination(point: THREE.Vector3) {
    const { west, east, north, south, northLip, southLip, bridgeHalfWidth } = walkLimits;
    let x = THREE.MathUtils.clamp(point.x, west, east);
    let z = THREE.MathUtils.clamp(point.z, north, south);
    if (Math.abs(x - bridge.x) > bridgeHalfWidth && z > northLip && z < southLip) {
      if (z < riverCenterZ && inStepColumn(x)) {
        const limit = waterSteps.width / 2 - waterSteps.footMargin;
        x = THREE.MathUtils.clamp(x, waterSteps.x - limit, waterSteps.x + limit);
        z = Math.min(z, stepsWalkEnd);
      } else {
        z = z < riverCenterZ ? northLip : southLip;
      }
    }
    this.internalTarget.set(x, this.standingHeight(x, z), z);
    const fromStairs = this.position.z > northLip && this.position.z <= stepsWalkEnd && inStepColumn(this.position.x);
    const toStairs = z > northLip && z <= stepsWalkEnd && inStepColumn(x);
    const bank = (depth: number) => depth <= northLip ? -1 : depth >= southLip ? 1 : 0;
    const from = fromStairs ? -1 : bank(this.position.z);
    const to = toStairs ? -1 : bank(z);
    this.bridgeStops.length = 0;
    this.nextStop = 0;
    const insideDeck = (px: number, pz: number) =>
      Math.abs(px - bridge.x) <= bridgeHalfWidth && Math.abs(pz - riverCenterZ) < bridge.length / 2;
    const onDeck = insideDeck(this.position.x, this.position.z);
    const targetOnDeck = insideDeck(x, z);
    const landing = (side: number) => new THREE.Vector3(bridge.x, 1, riverCenterZ + side * (bridge.length / 2 + 0.35));
    const addLanding = (side: number) => {
      const entry = landing(side);
      // Approach the entry from outside its end. A diagonal from beside a
      // parapet can otherwise meet the side of the ramp before reaching it.
      if (!onDeck && !this.bridgeStops.length) this.bridgeStops.push(new THREE.Vector3(this.position.x, 1, entry.z));
      this.bridgeStops.push(entry);
    };
    if (!(onDeck && targetOnDeck)) {
      if (!onDeck && (targetOnDeck || from !== to)) addLanding(from);
      if (!targetOnDeck && (onDeck || from !== to)) {
        addLanding(to);
        this.bridgeStops.push(new THREE.Vector3(x, 1, riverCenterZ + to * (bridge.length / 2 + 0.35)));
      }
      if (!onDeck && !targetOnDeck && from === to && (this.position.x - bridge.x) * (x - bridge.x) < 0) {
        const zClear = riverCenterZ + from * (bridge.length / 2 + 0.35);
        if ((this.position.z - zClear) * from < 0 || (z - zClear) * from < 0) {
          this.bridgeStops.push(new THREE.Vector3(this.position.x, 1, zClear), new THREE.Vector3(x, 1, zClear));
        }
      }
    }
    if (fromStairs && !toStairs) this.bridgeStops.unshift(new THREE.Vector3(this.position.x, 1, northLip - 0.40));
    if (toStairs && !fromStairs) this.bridgeStops.push(new THREE.Vector3(x, 1, northLip - 0.40));
    this.targetPosition = this.internalTarget;
    this.destinationMarker.position.set(x - this.root.position.x, 0.05, z - this.root.position.z);
    this.destinationMarker.visible = true;
  }

  public clearDestination() {
    this.targetPosition = null;
    this.destinationMarker.visible = false;
  }

  private onFootstep(isLeft: boolean) {
    const footX = isLeft ? -0.20 : 0.20;
    const footZ = 0.08;
    const sinF = Math.sin(this.currentFacingAngle);
    const cosF = Math.cos(this.currentFacingAngle);

    // World foot contact position
    const worldX = this.position.x + (footX * cosF + footZ * sinF);
    const worldZ = this.position.z + (-footX * sinF + footZ * cosF);
    const worldY = this.position.y;

    // Local coordinates relative to this.root
    const localX = worldX - this.root.position.x;
    const localZ = worldZ - this.root.position.z;

    const step = treadIndex(worldX, worldZ);
    const wetStep = step >= 0 && treadHeight(step) <= quay.waterY + 0.03;
    const isWater = wetStep || (step < 0 && worldY <= quay.waterY + 0.03 &&
      worldZ >= quay.northWater && worldZ <= quay.southWater &&
      Math.abs(worldX - quay.centerX) <= quay.width / 2);

    if (isWater) {
      this.wetStepsLeft = 4;
      this.spawnWaterRipple(localX, localZ);
    } else if (this.wetStepsLeft > 0) {
      const mark = this.soleMarks[this.nextSole];
      this.nextSole = (this.nextSole + 1) % this.soleMarks.length;
      mark.world.set(worldX, this.standingHeight(worldX, worldZ) + 0.014, worldZ);
      mark.mesh.scale.x = isLeft ? -1 : 1;
      mark.mesh.rotation.y = this.currentFacingAngle;
      mark.mesh.visible = true;
      mark.life = 4;
      mark.strength = 0.10 + this.wetStepsLeft * 0.075;
      this.wetStepsLeft--;
    } else {
      this.spawnDustPuff(localX, localZ);
    }
    playFootstep(isWater);
  }

  private spawnDustPuff(localX: number, localZ: number) {
    for (let k = 0; k < 3; k++) {
      const idx = (this.nextDustIndex + k) % World3DPlayer.DUST_POOL_SIZE;
      this.dustActive[idx] = 1;
      this.dustLife[idx] = 0.32 + k * 0.04;
      this.dustMaxLife[idx] = this.dustLife[idx];

      const angle = this.nextPrng() * Math.PI * 2;
      const speed = 0.25 + this.nextPrng() * 0.35;
      this.dustVx[idx] = Math.cos(angle) * speed;
      this.dustVy[idx] = 0.45 + this.nextPrng() * 0.35;
      this.dustVz[idx] = Math.sin(angle) * speed;

      this.dustPositions[idx * 3 + 0] = localX + (this.nextPrng() - 0.5) * 0.06;
      this.dustPositions[idx * 3 + 1] = 0.02;
      this.dustPositions[idx * 3 + 2] = localZ + (this.nextPrng() - 0.5) * 0.06;
    }
    this.nextDustIndex = (this.nextDustIndex + 3) % World3DPlayer.DUST_POOL_SIZE;
  }

  private spawnWaterRipple(localX: number, localZ: number) {
    const idx = this.nextRippleIndex;
    this.nextRippleIndex = (this.nextRippleIndex + 1) % World3DPlayer.RIPPLE_POOL_SIZE;
    this.rippleActive[idx] = 1;
    this.rippleLife[idx] = 0.5;

    const mesh = this.ripplePool[idx];
    mesh.position.set(localX, quay.waterY - this.root.position.y + 0.026, localZ);
    mesh.scale.set(1.0, 1.0, 1.0);
    mesh.visible = true;
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.75;
  }

  public update(delta: number, inputDirection: THREE.Vector2) {
    const dt = Math.max(0.001, Math.min(0.1, delta));
    let moveX = 0;
    let moveZ = 0;
    let remaining = Infinity;

    // 1. Input direction or click-to-move pathing
    if (inputDirection.lengthSq() > 0.01) {
      this.clearDestination();
      moveX = inputDirection.x;
      moveZ = inputDirection.y;
    } else if (this.targetPosition) {
      const step = this.bridgeStops[this.nextStop] ?? this.targetPosition;
      SCRATCH_V3_A.subVectors(step, this.position);
      SCRATCH_V3_A.y = 0;
      const dist = SCRATCH_V3_A.length();
      const arrival = treadIndex(step.x, step.z) >= 0 ? 0.065 : 0.25;
      if (dist < arrival) {
        if (this.nextStop < this.bridgeStops.length) this.nextStop++;
        else this.clearDestination();
      } else {
        remaining = dist;
        SCRATCH_V3_A.normalize();
        moveX = SCRATCH_V3_A.x;
        moveZ = SCRATCH_V3_A.z;
      }
    }

    const prevPosX = this.position.x;
    const prevPosZ = this.position.z;
    this.isMoving = Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01;

    // 2. Translational Movement
    const onTreads = treadIndex(this.position.x, this.position.z) >= 0;
    const speed = Math.min(remaining, (onTreads ? 1.32 : this.moveSpeed) * dt);
    if (this.isMoving) {
      this.position.x += moveX * speed;
      this.position.z += moveZ * speed;

      // Diorama perimeter constraints
      this.position.x = THREE.MathUtils.clamp(this.position.x, walkLimits.west, walkLimits.east);
      this.position.z = THREE.MathUtils.clamp(this.position.z, walkLimits.north, walkLimits.south);

      // Keep the walking rig inside the deck rails while crossing the channel.
      const RIVER_Z_MIN = walkLimits.northLip;
      const RIVER_Z_MAX = walkLimits.southLip;
      const BRIDGE_X_MIN = bridge.x - walkLimits.bridgeHalfWidth;
      const BRIDGE_X_MAX = bridge.x + walkLimits.bridgeHalfWidth;
      const insideApproach = Math.abs(this.position.z - riverCenterZ) < bridge.length / 2 - 0.15;
      const startedWithinLength = Math.abs(prevPosZ - riverCenterZ) < bridge.length / 2 - 0.15;
      if (insideApproach && startedWithinLength) {
        // The raised approaches have parapets down to the landings. Enter them
        // from an end so stepping sideways never teleports the rig up a wall.
        if (prevPosX < BRIDGE_X_MIN) this.position.x = Math.min(this.position.x, BRIDGE_X_MIN - 0.001);
        else if (prevPosX > BRIDGE_X_MAX) this.position.x = Math.max(this.position.x, BRIDGE_X_MAX + 0.001);
        else this.position.x = THREE.MathUtils.clamp(this.position.x, BRIDGE_X_MIN, BRIDGE_X_MAX);
      }
      const inRiverZ = this.position.z > RIVER_Z_MIN && this.position.z < RIVER_Z_MAX;
      const onBridgeX = this.position.x >= BRIDGE_X_MIN && this.position.x <= BRIDGE_X_MAX;
      if (inRiverZ && !onBridgeX) {
        const wasOnBridgeX = prevPosX >= BRIDGE_X_MIN && prevPosX <= BRIDGE_X_MAX;
        const wasInRiverZ = prevPosZ > RIVER_Z_MIN && prevPosZ < RIVER_Z_MAX;
        const leavingSteps = prevPosZ > RIVER_Z_MIN && prevPosZ <= stepsWalkEnd && inStepColumn(prevPosX);
        if (leavingSteps || (prevPosZ <= RIVER_Z_MIN && inStepColumn(this.position.x, waterSteps.footMargin))) {
          const half = waterSteps.width / 2 - waterSteps.footMargin;
          this.position.x = THREE.MathUtils.clamp(this.position.x, waterSteps.x - half, waterSteps.x + half);
          this.position.z = Math.min(this.position.z, stepsWalkEnd);
        } else if (wasOnBridgeX && wasInRiverZ) {
          this.position.x = this.position.x < BRIDGE_X_MIN ? BRIDGE_X_MIN : BRIDGE_X_MAX;
        } else if (prevPosZ <= RIVER_Z_MIN) {
          this.position.z = RIVER_Z_MIN;
        } else if (prevPosZ >= RIVER_Z_MAX) {
          this.position.z = RIVER_Z_MAX;
        } else {
          this.position.z = this.position.z < riverCenterZ ? RIVER_Z_MIN : RIVER_Z_MAX;
        }
      }
    }

    // Measure delta movement for feedback pool anchor compensation
    let dx = this.position.x - prevPosX;
    let dz = this.position.z - prevPosZ;
    if (onTreads && Math.abs(dx) + Math.abs(dz) < 0.00001) this.isMoving = false;
    if (Math.abs(dx) > 1.0 || Math.abs(dz) > 1.0) {
      dx = 0;
      dz = 0;
    }

    this.position.y = this.standingHeight(this.position.x, this.position.z);

    // Sync root position with external position
    this.root.position.x = this.position.x;
    this.root.position.y = this.position.y;
    this.root.position.z = this.position.z;

    // 3. Linear Speed & Forward Acceleration Tracking
    const targetSpeed = this.isMoving ? this.moveSpeed : 0.0;
    const speedAlpha = 1.0 - Math.exp(-12.0 * dt);
    const prevSpeed = this.currentSpeed;
    this.currentSpeed += (targetSpeed - this.currentSpeed) * speedAlpha;
    if (Math.abs(this.currentSpeed) < 1e-6) this.currentSpeed = 0.0;
    const linearAccel = (this.currentSpeed - prevSpeed) / dt;

    // Forward pitch lean tracking acceleration
    const targetPitch = Math.max(0, Math.min(0.085, linearAccel * 0.012));
    this.currentAccelPitch += (targetPitch - this.currentAccelPitch) * (1.0 - Math.exp(-10.0 * dt));
    if (Math.abs(this.currentAccelPitch) < 1e-6) this.currentAccelPitch = 0.0;

    // 4. Turning & Centripetal Turn Banking
    let deltaAngle = 0;
    if (this.isMoving) {
      const targetAngle = Math.atan2(moveX, moveZ);
      let angleDiff = targetAngle - this.currentFacingAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      deltaAngle = angleDiff * Math.min(1.0, dt * 12);
      this.currentFacingAngle += deltaAngle;
    }
    const turnOmega = dt > 0.0001 ? Math.max(-15.0, Math.min(15.0, deltaAngle / dt)) : 0;
    const targetBank = Math.max(-0.12, Math.min(0.12, -turnOmega * 0.016));
    this.currentBankAngle += (targetBank - this.currentBankAngle) * (1.0 - Math.exp(-8.0 * dt));
    if (Math.abs(this.currentBankAngle) < 1e-6) this.currentBankAngle = 0.0;

    // 5. Braking Squat Sink & Damped Settle Oscillation
    if (this.wasMoving && !this.isMoving) {
      this.settleTimer = 0.0;
    }
    this.wasMoving = this.isMoving;

    if (this.settleTimer >= 0) {
      this.settleTimer += dt;
      const t = this.settleTimer;
      if (t < 0.45) {
        this.settleY = -0.045 * Math.exp(-7.5 * t) * Math.cos(16.0 * t);
        if (Math.abs(this.settleY) < 1e-6) this.settleY = 0.0;
      } else {
        this.settleY = 0;
        this.settleTimer = -1;
      }
    } else {
      this.settleY = 0;
    }

    // 6. Gait Cycle Phase & Deterministic Heel-Strike Triggering
    const walkIntensity = this.currentSpeed > 1e-5 ? Math.min(1.0, this.currentSpeed / this.moveSpeed) : 0.0;
    this.prevWalkCycle = this.walkCycle;
    this.walkCycle += dt * 14.0 * walkIntensity;
    this.elapsedTime += dt;

    const TWO_PI = Math.PI * 2;
    if (walkIntensity > 0.1) {
      // Left heel strike zero-crossing
      if (Math.floor(this.walkCycle / TWO_PI) > Math.floor(this.prevWalkCycle / TWO_PI)) {
        this.onFootstep(true);
      }
      // Right heel strike zero-crossing (offset by PI)
      if (Math.floor((this.walkCycle + Math.PI) / TWO_PI) > Math.floor((this.prevWalkCycle + Math.PI) / TWO_PI)) {
        this.onFootstep(false);
      }
    }

    // 7. Update Footstep Object Pools (Zero Heap Allocations)
    // (a) Dust particle simulation
    let dustActiveCount = 0;
    for (let i = 0; i < World3DPlayer.DUST_POOL_SIZE; i++) {
      if (this.dustActive[i] === 1) {
        this.dustLife[i] -= dt;
        if (this.dustLife[i] <= 0) {
          this.dustActive[i] = 0;
          this.dustPositions[i * 3 + 1] = -999.0;
        } else {
          dustActiveCount++;
          this.dustPositions[i * 3 + 0] += this.dustVx[i] * dt - dx;
          this.dustPositions[i * 3 + 1] += this.dustVy[i] * dt;
          this.dustPositions[i * 3 + 2] += this.dustVz[i] * dt - dz;
          this.dustVy[i] -= 2.2 * dt;
          if (this.dustPositions[i * 3 + 1] < 0.01) {
            this.dustPositions[i * 3 + 1] = 0.01;
          }
        }
      }
    }
    if (dustActiveCount > 0 || this.dustPoints.geometry.attributes.position.needsUpdate) {
      (this.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    for (const mark of this.soleMarks) {
      if (mark.life <= 0) continue;
      mark.life = Math.max(0, mark.life - dt);
      mark.mesh.visible = mark.life > 0;
      mark.mesh.material.opacity = mark.strength * mark.life / 4;
      mark.mesh.position.copy(mark.world).sub(this.root.position);
    }

    // (b) Water ripple simulation
    for (let i = 0; i < World3DPlayer.RIPPLE_POOL_SIZE; i++) {
      if (this.rippleActive[i] === 1) {
        this.rippleLife[i] -= dt;
        if (this.rippleLife[i] <= 0) {
          this.rippleActive[i] = 0;
          this.ripplePool[i].visible = false;
        } else {
          const mesh = this.ripplePool[i];
          mesh.position.y = quay.waterY - this.root.position.y + 0.026;
          mesh.position.x -= dx;
          mesh.position.z -= dz;
          const u = 1.0 - this.rippleLife[i] / 0.5;
          const s = 1.0 + u * 3.5;
          mesh.scale.set(s, s, s);
          (mesh.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1.0 - u);
        }
      }
    }

    // 8. Multi-Joint Leg Kinematics Calculations
    const phiL = this.walkCycle % TWO_PI;
    const phiR = (this.walkCycle + Math.PI) % TWO_PI;

    // Hip pitch: theta_hip = 0.54 * sin(phi)
    const hipPitchL = 0.54 * Math.sin(phiL) * walkIntensity;
    const hipPitchR = 0.54 * Math.sin(phiR) * walkIntensity;
    this.leftThighGroup.rotation.x = hipPitchL;
    this.rightThighGroup.rotation.x = hipPitchR;

    const hemLeft = Math.tan(hipPitchL), hemRight = Math.tan(hipPitchR);
    for (let i = 0; i < this.hemWeights.length; i++) {
      this.hemWeights[i][0] = hemLeft;
      this.hemWeights[i][1] = hemRight;
    }

    // Knee flexion: swing (50.4 deg) + shock absorption + toe-off
    const sinL = Math.sin(phiL);
    const cosL = Math.cos(phiL);
    const kappaSwingL = 0.88 * Math.pow(Math.max(0, -sinL), 1.35);
    const kappaShockL = 0.22 * Math.max(0, sinL) * Math.max(0, cosL);
    const kappaToeOffL = 0.25 * Math.pow(Math.max(0, -cosL), 2);
    const kappaL = (kappaSwingL + kappaShockL + kappaToeOffL) * walkIntensity;
    this.leftShankGroup.rotation.x = -kappaL;

    const sinR = Math.sin(phiR);
    const cosR = Math.cos(phiR);
    const kappaSwingR = 0.88 * Math.pow(Math.max(0, -sinR), 1.35);
    const kappaShockR = 0.22 * Math.max(0, sinR) * Math.max(0, cosR);
    const kappaToeOffR = 0.25 * Math.pow(Math.max(0, -cosR), 2);
    const kappaR = (kappaSwingR + kappaShockR + kappaToeOffR) * walkIntensity;
    this.rightShankGroup.rotation.x = -kappaR;

    // Ankle pitch: heel-strike dorsiflexion (-14 deg), flat, toe-off plantarflexion (+22 deg)
    const anklePitchL =
      (-0.22 * cosL + 0.16 * Math.sin(2.0 * phiL) + 0.28 * Math.pow(Math.max(0, -cosL), 3)) * walkIntensity;
    const anklePitchR =
      (-0.22 * cosR + 0.16 * Math.sin(2.0 * phiR) + 0.28 * Math.pow(Math.max(0, -cosR), 3)) * walkIntensity;
    this.leftFootGroup.rotation.x = anklePitchL;
    this.rightFootGroup.rotation.x = anklePitchR;

    // 9. Pelvis Dynamics: Lateral Sway, Coronal Roll, Yaw & C2 Harmonic Bounce
    const lateralSway = 0.055 * Math.sin(phiL) * walkIntensity;
    const pelvisRoll = -0.052 * Math.sin(phiL) * walkIntensity;
    const pelvisYaw = 0.08 * Math.cos(phiL) * walkIntensity;
    const verticalBounce = 0.065 * 0.5 * (1.0 - Math.cos(2.0 * phiL)) * walkIntensity;

    this.pelvisGroup.position.x = lateralSway;
    this.pelvisGroup.position.y = verticalBounce;
    this.pelvisGroup.rotation.z = pelvisRoll;
    this.pelvisGroup.rotation.y = pelvisYaw;

    // 10. Torso Counter-Twist & Arm Flexion
    const thoraxYaw = -0.11 * Math.cos(phiL) * walkIntensity;
    const thoraxPitch = 0.025 * Math.sin(2.0 * phiL) * walkIntensity;
    this.thoraxGroup.rotation.y = thoraxYaw;
    this.thoraxGroup.rotation.x = thoraxPitch;

    // Upper arm swing: theta_upperArm = -0.48 * sin(phi)
    const armPitchL = -0.48 * Math.sin(phiL) * walkIntensity;
    const armPitchR = 0.48 * Math.sin(phiL) * walkIntensity;
    this.leftUpperArmGroup.rotation.x = armPitchL;
    this.rightUpperArmGroup.rotation.x = armPitchR;

    // Elbow flexion: 10.3 deg (0.18 rad) relaxing to 34.3 deg (0.60 rad) forward flexion
    const elbowFlexL = 0.18 + 0.42 * Math.max(0, -sinL) * walkIntensity;
    const elbowFlexR = 0.18 + 0.42 * Math.max(0, sinL) * walkIntensity;
    this.leftForearmGroup.rotation.x = elbowFlexL;
    this.rightForearmGroup.rotation.x = elbowFlexR;

    // 11. Secondary Spring-Damper Inertia (Satchel, Canteen, Scarf)
    const satchelPitch = (0.08 * Math.sin(2.0 * phiL - 0.45 * Math.PI) + this.currentAccelPitch * 0.5) * walkIntensity;
    const satchelRoll = 0.06 * Math.sin(phiL - 0.35 * Math.PI) * walkIntensity;
    this.satchelGroup.rotation.x = satchelPitch;
    this.satchelGroup.rotation.z = satchelRoll;

    const canteenRoll = -0.06 * Math.sin(phiL - 0.25 * Math.PI) * walkIntensity;
    const canteenPitch = 0.04 * Math.cos(2.0 * phiL - 0.25 * Math.PI) * walkIntensity;
    this.canteenGroup.rotation.z = canteenRoll;
    this.canteenGroup.rotation.x = canteenPitch;

    const scarfFlutter = Math.sin(this.elapsedTime * 8.0) * 0.06;
    const scarfYawFlutter = Math.sin(this.elapsedTime * 5.5 + 1.2) * 0.08;
    const scarfSpeedLag = walkIntensity > 0 ? -(this.currentSpeed / this.moveSpeed) * 0.45 : 0;
    const scarfRotX = -0.08 + scarfSpeedLag - scarfFlutter;
    this.scarfTailGroup.rotation.x = Math.abs(scarfRotX) < 1e-7 ? 0 : scarfRotX;
    this.scarfTailGroup.rotation.y = Math.abs(scarfYawFlutter) < 1e-7 ? 0 : scarfYawFlutter;

    // 12. Turn Banking, Acceleration Inertia, Settle & Idle Breathing
    this.bodyGroup.rotation.y = this.currentFacingAngle;
    this.bodyGroup.rotation.z = Math.abs(this.currentBankAngle) < 1e-7 ? 0 : this.currentBankAngle;
    this.bodyGroup.rotation.x = Math.abs(this.currentAccelPitch) < 1e-7 ? 0 : this.currentAccelPitch;
    this.bodyGroup.position.y = Math.abs(this.settleY) < 1e-7 ? 0 : this.settleY;

    // Organic idle breathing & curious living gestures when stationary
    const idleWeight = 1.0 - walkIntensity;
    if (idleWeight > 0.01) {
      const chestBreath = Math.sin(this.elapsedTime * 2.2) * 0.012 * idleWeight;
      const headBreath = Math.sin(this.elapsedTime * 2.2 + 0.5) * 0.018 * idleWeight;
      this.thoraxGroup.position.y = Math.abs(chestBreath) < 1e-7 ? 0 : chestBreath;
      this.headGroup.rotation.x = Math.abs(headBreath) < 1e-7 ? 0 : headBreath;

      // Curious idle environment observation scan & subtle weight shift
      const headScan = Math.sin(this.elapsedTime * 0.85) * 0.16 * idleWeight;
      this.headGroup.rotation.y = Math.abs(headScan) < 1e-7 ? 0 : headScan;
      const weightShift = Math.sin(this.elapsedTime * 0.65) * 0.014 * idleWeight;
      this.pelvisGroup.position.x += weightShift;
      this.pelvisGroup.rotation.z += weightShift * 0.8;
    } else {
      this.thoraxGroup.position.y = 0;
      this.headGroup.rotation.x = 0;
      this.headGroup.rotation.y = 0;
    }

    // Dynamic ground shadow scale
    const netVerticalY = this.bodyGroup.position.y + this.pelvisGroup.position.y;
    const shadowScale = Math.max(0.7, Math.min(1.2, 1.0 - netVerticalY * 0.5));
    this.shadowDecal.scale.set(shadowScale, shadowScale, shadowScale);

    // Pulse destination marker if visible
    if (this.destinationMarker.visible && this.targetPosition) {
      this.destinationMarker.position.set(
        this.targetPosition.x - this.root.position.x,
        this.targetPosition.y - this.root.position.y + 0.05,
        this.targetPosition.z - this.root.position.z
      );
      const markerScale = 1.0 + Math.sin(this.walkCycle * 2) * 0.12;
      this.destinationMarker.scale.set(markerScale, markerScale, markerScale);
    }
  }

  public dispose() {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    this.ripplePool.length = 0;
  }
}
