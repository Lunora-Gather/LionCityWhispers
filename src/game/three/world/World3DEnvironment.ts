import { clothMaterial, cuffedSleeve, garmentPanel, shadedCloth } from "./garment";
import { boatmanTrouserLeg, curatorWardrobe, dressBoatman } from "./npcClothing";
import { createBanyanCrown, createCoconutCrown, coconutLeafMaterial } from "./heritageCanopies";
import { RiverReflections } from "./riverReflections";
import { createMooringLine, createTwakow, updateMooringLine } from "./twakow";
import { lighterBerths, openWaterZ } from "./lighterBerths";
import { floatLighter } from "./lighterBuoyancy";
import { createHumanHand } from "./humanHand";
import { createHumanPortrait } from "./humanPortrait";
import { createCafeParasol, createClayTilePitch, createShopEntrance, createShopFrontWall, createShopRearWing } from "./quayCraft";
import { rainTreeMaterials } from "./rainTree";
import { createQuayWarehouses } from "./quayWarehouses";
import { createCavenaghBridge } from "./cavenaghBridge";
import { quay, riverCenterZ, siteCenterZ, siteDepth, treadHeight, visits, waterSteps } from "./riverfrontLayout";
import * as THREE from "three";
import { getSurfaceFinish } from "../surfaceFinish";
import { batchArchitecture } from "./batchArchitecture";
import { createRepairSeam, createStoneFragment, getStoneTextures, stoneCenters } from "../sandstone";
import { createBougainvillea } from "./bougainvillea";
import { createFountainStream, createMerlionHead, createMerlionScales, createWaveSeat, createTailScroll, waveMosaicTexture, merlionMount, merlionScale, fountainDepth, fountainHeight, fountainImpactZ } from "./merlion";
import {
  getCobblestoneTexture,
  getArcadePaverTexture,
  getWoodPlankTexture,
  getMegalithRuneTexture,
  getBrassPlaqueTexture,
  getShophouseSignTexture,
  getPeranakanTileTexture,
  getShophouseTimberDoorTexture,
  getFloralValanceTexture,
  getHeritageCrestTexture,
  getMerlionPlaqueTexture,
  getWovenBambooTexture,
  getAshlarWallTexture,
  getColonialStuccoTexture,
  getGalleryGlassTexture,
  repeatMasonry,
  getSpiceSackTexture,
  getCofferedCeilingTexture,
  getWaterCausticsTexture,
  getSoftParticleTexture,
  getMerlionScaleTexture,
  getBanyanBarkTexture,
  getSkyDomeTexture
} from "./World3DTextures";
import { World3DLifeScenes } from "./World3DLifeScenes";
import { HydrodynamicRiverSystem } from "./World3DHydrodynamics";

export type TimeOfDay = "dusk" | "night" | "dawn";

export type LandmarkId =
  | "badang-stone"
  | "rune-plaque"
  | "harbor-seal"
  | "spirit-chime"
  | "museum"
  | "merlion"
  | "curator"
  | "boatman"
  | "hop-hing"
  | "guan-huat";

export type LandmarkInvestigationConfig = {
  targetDistance?: number;
  targetPolar?: number;
  targetOffset?: THREE.Vector3;
  lookDirection?: number;
};

export type LandmarkTrigger = {
  id: LandmarkId;
  nameZh: string;
  nameEn: string;
  position: THREE.Vector3;
  radius: number;
  beaconColor: number;
  promptZh?: string;
  promptEn?: string;
  actionZh?: string;
  actionEn?: string;
  investigation?: LandmarkInvestigationConfig;
};

export type LandmarkVisualStatus = "pending" | "ready" | "restored";

export interface LandmarkCueRecord {
  id: LandmarkId;
  status: LandmarkVisualStatus;
  beaconGroup: THREE.Group;
  beaconStar: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>;
  beaconRing: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  secondaryRing?: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  baseY: number;
  bobPhase: number;
  spinSpeed: number;
  pendingBeaconColor: number;
  restoredBeaconColor: number;
  readyBeaconColor?: number;
}

/**
 * Analytical Singapore River water wave elevation model.
 * Pure mathematical function derived from river plane geometry parameters:
 * u = x + 4.0, v = riverCenterZ - z, matching water mesh displacement.
 */
export function getRiverWaveElevation(x: number, z: number, time: number): number {
  const u = x + 4.0;
  const v = riverCenterZ - z;
  return (
    0.2 +
    Math.sin(u * 0.35 + time * 2.2) * 0.08 +
    Math.cos(v * 0.5 + time * 1.8) * 0.06 +
    Math.sin((u + v) * 0.25 + time * 1.4) * 0.04
  );
}

/**
 * Unified Spatial-Temporal Wind Vector Field W(x, y, z, t).
 * Driven by Straits monsoon macro breeze, traveling spatial gust wave fronts, and boundary shear.
 */
export class UnifiedWindField {
  public static readonly scratchVector = new THREE.Vector3();

  public static sample(x: number, y: number, z: number, time: number, outVector = UnifiedWindField.scratchVector): THREE.Vector3 {
    const fHeight = Math.min(1.35, Math.max(0.30, 0.40 + 0.75 * ((y - 0.5) / 7.0)));
    const macroSpeed = 1.35 * (1.0 + 0.35 * Math.sin(0.35 * time) + 0.20 * Math.cos(0.82 * time + 1.1));
    
    // Wave vector: traveling gust front from Straits (+X, -Z diagonal)
    const phi = 0.2608 * x - 0.1161 * z - 1.28 * time;
    const rawGust = Math.sin(phi) + 0.42 * Math.sin(2.35 * phi + 0.8);
    const gust = rawGust > 0 ? Math.pow(rawGust, 1.75) * 1.80 : 0.0;
    
    const speed = fHeight * (macroSpeed + gust);
    const turbX = 0.22 * Math.sin(3.8 * time + 0.35 * x) + 0.14 * Math.cos(6.2 * time - 0.45 * z);
    const turbZ = 0.18 * Math.cos(3.5 * time - 0.40 * x) + 0.12 * Math.sin(7.1 * time + 0.50 * z);

    outVector.set(
      0.9135 * speed + turbX,
      0.08 * Math.sin(2.1 * time + 0.2 * (x + z)),
      -0.4067 * speed + turbZ
    );
    return outVector;
  }
}

export class World3DEnvironment {
  public root = new THREE.Group();
  public landmarks: LandmarkTrigger[] = [];
  private readonly rainLeafTime = { value: 0 };
  private readonly rainTreeFinish = rainTreeMaterials(this.rainLeafTime);
  public walkableMeshes: THREE.Mesh[] = [];
  public lifeScenes!: World3DLifeScenes;

  // Hydrodynamic River System (Feature 1-5, Milestone 1)
  public hydroSystem = new HydrodynamicRiverSystem();
  private riverBedCausticsTexture?: THREE.CanvasTexture;
  private scratchHydroDisp = new THREE.Vector3();
  private scratchHydroColor = new THREE.Color();
  private scratchWhiteColor = new THREE.Color(0xffffff);
  private static readonly STATIC_WIND = new THREE.Vector3();

  // Animated elements
  private megalithPieces: THREE.Mesh[] = [];
  private repairedSeams = new THREE.Group();
  private waterMesh!: THREE.Mesh;
  private waterReflections = new RiverReflections();
  private waterGeo!: THREE.PlaneGeometry;
  private waterBasePositions!: Float32Array;
  private lotusPads: THREE.Group[] = [];
  private fountainFlow!: THREE.ShaderMaterial;
  private merlionWaterParticles!: THREE.Points;
  private merlionParticlePositions!: Float32Array;
  private merlionSplashRing!: THREE.Mesh;
  private merlionSprayMist!: THREE.Points;
  private merlionMistPositions!: Float32Array;
  private merlionMistPhases!: Float32Array;
  private floatingLanterns: THREE.Group[] = [];
  private lanternBasePositions: Array<{ x: number; z: number }> = [];
  private sampanBoats: THREE.Group[] = [];
  private fireflies!: THREE.Points;
  private sunMotes!: THREE.Points;
  private sunMotesPositions!: Float32Array;
  private spiritVortex!: THREE.Points;
  private harborGears: THREE.Mesh[] = [];
  private curatorNPCGroup!: THREE.Group;
  private boatmanNPCGroup!: THREE.Group;

  // Landmark Groups & State-Aware Visual Cues (Milestone 1)
  private badangMegalithGroup!: THREE.Group;
  private runePlaqueAltarGroup!: THREE.Group;
  private harborGateGroup!: THREE.Group;
  private spiritGatewayGroup!: THREE.Group;
  private colonialMuseumGroup!: THREE.Group;

  private landmarkCueRecords: LandmarkCueRecord[] = [];
  private badangCue!: LandmarkCueRecord;
  private runeCue!: LandmarkCueRecord;
  private harborCue!: LandmarkCueRecord;
  private spiritCue!: LandmarkCueRecord;
  private museumCue!: LandmarkCueRecord;

  // Landmark state-aware accent references
  private badangGoldVeinMat?: THREE.MeshStandardMaterial;
  private badangAltarLight?: THREE.PointLight;
  private badangRuneCircleOuter?: THREE.Mesh;
  private badangRuneCircleInner?: THREE.Mesh;

  private runeSteleJewelMat?: THREE.MeshStandardMaterial;
  private runeBrazierLights: THREE.PointLight[] = [];

  private harborRubyMat?: THREE.MeshStandardMaterial;
  private harborRubyLight?: THREE.PointLight;

  private spiritPortalLight?: THREE.PointLight;

  private museumInteriorLight?: THREE.PointLight;

  // Micro-climate & wind swaying elements
  private banyanAerialRoots: THREE.Group[] = [];
  private banyanCanopies: THREE.Group[] = [];
  private palmCanopies: THREE.LOD[] = [];
  private parasolCanopies: THREE.Mesh[] = [];
  private floweringBushes: THREE.Object3D[] = [];
  private portalChimes: Array<{ chime: THREE.Group; ribbon: THREE.Mesh; basePos: THREE.Vector3 }> = [];
  private shophouseLanternPivots: THREE.Group[] = [];

  // Fine artisan physical detail extensions
  private mooringRopes: Array<{
    line: THREE.Mesh;
    boatIdx: number;
    anchorWorld: THREE.Vector3;
    bittLocal: THREE.Vector3;
  }> = [];
  private lanternFlames: THREE.Mesh[] = [];
  private lanternLights: THREE.PointLight[] = [];
  private subaquaticGrassBlades: Array<{ mesh: THREE.Mesh; phase: number; baseX: number; baseZ: number }> = [];
  private shophouseBanners: Array<{ group: THREE.Group; phase: number }> = [];
  private static readonly SCRATCH_BITT_WORLD = new THREE.Vector3();

  // Lighting
  private sunLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.AmbientLight;
  private hemisphereLight!: THREE.HemisphereLight;
  private pointLights: THREE.PointLight[] = [];
  private lampLights: THREE.PointLight[] = [];
  private skyDomeMesh?: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private skyTextures?: Record<TimeOfDay, THREE.CanvasTexture>;

  // Smooth lighting targets
  private targetLighting = {
    sunColor: new THREE.Color(0xffaa5e),
    sunIntensity: 3.6,
    sunPosition: new THREE.Vector3(28, 22, -24),
    ambientColor: new THREE.Color(0x524840),
    ambientIntensity: 1.6,
    hemisphereColor: new THREE.Color(0xffd4aa),
    hemisphereGroundColor: new THREE.Color(0x384446),
    hemisphereIntensity: 1.3,
    lampIntensity: 1.5,
    fogColor: new THREE.Color(0x161822),
    fogDensity: 0.0055,
    fireflyOpacity: 0.45,
    sunMotesOpacity: 0.65
  };

  // Macro Investigation Mode (Milestone 3 - Feature 13)
  private isMacroMode = false;
  private macroWeight = 0.0;
  private softwareRenderMode = false;
  private waterNormalFrame = 0;

  public setMacroInvestigation(active: boolean): void {
    this.isMacroMode = active;
  }

  /**
   * Disables GPU-intensive shadow maps and per-pixel secondary point lights when running
   * on a CPU software WebGL rasterizer (e.g. SwiftShader in headless CI), preserving 100%
   * full quality on all hardware GPUs while preventing CPU fragment shader starvation.
   */
  public enableSoftwareRenderFastPath(): void {
    this.softwareRenderMode = true;
    if (this.sunLight) {
      this.sunLight.castShadow = false;
    }
    for (let i = 0; i < this.pointLights.length; i++) {
      this.pointLights[i].visible = false;
    }
    for (let i = 0; i < this.lanternLights.length; i++) {
      this.lanternLights[i].visible = false;
    }
  }

  constructor() {
    this.buildTerrain();
    this.buildWater();
    this.buildBridge();
    this.buildColonialMuseum();
    this.buildShophouseRow();
    this.root.add(createQuayWarehouses(this.rainTreeFinish));
    this.buildHarborTradeProps();
    this.buildBadangMegalith();
    this.buildAncientPlaqueAltar();
    this.buildHarborGate();
    this.buildSpiritGateway();
    this.buildMerlionStatue();
    this.buildBumboats();
    this.buildFloatingLanterns();
    this.buildFoliageAndLamps();
    this.buildCuratorNPC();
    this.buildBoatmanNPC();
    this.buildLifeScenes();
    this.buildAtmosphereParticles();
    this.buildSkyAndHorizon();
    this.setupLighting("dusk");
    this.setupLandmarkTriggers();
  }

  /**
   * Atmospheric Gradient Sky Dome & Distant Tropical Harbour Horizon Ring
   * Eliminates bare dark void behind eye-level architectural & portrait vistas.
   */
  private buildSkyAndHorizon() {
    this.skyTextures = {
      dawn: getSkyDomeTexture("dawn"),
      dusk: getSkyDomeTexture("dusk"),
      night: getSkyDomeTexture("night")
    };
    const skyGeo = new THREE.SphereGeometry(270, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.skyTextures.dusk,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.skyDomeMesh = new THREE.Mesh(skyGeo, skyMat);
    this.root.add(this.skyDomeMesh);
  }

  /* -------------------------------------------------------------- */
  /* 1. Terrain & Exhibition Plinth (博物馆级微缩展示地台与地质层)   */
  /* -------------------------------------------------------------- */
  private buildTerrain() {
    const terrainGroup = new THREE.Group();

    // 1.1 Exhibition Display Plinth (Stepped Mahogany Wood Base)
    const mahoganyMat = new THREE.MeshStandardMaterial({
      color: 0x180f0a,
      roughness: 0.35,
      metalness: 0.2
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.25,
      metalness: 0.88
    });

    // Lower tier pedestal
    const lowerBase = new THREE.Mesh(new THREE.BoxGeometry(quay.width + 6, 1.8, siteDepth + 6), mahoganyMat);
    lowerBase.position.set(quay.centerX, -7.55, siteCenterZ);
    lowerBase.receiveShadow = true;
    terrainGroup.add(lowerBase);

    // Upper tier bevel pedestal
    const upperBase = new THREE.Mesh(new THREE.BoxGeometry(quay.width + 3, 1.4, siteDepth + 3), mahoganyMat);
    upperBase.position.set(quay.centerX, -5.95, siteCenterZ);
    upperBase.receiveShadow = true;
    terrainGroup.add(upperBase);

    // Decorative brass molding band between tiers
    const brassMolding = new THREE.Mesh(new THREE.BoxGeometry(quay.width + 3.3, 0.16, siteDepth + 3.3), brassTrimMat);
    brassMolding.position.set(quay.centerX, -5.25, siteCenterZ);
    terrainGroup.add(brassMolding);

    // 4 Antique brass corner bracket feet
    const footGeo = new THREE.BoxGeometry(2.4, 1.2, 2.4);
    for (const corner of [-1, 1]) for (const end of [-1, 1]) {
      const fx = quay.centerX + corner * (quay.width / 2 + 1);
      const fz = siteCenterZ + end * (siteDepth / 2 + 1);
      const foot = new THREE.Mesh(footGeo, brassTrimMat);
      foot.position.set(fx, -8.15, fz);
      terrainGroup.add(foot);
    }

    // 1.2 Front Museum Commemorative Plaque (铭牌: SINGAPORE RIVER · 1819)
    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(quay.centerX, -5.95, quay.southEdge + 1.6);

    const plaqueMat = new THREE.MeshStandardMaterial({
      map: getBrassPlaqueTexture(),
      roughness: 0.28,
      metalness: 0.82
    });
    const plaquePlate = new THREE.Mesh(new THREE.BoxGeometry(12, 1.8, 0.2), plaqueMat);
    plaqueGroup.add(plaquePlate);

    // 4 Corner domed rivets on plaque
    const rivetGeo = new THREE.SphereGeometry(0.12, 8, 8);
    for (const [rx, ry] of [[-5.4, -0.6], [5.4, -0.6], [-5.4, 0.6], [5.4, 0.6]]) {
      const rivet = new THREE.Mesh(rivetGeo, brassTrimMat);
      rivet.position.set(rx, ry, 0.12);
      plaqueGroup.add(rivet);
    }
    terrainGroup.add(plaqueGroup);

    // 1.3 Geological Strata Layers (Earth Crust Cutaway)
    // Reddish laterite bedrock (deep bottom layer)
    const bedrock = new THREE.Mesh(
      new THREE.BoxGeometry(quay.width + 1, 1.8, siteDepth + 1),
      new THREE.MeshStandardMaterial({ color: 0x4a2419, roughness: 0.95 })
    );
    bedrock.position.set(quay.centerX, -4.75, siteCenterZ);
    terrainGroup.add(bedrock);

    // Dark organic river silt & gravel layer (sub-river underground stratum)
    const siltLayer = new THREE.Mesh(
      new THREE.BoxGeometry(quay.width, 0.8, siteDepth),
      new THREE.MeshStandardMaterial({ color: 0x241d18, roughness: 0.98 })
    );
    siltLayer.position.set(quay.centerX, -3.45, siteCenterZ);
    terrainGroup.add(siltLayer);

    // River channel bed below the loaded lighters
    const causticsTex = getWaterCausticsTexture();
    this.riverBedCausticsTexture = causticsTex;
    const riverBedMat = new THREE.MeshStandardMaterial({
      color: 0x0f434a,
      roughness: 0.85,
      map: causticsTex
    });
    const riverBed = new THREE.Mesh(new THREE.PlaneGeometry(quay.width, quay.southWater - quay.northWater), riverBedMat);
    riverBed.rotation.x = -Math.PI / 2;
    riverBed.position.set(quay.centerX, quay.bedY, riverCenterZ);
    riverBed.receiveShadow = false;
    terrainGroup.add(riverBed);

    // Embedded quartzite stones visible in cutaway
    const stoneChunkMat = new THREE.MeshStandardMaterial({ color: 0x7c7365, roughness: 0.85 });
    for (let i = 0; i < 14; i++) {
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + Math.random() * 0.3), stoneChunkMat);
      const angle = (i / 14) * Math.PI * 2;
      const r = 26 + Math.random() * 2;
      chunk.position.set(Math.cos(angle) * r, quay.bedY - 1.3 + Math.random() * 1.2, Math.sin(angle) * (r * 0.85));
      chunk.rotation.set(Math.random(), Math.random(), Math.random());
      terrainGroup.add(chunk);
    }

    // 1.4 North Bank Cobblestone Quay Promenade (Walkable)
    function makeBank(depth: number) {
      // Each repeat contains seven stones across and nine courses along the quay.
      const paving = repeatMasonry(getCobblestoneTexture(), quay.width / 3.85, depth / 2.52);
      return new THREE.Mesh(
        new THREE.BoxGeometry(quay.width, 1 - quay.bedY, depth),
        new THREE.MeshStandardMaterial({
          map: paving, bumpMap: paving, bumpScale: 0.015, roughness: 0.88, metalness: 0.03
        })
      );
    }
    const northBank = makeBank(quay.northWater - quay.northEdge);
    northBank.position.set(quay.centerX, (1 + quay.bedY) / 2, (quay.northWater + quay.northEdge) / 2);
    northBank.receiveShadow = true;
    terrainGroup.add(northBank);
    this.walkableMeshes.push(northBank);

    // 1.5 South Bank Cobblestone Quay Promenade (Walkable)
    const southBank = makeBank(quay.southEdge - quay.southWater);
    southBank.position.set(quay.centerX, (1 + quay.bedY) / 2, (quay.southWater + quay.southEdge) / 2);
    southBank.receiveShadow = true;
    terrainGroup.add(southBank);
    this.walkableMeshes.push(southBank);

    // 1.6 Granite Curbing & River Retaining Quay Walls (条石砌筑驳岸与排水暗涵)
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x948b78, roughness: 0.65 });
    const ashlarMat = new THREE.MeshStandardMaterial({
      map: repeatMasonry(getAshlarWallTexture(), quay.width / 4, 1),
      roughness: 0.76,
      metalness: 0.05
    });
    const ironSluiceMat = new THREE.MeshStandardMaterial({ color: 0x1a2120, roughness: 0.5, metalness: 0.85 });
    const timberRailMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1d, roughness: 0.85 });

    // Overhanging capstones keep the curb face clear of the stone wall below.
    const gapLeft = waterSteps.x - waterSteps.width / 2, gapRight = waterSteps.x + waterSteps.width / 2;
    const northRuns = [[quay.centerX - quay.width / 2, gapLeft], [gapRight, quay.centerX + quay.width / 2]];
    for (const [start, end] of northRuns) {
      const width = end - start, x = (end + start) / 2;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(width, 0.35, 0.94), curbMat);
      curb.position.set(x, 1.1, quay.northWater - 0.1);
      const stone = ashlarMat.clone();
      stone.map = repeatMasonry(getAshlarWallTexture(), width / 4, 1);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 1 - quay.bedY, 0.8), stone);
      wall.position.set(x, (1 + quay.bedY) / 2, quay.northWater - 0.1);
      wall.receiveShadow = true;
      terrainGroup.add(curb, wall);
    }

    // South curb & ashlar retaining wall
    const curbSouth = new THREE.Mesh(new THREE.BoxGeometry(quay.width, 0.35, 0.94), curbMat);
    curbSouth.position.set(quay.centerX, 1.1, quay.southWater + 0.1);
    terrainGroup.add(curbSouth);

    const wallSouth = new THREE.Mesh(new THREE.BoxGeometry(quay.width, 1 - quay.bedY, 0.8), ashlarMat);
    wallSouth.position.set(quay.centerX, (1 + quay.bedY) / 2, quay.southWater + 0.1);
    wallSouth.receiveShadow = true;
    terrainGroup.add(wallSouth);

    // Set the river walk apart from the larger square. Its narrow stone margin
    // stays flush with the paving, with cast-iron gullies at the low edge.
    const margin = new THREE.MeshStandardMaterial({ color: 0x958b78, roughness: 0.90 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x454c49, roughness: 0.64, metalness: 0.38 });
    const slot = new THREE.MeshStandardMaterial({ color: 0x242925, roughness: 0.92 });
    const masonry = new THREE.Group();
    for (const [edge, inland] of [[quay.northWater, -1], [quay.southWater, 1]]) {
      const border = new THREE.Mesh(new THREE.BoxGeometry(quay.width, 0.025, 0.19), margin);
      border.position.set(quay.centerX, 1.003, edge + inland * 2.35);
      border.receiveShadow = true;
      masonry.add(border);
      for (let x = -36; x < 32; x += 8) {
        const grate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.026, 0.32), iron);
        grate.position.set(x, 1.013, edge + inland * 2.04);
        masonry.add(grate);
        for (let i = -2; i <= 2; i++) {
          const gap = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.008, 0.23), slot);
          gap.position.set(x + i * 0.08, 1.027, grate.position.z);
          masonry.add(gap);
        }
      }
    }
    // Flush stone aprons mark where the public walk meets each entrance.
    for (const [cx, cz, width, depth, tint] of [
      [visits.museum.x, -9.8, 16.2, 6.8, 0xe6dcc3],
      [visits["spirit-chime"].x, quay.southWater + 9.8, 10.2, 6.8, 0xadc2b4]
    ]) {
      const flags = new THREE.MeshStandardMaterial({
        color: tint, roughness: 0.88,
        map: repeatMasonry(getCobblestoneTexture(), width / 5.6, depth / 3.6)
      });
      const paving = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), flags);
      paving.rotation.x = -Math.PI / 2;
      paving.position.set(cx, 1.012, cz);
      paving.receiveShadow = true;
      masonry.add(paving);
      for (const side of [-1, 1]) {
        const course = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.025, depth), margin);
        course.position.set(cx + side * (width / 2 - 0.085), 1.008, cz);
        course.receiveShadow = true;
        masonry.add(course);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.025, 0.17), margin);
        sill.position.set(cx, 1.008, cz + side * (depth / 2 - 0.085));
        sill.receiveShadow = true;
        masonry.add(sill);
      }
    }
    batchArchitecture(masonry);
    terrainGroup.add(masonry);

    // Continuous Bolted Timber Rub-Rails (木质防撞贴木) along waterline
    for (const [wz, yPos] of [
      [-0.66, 0.15],
      [quay.southWater - 0.34, 0.15]
    ]) {
      const runs = wz < 0 ? northRuns : [[quay.centerX - quay.width / 2, quay.centerX + quay.width / 2]];
      for (const [start, end] of runs) {
        const rubRail = new THREE.Mesh(new THREE.BoxGeometry(end - start, 0.22, 0.14), timberRailMat);
        rubRail.position.set((start + end) / 2, yPos, wz);
        terrainGroup.add(rubRail);
      }

      // Square iron bolt heads every 3 meters
      for (let bx = quay.centerX - quay.width / 2 + 2; bx < quay.centerX + quay.width / 2; bx += 4) {
        if (wz < 0 && bx >= gapLeft && bx <= gapRight) continue;
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), ironSluiceMat);
        bolt.position.set(bx, yPos, wz > 0 ? wz - 0.08 : wz + 0.08);
        terrainGroup.add(bolt);
      }
    }

    // 4 Arched Drainage Sluice Culverts (排水暗涵) embedded in stone walls
    const sluicePositions = [
      [-16, -1.1, 0.3, Math.PI],
      [8, -1.1, 0.3, Math.PI],
      [-12, quay.southWater + 0.1, 0.3, 0],
      [6, quay.southWater + 0.1, 0.3, 0]
    ];
    for (const [sx, sz, sy, sRotY] of sluicePositions) {
      const sluiceGroup = new THREE.Group();
      sluiceGroup.position.set(sx, sy, sz);
      sluiceGroup.rotation.y = sRotY;

      // Stone arch surround
      const archSurround = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12, 1, false, 0, Math.PI),
        curbMat
      );
      archSurround.rotation.z = Math.PI / 2;
      archSurround.position.set(0, 0, 0.42);
      sluiceGroup.add(archSurround);

      // Dark culvert interior
      const darkInterior = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.35, 12, 1, false, 0, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0x0a0c0c })
      );
      darkInterior.rotation.z = Math.PI / 2;
      darkInterior.position.set(0, 0, 0.3);
      sluiceGroup.add(darkInterior);

      // Cast-iron grill bars
      for (let g = -0.3; g <= 0.3; g += 0.15) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), ironSluiceMat);
        bar.position.set(g, 0, 0.45);
        sluiceGroup.add(bar);
      }

      terrainGroup.add(sluiceGroup);
    }

    // 1.7 Historical River Water Steps (河埠头下水石阶) into water near pier
    const waterStepsGroup = new THREE.Group();
    waterStepsGroup.position.set(waterSteps.x, 0, waterSteps.start);
    const stoneGrain = getSurfaceFinish("limestone");
    const stepStone = new THREE.MeshStandardMaterial({ color: 0xa29b8b, map: stoneGrain, bumpMap: stoneGrain, bumpScale: 0.013, roughness: 0.85 });
    const wetStone = new THREE.MeshStandardMaterial({ color: 0x53625a, map: stoneGrain, bumpMap: stoneGrain, bumpScale: 0.009, roughness: 0.64 });
    const joints = new THREE.MeshStandardMaterial({ color: 0x4d4e43, roughness: 0.95 });
    for (let i = 0; i < waterSteps.count; i++) {
      const top = treadHeight(i), h = top - quay.bedY;
      const block = new THREE.Mesh(new THREE.BoxGeometry(waterSteps.width, h, waterSteps.run),
        top <= quay.waterY + 0.03 ? wetStone : stepStone);
      block.position.set(0, (top + quay.bedY) / 2, (i + 0.5) * waterSteps.run);
      block.name = `Quay water step ${i + 1}`;
      block.receiveShadow = true;
      waterStepsGroup.add(block);
      this.walkableMeshes.push(block);
      // Joints continue over the worn nose and down the next exposed riser.
      for (let jointX = -1.11 + (i % 2) * 0.41; jointX < waterSteps.width / 2 - 0.20; jointX += 1.06) {
        const groove = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, waterSteps.run), joints);
        groove.position.set(jointX, top, block.position.z);
        const face = new THREE.Mesh(new THREE.BoxGeometry(0.012, waterSteps.rise, 0.005), joints);
        face.position.set(jointX, top - waterSteps.rise / 2, block.position.z + waterSteps.run / 2);
        waterStepsGroup.add(groove, face);
      }
    }
    terrainGroup.add(waterStepsGroup);

    // 1.8 Cast-Iron Mooring Rings (嵌石铸铁系缆环) along quayside face
    for (const [rx, rz, rRotY] of [
      [-22, -0.68, Math.PI], [-14, -0.68, Math.PI], [-6, -0.68, Math.PI], [4, -0.68, Math.PI], [12, -0.68, Math.PI],
      [-20, quay.southWater - 0.32, 0], [-12, quay.southWater - 0.32, 0], [-4, quay.southWater - 0.32, 0], [4, quay.southWater - 0.32, 0], [12, quay.southWater - 0.32, 0]
    ]) {
      const ringGroup = new THREE.Group();
      ringGroup.position.set(rx, 0.6, rz);
      ringGroup.rotation.y = rRotY;

      // Square granite anchor setting pad
      const stonePad = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.12), curbMat);
      ringGroup.add(stonePad);

      // Eyelet bolt
      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), ironSluiceMat);
      eyelet.position.z = 0.08;
      ringGroup.add(eyelet);

      // Hanging swinging mooring ring
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 16), ironSluiceMat);
      ring.position.set(0, -0.12, 0.14);
      ring.rotation.x = 0.4;
      ringGroup.add(ring);

      terrainGroup.add(ringGroup);
    }

    // 1.9 Cast-Iron Mooring Bollards with Coiled Nautical Ropes
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2324, roughness: 0.4, metalness: 0.85 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8a7251, roughness: 0.9 });
    const bollardGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.55, 12);
    const bollardCapGeo = new THREE.SphereGeometry(0.24, 12, 8);

    const bollardPositions = [
      [-18, -1.1], [-10, -1.1], [-2, -1.1], [6, -1.1], [14, -1.1],
      [-16, quay.southWater + 0.1], [-8, quay.southWater + 0.1], [2, quay.southWater + 0.1], [10, quay.southWater + 0.1]
    ];
    for (const [bx, bz] of bollardPositions) {
      const bollard = new THREE.Group();
      bollard.position.set(bx, 1.1, bz);

      const post = new THREE.Mesh(bollardGeo, ironMat);
      post.position.y = 0.28;
      bollard.add(post);

      const cap = new THREE.Mesh(bollardCapGeo, ironMat);
      cap.position.y = 0.55;
      bollard.add(cap);

      // Coiled hemp rope around base
      const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16), ropeMat);
      ropeCoil.rotation.x = Math.PI / 2;
      ropeCoil.position.y = 0.08;
      bollard.add(ropeCoil);

      terrainGroup.add(bollard);
    }

    batchArchitecture(terrainGroup, this.walkableMeshes);
    this.root.add(terrainGroup);
  }

  /* -------------------------------------------------------------- */
  /* 2. Living Singapore River Water, Cutaway & Lotus Pads          */
    /* -------------------------------------------------------------- */
  /* 2. Water Lilies & Sacred Lotus Blooms (水生睡莲、叶盘与重瓣莲花) */
    /* -------------------------------------------------------------- */
  /* 2. Dynamic Historic Singapore River Waterbody                 */
  /* -------------------------------------------------------------- */
  public captureRiverbanks(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.waterMesh.visible = false;
    try {
      this.waterReflections.capture(renderer, scene);
    } finally {
      this.waterMesh.visible = true;
    }
  }

  private buildWater() {
    this.waterGeo = new THREE.PlaneGeometry(quay.width, quay.southWater - quay.northWater, 84, 50);
    const pos = this.waterGeo.attributes.position;
    this.waterBasePositions = new Float32Array(pos.array);

    // Dynamic Beer-Lambert depth gradient and crest breaking foam vertex colors
    const vertexCount = pos.count;
    const colors = new Float32Array(vertexCount * 3);
    for (let i = 0; i < vertexCount; i++) {
      this.hydroSystem.computeDepthColor(this.hydroSystem.waterDepth, this.scratchHydroColor);
      colors[i * 3] = this.scratchHydroColor.r;
      colors[i * 3 + 1] = this.scratchHydroColor.g;
      colors[i * 3 + 2] = this.scratchHydroColor.b;
    }
    this.waterGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const rippleSource = getSurfaceFinish("ripples");
    const ripples = rippleSource && repeatMasonry(rippleSource, quay.width / 8, (quay.southWater - quay.northWater) / 4);
    const waterMat = new THREE.MeshStandardMaterial({
      bumpMap: ripples,
      bumpScale: 0.034,
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.36,
      envMapIntensity: 0.62,
      transparent: true,
      opacity: 0.90,
      flatShading: false
    });
    this.waterReflections.attach(waterMat);
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(quay.centerX, quay.waterY, riverCenterZ);
    this.waterMesh.receiveShadow = true;
    this.root.add(this.waterMesh);

    // River cutaway glass sides (Translucent water cross-section)
    const cutawayMat = new THREE.MeshStandardMaterial({
      color: 0x0c373a,
      roughness: 0.1,
      metalness: 0.3,
      transparent: true,
      opacity: 0.72
    });
    const leftCut = new THREE.Mesh(new THREE.PlaneGeometry(quay.southWater - quay.northWater, quay.waterY - quay.bedY), cutawayMat);
    leftCut.position.set(quay.centerX - quay.width / 2, (quay.waterY + quay.bedY) / 2, riverCenterZ);
    leftCut.rotation.y = -Math.PI / 2;
    this.root.add(leftCut);

    const rightCut = new THREE.Mesh(new THREE.PlaneGeometry(quay.southWater - quay.northWater, quay.waterY - quay.bedY), cutawayMat);
    rightCut.position.set(quay.centerX + quay.width / 2, (quay.waterY + quay.bedY) / 2, riverCenterZ);
    rightCut.rotation.y = Math.PI / 2;
    this.root.add(rightCut);

    // Floating Lotus Water Lily Pads (荷叶浮萍)
    this.buildLotusPads();
  }

  /* -------------------------------------------------------------- */
  /* 2.1 Water Lilies & Sacred Lotus Blooms (水生睡莲、叶盘与重瓣莲花) */
  /* -------------------------------------------------------------- */
  private buildLotusPads() {
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1f5430, roughness: 0.65 });
    const padVeinMat = new THREE.MeshStandardMaterial({ color: 0x2b6e40, roughness: 0.6 });
    const outerPetalMat = new THREE.MeshStandardMaterial({ color: 0xf5b8cf, roughness: 0.42 });
    const innerPetalMat = new THREE.MeshStandardMaterial({ color: 0xfff0f5, roughness: 0.35 });
    const stamenMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    const seedPodMat = new THREE.MeshStandardMaterial({ color: 0x8fa838, roughness: 0.5 });
    const dewdropMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0.85 });

    const padPositions = [
      [-12, 0.22, 1.2], [-5, 0.22, 4.4], [8, 0.22, 1.6],
      [14, 0.22, 3.8], [-22, 0.22, 2.8], [3, 0.22, 0.8]
    ];

    for (const [px, py, pz] of padPositions) {
      const cluster = new THREE.Group();
      cluster.position.set(px, py, openWaterZ(px, pz, 1.24));

      for (let i = 0; i < 3; i++) {
        const r = 0.4 + (i % 2) * 0.15;
        const padGroup = new THREE.Group();
        padGroup.position.set((i - 1) * 0.45 + (Math.random() - 0.5) * 0.2, 0.008 * i, (Math.random() - 0.5) * 0.5);
        padGroup.rotation.y = i * 2.1;

        const padDisc = new THREE.Mesh(
          new THREE.CircleGeometry(r, 20, 0, Math.PI * 1.85),
          padMat
        );
        padDisc.rotation.x = -Math.PI / 2;
        padGroup.add(padDisc);

        const padRim = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.012, 4, 20, Math.PI * 1.85),
          padVeinMat
        );
        padRim.rotation.x = Math.PI / 2;
        padGroup.add(padRim);

        const dew = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), dewdropMat);
        dew.position.set(r * 0.35, 0.015, -r * 0.2);
        padGroup.add(dew);

        cluster.add(padGroup);
      }

      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(0.12, 0.12, 0.08);

      for (let p = 0; p < 8; p++) {
        const pAng = (p / 8) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 4), outerPetalMat);
        petal.position.set(Math.cos(pAng) * 0.14, 0.06, Math.sin(pAng) * 0.14);
        petal.rotation.x = Math.sin(pAng) * 0.65;
        petal.rotation.z = -Math.cos(pAng) * 0.65;
        flowerGroup.add(petal);
      }

      for (let p = 0; p < 8; p++) {
        const pAng = (p / 8) * Math.PI * 2 + Math.PI / 8;
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 4), innerPetalMat);
        petal.position.set(Math.cos(pAng) * 0.08, 0.1, Math.sin(pAng) * 0.08);
        petal.rotation.x = Math.sin(pAng) * 0.35;
        petal.rotation.z = -Math.cos(pAng) * 0.35;
        flowerGroup.add(petal);
      }

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.06, 10), seedPodMat);
      pod.position.y = 0.11;
      flowerGroup.add(pod);

      const stamenRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 16), stamenMat);
      stamenRing.position.y = 0.12;
      stamenRing.rotation.x = Math.PI / 2;
      flowerGroup.add(stamenRing);

      cluster.add(flowerGroup);

      batchArchitecture(cluster);
      this.lotusPads.push(cluster);
      this.root.add(cluster);
    }
  }
/* 3. Historical Cavenagh Suspension Truss Bridge (1869 加文纳悬索桁架桥) */
  /* -------------------------------------------------------------- */
  private buildBridge() {
    const { root, deck } = createCavenaghBridge();
    this.walkableMeshes.push(deck);
    this.root.add(root);
  }

  /* -------------------------------------------------------------- */
  /* 4. Historic Clarke Quay / Boat Quay Shophouses (南洋骑楼街群)    */
  /* -------------------------------------------------------------- */
  private buildShophouseRow() {
    const shophouseGroup = new THREE.Group();
    shophouseGroup.position.set(0, 1.0, quay.marketZ);

    interface ShophouseConfig {
      x: number;
      width: number;
      height: number;
      color: number;
      accentColor: number;
      trimColor: number;
      palette: "terracotta" | "mint" | "navy" | "rose";
      crestType: "herbal" | "spice" | "maritime" | "tea";
      nameZh: string;
      nameEn: string;
      signColor: string;
    }

    const shophouses: ShophouseConfig[] = [
      {
        x: -12.5,
        width: 6.4,
        height: 7.2,
        color: 0xb98b73, // Ochre-tinted limewash
        accentColor: 0x876754,
        trimColor: 0xd5c6a8,
        palette: "terracotta",
        crestType: "herbal",
        nameZh: "同德堂 國藥行",
        nameEn: "Tong De Tang Herbs",
        signColor: "#542110"
      },
      {
        x: -6.2, // Aligned with Guan Huat Spice Landmark (-6.20, 1.20, 14.00)
        width: 6.2,
        height: 7.8,
        color: 0x91ac99, // Straits Mint Green
        accentColor: 0x547268,
        trimColor: 0xe0d6c3,
        palette: "mint",
        crestType: "spice",
        nameZh: "源發號 香料行",
        nameEn: "Guan Huat Spice",
        signColor: "#1a4038"
      },
      {
        x: 0,
        width: 6.2,
        height: 7.0,
        color: 0xded3ba, // Colonial Cream White
        accentColor: 0x58666b, // Admiralty Navy
        trimColor: 0xf5efe4,
        palette: "navy",
        crestType: "maritime",
        nameZh: "南洋航運 船務社",
        nameEn: "Nanyang Shipping",
        signColor: "#20343e"
      },
      {
        x: 6.2, // Aligned with Hop Hing Tea House Landmark (6.20, 1.20, 14.00)
        width: 6.2,
        height: 7.5,
        color: 0xc1988d, // Vintage Peranakan Rose
        accentColor: 0x8f6d61,
        trimColor: 0xd3c6ab, // Celadon Jade
        palette: "rose",
        crestType: "tea",
        nameZh: "合興茶莊 茗茶",
        nameEn: "Hop Hing Tea House",
        signColor: "#42161b"
      }
    ];

    const roofTileMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91
    });
    const woodShutterMat = new THREE.MeshStandardMaterial({ color: 0x554b3b, roughness: 0.7 });
    const woodTrimMat = new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.65 });
    const ironHingeMat = new THREE.MeshStandardMaterial({ color: 0x1f1d1a, roughness: 0.5, metalness: 0.8 });
    const windowGlowMat = new THREE.MeshStandardMaterial({ color: 0x54605b, emissive: 0x201b14, roughness: 0.35 });
    const fanlightGlowMat = new THREE.MeshStandardMaterial({ color: 0x8a9d98, roughness: 0.28 });
    const goldLeafMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.75 });
    const terraRoofRidgeMat = new THREE.MeshStandardMaterial({ color: 0xa78068, roughness: 0.88 });

    shophouses.forEach((sh, idx) => {
      const house = new THREE.Group();
      house.name = sh.nameEn;
      house.position.set(sh.x, 0, 0);

      const facadeMat = new THREE.MeshStandardMaterial({
        color: sh.color,
        map: getSurfaceFinish("limewash"),
        bumpMap: getSurfaceFinish("limewash"),
        bumpScale: 0.016,
        roughness: 0.89
      });
      const accentMat = new THREE.MeshStandardMaterial({ color: sh.accentColor, roughness: 0.75 });
      const trimMat = new THREE.MeshStandardMaterial({ color: sh.trimColor, roughness: 0.5 });
      const peranakanTileMat = new THREE.MeshStandardMaterial({
        map: getPeranakanTileTexture(sh.palette),
        roughness: 0.32,
        metalness: 0.1
      });
      const timberDoorMat = new THREE.MeshStandardMaterial({
        map: getShophouseTimberDoorTexture(),
        roughness: 0.75
      });
      const valanceMat = new THREE.MeshStandardMaterial({
        map: getFloralValanceTexture(sh.signColor),
        transparent: true,
        roughness: 0.7,
        side: THREE.DoubleSide
      });
      const crestMat = new THREE.MeshStandardMaterial({
        map: getHeritageCrestTexture(sh.crestType),
        roughness: 0.3,
        metalness: 0.65,
        side: THREE.DoubleSide
      });

      // -------------------------------------------------------------
      // A. Ground Floor Five-Foot-Way Colonnade Arcade (五脚基走廊)
      // -------------------------------------------------------------
      // 1. Walkable arcade stone floor
      const arcadeFloor = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width, 0.2, 3.0),
        new THREE.MeshStandardMaterial({
          color: 0x978878,
          map: getSurfaceFinish("limestone"),
          bumpMap: getSurfaceFinish("limestone"),
          bumpScale: 0.012,
          roughness: 0.82
        })
      );
      arcadeFloor.position.set(0, 0.1, -1.5);
      arcadeFloor.receiveShadow = true;
      house.add(arcadeFloor);
      this.walkableMeshes.push(arcadeFloor);
      const floorMap = repeatMasonry(getArcadePaverTexture(), Math.round(sh.width / 0.31), 10);
      const tiles = new THREE.Mesh(new THREE.PlaneGeometry(sh.width - 0.10, 2.90), new THREE.MeshStandardMaterial({
        map: floorMap, roughness: 0.67
      }));
      tiles.rotation.x = -Math.PI / 2;
      tiles.position.set(0, 0.204, -1.5);
      tiles.receiveShadow = true;
      house.add(tiles);


      // Arcade ceiling (underside of upper floor cantilever)
      const arcadeCeiling = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width, 0.25, 3.1),
        facadeMat
      );
      arcadeCeiling.position.set(0, 2.75, -1.5);
      house.add(arcadeCeiling);

      // Ceiling timber joist beams
      for (let jz = -2.7; jz <= -0.3; jz += 0.6) {
        const joist = new THREE.Mesh(new THREE.BoxGeometry(sh.width - 0.1, 0.1, 0.08), woodTrimMat);
        joist.position.set(0, 2.68, jz);
        house.add(joist);
      }

      // 2. Colonnade front pillars with molded plinth, chamfered shaft, and bracket capital
      const colXCoords = idx === shophouses.length - 1 ? [-sh.width / 2, sh.width / 2] : [-sh.width / 2];
      for (const cx of colXCoords) {
        const pillarCol = new THREE.Group();
        pillarCol.position.set(cx, 0, -2.9);

        // Molded pedestal base plinth
        const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.45, 0.56), accentMat);
        basePlinth.position.y = 0.225;
        basePlinth.castShadow = true;
        pillarCol.add(basePlinth);

        const baseBevel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), trimMat);
        baseBevel.position.y = 0.48;
        pillarCol.add(baseBevel);

        // Main pillar shaft
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.85, 0.44), facadeMat);
        shaft.position.y = 1.455;
        shaft.castShadow = true;
        pillarCol.add(shaft);

        // Decorative bracket capital (托架牛腿与柱头)
        const neckTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.48), trimMat);
        neckTrim.position.y = 2.4;
        pillarCol.add(neckTrim);

        const capBlock = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.58), accentMat);
        capBlock.position.y = 2.51;
        pillarCol.add(capBlock);

        // Carved bracket corbel projecting forward to support architrave beam
        const corbelStep1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.38), accentMat);
        corbelStep1.position.set(0, 2.5, 0.08);
        pillarCol.add(corbelStep1);

        const corbelStep2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.28), trimMat);
        corbelStep2.position.set(0, 2.34, 0.05);
        pillarCol.add(corbelStep2);

        house.add(pillarCol);
      }

      // 3. Transitional Five-Foot-Way segmental archway spandrel spanning between colonnade columns (flush in XY plane!)
      const archSpan = sh.width;
      const halfArchW = sh.width * 0.5 - 0.025;
      const innerArchHalf = archSpan * 0.44;
      const spandrelShape = new THREE.Shape();
      spandrelShape.moveTo(-halfArchW, 2.26);
      spandrelShape.lineTo(-innerArchHalf, 2.26);
      for (let s = 0; s <= 16; s++) {
        const t = s / 16;
        const ang = Math.PI * (1 - t);
        spandrelShape.lineTo(Math.cos(ang) * innerArchHalf, 2.26 + Math.sin(ang) * 0.42);
      }
      spandrelShape.lineTo(halfArchW, 2.26);
      spandrelShape.lineTo(halfArchW, 2.90);
      spandrelShape.lineTo(-halfArchW, 2.90);
      spandrelShape.closePath();

      const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
        depth: 0.38,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2
      });
      spandrelGeo.translate(0, 0, -0.19);
      const archSpandrel = new THREE.Mesh(spandrelGeo, accentMat);
      archSpandrel.position.set(0, 0, -2.9);
      archSpandrel.castShadow = true;
      archSpandrel.receiveShadow = true;
      house.add(archSpandrel);

      // Molded archivolt trim & keystone on the Five-Foot-Way arch
      const archivolt = new THREE.Mesh(
        new THREE.TorusGeometry(innerArchHalf, 0.045, 8, 24, Math.PI),
        trimMat
      );
      archivolt.scale.set(1.0, 0.42 / innerArchHalf, 1.0);
      archivolt.position.set(0, 2.26, -3.10);
      house.add(archivolt);

      const arcadeKeystone = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.44), trimMat);
      arcadeKeystone.position.set(0, 2.72, -2.9);
      house.add(arcadeKeystone);

      // 4. Carved hanging fretwork valance (老字号雕花挂落)
      const valanceMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(sh.width * 0.78, 0.42),
        valanceMat
      );
      valanceMesh.rotation.y = Math.PI;
      valanceMesh.position.set(0, 2.45, -2.85);
      house.add(valanceMesh);

      // Hanging merchant banner (商号飞幡布旗 - tucked neatly beside arcade pillar cheek)
      const bannerGroup = new THREE.Group();
      bannerGroup.position.set(-sh.width * 0.40, 2.38, -2.76);
      house.add(bannerGroup);

      const dowel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), trimMat);
      dowel.rotation.z = Math.PI / 2;
      bannerGroup.add(dowel);

      const bannerMat = new THREE.MeshStandardMaterial({
        color: sh.signColor,
        roughness: 0.65,
        side: THREE.DoubleSide
      });
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.012), bannerMat);
      cloth.position.set(0, -0.32, 0);
      bannerGroup.add(cloth);

      // Hanging rolled bamboo chick blind (半卷防雨防晒竹帘)
      const blindGroup = new THREE.Group();
      blindGroup.position.set(sh.width * 0.18, 2.46, -2.84);
      house.add(blindGroup);

      const blindMat = new THREE.MeshStandardMaterial({ color: 0xba9f74, roughness: 0.87 });
      const drop = [0.18, 0.34, 0.15, 0.27][idx];
      const blindWidth = sh.width * 0.39;
      for (let y = -0.012; y > -drop; y -= 0.025) {
        const reed = new THREE.Mesh(new THREE.BoxGeometry(blindWidth, 0.022, 0.012), blindMat);
        reed.position.y = y;
        blindGroup.add(reed);
      }
      for (const x of [-0.44, -0.07, 0.36]) {
        const binding = new THREE.Mesh(new THREE.BoxGeometry(0.012, drop, 0.022), woodTrimMat);
        binding.position.set(x * blindWidth, -drop / 2, 0);
        blindGroup.add(binding);
      }
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, blindWidth, 10), blindMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.y = -drop;
      blindGroup.add(roll);
      batchArchitecture(blindGroup);

      this.shophouseBanners.push({ group: bannerGroup, phase: idx * 1.4 });
      this.shophouseBanners.push({ group: blindGroup, phase: idx * 1.4 + 0.8 });

      // 5. Peranakan Encaustic Tile Dado Wainscoting on Inner Wall & Party Returns (娘惹花砖腰线墙裙)
      // Inner arcade wall
      const innerWallMat = new THREE.MeshStandardMaterial({ color: 0xede4d4, roughness: 0.8 });
      const shop = createShopEntrance(
        sh.width, idx, innerWallMat, peranakanTileMat, woodTrimMat, timberDoorMat, goldLeafMat
      );
      house.add(shop.entry);
      this.walkableMeshes.push(shop.floor);

      // Shared bays are open along the length of the five-foot way.
      // The exposed end returns stop at the shopfront to leave a side entrance.
      if (idx === 0 || idx === shophouses.length - 1) {
        const side = idx === 0 ? -1 : 1;
        const returnWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.72), innerWallMat);
        returnWall.position.set(side * (sh.width / 2 - 0.09), 1.35, -0.51);
        house.add(returnWall);
        const dado = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.95), peranakanTileMat);
        dado.rotation.y = -side * Math.PI / 2;
        dado.position.set(side * (sh.width / 2 - 0.185), 0.66, -0.51);
        house.add(dado);
      }

      // Warm interior lantern suspended in arcade bay (key lights on central shophouses)
      if (idx === 1 || idx === 3) {
        const interiorLight = new THREE.PointLight(0xffb84d, 1.15, 11);
        interiorLight.position.set(0, 2.1, -1.5);
        house.add(interiorLight);
        this.pointLights.push(interiorLight);
        this.lampLights.push(interiorLight);
      }

      // Brass lantern fixture with swinging pivot
      const lanternPivot = new THREE.Group();
      lanternPivot.position.set(0, 2.72, -1.5);

      const lanternChain = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 6), ironHingeMat);
      lanternChain.position.y = -0.065;
      lanternPivot.add(lanternChain);
      const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.20, 6), new THREE.MeshStandardMaterial({
        color: 0xe0bf84, emissive: 0xffbe64, emissiveIntensity: 0.48, roughness: 0.44
      }));
      lanternGlass.position.y = -0.275;
      lanternPivot.add(lanternGlass);
      for (const [y, radius] of [[-0.155, 0.141], [-0.392, 0.101]]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius, 0.048, 6), ironHingeMat);
        cap.position.y = y;
        lanternPivot.add(cap);
      }
      for (let rib = 0; rib < 6; rib++) {
        const a = rib * Math.PI / 3;
        const start = new THREE.Vector3(Math.sin(a) * 0.121, -0.174, Math.cos(a) * 0.121);
        const end = new THREE.Vector3(Math.sin(a) * 0.082, -0.375, Math.cos(a) * 0.082);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, start.distanceTo(end), 4), ironHingeMat);
        bar.position.lerpVectors(start, end, 0.5);
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), start.sub(end).normalize());
        lanternPivot.add(bar);
      }
      batchArchitecture(lanternPivot);

      house.add(lanternPivot);
      this.shophouseLanternPivots.push(lanternPivot);

      // Traditional gold-embossed signboard above arcade (proud of corbels so zero overlap!)
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width * 0.68, 0.68, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x1c140d, roughness: 0.85 })
      );
      signBoard.position.set(0, 2.78, -3.28);
      house.add(signBoard);

      const signFace = new THREE.Mesh(
        new THREE.PlaneGeometry(sh.width * 0.66, 0.64),
        new THREE.MeshStandardMaterial({
          map: getShophouseSignTexture(sh.nameZh, sh.nameEn, sh.signColor),
          roughness: 0.35,
          metalness: 0.25,
          side: THREE.DoubleSide
        })
      );
      signFace.rotation.y = Math.PI;
      signFace.position.set(0, 2.78, -3.35);
      house.add(signFace);

      // -------------------------------------------------------------
      // B. Upper Floor Architecture & Double Cornices (巴洛克立面与双层线脚)
      // -------------------------------------------------------------
      // 1. Upper Floor Main Building Volume & Ground-Floor Rear Courtyard Volume
      const upperHeight = sh.height - 2.8;
      const windowXCoords = idx === 2 ? [-sh.width * 0.30, 0, sh.width * 0.30] : [-sh.width * 0.25, sh.width * 0.25];
      const windowY = 4.45 + (idx === 1 ? 0.2 : 0);
      house.add(createShopFrontWall(sh.width, sh.height, windowXCoords, windowY, idx === 2 ? 0.85 : 1, facadeMat, woodTrimMat));
      const rearEnd = Math.min(17.4, quay.southEdge - quay.marketZ - 0.8);
      house.add(createShopRearWing(sh.width, rearEnd, idx, facadeMat, woodTrimMat, roofTileMat, terraRoofRidgeMat, ironHingeMat));

      // Rear Street / Courtyard Facade Detailing (+Z face at z = +3.1) for Bird's-Eye Panorama
      const rearTileDado = new THREE.Mesh(
        new THREE.PlaneGeometry(sh.width - 0.1, 0.95),
        peranakanTileMat
      );
      rearTileDado.position.set(0, 0.62, 3.12);
      house.add(rearTileDado);

      const rearDadoRail = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.06, 0.08, 0.08),
        woodTrimMat
      );
      rearDadoRail.position.set(0, 1.12, 3.13);
      house.add(rearDadoRail);

      // Rear arched timber courtyard doorway & casing
      const rearDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.05), timberDoorMat);
      rearDoor.position.set(0, 1.18, 3.16);
      house.add(rearDoor);

      const rearDoorCasing = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.18, 0.08), woodTrimMat);
      rearDoorCasing.position.set(0, 1.20, 3.11);
      house.add(rearDoorCasing);

      // Rear lower & upper molded plaster cornices
      const rearBeltCornice = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.24, 0.18, 0.28),
        accentMat
      );
      rearBeltCornice.position.set(0, 3.12, 3.14);
      house.add(rearBeltCornice);

      const rearCrownCornice = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.32, 0.22, 0.36),
        accentMat
      );
      rearCrownCornice.position.set(0, sh.height + 0.14, 3.18);
      house.add(rearCrownCornice);

      // Rear vertical plaster pilasters for architectural bay rhythm (+Z face)
      for (const rpx of [-sh.width * 0.48, 0, sh.width * 0.48]) {
        const rearPilaster = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, upperHeight - 0.15, 0.14),
          trimMat
        );
        rearPilaster.position.set(rpx, 2.8 + upperHeight * 0.5, 3.12);
        house.add(rearPilaster);
      }

      // Rear upper-story Peranakan louvered shutter windows (+Z face, positioned cleanly below roof eaves)
      for (const rwx of [-sh.width * 0.24, sh.width * 0.24]) {
        const rWin = new THREE.Group();
        rWin.position.set(rwx, 3.98, 3.12);

        const rSill = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.24), trimMat);
        rSill.position.set(0, -0.76, 0.04);
        rWin.add(rSill);

        const rArchitrave = new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.44, 0.08), accentMat);
        rWin.add(rArchitrave);

        const rPane = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.26), windowGlowMat);
        rPane.position.set(0, 0, 0.05);
        rWin.add(rPane);

        const rFanArch = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.052, 8, 16, Math.PI), trimMat);
        rFanArch.position.set(0, 0.66, 0.05);
        rWin.add(rFanArch);

        for (const lSide of [-1, 1]) {
          const rShutter = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.26, 0.05), woodShutterMat);
          rShutter.position.set(lSide * 0.54, 0, 0.07);
          rShutter.rotation.y = lSide * -0.26;
          rWin.add(rShutter);
        }
        batchArchitecture(rWin);
        house.add(rWin);
      }

      // 2. Lower Entablature Cornice (层间线脚与斗拱托臂)
      const lowerCorniceBeam = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.24, 0.16, 0.38),
        accentMat
      );
      lowerCorniceBeam.position.set(0, 3.22, -3.16);
      house.add(lowerCorniceBeam);

      const lowerCorniceDrip = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.32, 0.1, 0.44),
        trimMat
      );
      lowerCorniceDrip.position.set(0, 3.32, -3.18);
      house.add(lowerCorniceDrip);

      // Dentil course beneath lower cornice
      for (let dx = -sh.width / 2 + 0.3; dx <= sh.width / 2 - 0.3; dx += 0.38) {
        const dentil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.12), trimMat);
        dentil.position.set(dx, 3.12, -3.22);
        house.add(dentil);
      }

      // Carved Corbel Brackets supporting lower entablature
      for (const bx of [-sh.width * 0.42, 0, sh.width * 0.42]) {
        const corbel1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.3), accentMat);
        corbel1.position.set(bx, 3.05, -3.15);
        house.add(corbel1);

        const corbel2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.22), trimMat);
        corbel2.position.set(bx, 2.92, -3.1);
        house.add(corbel2);
      }

      // 3. Flanking Classical Pilasters with Plinths and Corinthian Capitals
      for (const px of [-sh.width / 2 + 0.22, sh.width / 2 - 0.22]) {
        // Plinth pedestal
        const pilasterPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.22), accentMat);
        pilasterPlinth.position.set(px, 3.52, -3.18);
        house.add(pilasterPlinth);

        // Shaft with recessed center flute
        const shaftH = upperHeight - 1.1;
        const pilasterShaft = new THREE.Mesh(new THREE.BoxGeometry(0.34, shaftH, 0.16), facadeMat);
        pilasterShaft.position.set(px, 3.7 + shaftH / 2, -3.16);
        pilasterShaft.castShadow = true;
        house.add(pilasterShaft);

        const flute = new THREE.Mesh(new THREE.BoxGeometry(0.18, shaftH - 0.25, 0.06), accentMat);
        flute.position.set(px, 3.7 + shaftH / 2, -3.22);
        house.add(flute);

        // Molded Capital
        const capital = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.26), trimMat);
        capital.position.set(px, sh.height - 0.35, -3.18);
        house.add(capital);

        const capitalAbacus = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.28), accentMat);
        capitalAbacus.position.set(px, sh.height - 0.22, -3.19);
        house.add(capitalAbacus);
      }

      // 4. Upper Crown Cornice & Carved Modillions (顶层挑檐与檐口斗拱)
      const upperFrieze = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.16, 0.28, 0.22),
        accentMat
      );
      upperFrieze.position.set(0, sh.height - 0.14, -3.16);
      house.add(upperFrieze);

      // Modillion brackets under the heavy crown cornice
      for (let mx = -sh.width / 2 + 0.4; mx <= sh.width / 2 - 0.4; mx += 0.48) {
        const modillion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.24), trimMat);
        modillion.position.set(mx, sh.height + 0.02, -3.22);
        house.add(modillion);
      }

      const crownCornice = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.38, 0.22, 0.52),
        accentMat
      );
      crownCornice.position.set(0, sh.height + 0.18, -3.28);
      crownCornice.castShadow = true;
      house.add(crownCornice);

      // A glazed frieze sits between two projecting lime mouldings.
      const friezeY = sh.height - 0.56;
      const band = new THREE.Mesh(new THREE.PlaneGeometry(sh.width - 0.34, 0.42), peranakanTileMat);
      band.rotation.y = Math.PI;
      band.position.set(0, friezeY, -3.15);
      for (const dy of [-0.25, 0.25]) {
        const lip = new THREE.Mesh(new THREE.BoxGeometry(sh.width + 0.08, 0.065, 0.22), trimMat);
        lip.position.set(0, friezeY + dy, -3.13);
        house.add(lip);
      }
      house.add(band);

      // -------------------------------------------------------------
      // C. Authentic French Louvered Shutters & Fanlights (百叶折页窗与明窗)
      // -------------------------------------------------------------

      for (const wx of windowXCoords) {
        const winGroup = new THREE.Group();
        winGroup.position.set(wx, windowY, -3.12);
        if (idx === 2) winGroup.scale.x = 0.85;

        // 1. Projecting molded window sill with supporting mini-corbels
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.16, 0.3), trimMat);
        sill.position.set(0, -1.0, -0.06);
        sill.castShadow = true;
        winGroup.add(sill);

        for (const sx of [-0.52, 0.52]) {
          const sillCorbel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.18), accentMat);
          sillCorbel.position.set(sx, -1.14, -0.02);
          winGroup.add(sillCorbel);
        }

        // 2. Architrave jamb moldings
        for (const jx of [-0.72, 0.72]) {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 0.14), accentMat);
          jamb.position.set(jx, -0.05, -0.01);
          winGroup.add(jamb);
        }

        // 3. Rectangular window opening with warm interior amber glow (facing -Z riverfront!)
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.29, 1.86), windowGlowMat);
        pane.rotation.y = Math.PI;
        pane.position.set(0, -0.05, 0.25);
        winGroup.add(pane);
        const sash = new THREE.Mesh(new THREE.BoxGeometry(0.036, 1.78, 0.05), woodTrimMat);
        sash.position.set(0, -0.05, 0.215);
        winGroup.add(sash);
        for (const y of [-0.52, 0.29]) {
          const glazingBar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.028, 0.045), woodTrimMat);
          glazingBar.position.set(0, y, 0.211);
          winGroup.add(glazingBar);
        }
        const guard = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.064, 0.11), woodTrimMat);
        guard.position.set(0, -0.22, 0.105);
        winGroup.add(guard);
        const balusterGeo = new THREE.LatheGeometry([
          new THREE.Vector2(0.022, 0), new THREE.Vector2(0.025, 0.07),
          new THREE.Vector2(0.014, 0.22), new THREE.Vector2(0.035, 0.37),
          new THREE.Vector2(0.015, 0.51), new THREE.Vector2(0.023, 0.67)
        ], 7);
        for (let bar = 0; bar < 7; bar++) {
          const baluster = new THREE.Mesh(balusterGeo, woodTrimMat);
          baluster.position.set((bar - 3) * 0.155, -0.92, 0.105);
          winGroup.add(baluster);
        }


        // 4. Semi-Circular Sunburst Fanlight Transom (半圆太阳辐射纹明窗)
        const fanlightY = 0.85;
        const fanArch = new THREE.Mesh(
          new THREE.TorusGeometry(0.58, 0.06, 8, 20, Math.PI),
          accentMat
        );
        fanArch.position.set(0, fanlightY, -0.05);
        winGroup.add(fanArch);

        // Glowing fanlight glass pane facing -Z riverfront
        const fanGlass = new THREE.Mesh(
          new THREE.CircleGeometry(0.60, 20, 0, Math.PI),
          fanlightGlowMat
        );
        fanGlass.rotation.y = Math.PI;
        fanGlass.position.set(0, fanlightY, 0.25);
        winGroup.add(fanGlass);

        // Keystone atop fanlight arch
        const fanKeystone = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.16), trimMat);
        fanKeystone.position.set(0, fanlightY + 0.6, -0.06);
        winGroup.add(fanKeystone);

        // Sunburst radial wooden spokes (7 rays proud on -Z front face)
        const fanHub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12, 1, false, 0, Math.PI),
          woodTrimMat
        );
        fanHub.rotation.x = -Math.PI / 2;
        fanHub.position.set(0, fanlightY, -0.05);
        winGroup.add(fanHub);

        const rayAngles = [0.26, 0.65, 1.05, 1.57, 2.09, 2.49, 2.88];
        for (const ang of rayAngles) {
          const spokeLen = 0.52;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, spokeLen, 0.03), woodTrimMat);
          spoke.position.set(
            Math.cos(ang) * (spokeLen / 2 + 0.06),
            fanlightY + Math.sin(ang) * (spokeLen / 2 + 0.06),
            -0.055
          );
          spoke.rotation.z = ang - Math.PI / 2;
          winGroup.add(spoke);
        }

        // Horizontal transom bar separating fanlight from lower shutters
        const transomBar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 0.12), woodTrimMat);
        transomBar.position.set(0, fanlightY - 0.04, -0.06);
        winGroup.add(transomBar);

        // 5. 3D French Louvered Shutters opening outward toward -Z riverfront!
        const leafW = 0.56;
        const leafH = 1.62;

        const shutterLeaves = [
          { side: -1, angle: 0.57 + idx * 0.23 + (wx < 0 ? 0.45 : 0), hingeX: -0.58 }, // Left leaf swung outward toward -Z
          { side: 1, angle: -0.45 - (idx % 2) * 0.76 - (wx > 0 ? 0.54 : 0), hingeX: 0.58 }   // Right leaf swung outward toward -Z
        ];

        for (const leafCfg of shutterLeaves) {
          const shutterLeaf = new THREE.Group();
          shutterLeaf.position.set(leafCfg.hingeX, -0.15, -0.04);
          shutterLeaf.rotation.y = leafCfg.angle;

          const panelGroup = new THREE.Group();
          panelGroup.position.set(-leafCfg.side * (leafW / 2), 0, 0);

          // Outer beveled frame stiles and rails
          const stileW = 0.07;
          const leftStile = new THREE.Mesh(new THREE.BoxGeometry(stileW, leafH, 0.05), woodShutterMat);
          leftStile.position.set(-leafW / 2 + stileW / 2, 0, 0);
          panelGroup.add(leftStile);

          const rightStile = new THREE.Mesh(new THREE.BoxGeometry(stileW, leafH, 0.05), woodShutterMat);
          rightStile.position.set(leafW / 2 - stileW / 2, 0, 0);
          panelGroup.add(rightStile);

          const topRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, stileW, 0.05), woodShutterMat);
          topRail.position.set(0, leafH / 2 - stileW / 2, 0);
          panelGroup.add(topRail);

          const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.12, 0.05), woodShutterMat);
          bottomRail.position.set(0, -leafH / 2 + 0.06, 0);
          panelGroup.add(bottomRail);

          // Intermediate lock rail
          const midRail = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.08, 0.05), woodShutterMat);
          midRail.position.set(0, 0, 0);
          panelGroup.add(midRail);

          const slatGeo = new THREE.BoxGeometry(leafW - stileW * 2 - 0.006, 0.014, 0.108);
          for (const firstY of [-0.645, 0.092]) {
            for (let row = 0; row < 9; row++) {
              const blade = new THREE.Mesh(slatGeo, woodShutterMat);
              blade.position.y = firstY + row * 0.076;
              blade.rotation.x = 0.72;
              panelGroup.add(blade);
            }
          }

          shutterLeaf.add(panelGroup);

          // 3 Wrought-iron strap hinge plates with pivot pins
          for (const hy of [leafH * 0.38, 0.0, -leafH * 0.38]) {
            const hingeStrap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.024, 0.018), ironHingeMat);
            hingeStrap.position.set(-leafCfg.side * 0.05, hy, 0.02);
            shutterLeaf.add(hingeStrap);

            const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.045, 8), ironHingeMat);
            hingePin.position.set(0, hy, 0.02);
            shutterLeaf.add(hingePin);
          }

          winGroup.add(shutterLeaf);
        }

        batchArchitecture(winGroup);
        house.add(winGroup);
      }

      // -------------------------------------------------------------
      // D. Baroque & Eclectic Decorative Pediments (山花立面与浮雕徽章)
      // -------------------------------------------------------------
      const pedimentGroup = new THREE.Group();
      pedimentGroup.position.set(0, sh.height + 0.28, -3.22);

      if (idx === 0) {
        // Shop 1: 同德堂药行 (Tong De Tang) - Baroque Segmental Arched Pediment (flush XY extrusion!)
        const archR = sh.width * 0.32;
        const paraShape = new THREE.Shape();
        paraShape.moveTo(-sh.width * 0.46, 0);
        paraShape.lineTo(sh.width * 0.46, 0);
        paraShape.lineTo(sh.width * 0.46, 0.36);
        paraShape.lineTo(archR, 0.36);
        paraShape.absarc(0, 0.36, archR, 0, Math.PI, false);
        paraShape.lineTo(-sh.width * 0.46, 0.36);
        paraShape.closePath();

        const paraGeo = new THREE.ExtrudeGeometry(paraShape, {
          depth: 0.24,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.02,
          bevelSegments: 2,
          curveSegments: 24
        });
        paraGeo.translate(0, 0, -0.12);
        const archedParapet = new THREE.Mesh(paraGeo, accentMat);
        pedimentGroup.add(archedParapet);

        const archedMolding = new THREE.Mesh(
          new THREE.TorusGeometry(archR, 0.065, 8, 24, Math.PI),
          trimMat
        );
        archedMolding.position.set(0, 0.36, -0.14);
        pedimentGroup.add(archedMolding);

        // Herbal relief medallion crest on -Z riverfront face
        const crestMedallion = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.46, 0.08, 24),
          crestMat
        );
        crestMedallion.rotation.x = -Math.PI / 2;
        crestMedallion.position.set(0, 0.86, -0.15);
        pedimentGroup.add(crestMedallion);

        // Flanking urn finials on corner parapets
        for (const ux of [-sh.width / 2 + 0.25, sh.width / 2 - 0.25]) {
          const urnBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.35, 0.38), accentMat);
          urnBase.position.set(ux, 0.2, 0);
          pedimentGroup.add(urnBase);

          const urnBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.32, 10), trimMat);
          urnBody.position.set(ux, 0.52, 0);
          pedimentGroup.add(urnBody);

          const urnTop = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), goldLeafMat);
          urnTop.position.set(ux, 0.72, 0);
          pedimentGroup.add(urnTop);
        }
      } else if (idx === 1) {
        // Shop 2: 源发号香料行 (Guan Huat Spice) - Stepped Dutch-Baroque Gable Pediment
        const step1 = new THREE.Mesh(new THREE.BoxGeometry(sh.width * 0.85, 0.5, 0.24), accentMat);
        step1.position.set(0, 0.25, 0);
        pedimentGroup.add(step1);

        const step2 = new THREE.Mesh(new THREE.BoxGeometry(sh.width * 0.58, 0.5, 0.24), facadeMat);
        step2.position.set(0, 0.75, 0);
        pedimentGroup.add(step2);

        const step3 = new THREE.Mesh(new THREE.BoxGeometry(sh.width * 0.34, 0.45, 0.24), accentMat);
        step3.position.set(0, 1.22, 0);
        pedimentGroup.add(step3);

        // Volute scrolls on flanks
        for (const vx of [-sh.width * 0.36, sh.width * 0.36]) {
          const volute = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16, Math.PI), trimMat);
          volute.rotation.z = vx < 0 ? Math.PI / 2 : -Math.PI / 2;
          volute.position.set(vx, 0.5, 0.05);
          pedimentGroup.add(volute);
        }

        // Circular louvered oculus with spice crest on -Z riverfront face
        const spiceCrest = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24),
          crestMat
        );
        spiceCrest.rotation.x = -Math.PI / 2;
        spiceCrest.position.set(0, 0.75, -0.15);
        pedimentGroup.add(spiceCrest);

        // Carved pineapple / nutmeg finial at apex
        const pineBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.15, 8), trimMat);
        pineBase.position.set(0, 1.52, 0);
        pedimentGroup.add(pineBase);

        const pineFinial = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18), goldLeafMat);
        pineFinial.position.set(0, 1.72, 0);
        pedimentGroup.add(pineFinial);
      } else if (idx === 2) {
        // Shop 3: 南洋航运 (Nanyang Shipping) - Neoclassical Triangular Pediment (true extruded triangle!)
        const pedBase = new THREE.Mesh(new THREE.BoxGeometry(sh.width + 0.15, 0.32, 0.26), accentMat);
        pedBase.position.set(0, 0.16, 0);
        pedimentGroup.add(pedBase);

        const triHalfW = sh.width * 0.45;
        const triHeight = 1.22;
        const triShape = new THREE.Shape();
        triShape.moveTo(-triHalfW, 0);
        triShape.lineTo(triHalfW, 0);
        triShape.lineTo(0, triHeight);
        triShape.closePath();
        const triGeo = new THREE.ExtrudeGeometry(triShape, {
          depth: 0.22,
          bevelEnabled: true,
          bevelThickness: 0.025,
          bevelSize: 0.025,
          bevelSegments: 2
        });
        triGeo.translate(0, 0, -0.11);
        const pedTympanum = new THREE.Mesh(triGeo, facadeMat);
        pedTympanum.position.set(0, 0.32, 0);
        pedimentGroup.add(pedTympanum);

        // Raking cornices framing the triangular pediment
        const rakeLen = Math.hypot(triHalfW, triHeight) + 0.08;
        const rakeAng = Math.atan2(triHeight, triHalfW);
        for (const side of [-1, 1]) {
          const rake = new THREE.Mesh(new THREE.BoxGeometry(rakeLen, 0.11, 0.30), trimMat);
          rake.position.set(side * triHalfW * 0.5, 0.32 + triHeight * 0.5, -0.02);
          rake.rotation.z = side < 0 ? rakeAng : -rakeAng;
          pedimentGroup.add(rake);
        }

        // Maritime crest medallion (anchor & helm) on -Z riverfront face
        const maritimeCrest = new THREE.Mesh(
          new THREE.CylinderGeometry(0.40, 0.40, 0.08, 24),
          crestMat
        );
        maritimeCrest.rotation.x = -Math.PI / 2;
        maritimeCrest.position.set(0, 0.72, -0.15);
        pedimentGroup.add(maritimeCrest);

        // Apex acroterion
        const apexAcroterion = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), trimMat);
        apexAcroterion.position.set(0, 1.66, 0);
        pedimentGroup.add(apexAcroterion);
      } else {
        // Shop 4: 合兴茶庄 (Hop Hing Tea House) - Swan-Neck Scrolled Baroque Pediment
        const baseBeam = new THREE.Mesh(new THREE.BoxGeometry(sh.width + 0.1, 0.35, 0.24), accentMat);
        baseBeam.position.set(0, 0.18, 0);
        pedimentGroup.add(baseBeam);

        // Dual S-curve swan neck volute scrolls
        for (const sx of [-1, 1]) {
          const scroll1 = new THREE.Mesh(
            new THREE.TorusGeometry(0.65, 0.08, 8, 16, Math.PI * 0.8),
            trimMat
          );
          scroll1.rotation.z = sx < 0 ? -0.4 : Math.PI + 0.4;
          scroll1.position.set(sx * 1.3, 0.75, -0.06);
          pedimentGroup.add(scroll1);
        }

        // Central pedestal with antique celadon tea urn finial
        const teaPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.26), accentMat);
        teaPedestal.position.set(0, 0.55, 0);
        pedimentGroup.add(teaPedestal);

        const teaCrest = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.08, 24),
          crestMat
        );
        teaCrest.rotation.x = -Math.PI / 2;
        teaCrest.position.set(0, 0.55, -0.15);
        pedimentGroup.add(teaCrest);

        // Celadon porcelain tea urn
        const teaUrnBody = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 12),
          new THREE.MeshStandardMaterial({ color: 0x76a08d, roughness: 0.25, metalness: 0.1 })
        );
        teaUrnBody.position.set(0, 1.15, 0);
        pedimentGroup.add(teaUrnBody);

        const teaUrnLid = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.18, 10), goldLeafMat);
        teaUrnLid.position.set(0, 1.42, 0);
        pedimentGroup.add(teaUrnLid);
      }

      pedimentGroup.scale.y = [0.70, 0.88, 0.83, 0.85][idx];
      house.add(pedimentGroup);

      // -------------------------------------------------------------
      // E. Classical Chinese Interlocking Roof Tiles & Swept Ridge (筒瓦坡屋顶与起翘脊)
      // -------------------------------------------------------------
      const roofGroup = new THREE.Group();
      roofGroup.position.set(0, sh.height + 0.18, 0);

      // Both slopes meet the ridge at z=0 and reach the outside of the walls.
      const roofRun = 3.43;
      const roofPitch = 0.38;
      const eaveY = 0.12;
      const ridgeY = eaveY + roofRun * Math.tan(roofPitch);
      for (const side of [-1, 1]) {
        const slope = createClayTilePitch(sh.width - 0.08, roofRun, roofPitch, roofTileMat);
        slope.rotation.y = side === 1 ? 0 : Math.PI;
        slope.position.y = ridgeY;
        roofGroup.add(slope);
      }

      // 3. Minnan Swept Ridge Beam & Stepped Gable Firewall Parapets (起翘屋脊与马头封火山墙)
      const ridgeBeam = new THREE.Mesh(
        new THREE.BoxGeometry(sh.width + 0.4, 0.26, 0.36),
        terraRoofRidgeMat
      );
      ridgeBeam.position.set(0, ridgeY + 0.05, 0);
      roofGroup.add(ridgeBeam);

      // Stepped gable party-wall enclosures closing the triangular attic voids on left & right ends
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-roofRun, -0.18);
      gableShape.lineTo(roofRun, -0.18);
      gableShape.lineTo(roofRun, eaveY + 0.16);
      gableShape.lineTo(0, ridgeY + 0.21);
      gableShape.lineTo(-roofRun, eaveY + 0.16);
      gableShape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
        depth: 0.18,
        bevelEnabled: false
      });
      gableGeo.translate(0, 0, -0.09);
      gableGeo.rotateY(Math.PI / 2);

      for (const gx of [-sh.width / 2, sh.width / 2]) {
        const gableWall = new THREE.Mesh(gableGeo, facadeMat);
        gableWall.castShadow = true;
        gableWall.receiveShadow = true;
        gableWall.position.set(gx, 0, 0);
        roofGroup.add(gableWall);

        const gableCoping = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.44), accentMat);
        gableCoping.position.set(gx, ridgeY + 0.18, 0);
        roofGroup.add(gableCoping);

        const acroterion = new THREE.Mesh(
          new THREE.TorusGeometry(0.22, 0.052, 8, 16, Math.PI * 1.35),
          goldLeafMat
        );
        acroterion.rotation.z = gx < 0 ? 0.3 : Math.PI - 0.3;
        acroterion.position.set(gx, ridgeY + 0.44, 0);
        roofGroup.add(acroterion);
      }

      batchArchitecture(roofGroup);
      house.add(roofGroup);

      // -------------------------------------------------------------
      // F. Storefront Specific Props (各店特色器物)
      // -------------------------------------------------------------
      if (idx === 0) {
        // The dried double gourd is tied to an arcade joist by its narrow neck.
        const gourd = new THREE.Mesh(new THREE.LatheGeometry([
          new THREE.Vector2(0.012, 0), new THREE.Vector2(0.08, 0.023),
          new THREE.Vector2(0.104, 0.085), new THREE.Vector2(0.095, 0.15),
          new THREE.Vector2(0.043, 0.204), new THREE.Vector2(0.037, 0.227),
          new THREE.Vector2(0.071, 0.269), new THREE.Vector2(0.065, 0.321),
          new THREE.Vector2(0.022, 0.365), new THREE.Vector2(0.012, 0.40)
        ], 14), new THREE.MeshStandardMaterial({ color: 0x9d603d, roughness: 0.69 }));
        gourd.position.set(-1.42, 2.04, -1.5);
        house.add(gourd);
        const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 5), woodTrimMat);
        tie.position.set(-1.42, 2.54, -1.5);
        house.add(tie);
      } else if (idx === 2) {
        // 南洋航运: Brass Ship's Bell & Marine Barometer
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 12), goldLeafMat);
        bell.position.set(colXCoords[0] + 0.25, 2.05, -2.75);
        house.add(bell);

        const bellClapper = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), goldLeafMat);
        bellClapper.position.set(colXCoords[0] + 0.25, 1.92, -2.75);
        house.add(bellClapper);

        // Brass ship's barometer
        const barometer = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), goldLeafMat);
        barometer.rotation.x = Math.PI / 2;
        barometer.position.set(-2.06, 1.72, -0.185);
        house.add(barometer);
      } else if (idx === 3) {
        // 合兴茶庄: Framed Peranakan Teakwood Tea-Caddy Display Cabinet (replaces floating plank!)
        const teaCabinet = new THREE.Group();
        teaCabinet.position.set(2.25, 1.52, -0.15);

        const cabBack = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.02, 0.04), woodTrimMat);
        teaCabinet.add(cabBack);

        const cabTopCrown = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.09, 0.24), woodTrimMat);
        cabTopCrown.position.set(0, 0.52, -0.08);
        teaCabinet.add(cabTopCrown);

        for (const sy of [-0.46, 0.02]) {
          const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 0.22), woodTrimMat);
          shelfBoard.position.set(0, sy, -0.07);
          teaCabinet.add(shelfBoard);
        }

        for (const sx of [-0.56, 0.56]) {
          const stile = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.02, 0.20), woodTrimMat);
          stile.position.set(sx, 0, -0.06);
          teaCabinet.add(stile);
        }

        const celadonMat = new THREE.MeshStandardMaterial({ color: 0x6e9987, roughness: 0.26, metalness: 0.1 });
        const pewterMat = new THREE.MeshStandardMaterial({ color: 0x8f999c, roughness: 0.32, metalness: 0.72 });
        for (const [rowIdx, ry] of [[0, -0.32], [1, 0.16]] as const) {
          for (let t = 0; t < 3; t++) {
            const jx = -0.34 + t * 0.34;
            const teaJar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.078, 0.084, 0.22, 12),
              (rowIdx + t) % 2 === 0 ? celadonMat : pewterMat
            );
            teaJar.position.set(jx, ry, -0.08);
            teaCabinet.add(teaJar);

            const jarLid = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.086, 0.045, 12), goldLeafMat);
            jarLid.position.set(jx, ry + 0.13, -0.08);
            teaCabinet.add(jarLid);
          }
        }
        house.add(teaCabinet);
      }

      // Keep the live hinges, swinging lights and the raycast floor independent.
      house.remove(bannerGroup, blindGroup, lanternPivot);
      batchArchitecture(house, [arcadeFloor, shop.floor]);
      house.add(bannerGroup, blindGroup, lanternPivot);
      shophouseGroup.add(house);
    });

    // Procedural Spice Arcade Props under Guan Huat Spice arcade at (-6.20, 1.20, 14.00)
    const spiceArcadeSpot = new THREE.Group();
    spiceArcadeSpot.position.set(visits["guan-huat"].x + 2.05, 0.2, -0.96);

    const burlapMat = new THREE.MeshStandardMaterial({ color: 0x9c8159, roughness: 0.95 });
    const spiceWoodMat = new THREE.MeshStandardMaterial({ color: 0x543c28, roughness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.85 });

    // 1. Nutmeg burlap sack (plump base with gathered neck)
    const nutmegSack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), burlapMat);
    nutmegSack.scale.set(1.1, 0.75, 0.95);
    nutmegSack.position.set(-0.65, 0.24, -0.4);
    nutmegSack.castShadow = true;
    spiceArcadeSpot.add(nutmegSack);

    // 2. Open pepper sack with dark peppercorns visible
    const pepperSack = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 12), burlapMat);
    pepperSack.position.set(-0.25, 0.21, -0.45);
    pepperSack.castShadow = true;
    spiceArcadeSpot.add(pepperSack);

    const pepperSurface = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0x221d18, roughness: 0.9 })
    );
    pepperSurface.rotation.x = -Math.PI / 2;
    pepperSurface.position.set(-0.25, 0.421, -0.45);
    spiceArcadeSpot.add(pepperSurface);

    // 3. Wooden spice crate with iron straps
    const spiceCrate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.48), spiceWoodMat);
    spiceCrate.position.set(0.45, 0.21, -0.4);
    spiceCrate.castShadow = true;
    spiceArcadeSpot.add(spiceCrate);

    // 4. Merchant's antique balance scale on small wooden bench
    const scaleBench = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.35), spiceWoodMat);
    scaleBench.position.set(0.0, 0.15, 0.5);
    spiceArcadeSpot.add(scaleBench);

    const scalePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.35, 8), brassMat);
    scalePillar.position.set(0.0, 0.45, 0.5);
    spiceArcadeSpot.add(scalePillar);

    const scaleBeam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.02), brassMat);
    scaleBeam.position.set(0.0, 0.62, 0.5);
    spiceArcadeSpot.add(scaleBeam);

    // Two suspended pans leave the purpose of the tabletop balance visible at eye level.
    for (const side of [-1, 1]) {
      const panX = side * 0.185;
      const pan = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.012, 0), new THREE.Vector2(0.075, 0.014), new THREE.Vector2(0.09, 0.032)
      ], 12), brassMat);
      pan.position.set(panX, 0.42, 0.5);
      spiceArcadeSpot.add(pan);
      for (let k = 0; k < 3; k++) {
        const a = k * Math.PI * 2 / 3;
        const from = new THREE.Vector3(panX, 0.61, 0.5);
        const to = new THREE.Vector3(panX + Math.sin(a) * 0.085, 0.451, 0.5 + Math.cos(a) * 0.085);
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, from.distanceTo(to), 4), brassMat);
        wire.position.lerpVectors(from, to, 0.5);
        wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.sub(to).normalize());
        spiceArcadeSpot.add(wire);
      }
    }
    batchArchitecture(spiceArcadeSpot);
    shophouseGroup.add(spiceArcadeSpot);

    // --------------------------------------------------------------
    // 4.1 - 4.3 Quayside Promenade Streetscape (Decoupled to World Space)
    // --------------------------------------------------------------
    const quaysideGroup = new THREE.Group();
    quaysideGroup.position.set(0, 1.0, 0); // Sits at south bank ground elevation Y = 1.0

    // 4.1 Quayside Outdoor Dining: Striped Parasols & Bistro Tables
    const parasolColors = [0xbf3b3b, 0x2e6648];
    const parasolPositions = [[-15.7, quay.marketZ - 8.4], [9.8, quay.marketZ - 7.6]];

    parasolPositions.forEach(([px, pz], i) => {
      const cafeSpot = new THREE.Group();
      cafeSpot.position.set(px, 0, pz);

      // Striped umbrella canopy with shadow casting
      const canopy = createCafeParasol(parasolColors[i]);
      canopy.position.y = 2.38;
      this.parasolCanopies.push(canopy);
      cafeSpot.add(canopy);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8),
        woodShutterMat
      );
      pole.position.y = 1.2;
      cafeSpot.add(pole);

      // Round marble bistro table with cast-iron tripod pedestal & brass rim
      const marbleMat = new THREE.MeshStandardMaterial({ color: 0xebe8e0, roughness: 0.28, metalness: 0.05 });
      const ironBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e2220, roughness: 0.55, metalness: 0.7 });
      const caneSeatMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.8 });
      const brassRimMat = new THREE.MeshStandardMaterial({ color: 0xc89e3c, roughness: 0.32, metalness: 0.82 });

      const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.045, 20), marbleMat);
      tableTop.position.y = 0.78;
      tableTop.castShadow = true;
      tableTop.receiveShadow = true;
      cafeSpot.add(tableTop);

      const tableRim = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.018, 8, 24), brassRimMat);
      tableRim.rotation.x = Math.PI / 2;
      tableRim.position.y = 0.78;
      cafeSpot.add(tableRim);

      const tablePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.74, 10), ironBaseMat);
      tablePedestal.position.y = 0.39;
      tablePedestal.castShadow = true;
      cafeSpot.add(tablePedestal);

      const tableFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.05, 12), ironBaseMat);
      tableFoot.position.y = 0.025;
      cafeSpot.add(tableFoot);

      // Porcelain Kopi-O cups & saucers on table
      for (const cx of [-0.22, 0.24]) {
        const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.014, 12), marbleMat);
        saucer.position.set(cx, 0.81, 0.12 * (cx > 0 ? 1 : -1));
        cafeSpot.add(saucer);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.065, 10), marbleMat);
        cup.position.set(cx, 0.845, 0.12 * (cx > 0 ? 1 : -1));
        cafeSpot.add(cup);
      }

      // Authentic Thonet-style Bentwood Bistro Chairs around table
      for (let c = 0; c < 2; c++) {
        const chairGroup = new THREE.Group();
        const dir = c === 0 ? -1 : 1;
        chairGroup.position.set(dir * 0.86, 0, 0);
        chairGroup.rotation.y = dir * (Math.PI / 2);

        // Circular woven rattan cane seat & bentwood frame ring
        const seatDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.026, 16), caneSeatMat);
        seatDisc.position.y = 0.46;
        seatDisc.castShadow = true;
        chairGroup.add(seatDisc);

        const seatRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.018, 8, 18), woodShutterMat);
        seatRim.rotation.x = Math.PI / 2;
        seatRim.position.y = 0.46;
        chairGroup.add(seatRim);

        // Lower bentwood circular leg-stretcher hoop
        const stretcherRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 16), woodShutterMat);
        stretcherRing.rotation.x = Math.PI / 2;
        stretcherRing.position.y = 0.18;
        chairGroup.add(stretcherRing);

        // 4 tapered splayed cylindrical legs
        for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.011, 0.46, 8), woodShutterMat);
          leg.position.set(lx, 0.23, lz);
          leg.rotation.z = lx * 0.18;
          leg.rotation.x = -lz * 0.18;
          leg.castShadow = true;
          chairGroup.add(leg);
        }

        // Steam-bent arched backrest outer loop & inner hoop
        const backArch = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.018, 8, 16, Math.PI), woodShutterMat);
        backArch.position.set(0, 0.70, -0.19);
        backArch.rotation.x = -0.10;
        backArch.castShadow = true;
        chairGroup.add(backArch);

        for (const postX of [-0.20, 0.20]) {
          const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.26, 8), woodShutterMat);
          backPost.position.set(postX, 0.58, -0.18);
          backPost.rotation.x = -0.10;
          chairGroup.add(backPost);
        }

        const innerHeart = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 14), woodShutterMat);
        innerHeart.position.set(0, 0.72, -0.20);
        innerHeart.rotation.x = -0.10;
        chairGroup.add(innerHeart);

        cafeSpot.add(chairGroup);
      }

      quaysideGroup.add(cafeSpot);
    });

    // 4.2 Carved Timber & Terracotta Flower Planter Boxes with Lush Bougainvillea Shrubs
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x4a3224, roughness: 0.82 });
    const planterTrimMat = new THREE.MeshStandardMaterial({ color: 0x6b4832, roughness: 0.72 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.95 });
    const windowBoxFlowers = createBougainvillea(1911);
    for (const bx of [-13.2, 8.1]) {
      const planterGroup = new THREE.Group();
      planterGroup.position.set(bx, 0, quay.marketZ - 6.5);

      const planterBox = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.46, 0.56), planterMat);
      planterBox.position.y = 0.23;
      planterBox.castShadow = true;
      planterBox.receiveShadow = true;
      planterGroup.add(planterBox);

      const topCapping = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.64), planterTrimMat);
      topCapping.position.y = 0.48;
      planterGroup.add(topCapping);

      const soilBed = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.04, 0.48), soilMat);
      soilBed.position.y = 0.47;
      planterGroup.add(soilBed);

      const shrubGroup = new THREE.Group();
      shrubGroup.position.y = 0.52;

      const spray = windowBoxFlowers.clone();
      spray.scale.set(0.98, 0.79, 0.44);
      spray.rotation.y = bx > 0 ? 0.15 : -0.14;
      shrubGroup.add(spray);

      this.floweringBushes.push(shrubGroup);
      planterGroup.add(shrubGroup);
      quaysideGroup.add(planterGroup);
    }

    // 4.3 Overhead Festive String Lights (挂饰暖黄小灯串)
    const wireMaterial = new THREE.MeshStandardMaterial({ color: 0x453d31, roughness: 0.84 });
    const bulbMaterial = new THREE.MeshStandardMaterial({
      color: 0xf0dfb9, emissive: 0xffc97a, emissiveIntensity: 0.38, roughness: 0.48
    });
    const cordZ = quay.marketZ - 3.28;
    for (const sh of shophouses) {
      const start = sh.x - sh.width / 2;
      const end = sh.x + sh.width / 2;
      const span = end - start;
      const height = (t: number) => 2.6 - 0.74 * t * (1 - t);
      const cord = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(start, height(0), cordZ),
        new THREE.Vector3((start + end) / 2, 2.23, cordZ),
        new THREE.Vector3(end, height(1), cordZ)
      );
      quaysideGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cord, 10, 0.009, 5, false), wireMaterial));
      for (const t of [0.25, 0.50, 0.75]) {
        const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.054, 8), wireMaterial);
        socket.position.set(start + span * t, height(t) - 0.025, cordZ);
        quaysideGroup.add(socket);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), bulbMaterial);
        bulb.scale.y = 1.22;
        bulb.position.set(socket.position.x, height(t) - 0.088, cordZ);
        quaysideGroup.add(bulb);
      }
    }

    this.root.add(quaysideGroup);
    this.root.add(shophouseGroup);
  }

  /* -------------------------------------------------------------- */
  /* 5. Historical Harbor Trade Logistics (香料货运、黄包车与市井细构)  */
  /* -------------------------------------------------------------- */
  private buildHarborTradeProps() {
    const tradeGroup = new THREE.Group();

    // Shared high-grade architectural and historical materials
    const woodCrateMat = new THREE.MeshStandardMaterial({
      map: getWoodPlankTexture(),
      roughness: 0.82
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x222424, roughness: 0.45, metalness: 0.85 });
    const rustIronMat = new THREE.MeshStandardMaterial({ color: 0x3d2c22, roughness: 0.8, metalness: 0.4 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.32, metalness: 0.88 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.72 });
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x9e8548, roughness: 0.65 });
    const glazedJarMat = new THREE.MeshStandardMaterial({ color: 0x5a331c, roughness: 0.28, metalness: 0.15 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x481b16, roughness: 0.52 });
    const canvasHoodMat = new THREE.MeshStandardMaterial({ color: 0xdcd1b8, roughness: 0.88 });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.9 });
    const spiceSackMat = new THREE.MeshStandardMaterial({
      map: getSpiceSackTexture(),
      roughness: 0.95
    });

    /* ============================================================== */
    /* 5.1 19th-Century Vintage Rickshaw (老式双轮人力黄包车)          */
    /* ============================================================== */
    const rickshaw = new THREE.Group();
    rickshaw.position.set(-18, 1, quay.southWater + 10.9);
    rickshaw.rotation.y = 0.28;

    // A. Spoked Wooden Wheels with Iron Banding (左右大车轮)
    const wheelRadius = 0.46;
    for (const wx of [-0.48, 0.48]) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, wheelRadius, 0);

      // Outer iron rim
      const ironRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.016, 8, 24), ironMat);
      ironRim.rotation.y = Math.PI / 2;
      wheelGroup.add(ironRim);

      // Wooden felloe ring
      const woodFelloe = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius - 0.018, 0.018, 8, 24), darkWoodMat);
      woodFelloe.rotation.y = Math.PI / 2;
      wheelGroup.add(woodFelloe);

      // Brass central axle hub
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), brassMat);
      hub.rotation.z = Math.PI / 2;
      wheelGroup.add(hub);

      // 12 Radial wooden spokes
      for (let sp = 0; sp < 12; sp++) {
        const angle = (sp / 12) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, wheelRadius * 0.9, 6), darkWoodMat);
        spoke.position.set(0, (Math.sin(angle) * wheelRadius) * 0.48, (Math.cos(angle) * wheelRadius) * 0.48);
        spoke.rotation.x = angle;
        wheelGroup.add(spoke);
      }

      // Curved brass mudguard over top arch
      const mudguard = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius + 0.035, 0.018, 6, 16, Math.PI * 0.65), brassMat);
      mudguard.rotation.y = Math.PI / 2;
      mudguard.rotation.x = -Math.PI * 0.32;
      wheelGroup.add(mudguard);

      rickshaw.add(wheelGroup);
    }

    // B. Through Axle & Elliptical Leaf Spring Dampers (轴杆与钢板减震)
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.02, 8), ironMat);
    axle.position.set(0, wheelRadius, 0);
    axle.rotation.z = Math.PI / 2;
    rickshaw.add(axle);

    for (const sx of [-0.36, 0.36]) {
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 12, Math.PI * 0.6), ironMat);
      spring.position.set(sx, wheelRadius + 0.06, 0);
      spring.rotation.y = Math.PI / 2;
      spring.rotation.x = -Math.PI * 0.3;
      rickshaw.add(spring);
    }

    // C. Passenger Carriage & Tufted Leather Bench (乘客木轿厢与皮革软包坐席)
    const carriageBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.58), darkWoodMat);
    carriageBase.position.set(0, wheelRadius + 0.16, -0.04);
    rickshaw.add(carriageBase);

    // Tufted leather seat cushion
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.38), leatherMat);
    seatCushion.position.set(0, wheelRadius + 0.25, -0.08);
    seatCushion.castShadow = true;
    rickshaw.add(seatCushion);

    // Leather backrest
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.08), leatherMat);
    backrest.position.set(0, wheelRadius + 0.52, -0.28);
    backrest.rotation.x = -0.15;
    rickshaw.add(backrest);

    // Carved wood armrests
    for (const ax of [-0.34, 0.34]) {
      const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.38), darkWoodMat);
      armrest.position.set(ax, wheelRadius + 0.38, -0.08);
      rickshaw.add(armrest);
    }

    // Footrest platform (踏脚台)
    const footrest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.38), darkWoodMat);
    footrest.position.set(0, wheelRadius - 0.12, 0.32);
    rickshaw.add(footrest);

    // Iron footrest support hangers
    for (const hx of [-0.28, 0.28]) {
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), ironMat);
      hanger.position.set(hx, wheelRadius + 0.02, 0.28);
      hanger.rotation.x = 0.25;
      rickshaw.add(hanger);
    }

    // D. Folding Convertible Canvas Canopy with Brass Ribs (可折叠防雨篷布与铜骨架)
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.74, 16, 1, true, 0, Math.PI * 0.65),
      canvasHoodMat
    );
    canopy.position.set(0, wheelRadius + 0.72, -0.18);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = -Math.PI * 0.15;
    canopy.castShadow = true;
    rickshaw.add(canopy);

    // Brass folding rib struts
    for (const rx of [-0.37, 0.37]) {
      for (const ribAngle of [-0.4, 0, 0.4]) {
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.46, 6), brassMat);
        rib.position.set(rx, wheelRadius + 0.54 + Math.sin(ribAngle + 0.5) * 0.2, -0.22 - Math.cos(ribAngle + 0.5) * 0.18);
        rib.rotation.x = ribAngle;
        rickshaw.add(rib);
      }
    }

    // E. Long Pulling Shafts & Ground Kickstand (车辕拉手与驻车支架)
    for (const px of [-0.28, 0.28]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.35, 8), darkWoodMat);
      shaft.position.set(px, wheelRadius - 0.08, 0.95);
      shaft.rotation.x = Math.PI / 2 - 0.14;
      rickshaw.add(shaft);

      // Brass ferrule tip
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8), brassMat);
      tip.position.set(px, wheelRadius - 0.18, 1.6);
      tip.rotation.x = Math.PI / 2 - 0.14;
      rickshaw.add(tip);
    }

    // Front pulling crossbar
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 8), darkWoodMat);
    crossbar.position.set(0, wheelRadius - 0.17, 1.56);
    crossbar.rotation.z = Math.PI / 2;
    rickshaw.add(crossbar);

    // Resting kickstand under shaft
    const kickstand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), ironMat);
    kickstand.position.set(0, wheelRadius - 0.3, 1.25);
    kickstand.rotation.x = -0.15;
    rickshaw.add(kickstand);

    // Hanging undercarriage kerosene hurricane lantern
    const lantern = new THREE.Group();
    lantern.position.set(0, wheelRadius + 0.04, -0.12);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.06, 8), brassMat);
    lantern.add(lanternCap);
    const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xffaa44 }));
    lanternGlass.position.y = -0.06;
    lantern.add(lanternGlass);
    rickshaw.add(lantern);

    tradeGroup.add(rickshaw);

    /* ============================================================== */
    /* 5.2 Heavy Two-Wheeled Dock Cargo Handcart (南洋码头双轮重型木推车) */
    /* ============================================================== */
    const cart = new THREE.Group();
    cart.position.set(13.3, 1, -5.1);
    cart.rotation.y = -0.45;

    const cartWheelRadius = 0.44;
    // Wooden bed frame with slatted planks
    const cartBed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 1.05), woodCrateMat);
    cartBed.position.set(0, cartWheelRadius + 0.12, 0);
    cartBed.castShadow = true;
    cartBed.receiveShadow = true;
    cart.add(cartBed);

    // Side stake sideboards (插桩护栏)
    for (const cz of [-0.48, 0.48]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.05, 0.04), darkWoodMat);
      rail.position.set(0, cartWheelRadius + 0.32, cz);
      cart.add(rail);

      for (let cx = -0.65; cx <= 0.65; cx += 0.43) {
        const stake = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.04), darkWoodMat);
        stake.position.set(cx, cartWheelRadius + 0.22, cz);
        cart.add(stake);
      }
    }

    // Heavy iron-bound spoked wheels
    for (const wx of [-0.58, 0.58]) {
      const cWheel = new THREE.Group();
      cWheel.position.set(0, cartWheelRadius, wx);

      const cRim = new THREE.Mesh(new THREE.TorusGeometry(cartWheelRadius, 0.024, 8, 20), ironMat);
      cRim.rotation.x = Math.PI / 2;
      cWheel.add(cRim);

      const cHub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12), darkWoodMat);
      cHub.rotation.x = Math.PI / 2;
      cWheel.add(cHub);

      for (let sp = 0; sp < 10; sp++) {
        const spAngle = (sp / 10) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, cartWheelRadius * 0.9, 6), darkWoodMat);
        spoke.position.set((Math.cos(spAngle) * cartWheelRadius) * 0.48, (Math.sin(spAngle) * cartWheelRadius) * 0.48, 0);
        spoke.rotation.z = spAngle;
        cWheel.add(spoke);
      }
      cart.add(cWheel);
    }

    // Cart through-axle
    const cartAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.28, 8), ironMat);
    cartAxle.position.set(0, cartWheelRadius, 0);
    cartAxle.rotation.x = Math.PI / 2;
    cart.add(cartAxle);

    // Front pulling T-handle shaft extending forward
    const cartHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.45, 8), darkWoodMat);
    cartHandle.position.set(1.2, cartWheelRadius - 0.06, 0);
    cartHandle.rotation.z = -Math.PI / 2 + 0.22;
    cart.add(cartHandle);

    const cartHandleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), darkWoodMat);
    cartHandleBar.position.set(1.85, cartWheelRadius - 0.22, 0);
    cartHandleBar.rotation.x = Math.PI / 2;
    cart.add(cartHandleBar);

    // Ground rest leg
    const cartLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), darkWoodMat);
    cartLeg.position.set(0.65, cartWheelRadius - 0.24, 0);
    cart.add(cartLeg);

    // Cargo on cart bed: 2 stenciled spice sacks & 1 tea chest
    const cartSack1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 12), spiceSackMat);
    cartSack1.position.set(-0.25, cartWheelRadius + 0.25, -0.16);
    cartSack1.rotation.set(Math.PI / 2, 0, 0.2);
    cartSack1.scale.set(1.15, 0.75, 1.0);
    cart.add(cartSack1);

    const cartSack2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.68, 12), spiceSackMat);
    cartSack2.position.set(-0.2, cartWheelRadius + 0.24, 0.2);
    cartSack2.rotation.set(Math.PI / 2, 0, -0.15);
    cartSack2.scale.set(1.1, 0.72, 1.0);
    cart.add(cartSack2);

    const cartChest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.52), woodCrateMat);
    cartChest.position.set(0.35, cartWheelRadius + 0.3, 0);
    cart.add(cartChest);

    tradeGroup.add(cart);

    // 5.3 Stacked Vintage Tea Crates near River Pier
    const crateConfigs = [
      { pos: [15.4, 1.35, -4.3], size: [0.9, 0.7, 0.9], rot: 0.1 },
      { pos: [15.5, 2, -4.3], size: [0.8, 0.6, 0.8], rot: -0.15 },
      { pos: [16.5, 1.325, -4.3], size: [0.85, 0.65, 0.85], rot: 0.05 },
      { pos: [11.7, 1.35, -3.9], size: [0.9, 0.7, 0.9], rot: 0.2 },
      { pos: [12.7, 1.3, -4], size: [0.8, 0.6, 0.8], rot: -0.1 }
    ];

    crateConfigs.forEach((cfg) => {
      const crate = new THREE.Group();
      crate.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      crate.rotation.y = cfg.rot;

      const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.size[0], cfg.size[1], cfg.size[2]), woodCrateMat);
      crate.add(body);

      // Reinforcing iron corner straps
      const strap = new THREE.Mesh(new THREE.BoxGeometry(cfg.size[0] * 1.02, 0.08, cfg.size[2] * 1.02), ironMat);
      crate.add(strap);

      tradeGroup.add(crate);
    });

    /* ============================================================== */
    /* 5.3 Tong De Tang Traditional Herbal Drying Bamboo Racks       */
    /*     (同德堂门前传统晾药竹架与手工竹编药匾)                     */
    /* ============================================================== */
    const herbalRack = new THREE.Group();
    herbalRack.position.set(-14.2, 1, quay.marketZ - 4.1);
    herbalRack.rotation.y = 0.15;

    // A-frame lashed bamboo supports (左右A字竹立架)
    for (const ax of [-0.95, 0.95]) {
      const trestle = new THREE.Group();
      trestle.position.set(ax, 0, 0);

      for (const [legZ, rotX] of [[-0.34, 0.32], [0.34, -0.32]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 1.35, 8), bambooMat);
        leg.position.set(0, 0.62, legZ);
        leg.rotation.x = rotX;
        trestle.add(leg);

        for (const ny of [0.3, 0.6, 0.9]) {
          const nodeRing = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 12), darkWoodMat);
          nodeRing.position.set(0, ny, legZ + (rotX > 0 ? (0.62 - ny) * 0.32 : (ny - 0.62) * 0.32));
          nodeRing.rotation.x = Math.PI / 2;
          trestle.add(nodeRing);
        }
      }

      const crossTie = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), bambooMat);
      crossTie.position.set(0, 0.38, 0);
      crossTie.rotation.x = Math.PI / 2;
      trestle.add(crossTie);

      herbalRack.add(trestle);
    }

    for (const [ry, rz] of [[0.92, -0.12], [0.72, 0.16]]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 8), bambooMat);
      rail.position.set(0, ry, rz);
      rail.rotation.z = Math.PI / 2;
      herbalRack.add(rail);
    }

    const wovenMat = new THREE.MeshStandardMaterial({
      map: getWovenBambooTexture(),
      roughness: 0.78
    });
    const gojiMat = new THREE.MeshStandardMaterial({ color: 0x9e1a14, roughness: 0.65 });
    const starAniseMat = new THREE.MeshStandardMaterial({ color: 0x5a2d18, roughness: 0.72 });
    const herbSliceMat = new THREE.MeshStandardMaterial({ color: 0xc4a77d, roughness: 0.8 });

    const trayConfigs = [
      { x: -0.62, y: 0.88, z: 0.02, rotX: 0.26, herb: "goji" },
      { x: 0.02, y: 0.92, z: 0.0, rotX: 0.28, herb: "anise" },
      { x: 0.66, y: 0.86, z: 0.04, rotX: 0.24, herb: "angelica" }
    ];

    trayConfigs.forEach((cfg) => {
      const trayGroup = new THREE.Group();
      trayGroup.position.set(cfg.x, cfg.y, cfg.z);
      trayGroup.rotation.x = cfg.rotX;

      const trayDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.025, 24), wovenMat);
      trayDisk.castShadow = true;
      trayGroup.add(trayDisk);

      const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 24), bambooMat);
      trayRim.rotation.x = Math.PI / 2;
      trayGroup.add(trayRim);

      if (cfg.herb === "goji") {
        for (let g = 0; g < 18; g++) {
          const angle = Math.random() * Math.PI * 2;
          const rad = Math.random() * 0.26;
          const berry = new THREE.Mesh(new THREE.DodecahedronGeometry(0.022), gojiMat);
          berry.position.set(Math.cos(angle) * rad, 0.02, Math.sin(angle) * rad);
          trayGroup.add(berry);
        }
      } else if (cfg.herb === "anise") {
        for (let a = 0; a < 7; a++) {
          const angle = (a / 7) * Math.PI * 2 + Math.random() * 0.3;
          const rad = 0.08 + Math.random() * 0.18;
          const anise = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042), starAniseMat);
          anise.scale.set(1.3, 0.45, 1.3);
          anise.position.set(Math.cos(angle) * rad, 0.025, Math.sin(angle) * rad);
          trayGroup.add(anise);
        }
      } else {
        for (let s = 0; s < 12; s++) {
          const angle = Math.random() * Math.PI * 2;
          const rad = Math.random() * 0.25;
          const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 8), herbSliceMat);
          slice.position.set(Math.cos(angle) * rad, 0.018, Math.sin(angle) * rad);
          slice.rotation.set(Math.random() * 0.2, Math.random() * Math.PI, Math.random() * 0.2);
          trayGroup.add(slice);
        }
      }

      herbalRack.add(trayGroup);
    });

    tradeGroup.add(herbalRack);

    /* ============================================================== */
    /* 5.4 Guan Huat Spice Merchant Sack Pyramids & Stenciled Burlap  */
    /*     (源发号特选香料重叠麻袋堆)                                 */
    /* ============================================================== */
    const sackClusters = [
      { root: [-7.8, 1, quay.marketZ - 3.5], rot: 0.1 },
      { root: [15.3, 1, -5.55], rot: -0.3 }
    ];

    sackClusters.forEach((cluster) => {
      const sackGroup = new THREE.Group();
      sackGroup.position.set(cluster.root[0], cluster.root[1], cluster.root[2]);
      sackGroup.rotation.y = cluster.rot;

      const sackLayout = [
        { pos: [-0.34, 0.16, -0.16], rotY: 0.15, rotZ: 0.05, s: [1.15, 0.72, 0.95] },
        { pos: [0.32, 0.16, -0.18], rotY: -0.25, rotZ: -0.06, s: [1.18, 0.74, 0.92] },
        { pos: [0.0, 0.16, 0.26], rotY: 0.05, rotZ: 0.08, s: [1.14, 0.7, 0.96] },
        { pos: [-0.18, 0.44, 0.02], rotY: -0.12, rotZ: -0.04, s: [1.12, 0.68, 0.94] },
        { pos: [0.18, 0.44, 0.04], rotY: 0.22, rotZ: 0.05, s: [1.1, 0.66, 0.92] },
        { pos: [0.0, 0.72, 0.02], rotY: 0.08, rotZ: 0.02, s: [1.08, 0.65, 0.9] }
      ];

      sackLayout.forEach((sl) => {
        const singleSack = new THREE.Group();
        singleSack.position.set(sl.pos[0], sl.pos[1], sl.pos[2]);
        singleSack.rotation.y = sl.rotY;
        singleSack.rotation.z = sl.rotZ;

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.58, 12), spiceSackMat);
        body.scale.set(sl.s[0], sl.s[1], sl.s[2]);
        body.castShadow = true;
        singleSack.add(body);

        const cinch = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 6, 12), darkWoodMat);
        cinch.position.y = 0.27 * sl.s[1];
        cinch.rotation.x = Math.PI / 2;
        singleSack.add(cinch);

        const ruffle = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.12, 10, 1, true), spiceSackMat);
        ruffle.position.y = 0.35 * sl.s[1];
        ruffle.rotation.x = Math.PI;
        singleSack.add(ruffle);

        sackGroup.add(singleSack);
      });

      tradeGroup.add(sackGroup);
    });

    /* ============================================================== */
    /* 5.5 Vintage Roadster Bicycle (老式二八大杠加重脚踏车)           */
    /* ============================================================== */
    const bicycle = new THREE.Group();
    bicycle.position.set(-2.1, 1, quay.marketZ - 3.4);
    bicycle.rotation.set(0.08, 0.35, 0.12);

    const bikeFrameMat = new THREE.MeshStandardMaterial({ color: 0x14181a, roughness: 0.35, metalness: 0.85 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd8dcd8, roughness: 0.25, metalness: 0.95 });

    const bWheelR = 0.35;
    for (const [bx] of [[-0.56], [0.56]]) {
      const bWheel = new THREE.Group();
      bWheel.position.set(bx, bWheelR, 0);

      const tire = new THREE.Mesh(new THREE.TorusGeometry(bWheelR, 0.018, 8, 24), rubberMat);
      bWheel.add(tire);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(bWheelR - 0.016, 0.012, 8, 24), chromeMat);
      bWheel.add(rim);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8), chromeMat);
      hub.rotation.x = Math.PI / 2;
      bWheel.add(hub);

      for (let sp = 0; sp < 12; sp++) {
        const ang = (sp / 12) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, bWheelR * 0.92, 4), chromeMat);
        spoke.position.set((Math.cos(ang) * bWheelR) * 0.48, (Math.sin(ang) * bWheelR) * 0.48, 0);
        spoke.rotation.z = ang;
        bWheel.add(spoke);
      }

      bicycle.add(bWheel);
    }

    // Classic Diamond Double-Top-Tube Steel Frame
    for (const ty of [bWheelR + 0.34, bWheelR + 0.28]) {
      const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.58, 8), bikeFrameMat);
      topTube.position.set(0.2, ty, 0);
      topTube.rotation.z = Math.PI / 2;
      bicycle.add(topTube);
    }

    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.64, 8), bikeFrameMat);
    downTube.position.set(0.22, bWheelR + 0.14, 0);
    downTube.rotation.z = 0.72;
    bicycle.add(downTube);

    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 8), bikeFrameMat);
    seatTube.position.set(-0.06, bWheelR + 0.18, 0);
    seatTube.rotation.z = -0.22;
    bicycle.add(seatTube);

    const seatStay = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 6), bikeFrameMat);
    seatStay.position.set(-0.32, bWheelR + 0.18, 0);
    seatStay.rotation.z = 0.82;
    bicycle.add(seatStay);

    const chainStay = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 6), bikeFrameMat);
    chainStay.position.set(-0.31, bWheelR - 0.02, 0);
    chainStay.rotation.z = Math.PI / 2;
    bicycle.add(chainStay);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 6), chromeMat);
    fork.position.set(0.52, bWheelR + 0.18, 0);
    fork.rotation.z = -0.28;
    bicycle.add(fork);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), chromeMat);
    stem.position.set(0.48, bWheelR + 0.44, 0);
    bicycle.add(stem);

    const handlebar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.011, 6, 12, Math.PI * 0.75), chromeMat);
    handlebar.position.set(0.44, bWheelR + 0.48, 0);
    handlebar.rotation.x = Math.PI / 2;
    handlebar.rotation.z = -Math.PI * 0.12;
    bicycle.add(handlebar);

    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), chromeMat);
    bell.position.set(0.44, bWheelR + 0.51, 0.14);
    bicycle.add(bell);

    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.32), wovenMat);
    basket.position.set(0.62, bWheelR + 0.38, 0);
    bicycle.add(basket);

    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.16), leatherMat);
    saddle.position.set(-0.1, bWheelR + 0.43, 0);
    bicycle.add(saddle);

    for (const sz of [-0.04, 0.04]) {
      const saddleSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 6), chromeMat);
      saddleSpring.position.set(-0.16, bWheelR + 0.38, sz);
      bicycle.add(saddleSpring);
    }

    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 12), chromeMat);
    chainring.position.set(-0.06, bWheelR - 0.05, 0.04);
    chainring.rotation.x = Math.PI / 2;
    bicycle.add(chainring);

    tradeGroup.add(bicycle);

    /* ============================================================== */
    /* 5.6 Traditional Terracotta Dragon Water Jars (浮雕龙纹储水大陶缸) */
    /* ============================================================== */
    const waterJarPositions = [
      [-10.8, 1, quay.marketZ - 3.55],
      [4.2, 1, quay.marketZ - 3.45]
    ];

    waterJarPositions.forEach(([jx, jy, jz]) => {
      const jarGroup = new THREE.Group();
      jarGroup.position.set(jx, jy, jz);

      const jarBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.72, 16), glazedJarMat);
      jarBody.position.y = 0.36;
      jarBody.castShadow = true;
      jarGroup.add(jarBody);

      const belly = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 20), glazedJarMat);
      belly.position.y = 0.38;
      belly.rotation.x = Math.PI / 2;
      jarGroup.add(belly);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 8, 20), glazedJarMat);
      rim.position.y = 0.72;
      rim.rotation.x = Math.PI / 2;
      jarGroup.add(rim);

      const waterDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.35, 16),
        new THREE.MeshStandardMaterial({ color: 0x14282c, roughness: 0.1, metalness: 0.85 })
      );
      waterDisc.position.y = 0.65;
      waterDisc.rotation.x = -Math.PI / 2;
      jarGroup.add(waterDisc);

      const woodLid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.03, 16, 1, false, 0, Math.PI), darkWoodMat);
      woodLid.position.y = 0.74;
      woodLid.rotation.y = 0.4;
      jarGroup.add(woodLid);

      const dipperHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.58, 6), bambooMat);
      dipperHandle.position.set(0.1, 0.76, 0.05);
      dipperHandle.rotation.set(0.1, 0.8, Math.PI / 2);
      jarGroup.add(dipperHandle);

      const dipperCup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.08, 8), bambooMat);
      dipperCup.position.set(0.34, 0.77, 0.18);
      jarGroup.add(dipperCup);

      tradeGroup.add(jarGroup);
    });

    /* ============================================================== */
    /* 5.7 Dockside Capstan Winch & Admiralty Anchor (码头铸铁绞盘与铁锚) */
    /* ============================================================== */
    const winchGroup = new THREE.Group();
    winchGroup.position.set(17.9, 1.0, -2.2);

    const capstanBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.16, 16), ironMat);
    capstanBase.position.y = 0.08;
    winchGroup.add(capstanBase);

    const capstanWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.68, 16), ironMat);
    capstanWaist.position.y = 0.48;
    winchGroup.add(capstanWaist);

    const capstanHead = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.22, 16), ironMat);
    capstanHead.position.y = 0.92;
    winchGroup.add(capstanHead);

    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8a7248, roughness: 0.95 });
    for (let c = 0; c < 4; c++) {
      const ropeTurn = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.038, 6, 16), ropeMat);
      ropeTurn.position.y = 0.32 + c * 0.075;
      ropeTurn.rotation.x = Math.PI / 2;
      winchGroup.add(ropeTurn);
    }

    for (let b = 0; b < 4; b++) {
      const angle = (b / 4) * Math.PI;
      const pushBar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.45, 8), darkWoodMat);
      pushBar.position.set(0, 0.92, 0);
      pushBar.rotation.y = angle;
      pushBar.rotation.z = Math.PI / 2;
      winchGroup.add(pushBar);
    }

    const anchor = new THREE.Group();
    anchor.position.set(-0.95, 0.1, 0.15);
    anchor.rotation.set(-0.25, 0.4, 0.32);

    const shank = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.45, 0.08), rustIronMat);
    shank.position.y = 0.72;
    anchor.add(shank);

    const stockBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.09), darkWoodMat);
    stockBar.position.set(0, 1.32, 0);
    anchor.add(stockBar);

    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), ironMat);
    shackle.position.set(0, 1.45, 0);
    anchor.add(shackle);

    const anchorArms = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 6, 16, Math.PI), rustIronMat);
    anchorArms.position.set(0, 0.22, 0);
    anchorArms.rotation.z = Math.PI;
    anchor.add(anchorArms);

    for (const fx of [-0.38, 0.38]) {
      const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 4), rustIronMat);
      fluke.position.set(fx, 0.28, 0);
      fluke.rotation.z = fx < 0 ? -0.4 : 0.4;
      anchor.add(fluke);
    }

    for (let l = 0; l < 8; l++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10), ironMat);
      link.position.set(-0.85 + l * 0.09, 0.02, 0.3 + l * 0.06);
      link.rotation.set(Math.PI / 2 + (l % 2) * 0.8, (l % 2) * 0.5, 0);
      winchGroup.add(link);
    }

    winchGroup.add(anchor);
    tradeGroup.add(winchGroup);

    /* ============================================================== */
    /* 5.8 Antique Brass Maritime Telescope on Stone Viewing Pedestal */
    /*     (保留望远镜交互点位 [-16.5, 1.1, -1.8] 与精细结构)        */
    /* ============================================================== */
    const telescopeGroup = new THREE.Group();
    telescopeGroup.position.set(-16.5, 1.1, -1.8);

    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xc4bfa8, roughness: 0.75 });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.24, 8), plinthMat);
    plinth.position.y = 0.12;
    telescopeGroup.add(plinth);

    const tripodMat = new THREE.MeshStandardMaterial({ color: 0x3d2616, roughness: 0.65 });
    for (let t = 0; t < 3; t++) {
      const legAng = t * ((Math.PI * 2) / 3);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 1.35, 8), tripodMat);
      leg.position.set(Math.cos(legAng) * 0.26, 0.78, Math.sin(legAng) * 0.26);
      leg.rotation.z = Math.cos(legAng) * 0.22;
      leg.rotation.x = Math.sin(legAng) * 0.22;
      telescopeGroup.add(leg);

      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), brassMat);
      strut.position.set(Math.cos(legAng) * 0.14, 0.62, Math.sin(legAng) * 0.14);
      strut.rotation.z = Math.cos(legAng) * 0.5;
      telescopeGroup.add(strut);
    }

    const gimbal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 12), brassMat);
    gimbal.position.y = 1.38;
    telescopeGroup.add(gimbal);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 1.15, 16), brassMat);
    scopeTube.position.set(0, 1.48, 0);
    scopeTube.rotation.z = Math.PI / 2 + 0.22;
    scopeTube.rotation.y = -0.45;
    telescopeGroup.add(scopeTube);

    const objHood = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.22, 16), brassMat);
    objHood.position.set(-0.48, 1.58, 0.22);
    objHood.rotation.z = Math.PI / 2 + 0.22;
    objHood.rotation.y = -0.45;
    telescopeGroup.add(objHood);

    const focusWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), brassMat);
    focusWheel.position.set(0.35, 1.4, -0.16);
    telescopeGroup.add(focusWheel);

    tradeGroup.add(telescopeGroup);

    for (const prop of tradeGroup.children) {
      if (prop instanceof THREE.Group) batchArchitecture(prop);
    }
    this.root.add(tradeGroup);
  }

  /* -------------------------------------------------------------- */
  /* 6. National Colonial Museum Facade & Forecourt Courtyard       */
  /*    (古典主义国家历史博物馆与前庭广场 - 建筑学深度手雕精构)     */
  /* -------------------------------------------------------------- */
  private buildColonialMuseum() {
    const museum = new THREE.Group();
    museum.position.set(visits.museum.x, 1, -19);

    // Neoclassical architectural materials (warm ivory colonial stucco, free of river algae)
    const ashlarTex = repeatMasonry(getColonialStuccoTexture(), 4, 2);
    const ashlarStoneMat = new THREE.MeshStandardMaterial({
      color: 0xf7f2e7,
      map: ashlarTex,
      roughness: 0.72,
      metalness: 0.04
    });

    const rusticatedTex = repeatMasonry(getColonialStuccoTexture(), 6, 1);
    const rusticatedMat = new THREE.MeshStandardMaterial({
      color: 0xebe2d0,
      map: rusticatedTex,
      roughness: 0.80,
      metalness: 0.04
    });
    const colMat = new THREE.MeshStandardMaterial({
      color: 0xe7dfce,
      map: getSurfaceFinish("limestone"),
      bumpMap: getSurfaceFinish("limestone"),
      bumpScale: 0.014,
      roughness: 0.73
    });
    const copperRoofMat = new THREE.MeshStandardMaterial({
      color: 0x48857a,
      map: getSurfaceFinish("brass"),
      roughnessMap: getSurfaceFinish("brass"),
      roughness: 0.65,
      metalness: 0.44
    });
    const copperRibMat = new THREE.MeshStandardMaterial({ color: 0x1e4a41, roughness: 0.4, metalness: 0.55 });
    const windowMat = new THREE.MeshStandardMaterial({
      map: getGalleryGlassTexture(),
      color: 0xdbe5da,
      emissive: 0x30251a,
      emissiveIntensity: 0.26,
      metalness: 0.15,
      roughness: 0.24
    });
    const lampGlass = new THREE.MeshBasicMaterial({ color: 0xe3c78f });
    const goldOrnamentMat = new THREE.MeshStandardMaterial({
      color: 0xe6be48,
      emissive: 0x3b2808,
      emissiveIntensity: 0.38,
      roughness: 0.34,
      metalness: 0.58
    });
    const castIronMat = new THREE.MeshStandardMaterial({ color: 0x1c2422, roughness: 0.45, metalness: 0.85 });
    const teakWoodMat = new THREE.MeshStandardMaterial({ color: 0x5a3d28, roughness: 0.75 });
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x1d472a, roughness: 0.72 });

    /* ============================================================== */
    /* 6.1 Central Grand Hall & Symmetrical Palladian Pavilion Wings   */
    /* ============================================================== */
    // Central Main Hall Block
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(13.6, 7.8, 9.2), ashlarStoneMat);
    mainHall.position.y = 3.9;
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    museum.add(mainHall);

    // Rusticated Ashlar Ground Floor Podium
    const groundPodium = new THREE.Mesh(new THREE.BoxGeometry(23.2, 1.4, 10.2), rusticatedMat);
    groundPodium.position.y = 0.7;
    groundPodium.receiveShadow = true;
    museum.add(groundPodium);

    // Sculpted LatheGeometry Neoclassical Medici Stone Urn Finial (replaces primitive sphere-pot)
    const urnProfile = [
      new THREE.Vector2(0.001, -0.22),
      new THREE.Vector2(0.18, -0.22),
      new THREE.Vector2(0.16, -0.15),
      new THREE.Vector2(0.07, -0.08),
      new THREE.Vector2(0.10, -0.02),
      new THREE.Vector2(0.22, 0.08),
      new THREE.Vector2(0.24, 0.20),
      new THREE.Vector2(0.19, 0.26),
      new THREE.Vector2(0.25, 0.30),
      new THREE.Vector2(0.16, 0.34),
      new THREE.Vector2(0.09, 0.42),
      new THREE.Vector2(0.04, 0.50),
      new THREE.Vector2(0.001, 0.54)
    ];
    const classicalUrnGeo = new THREE.LatheGeometry(urnProfile, 20);
    const urnHandleGeo = new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI * 1.25);
    const createTopiaryUrn = (scale = 1.0) => {
      const urnGroup = new THREE.Group();
      const body = new THREE.Mesh(classicalUrnGeo, colMat);
      body.castShadow = true;
      urnGroup.add(body);
      for (const side of [-1, 1]) {
        const handle = new THREE.Mesh(urnHandleGeo, goldOrnamentMat);
        handle.position.set(side * 0.21, 0.20, 0);
        handle.rotation.z = side < 0 ? Math.PI * 0.4 : -Math.PI * 1.4;
        urnGroup.add(handle);
      }
      urnGroup.scale.setScalar(scale);
      return urnGroup;
    };

    const winPedShape = new THREE.Shape();
    winPedShape.moveTo(-0.92, 0);
    winPedShape.lineTo(0.92, 0);
    winPedShape.lineTo(0, 0.44);
    winPedShape.closePath();
    const frontWinPedGeo = new THREE.ExtrudeGeometry(winPedShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2
    });
    frontWinPedGeo.translate(0, 0, -0.13);

    // East & West Symmetrical Pavilion Wings (双翼展厅附楼)
    for (const [wingX, rotY] of [
      [-9.2, 0],
      [9.2, Math.PI]
    ]) {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(wingX, 0, 0);

      // Wing body
      const wingBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 7.0, 9.6), ashlarStoneMat);
      wingBody.position.y = 3.5;
      wingBody.castShadow = true;
      wingBody.receiveShadow = true;
      wingGroup.add(wingBody);

      // Molded frieze band & roof balustrade parapet
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.7, 9.7), rusticatedMat);
      parapet.position.y = 7.15;
      wingGroup.add(parapet);

      // Palladian Arched Windows with molded stone surrounds & keystones
      for (const pz of [2.2, -2.2]) {
        // Outer facade window
        const winSurround = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 1.5), rusticatedMat);
        winSurround.position.set(wingX > 0 ? 2.65 : -2.65, 3.8, pz);
        wingGroup.add(winSurround);

        const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.1), windowMat);
        winGlass.position.set(wingX > 0 ? 2.75 : -2.75, 3.8, pz);
        winGlass.rotation.y = wingX > 0 ? Math.PI / 2 : -Math.PI / 2;
        wingGroup.add(winGlass);

        // Window bronze cross mullions (青铜十字窗棂)
        const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.04), castIronMat);
        winMullionV.position.set(wingX > 0 ? 2.76 : -2.76, 3.8, pz);
        wingGroup.add(winMullionV);

        const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.2), castIronMat);
        winMullionH.position.set(wingX > 0 ? 2.76 : -2.76, 3.8, pz);
        wingGroup.add(winMullionH);
      }

      // Front facade windows on each wing with classical triangular window pediment & corbel sill
      const frontWinSurround = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.56, 0.22), colMat);
      frontWinSurround.position.set(0, 3.8, 4.84);
      wingGroup.add(frontWinSurround);

      const frontWinPediment = new THREE.Mesh(frontWinPedGeo, colMat);
      frontWinPediment.position.set(0, 5.30, 4.88);
      wingGroup.add(frontWinPediment);

      const frontWinSill = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.32), colMat);
      frontWinSill.position.set(0, 2.48, 4.88);
      wingGroup.add(frontWinSill);

      const frontWinGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.1), windowMat);
      frontWinGlass.position.set(0, 3.8, 4.96);
      wingGroup.add(frontWinGlass);

      const frontWinMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.04), castIronMat);
      frontWinMullionV.position.set(0, 3.8, 4.97);
      wingGroup.add(frontWinMullionV);

      const frontWinMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.04), castIronMat);
      frontWinMullionH.position.set(0, 3.8, 4.97);
      wingGroup.add(frontWinMullionH);

      // Classical roof balustrade topiary urn finials along wing parapet
      for (const ux of [-2.1, 0, 2.1]) {
        const urn = createTopiaryUrn(0.75);
        urn.position.set(ux, 7.66, 4.72);
        wingGroup.add(urn);
      }

      // Rusticated Corner Ashlar Quoins
      for (const qz of [-4.7, 4.7]) {
        for (let q = 0; q < 7; q++) {
          const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), rusticatedMat);
          quoin.position.set(wingX > 0 ? 2.55 : -2.55, 0.7 + q * 0.95, qz);
          wingGroup.add(quoin);
        }
      }

      batchArchitecture(wingGroup);
      museum.add(wingGroup);
    }

    /* ============================================================== */
    /* 6.2 Grand Hexastyle Portico: Ionic Fluted Columns & Coffers    */
    /* ============================================================== */
    const porticoGroup = new THREE.Group();
    porticoGroup.position.set(0, 0, 4.8);
    museum.add(porticoGroup);

    // Recessed Coffered Portico Ceiling (古典方格藻井天花)
    const cofferCeiling = new THREE.Mesh(
      new THREE.PlaneGeometry(11.2, 2.4),
      new THREE.MeshStandardMaterial({
        map: getCofferedCeilingTexture(),
        roughness: 0.6
      })
    );
    cofferCeiling.rotation.x = Math.PI / 2;
    cofferCeiling.position.set(0, 5.48, -0.6);
    porticoGroup.add(cofferCeiling);

    // 6 True 16-Fluted Entasis Ionic Portico Columns + Lathe Attic Bases
    const colRadial = 48;
    const colRings = 14;
    const colPos: number[] = [];
    const colUvs: number[] = [];
    const colIndices: number[] = [];
    for (let j = 0; j <= colRings; j++) {
      const v = j / colRings;
      const y = -2.42 + v * 4.88;
      // Classical entasis swell peaking at 1/3 height, tapering toward necking
      const rEntasis = 0.385 * (1 - v * 0.13) + Math.sin(v * Math.PI) * 0.016;
      const fluteStrength = v > 0.04 && v < 0.96 ? 0.018 : 0.0;
      for (let i = 0; i <= colRadial; i++) {
        const u = i / colRadial;
        const theta = u * Math.PI * 2;
        const flute = rEntasis - fluteStrength * Math.max(0, Math.cos(theta * 16));
        colPos.push(Math.cos(theta) * flute, y, Math.sin(theta) * flute);
        colUvs.push(u, v);
      }
    }
    const colStride = colRadial + 1;
    for (let j = 0; j < colRings; j++) {
      for (let i = 0; i < colRadial; i++) {
        const a = j * colStride + i;
        const b = a + 1;
        const c = (j + 1) * colStride + i;
        const d = c + 1;
        colIndices.push(a, c, b);
        colIndices.push(b, c, d);
      }
    }
    const colGeo = new THREE.BufferGeometry();
    colGeo.setAttribute("position", new THREE.Float32BufferAttribute(colPos, 3));
    colGeo.setAttribute("uv", new THREE.Float32BufferAttribute(colUvs, 2));
    colGeo.setIndex(colIndices);
    colGeo.computeVertexNormals();

    const atticBaseGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.56, -0.18),
        new THREE.Vector2(0.56, -0.06),
        new THREE.Vector2(0.50, 0.0),
        new THREE.Vector2(0.44, 0.06),
        new THREE.Vector2(0.49, 0.12),
        new THREE.Vector2(0.40, 0.18)
      ],
      24
    );

    for (let i = 0; i < 6; i++) {
      const colX = -5.0 + i * 2.0;
      const col = new THREE.Group();
      col.position.set(colX, 2.6, 0.4);

      const plinthBlock = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.16, 1.14), rusticatedMat);
      plinthBlock.position.y = -2.52;
      col.add(plinthBlock);

      const colBase = new THREE.Mesh(atticBaseGeo, colMat);
      colBase.position.y = -2.38;
      col.add(colBase);

      const shaft = new THREE.Mesh(colGeo, colMat);
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      col.add(shaft);

      // Ionic Capital with Astragal Ring, Echinus & Sculpted Double Volute Scrolls
      const capGroup = new THREE.Group();
      capGroup.position.y = 2.52;

      const astragal = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.032, 8, 24), goldOrnamentMat);
      astragal.rotation.x = Math.PI / 2;
      astragal.position.y = -0.12;
      capGroup.add(astragal);

      const echinus = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.35, 0.14, 24), colMat);
      echinus.position.y = -0.04;
      capGroup.add(echinus);

      const abacus = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.92), colMat);
      abacus.position.y = 0.06;
      capGroup.add(abacus);

      for (const vx of [-0.38, 0.38]) {
        for (const vz of [-0.28, 0.28]) {
          const volute = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 18), colMat);
          volute.position.set(vx, -0.05, vz);
          capGroup.add(volute);
          const eyeBoss = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), goldOrnamentMat);
          eyeBoss.position.set(vx, -0.05, vz + (vz > 0 ? 0.04 : -0.04));
          capGroup.add(eyeBoss);
        }
      }
      col.add(capGroup);

      porticoGroup.add(col);
    }

    // Horizontal Entablature Architrave Beam & Frieze Molding
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.65, 2.2), colMat);
    architrave.position.set(0, 5.55, 0.2);
    architrave.castShadow = true;
    porticoGroup.add(architrave);

    // Classical Triangular Portico Pediment with Molded Dentil Cornice
    const pedimentShape = new THREE.Shape();
    pedimentShape.moveTo(-5.9, 0);
    pedimentShape.lineTo(5.9, 0);
    pedimentShape.lineTo(0, 2.3);
    pedimentShape.closePath();
    const pedimentGeo = new THREE.ExtrudeGeometry(pedimentShape, {
      depth: 1.7,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.12,
      bevelSegments: 2
    });
    const pediment = new THREE.Mesh(pedimentGeo, ashlarStoneMat);
    pediment.position.set(0, 5.85, -0.85);
    pediment.castShadow = true;
    porticoGroup.add(pediment);

    // Sculpted Raking Cornice Slopes framing the triangular tympanum
    for (const side of [-1, 1]) {
      const rakingCornice = new THREE.Mesh(new THREE.BoxGeometry(6.45, 0.22, 0.36), colMat);
      rakingCornice.position.set(side * 3.0, 7.05, 1.02);
      rakingCornice.rotation.z = side * -0.372;
      rakingCornice.castShadow = true;
      porticoGroup.add(rakingCornice);
    }

    // Dentil course under pediment cornice (proud of front face at z = 1.05)
    for (let d = -25; d <= 25; d++) {
      const dentil = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.18), colMat);
      dentil.position.set(d * 0.22, 5.86, 1.05);
      porticoGroup.add(dentil);
    }

    // Central Tympanum Relief Medallion & Heraldic Garland (新加坡金盾徽章与橄榄枝浮雕，位于山花前表面 z = 1.04)
    const medallionRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 20), colMat);
    medallionRim.position.set(0, 6.68, 1.02);
    porticoGroup.add(medallionRim);

    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 20), goldOrnamentMat);
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, 6.68, 1.04);
    porticoGroup.add(medallion);

    // Sculpted Inner Heraldic Shield, Crown & 8 Sunburst Rays on Tympanum Medallion
    const heraldicShield = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.42, 6), colMat);
    heraldicShield.scale.set(1.0, 1.0, 0.35);
    heraldicShield.position.set(0, 6.64, 1.12);
    porticoGroup.add(heraldicShield);

    const heraldicCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.14, 8), goldOrnamentMat);
    heraldicCrown.position.set(0, 6.94, 1.12);
    porticoGroup.add(heraldicCrown);

    for (let r = 0; r < 8; r++) {
      const rAng = (r / 8) * Math.PI * 2;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.48, 4), colMat);
      ray.position.set(Math.cos(rAng) * 0.34, 6.68 + Math.sin(rAng) * 0.34, 1.10);
      ray.rotation.z = rAng - Math.PI / 2;
      porticoGroup.add(ray);
    }

    // Curved Classical Olive-Laurel Swag Branches flanking the Tympanum Medallion (replaces sideways cones!)
    const laurelLeafGeo = new THREE.SphereGeometry(0.075, 8, 6);
    laurelLeafGeo.scale(1.7, 0.45, 0.35);
    for (const side of [-1, 1]) {
      const swagCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.68, 6.46, 1.04),
        new THREE.Vector3(side * 1.45, 6.24, 1.05),
        new THREE.Vector3(side * 2.28, 6.32, 1.04),
        new THREE.Vector3(side * 2.95, 6.18, 1.02)
      ]);
      const swagStem = new THREE.Mesh(
        new THREE.TubeGeometry(swagCurve, 16, 0.032, 8, false),
        goldOrnamentMat
      );
      porticoGroup.add(swagStem);

      for (let lf = 1; lf <= 6; lf++) {
        const pt = swagCurve.getPoint(lf / 7);
        for (const upDown of [-1, 1]) {
          const leaf = new THREE.Mesh(laurelLeafGeo, goldOrnamentMat);
          leaf.position.set(pt.x, pt.y + upDown * 0.065, pt.z + 0.02);
          leaf.rotation.z = side * (upDown * 0.45 - 0.12);
          porticoGroup.add(leaf);
        }
      }
    }

    // Classical Palmette Acroterion Finials at Pediment Apex & Eaves
    const apexUrn = createTopiaryUrn(0.85);
    apexUrn.position.set(0, 8.38, 0.98);
    porticoGroup.add(apexUrn);
    batchArchitecture(porticoGroup);

    /* ============================================================== */
    /* 6.3 Double-Tiered Octagonal Drum & Verdigris Ribbed Dome       */
    /* ============================================================== */
    // Octagonal Drum Base Plinth
    const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.15, 0.4, 8), ashlarStoneMat);
    drumBase.position.y = 7.75;
    museum.add(drumBase);

    // Drum Clerestory with 8 Arched Windows & Fluted Twin Pilasters
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 1.4, 16), ashlarStoneMat);
    drum.position.y = 8.65;
    drum.castShadow = true;
    museum.add(drum);

    for (let w = 0; w < 8; w++) {
      const ang = (w / 8) * Math.PI * 2;
      const clWindow = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.12), windowMat);
      clWindow.position.set(Math.cos(ang) * 3.72, 8.65, Math.sin(ang) * 3.72);
      clWindow.rotation.y = -ang + Math.PI / 2;
      museum.add(clWindow);

      // Fluted pilaster dividers
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 0.15), colMat);
      pilaster.position.set(Math.cos(ang + Math.PI / 8) * 3.76, 8.65, Math.sin(ang + Math.PI / 8) * 3.76);
      pilaster.rotation.y = -ang - Math.PI / 8 + Math.PI / 2;
      museum.add(pilaster);
    }

    // Molded Drum Cornice with Modillions
    const drumCornice = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.7, 0.35, 16), ashlarStoneMat);
    drumCornice.position.y = 9.45;
    museum.add(drumCornice);

    // Ribbed Oxidized Copper Verdigris Dome (半球穹顶)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.7, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      copperRoofMat
    );
    dome.position.y = 9.6;
    dome.castShadow = true;
    museum.add(dome);

    // 12 Raised Copper Seam Ribs
    for (let r = 0; r < 12; r++) {
      const ang = (r / 12) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(3.72, 0.05, 6, 16, Math.PI / 2), copperRibMat);
      rib.position.y = 9.6;
      rib.rotation.y = ang;
      rib.rotation.x = -Math.PI / 2;
      museum.add(rib);
    }

    // Open-Arcaded Classical Lantern Cupola (六柱采光小亭亭阁)
    const cupolaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.4, 12), ashlarStoneMat);
    cupolaBase.position.y = 13.4;
    museum.add(cupolaBase);

    // 6 Mini Columns in Cupola
    for (let c = 0; c < 6; c++) {
      const ang = (c / 6) * Math.PI * 2;
      const miniCol = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), colMat);
      miniCol.position.set(Math.cos(ang) * 0.72, 14.0, Math.sin(ang) * 0.72);
      museum.add(miniCol);
    }

    // Interior Golden Lantern Glow inside Cupola
    const cupolaGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.85, 12), lampGlass);
    cupolaGlow.position.y = 14.0;
    museum.add(cupolaGlow);

    // Copper Bell Cap atop Cupola
    const cupolaRoof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.8, 12), copperRoofMat);
    cupolaRoof.position.y = 14.85;
    museum.add(cupolaRoof);

    // Golden Weather Vane & Lightning Rod Spire
    const spireBall = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), goldOrnamentMat);
    spireBall.position.y = 15.35;
    museum.add(spireBall);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 1.1, 8), goldOrnamentMat);
    spire.position.y = 15.95;
    museum.add(spire);

    /* ============================================================== */
    /* 6.4 Grand Entrance Staircase, Stone Balustrades & Ramps       */
    /* ============================================================== */
    // 5-Tier Grand Stone Steps
    for (let step = 0; step < 5; step++) {
      const stair = new THREE.Mesh(
        new THREE.BoxGeometry(10.6 - step * 0.6, 0.28, 1.1),
        rusticatedMat
      );
      stair.position.set(0, 0.14 + step * 0.25, 4.8 + (4 - step) * 0.65);
      stair.receiveShadow = true;
      museum.add(stair);
      this.walkableMeshes.push(stair);
    }

    // Flanking Stone Balustrades with Turned Baluster Spindles (双侧石雕宝瓶护栏)
    for (const [side, bx] of [
      [1, 5.4],
      [-1, -5.4]
    ]) {
      const balustradeGroup = new THREE.Group();
      balustradeGroup.position.set(bx, 0, 6.2);

      // Balustrade handrail coping & base plinth
      const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 3.2), ashlarStoneMat);
      handrail.position.set(0, 1.45, 0);
      handrail.rotation.x = -0.32;
      balustradeGroup.add(handrail);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 3.2), rusticatedMat);
      plinth.position.set(0, 0.45, 0);
      plinth.rotation.x = -0.32;
      balustradeGroup.add(plinth);

      // 6 Turned stone baluster spindles
      for (let s = 0; s < 6; s++) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.65, 8), colMat);
        baluster.position.set(0, 0.8 + s * 0.18, -1.1 + s * 0.45);
        balustradeGroup.add(baluster);
      }

      // Newel end posts with sculpted stone topiary urns
      for (const [pz, py] of [
        [-1.6, 1.6],
        [1.6, 0.6]
      ]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.9, 0.48), ashlarStoneMat);
        post.position.set(0, py, pz);
        balustradeGroup.add(post);

        const urn = createTopiaryUrn(1.0);
        urn.position.set(0, py + 0.66, pz);
        balustradeGroup.add(urn);
      }

      batchArchitecture(balustradeGroup);
      museum.add(balustradeGroup);
    }

    // 3D Neoclassical Grand Entrance Portal: Molded Stone Architrave, Coffered Teak Double Doors & Palladian Fanlight
    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, 0, 4.62);

    // Outer stone portal jambs & lintel cornice
    for (const jx of [-1.72, 1.72]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.6, 0.28), colMat);
      jamb.position.set(jx, 2.5, 0.04);
      portalGroup.add(jamb);
    }
    const portalTransomBar = new THREE.Mesh(new THREE.BoxGeometry(3.76, 0.22, 0.34), colMat);
    portalTransomBar.position.set(0, 3.62, 0.06);
    portalGroup.add(portalTransomBar);

    const portalCornice = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.26, 0.42), colMat);
    portalCornice.position.set(0, 4.82, 0.08);
    portalGroup.add(portalCornice);

    // Warm interior foyer glow behind transom & glazed upper door panels
    const doorGlowBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.3), lampGlass);
    doorGlowBackdrop.position.set(0, 2.55, -0.02);
    portalGroup.add(doorGlowBackdrop);

    // Semicircular Palladian Fanlight Arch & 7 Radial Bronze Mullions above transom bar
    const fanlightArch = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.14, 10, 24, Math.PI), colMat);
    fanlightArch.position.set(0, 3.68, 0.08);
    portalGroup.add(fanlightArch);

    const fanlightHub = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 16, Math.PI), castIronMat);
    fanlightHub.position.set(0, 3.68, 0.06);
    portalGroup.add(fanlightHub);

    for (let m = 1; m <= 5; m++) {
      const mAng = (m / 6) * Math.PI;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.38, 0.04), castIronMat);
      spoke.position.set(Math.cos(mAng) * 0.72, 3.68 + Math.sin(mAng) * 0.72, 0.06);
      spoke.rotation.z = mAng - Math.PI / 2;
      portalGroup.add(spoke);
    }

    // Double-Leaf Panelled Teak Museum Doors with Glazed Upper Lights & Brass Hardware
    for (const dSide of [-1, 1]) {
      const leafX = dSide * 0.78;
      // Lower solid teak door stile & rail frame
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.52, 2.25, 0.08), teakWoodMat);
      doorLeaf.position.set(leafX, 1.52, 0.02);
      portalGroup.add(doorLeaf);

      // Upper door stiles framing the glazed window panel
      for (const sx of [-0.62, 0.62]) {
        const uStile = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.08), teakWoodMat);
        uStile.position.set(leafX + sx, 3.10, 0.02);
        portalGroup.add(uStile);
      }
      const uTopRail = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.20, 0.08), teakWoodMat);
      uTopRail.position.set(leafX, 3.48, 0.02);
      portalGroup.add(uTopRail);

      // Mullion grid inside upper door glass light
      const leafMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.85, 0.05), castIronMat);
      leafMullionV.position.set(leafX, 3.06, 0.03);
      portalGroup.add(leafMullionV);
      const leafMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.035, 0.05), castIronMat);
      leafMullionH.position.set(leafX, 3.06, 0.03);
      portalGroup.add(leafMullionH);

      // 2 Raised coffered teak panels on lower door leaf + brass molding
      for (const py of [1.10, 1.92]) {
        const cofferPanel = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.58, 0.04), teakWoodMat);
        cofferPanel.position.set(leafX, py, 0.06);
        portalGroup.add(cofferPanel);

        const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.64, 0.02), goldOrnamentMat);
        brassTrim.position.set(leafX, py, 0.05);
        portalGroup.add(brassTrim);
      }

      // Polished brass kickplate & vertical pull handle
      const kickplate = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.24, 0.03), goldOrnamentMat);
      kickplate.position.set(leafX, 0.54, 0.055);
      portalGroup.add(kickplate);

      const pullHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.38, 8), goldOrnamentMat);
      pullHandle.position.set(dSide * 0.14, 1.62, 0.09);
      portalGroup.add(pullHandle);
    }

    // Central brass astragal seam strip between double doors
    const astragal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.18, 0.10), goldOrnamentMat);
    astragal.position.set(0, 1.98, 0.04);
    portalGroup.add(astragal);

    batchArchitecture(portalGroup);
    museum.add(portalGroup);

    /* ============================================================== */
    /* 6.5 Forecourt Courtyard: Twin Gas Lamps, Benches & Hedges      */
    /* ============================================================== */
    // 2 Victorian Cast-Iron Twin-Head Garden Lanterns
    for (const lx of [-7.6, 7.6]) {
      const yardLamp = new THREE.Group();
      yardLamp.position.set(lx, 0, 7.8);

      const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.45, 8), castIronMat);
      lampBase.position.y = 0.225;
      yardLamp.add(lampBase);

      const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.6, 8), castIronMat);
      lampPole.position.y = 1.6;
      yardLamp.add(lampPole);

      // Twin scrolled arms
      for (const armSide of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), castIronMat);
        arm.position.set(armSide * 0.32, 2.8, 0);
        arm.rotation.z = armSide * 0.6;
        yardLamp.add(arm);

        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.38, 4), lampGlass);
        lantern.position.set(armSide * 0.55, 3.0, 0);
        yardLamp.add(lantern);
      }

      const yardLight = new THREE.PointLight(0xffbe66, 1.2, 8);
      yardLight.position.set(0, 3.0, 0);
      yardLamp.add(yardLight);
      this.pointLights.push(yardLight);
      this.lampLights.push(yardLight);

      museum.add(yardLamp);
    }

    // 2 Heritage Teakwood Park Benches with Cast-Iron Scrollwork
    for (const bx of [-7.6, 7.6]) {
      const bench = new THREE.Group();
      bench.position.set(bx, 0, 5.8);
      bench.rotation.y = bx > 0 ? -Math.PI / 6 : Math.PI / 6;

      // Iron legs
      for (const legX of [-0.65, 0.65]) {
        const leg = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12, Math.PI), castIronMat);
        leg.position.set(legX, 0.28, 0);
        bench.add(leg);

        const armrest = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 10, Math.PI), castIronMat);
        armrest.position.set(legX, 0.62, 0);
        bench.add(armrest);
      }

      // Teak wood seat slats
      for (let s = 0; s < 4; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.1), teakWoodMat);
        slat.position.set(0, 0.46, -0.15 + s * 0.11);
        bench.add(slat);
      }

      // Teak wood backrest slats
      for (let b = 0; b < 3; b++) {
        const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.04), teakWoodMat);
        backSlat.position.set(0, 0.68 + b * 0.12, -0.2);
        bench.add(backSlat);
      }

      museum.add(bench);
    }

    // Manicured Spherical Topiary Boxwood Hedges in Terracotta Pots
    for (const [hx, hz] of [
      [-9.8, 6.4],
      [9.8, 6.4],
      [-9.8, 8.2],
      [9.8, 8.2]
    ]) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.26, 0.55, 12),
        new THREE.MeshStandardMaterial({ color: 0x9e5238, roughness: 0.78 })
      );
      pot.position.set(hx, 0.28, hz);
      museum.add(pot);

      const topiary = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), hedgeMat);
      topiary.position.set(hx, 0.78, hz);
      topiary.castShadow = true;
      museum.add(topiary);
    }

    // Interior warm museum light
    const museumInteriorLight = new THREE.PointLight(0xffb84d, 1.8, 16);
    museumInteriorLight.position.set(0, 3.5, 4.2);
    museum.add(museumInteriorLight);
    this.pointLights.push(museumInteriorLight);
    this.lampLights.push(museumInteriorLight);

    // Triumphant Monumental Entrance Portico Beacon (Subtle Civic -> Triumphant Gold)
    const beaconGeo = new THREE.OctahedronGeometry(0.32, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffd685 });
    const beaconStar = new THREE.Mesh(beaconGeo, beaconMat);
    beaconStar.name = "beacon";
    beaconStar.position.set(0, 9.2, 4.8);
    beaconStar.scale.setScalar(0.95);
    museum.add(beaconStar);

    const ringGeo = new THREE.TorusGeometry(0.54, 0.026, 8, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd685 });
    const beaconRing = new THREE.Mesh(ringGeo, ringMat);
    beaconRing.position.set(0, 9.2, 4.8);
    museum.add(beaconRing);

    const secRingGeo = new THREE.TorusGeometry(0.38, 0.020, 8, 20);
    const secRingMat = new THREE.MeshBasicMaterial({ color: 0xe8c878 });
    const secondaryRing = new THREE.Mesh(secRingGeo, secRingMat);
    secondaryRing.position.set(0, 9.2, 4.8);
    museum.add(secondaryRing);

    this.museumInteriorLight = museumInteriorLight;
    this.colonialMuseumGroup = museum;

    this.museumCue = {
      id: "museum",
      status: "pending",
      beaconGroup: museum,
      beaconStar,
      beaconRing,
      secondaryRing,
      baseY: 9.2,
      bobPhase: 3.2,
      spinSpeed: 1.2,
      pendingBeaconColor: 0xffd685,
      restoredBeaconColor: 0xffd700,
      readyBeaconColor: 0xffe680
    };
    this.landmarkCueRecords.push(this.museumCue);

    batchArchitecture(museum, [beaconStar, beaconRing, secondaryRing, ...this.walkableMeshes]);
    this.root.add(museum);
  }

    /* -------------------------------------------------------------- */
  /* 7. Badang Megalith (巴当神力巨石遗址 - 古代神话雕塑重构)        */
  /* -------------------------------------------------------------- */
  private createChiseledMonolithGeometry(
    w: number,
    h: number,
    d: number,
    slantAngle: number,
    seed: number
  ): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];

    const numSlices = 8;
    const getRing = (yBase: number, radiusScaleX: number, radiusScaleZ: number, slant: number) => {
      const ring: THREE.Vector3[] = [];
      for (let i = 0; i < numSlices; i++) {
        const theta = (i / numSlices) * Math.PI * 2;
        const jitter = 0.88 + 0.22 * Math.sin(theta * 3.0 + seed * 2.1) + 0.08 * Math.cos(theta * 5.0 + seed);
        const vx = Math.cos(theta) * (w * 0.5) * radiusScaleX * jitter;
        const vz = Math.sin(theta) * (d * 0.5) * radiusScaleZ * jitter;
        const vy = yBase + (slant !== 0 ? vx * Math.tan(slant) : 0);
        ring.push(new THREE.Vector3(vx, vy, vz));
      }
      return ring;
    };

    const ring0 = getRing(-h * 0.5, 1.05, 1.05, 0);
    const ring1 = getRing(-h * 0.12, 0.98, 0.96, 0.05);
    const ring2 = getRing(h * 0.26, 0.88, 0.86, slantAngle * 0.5);
    const ring3 = getRing(h * 0.50, 0.76, 0.74, slantAngle);

    const apex = new THREE.Vector3(
      w * 0.12 * Math.sin(seed),
      h * 0.52 + (w * 0.12 * Math.sin(seed)) * Math.tan(slantAngle) + 0.18,
      d * 0.08 * Math.cos(seed)
    );
    const bottomCenter = new THREE.Vector3(0, -h * 0.5, 0);

    const addTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (const p of [a, b, c]) {
        const u = 0.5 + Math.atan2(p.z, p.x) / (Math.PI * 2);
        const v = (p.y + h * 0.5) / h;
        uvs.push(u, v);
      }
    };

    const addQuad = (rA: THREE.Vector3[], rB: THREE.Vector3[]) => {
      for (let i = 0; i < numSlices; i++) {
        const next = (i + 1) % numSlices;
        addTri(rA[i], rA[next], rB[next]);
        addTri(rA[i], rB[next], rB[i]);
      }
    };

    addQuad(ring0, ring1);
    addQuad(ring1, ring2);
    addQuad(ring2, ring3);

    for (let i = 0; i < numSlices; i++) {
      const next = (i + 1) % numSlices;
      addTri(ring3[i], ring3[next], apex);
    }
    for (let i = 0; i < numSlices; i++) {
      const next = (i + 1) % numSlices;
      addTri(bottomCenter, ring0[next], ring0[i]);
    }

    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    return geo;
  }

  private buildBadangMegalith() {
    const megalithGroup = new THREE.Group();
    megalithGroup.position.set(visits["badang-stone"].x, 1, -10.9);
    megalithGroup.scale.setScalar(0.76);

    // Weathered Altar Materials
    const foundationMat = new THREE.MeshStandardMaterial({ color: 0x2e2720, roughness: 0.92 });
    const carvedBasaltMat = new THREE.MeshStandardMaterial({ color: 0x3d352b, roughness: 0.82 });
    const rock = getStoneTextures();
    const stoneMat = new THREE.MeshStandardMaterial({
      map: rock.diffuse, bumpMap: rock.bump, bumpScale: 0.046, color: 0xf6eedf, roughness: 0.88
    });
    const fractureMat = new THREE.MeshStandardMaterial({ map: rock.sides, color: 0xb9a189, roughness: 0.96 });
    const goldVeinMat = new THREE.MeshStandardMaterial({
      color: 0xd8a846,
      roughness: 0.30,
      metalness: 0.88,
      emissive: 0xc28a2e,
      emissiveIntensity: 0.14
    });
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x284724, roughness: 0.92 });
    const makaraBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x5a4832,
      roughness: 0.38,
      metalness: 0.85
    });
    const waterStreamMat = new THREE.MeshStandardMaterial({
      color: 0x98f0e6,
      roughness: 0.08,
      transparent: true,
      opacity: 0.85
    });
    const poolWaterMat = new THREE.MeshStandardMaterial({
      color: 0x3ab8ad,
      roughness: 0.12,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82
    });

    // 7.1 Tiered Octagonal Lotus Fountain Basin, Chamfered Curbs & Perimeter Stone Balustrade
    const outerTerrace = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.85, 0.16, 8), foundationMat);
    outerTerrace.position.y = 0.08;
    outerTerrace.receiveShadow = true;
    megalithGroup.add(outerTerrace);

    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.3, 0.28, 8), foundationMat);
    tier1.position.y = 0.22;
    tier1.receiveShadow = true;
    megalithGroup.add(tier1);

    // Chamfered basalt curb bevel ring
    const curbChamfer = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.075, 6, 8), carvedBasaltMat);
    curbChamfer.rotation.x = Math.PI / 2;
    curbChamfer.rotation.z = Math.PI / 8;
    curbChamfer.position.y = 0.36;
    megalithGroup.add(curbChamfer);

    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 0.28, 8), carvedBasaltMat);
    tier2.position.y = 0.46;
    megalithGroup.add(tier2);

    // Perimeter Carved Stone Balustrade (八方石雕莲花望柱与栏板, leaving front +Z entrance open)
    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.62, 8);
    const finialGeo = new THREE.SphereGeometry(0.11, 8, 8);
    for (let b = 0; b < 8; b++) {
      const bAngle = (b / 8) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(bAngle) * 4.18;
      const bz = Math.sin(bAngle) * 4.18;
      const post = new THREE.Mesh(postGeo, carvedBasaltMat);
      post.position.set(bx, 0.56, bz);
      post.castShadow = true;
      megalithGroup.add(post);

      const finial = new THREE.Mesh(finialGeo, goldVeinMat);
      finial.position.set(bx, 0.92, bz);
      megalithGroup.add(finial);

      // Connect adjacent posts except the front (+Z) ceremonial entrance span (b === 1)
      if (b !== 1) {
        const nextAngle = ((b + 1) / 8) * Math.PI * 2 + Math.PI / 8;
        const nx = Math.cos(nextAngle) * 4.18;
        const nz = Math.sin(nextAngle) * 4.18;
        const midX = (bx + nx) * 0.5;
        const midZ = (bz + nz) * 0.5;
        const spanLen = Math.hypot(nx - bx, nz - bz);
        const railAngle = Math.atan2(nx - bx, nz - bz);

        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, spanLen), carvedBasaltMat);
        topRail.position.set(midX, 0.76, midZ);
        topRail.rotation.y = railAngle;
        megalithGroup.add(topRail);

        const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, spanLen * 0.88), foundationMat);
        lowerPanel.position.set(midX, 0.50, midZ);
        lowerPanel.rotation.y = railAngle;
        megalithGroup.add(lowerPanel);
      }
    }

    // Raised fountain pool rim coping
    const basinRim = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.22, 8), foundationMat);
    basinRim.position.y = 0.67;
    megalithGroup.add(basinRim);

    // Sunken crystalline water pool
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.06, 16), poolWaterMat);
    poolWater.position.y = 0.72;
    megalithGroup.add(poolWater);

    // 4 Carved Corner Buttress Stones (四隅守护基石)
    for (let c = 0; c < 4; c++) {
      const angle = (c / 4) * Math.PI * 2 + Math.PI / 4;
      const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.65), carvedBasaltMat);
      buttress.position.set(Math.cos(angle) * 3.4, 0.35, Math.sin(angle) * 3.4);
      buttress.rotation.y = angle;
      megalithGroup.add(buttress);
    }

    // 4 Bronze Makara Fountain Gargoyles (四方摩羯铜制滴水兽与抛物线涌泉水流)
    for (let m = 0; m < 4; m++) {
      const angle = (m * Math.PI) / 2;
      const makaraGroup = new THREE.Group();
      makaraGroup.position.set(Math.cos(angle) * 3.3, 0.75, Math.sin(angle) * 3.3);
      makaraGroup.rotation.y = angle + Math.PI; // facing inwards toward pool center

      // Carved bronze Makara head & snout
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.36), makaraBronzeMat);
      head.castShadow = true;
      makaraGroup.add(head);

      // Curled mythical dragon crest / horn
      const crest = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 6, 12, Math.PI * 0.75), goldVeinMat);
      crest.rotation.y = Math.PI / 2;
      crest.position.set(0, 0.14, 0.04);
      makaraGroup.add(crest);

      // Bronze spout nozzle
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.18, 8), makaraBronzeMat);
      nozzle.rotation.x = Math.PI / 2 + 0.32;
      nozzle.position.set(0, -0.05, 0.24);
      makaraGroup.add(nozzle);

      // Parabolic fountain water stream arching into pool
      const streamPts = [
        new THREE.Vector3(0, -0.05, 0.30),
        new THREE.Vector3(0, -0.02, 0.65),
        new THREE.Vector3(0, -0.15, 1.05),
        new THREE.Vector3(0, -0.32, 1.35)
      ];
      const streamCurve = new THREE.CatmullRomCurve3(streamPts);
      const stream = new THREE.Mesh(new THREE.TubeGeometry(streamCurve, 12, 0.018, 6, false), waterStreamMat);
      makaraGroup.add(stream);

      // Water ripple ring where stream impacts the fountain surface
      const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.15, 12), waterStreamMat);
      splashRing.rotation.x = -Math.PI / 2;
      splashRing.position.set(0, -0.31, 1.35);
      makaraGroup.add(splashRing);

      megalithGroup.add(makaraGroup);
    }

    const stele = new THREE.Group();
    stele.position.y = 2.44;
    stele.scale.setScalar(1.28);
    for (let i = 0; i < stoneCenters.length; i++) {
      const fragment = new THREE.Mesh(createStoneFragment(i), [stoneMat, fractureMat]);
      fragment.castShadow = fragment.receiveShadow = true;
      stele.add(fragment);
      this.megalithPieces.push(fragment);
    }
    for (const fault of [0, 1]) {
      this.repairedSeams.add(new THREE.Mesh(createRepairSeam(fault, false), goldVeinMat));
    }
    stele.add(this.repairedSeams);
    megalithGroup.add(stele);

    // 7.3 Levitating Chiseled Fractured Runic Stone Shards (真实斜切多面体玄武岩符文悬石残片)
    for (let f = 0; f < 6; f++) {
      const fAngle = (f / 6) * Math.PI * 2;
      const fRadius = 2.05 + (f % 2) * 0.40;
      const shardFloatGroup = new THREE.Group();
      shardFloatGroup.position.set(Math.cos(fAngle) * fRadius, 1.68 + Math.sin(f * 1.5) * 0.26, Math.sin(fAngle) * fRadius);
      shardFloatGroup.rotation.set(0.14 * Math.sin(f), fAngle + Math.PI / 2, 0.16 * Math.cos(f));

      const fShardGeo = this.createChiseledMonolithGeometry(0.32, 0.72, 0.22, (f % 2 === 0 ? 0.22 : -0.22), 1.4 + f);
      const fShard = new THREE.Mesh(fShardGeo, stoneMat);
      fShard.castShadow = true;
      fShard.receiveShadow = true;
      shardFloatGroup.add(fShard);

      // Fine flush gold hairline binding band inside fracture waist
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.018, 6), goldVeinMat);
      collar.rotation.z = 0.28;
      shardFloatGroup.add(collar);

      megalithGroup.add(shardFloatGroup);
    }

    // 7.4 Fractured Boulder Rubble and Moss-Covered Rock Fragments
    const rubblePositions = [
      [-1.9, 0.8, 1.3, 0.38],
      [1.8, 0.8, 1.5, 0.42],
      [-1.5, 0.8, -1.7, 0.46],
      [2.0, 0.8, -1.3, 0.4],
      [0.2, 0.8, -2.2, 0.34],
      [-2.4, 0.4, 0.4, 0.3],
      [2.3, 0.4, 0.2, 0.32]
    ];
    rubblePositions.forEach(([rx, ry, rz, rs], idx) => {
      const rockMat = idx % 2 === 0 ? stoneMat : mossMat;
      const rockGeo = new THREE.DodecahedronGeometry(rs);
      rockGeo.scale(1.2, 0.6, 1.1); // Flatten naturally
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(rx, ry, rz);
      rock.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      rock.castShadow = true;
      megalithGroup.add(rock);
    });

    // 7.5 Golden Sacred Runic Ground Aura Mandala (金色神圣符文法阵)
    const runeCircleOuter = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 2.75, 32),
      new THREE.MeshBasicMaterial({ color: 0xd1a95d, side: THREE.DoubleSide })
    );
    runeCircleOuter.rotation.x = -Math.PI / 2;
    runeCircleOuter.position.y = 0.79;
    megalithGroup.add(runeCircleOuter);

    const runeCircleInner = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 1.78, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide })
    );
    runeCircleInner.rotation.x = -Math.PI / 2;
    runeCircleInner.position.y = 0.8;
    megalithGroup.add(runeCircleInner);

    // Altar point light
    const altarLight = new THREE.PointLight(0xffb84d, 1.35, 8.5);
    altarLight.position.set(0, 2.3, 0);
    megalithGroup.add(altarLight);
    this.pointLights.push(altarLight);

    // Floating Interaction Beacon (Warm Amber -> Golden Radiance)
    const beaconGeo = new THREE.OctahedronGeometry(0.26, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xd1a95d });
    const beaconStar = new THREE.Mesh(beaconGeo, beaconMat);
    beaconStar.name = "beacon";
    beaconStar.position.set(0, 4.8, 0);
    megalithGroup.add(beaconStar);

    const ringGeo = new THREE.TorusGeometry(0.42, 0.024, 6, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd1a95d });
    const beaconRing = new THREE.Mesh(ringGeo, ringMat);
    beaconRing.position.set(0, 4.8, 0);
    megalithGroup.add(beaconRing);

    this.badangGoldVeinMat = goldVeinMat;
    this.badangAltarLight = altarLight;
    this.badangRuneCircleOuter = runeCircleOuter;
    this.badangRuneCircleInner = runeCircleInner;
    this.badangMegalithGroup = megalithGroup;

    this.badangCue = {
      id: "badang-stone",
      status: "pending",
      beaconGroup: megalithGroup,
      beaconStar,
      beaconRing,
      baseY: 4.8,
      bobPhase: 0.0,
      spinSpeed: 1.6,
      pendingBeaconColor: 0xd1a95d,
      restoredBeaconColor: 0xffd700
    };
    this.landmarkCueRecords.push(this.badangCue);

    batchArchitecture(megalithGroup, [beaconStar, beaconRing, runeCircleOuter, runeCircleInner, this.repairedSeams, ...this.megalithPieces]);
    this.root.add(megalithGroup);
  }

  /* -------------------------------------------------------------- */
  /* 8. Ancient Inscription Plaque Altar (新加坡古文字石碑与青铜鼎炉) */
  /* -------------------------------------------------------------- */
  private buildAncientPlaqueAltar() {
    const altarGroup = new THREE.Group();
    altarGroup.position.set(visits["rune-plaque"].x, 1, -15.5);
    altarGroup.scale.setScalar(0.84);

    // Materials
    const sumeruStoneMat = new THREE.MeshStandardMaterial({ color: 0x3a3328, roughness: 0.78 });
    const steleSandstoneMat = new THREE.MeshStandardMaterial({
      map: getMegalithRuneTexture(),
      roughness: 0.65,
      metalness: 0.25
    });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x4a5a4a, roughness: 0.42, metalness: 0.82 });
    const woodTableMat = new THREE.MeshStandardMaterial({ color: 0x422618, roughness: 0.68 });
    const celadonMat = new THREE.MeshStandardMaterial({ color: 0x82a898, roughness: 0.22, metalness: 0.1 });
    const fruitMat = new THREE.MeshStandardMaterial({ color: 0xd49e24, roughness: 0.55 });
    const fireGlowMat = new THREE.MeshBasicMaterial({ color: 0xff6618 });

    // 8.1 Xumi Sumeru Lotus Pedestal (须弥座三阶莲花石雕台座与四周石雕栏杆)
    const outerSanctuarySlab = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.16, 3.05), sumeruStoneMat);
    outerSanctuarySlab.position.y = 0.08;
    outerSanctuarySlab.receiveShadow = true;
    altarGroup.add(outerSanctuarySlab);

    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 2.4), sumeruStoneMat);
    basePlinth.position.y = 0.24;
    basePlinth.receiveShadow = true;
    altarGroup.add(basePlinth);

    // Front approach chamfered ceremonial steps (+Z side)
    for (let st = 0; st < 2; st++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(1.45 - st * 0.12, 0.14, 0.28),
        sumeruStoneMat
      );
      step.position.set(0, 0.12 + st * 0.12, 1.32 - st * 0.16);
      altarGroup.add(step);
    }

    // Perimeter Carved Lotus Balustrade around Left, Right, and Back of Sanctuary
    const altarPostGeo = new THREE.CylinderGeometry(0.075, 0.09, 0.58, 8);
    const altarLotusCapGeo = new THREE.ConeGeometry(0.095, 0.16, 8);
    const altarPostCoords: Array<[number, number]> = [
      [-1.78, 1.38],
      [-1.78, 0.0],
      [-1.78, -1.38],
      [0.0, -1.38],
      [1.78, -1.38],
      [1.78, 0.0],
      [1.78, 1.38]
    ];
    for (let i = 0; i < altarPostCoords.length; i++) {
      const [px, pz] = altarPostCoords[i];
      const post = new THREE.Mesh(altarPostGeo, sumeruStoneMat);
      post.position.set(px, 0.45, pz);
      post.castShadow = true;
      altarGroup.add(post);

      const cap = new THREE.Mesh(altarLotusCapGeo, bronzeMat);
      cap.position.set(px, 0.82, pz);
      altarGroup.add(cap);

      if (i < altarPostCoords.length - 1) {
        const [nx, nz] = altarPostCoords[i + 1];
        const mx = (px + nx) * 0.5;
        const mz = (pz + nz) * 0.5;
        const len = Math.hypot(nx - px, nz - pz);
        const ang = Math.atan2(nx - px, nz - pz);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, len), sumeruStoneMat);
        rail.position.set(mx, 0.64, mz);
        rail.rotation.y = ang;
        altarGroup.add(rail);
      }
    }

    // Recessed waist with bead borders (束腰与连珠纹)
    const waist = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.8), sumeruStoneMat);
    waist.position.y = 0.47;
    altarGroup.add(waist);

    const upperSumeru = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 2.1), sumeruStoneMat);
    upperSumeru.position.y = 0.73;
    altarGroup.add(upperSumeru);

    // 4 Corner Carved Dragon-Head Drain Spouts (须弥座四隅螭首石雕排水兽)
    for (const cx of [-1.42, 1.42]) {
      for (const cz of [-1.02, 1.02]) {
        const spoutHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), sumeruStoneMat);
        spoutHead.position.set(cx, 0.74, cz);
        spoutHead.rotation.y = Math.atan2(cx, cz);
        altarGroup.add(spoutHead);
      }
    }

    // Sculpted Sumeru Lotus Stele Plinth Collar hugging the Stele Foot (replaces scattered floor cones!)
    const steleLotusBase = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.22, 0.64), sumeruStoneMat);
    steleLotusBase.position.set(0, 0.96, 0);
    altarGroup.add(steleLotusBase);

    const lotusPetalGeo = new THREE.SphereGeometry(0.10, 10, 8);
    lotusPetalGeo.scale(1.0, 1.35, 0.55);
    for (let px = -0.88; px <= 0.89; px += 0.22) {
      for (const pz of [-0.31, 0.31]) {
        const petal = new THREE.Mesh(lotusPetalGeo, bronzeMat);
        petal.position.set(px, 0.98, pz);
        altarGroup.add(petal);
      }
    }

    // 8.2 Historical Singapore Stone Stele with Sculpted Chishou Double-Dragon Arch Crown (螭首双龙古石碑)
    const steleBody = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.72, 0.34), steleSandstoneMat);
    steleBody.position.set(0, 2.34, 0);
    steleBody.castShadow = true;
    altarGroup.add(steleBody);

    // Chamfered stone side borders (石碑外缘浮雕立柱)
    for (const sx of [-0.95, 0.95]) {
      const border = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.74, 0.38), sumeruStoneMat);
      border.position.set(sx, 2.34, 0);
      altarGroup.add(border);
    }

    // Extruded Chishou Double-Dragon Arched Crown Headpiece properly aligned in XY plane!
    const crownShape = new THREE.Shape();
    crownShape.moveTo(-1.02, 0);
    crownShape.lineTo(1.02, 0);
    crownShape.lineTo(1.02, 0.20);
    crownShape.absarc(0, 0.20, 1.02, 0, Math.PI, false);
    crownShape.closePath();
    const crownGeo = new THREE.ExtrudeGeometry(crownShape, {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 2,
      curveSegments: 24
    });
    crownGeo.translate(0, 0, -0.19);
    const steleCrown = new THREE.Mesh(crownGeo, sumeruStoneMat);
    steleCrown.position.set(0, 3.66, 0);
    steleCrown.castShadow = true;
    altarGroup.add(steleCrown);

    // Coiled Twin Dragon Relief Scrolls on Crown Front & Back cradling the Sacred Pearl
    const dragonScrollGeo = new THREE.TorusGeometry(0.32, 0.055, 8, 18, Math.PI * 1.45);
    for (const side of [-1, 1]) {
      for (const fz of [-0.21, 0.21]) {
        const scroll = new THREE.Mesh(dragonScrollGeo, bronzeMat);
        scroll.position.set(side * 0.44, 4.18, fz);
        scroll.rotation.z = side < 0 ? 0.35 : Math.PI - 0.35;
        altarGroup.add(scroll);
      }
    }

    // Sacred Golden Flaming Pearl atop stele (额头摩尼宝珠)
    const jewelOrbMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.2,
      metalness: 0.9,
      emissive: 0x332205,
      emissiveIntensity: 0.24
    });
    const lotusSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.10, 12), bronzeMat);
    lotusSeat.position.set(0, 4.88, 0);
    altarGroup.add(lotusSeat);

    const jewelOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      jewelOrbMat
    );
    jewelOrb.position.set(0, 5.05, 0);
    altarGroup.add(jewelOrb);
    this.runeSteleJewelMat = jewelOrbMat;

    // 8.3 Three-Legged Archaic Bronze Ding Incense Burner (三足兽首饕餮纹青铜鼎炉)
    const dingGroup = new THREE.Group();
    dingGroup.position.set(0, 0.88, 0.65);

    // Bronze cauldron bowl
    const dingBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.35, 16), bronzeMat);
    dingBody.position.y = 0.25;
    dingGroup.add(dingBody);

    // Flanged rim and twin loop handles (双立耳)
    for (const hx of [-0.38, 0.38]) {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI), bronzeMat);
      handle.position.set(hx, 0.44, 0);
      handle.rotation.z = hx < 0 ? Math.PI / 2 : -Math.PI / 2;
      dingGroup.add(handle);
    }

    // 3 Tripod Beast Legs (三足兽蹄)
    for (let leg = 0; leg < 3; leg++) {
      const lAngle = leg * ((Math.PI * 2) / 3);
      const tripodLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.05, 0.22, 8), bronzeMat);
      tripodLeg.position.set(Math.cos(lAngle) * 0.26, 0.11, Math.sin(lAngle) * 0.26);
      tripodLeg.rotation.z = Math.cos(lAngle) * 0.15;
      dingGroup.add(tripodLeg);
    }

    // Glowing red charcoal ember bed inside cauldron
    const emberBed = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 16),
      new THREE.MeshBasicMaterial({ color: 0xdd3311 })
    );
    emberBed.position.y = 0.42;
    emberBed.rotation.x = -Math.PI / 2;
    dingGroup.add(emberBed);

    // 3 Burning Sandalwood Incense Sticks (三炷沉香线香)
    for (const ix of [-0.08, 0.0, 0.08]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.32, 6), new THREE.MeshBasicMaterial({ color: 0x8a3822 }));
      stick.position.set(ix, 0.56, 0);
      dingGroup.add(stick);

      // Glowing incense coal tip
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3300 }));
      tip.position.set(ix, 0.72, 0);
      dingGroup.add(tip);
    }

    altarGroup.add(dingGroup);

    // 8.4 Carved Teakwood Offering Table with Celadon Tribute (黄花梨供案与青瓷贡品)
    const offerTable = new THREE.Group();
    offerTable.position.set(0, 0.88, 1.25);

    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.55), woodTableMat);
    tableTop.position.y = 0.38;
    offerTable.add(tableTop);

    for (const tx of [-0.62, 0.62]) {
      for (const tz of [-0.22, 0.22]) {
        const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 6), woodTableMat);
        tableLeg.position.set(tx, 0.19, tz);
        offerTable.add(tableLeg);
      }
    }

    // 3 Celadon porcelain tea cups (三盏龙泉青瓷茶盏)
    for (const cx of [-0.35, 0.0, 0.35]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.06, 12), celadonMat);
      cup.position.set(cx, 0.44, -0.06);
      offerTable.add(cup);
    }

    // Tribute dish with golden pomelos (贡果盘与金柚)
    const fruitPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.03, 12), celadonMat);
    fruitPlate.position.set(0, 0.42, 0.12);
    offerTable.add(fruitPlate);

    const fruit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075), fruitMat);
    fruit.position.set(0, 0.49, 0.12);
    offerTable.add(fruit);

    altarGroup.add(offerTable);

    // 8.5 Twin Stone Guardian Braziers with Sacred Fire (双侧神兽石雕燎炉与圣火)
    for (const bx of [-2.2, 2.2]) {
      const brazierGroup = new THREE.Group();
      brazierGroup.position.set(bx, 0, 0);

      // Octagonal tiered stone base
      const bBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, 0.42, 8), sumeruStoneMat);
      bBase.position.y = 0.21;
      brazierGroup.add(bBase);

      const bWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.58, 8), sumeruStoneMat);
      bWaist.position.y = 0.71;
      brazierGroup.add(bWaist);

      // Bronze fire bowl with lattice
      const bBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.36, 0.38, 12), bronzeMat);
      bBowl.position.y = 1.18;
      brazierGroup.add(bBowl);

      // Glowing ember coals & translucent layered teardrop sacred flame (告别生硬橙色圆锥)
      const emberBed = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xcc4410 })
      );
      emberBed.scale.set(1.0, 0.28, 1.0);
      emberBed.position.y = 1.34;
      brazierGroup.add(emberBed);

      const outerFlameMat = new THREE.MeshBasicMaterial({
        color: 0xff7722,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const fireCore = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), outerFlameMat);
      fireCore.scale.set(0.82, 1.85, 0.82);
      fireCore.position.y = 1.56;
      brazierGroup.add(fireCore);

      const innerFlameMat = new THREE.MeshBasicMaterial({
        color: 0xffdf70,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const fireFlameInner = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), innerFlameMat);
      fireFlameInner.scale.set(0.75, 1.65, 0.75);
      fireFlameInner.position.y = 1.52;
      brazierGroup.add(fireFlameInner);

      const brazierLight = new THREE.PointLight(0xff7722, 1.25, 6.5);
      brazierLight.position.y = 1.75;
      brazierGroup.add(brazierLight);
      this.pointLights.push(brazierLight);
      this.runeBrazierLights.push(brazierLight);

      altarGroup.add(brazierGroup);
    }

    // Floating Interaction Beacon (Ancient Ember -> Cyan-Gold Luminescence)
    const beaconGeo = new THREE.OctahedronGeometry(0.26, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff6618 });
    const beaconStar = new THREE.Mesh(beaconGeo, beaconMat);
    beaconStar.name = "beacon";
    beaconStar.position.set(0, 5.2, 0);
    altarGroup.add(beaconStar);

    const ringGeo = new THREE.TorusGeometry(0.40, 0.024, 6, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff8833 });
    const beaconRing = new THREE.Mesh(ringGeo, ringMat);
    beaconRing.position.set(0, 5.2, 0);
    altarGroup.add(beaconRing);

    this.runePlaqueAltarGroup = altarGroup;

    this.runeCue = {
      id: "rune-plaque",
      status: "pending",
      beaconGroup: altarGroup,
      beaconStar,
      beaconRing,
      baseY: 5.2,
      bobPhase: 0.8,
      spinSpeed: 1.5,
      pendingBeaconColor: 0xff6618,
      restoredBeaconColor: 0x3de0c8
    };
    this.landmarkCueRecords.push(this.runeCue);

    batchArchitecture(altarGroup, [beaconStar, beaconRing]);
    this.root.add(altarGroup);
  }

  /* 9. Harbor Gate Defense Ramparts & Astrolabe Clockwork Fortress */
  /*    (海防八棱石堡垒、拱形水闸与精密黄铜浑天仪时计)              */
  /* -------------------------------------------------------------- */
  private buildHarborGate() {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(visits["harbor-seal"].x, 1, -11.5);
    gateGroup.rotation.y = Math.PI / 2;

    // Architectural & Horological Materials
    const ashlarFortMat = new THREE.MeshStandardMaterial({
      map: getAshlarWallTexture(),
      roughness: 0.72
    });
    const rusticatedGraniteMat = new THREE.MeshStandardMaterial({ color: 0x363028, roughness: 0.85 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.88 });
    const darkBrassMat = new THREE.MeshStandardMaterial({ color: 0x9e7b26, roughness: 0.42, metalness: 0.82 });
    const copperRoofMat = new THREE.MeshStandardMaterial({ color: 0x2d5e54, roughness: 0.55, metalness: 0.35 });
    const ironGateMat = new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.45, metalness: 0.85 });

    // 9.1 Twin Octagonal Fortified Bastion Watchtowers (双子八角海防花岗岩石堡垒)
    for (const [tz, angleY] of [[-4.5, 0], [4.5, Math.PI]]) {
      const towerGroup = new THREE.Group();
      towerGroup.position.set(0, 0, tz);

      // Sloped Battered Ashlar Foundation (倾斜加固基座)
      const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.55, 1.2, 8), rusticatedGraniteMat);
      basePlinth.position.y = 0.6;
      basePlinth.receiveShadow = true;
      towerGroup.add(basePlinth);

      // Main Octagonal Bastion Shaft with Ashlar Wall Texture (八角石砌主塔身)
      const towerShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.1, 5.2, 8), ashlarFortMat);
      towerShaft.position.y = 3.8;
      towerShaft.castShadow = true;
      towerShaft.receiveShadow = true;
      towerGroup.add(towerShaft);

      // 4 Firing Embrasure / Arrow-Slit Openings (箭孔与火炮射击拱窗)
      for (let s = 0; s < 4; s++) {
        const slitAngle = (s / 4) * Math.PI * 2;
        const slitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.28), rusticatedGraniteMat);
        slitFrame.position.set(Math.cos(slitAngle) * 1.88, 4.2, Math.sin(slitAngle) * 1.88);
        slitFrame.rotation.y = slitAngle;
        towerGroup.add(slitFrame);

        const slitDarkness = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.7, 0.32),
          new THREE.MeshBasicMaterial({ color: 0x0f1112 })
        );
        slitDarkness.position.copy(slitFrame.position);
        slitDarkness.rotation.y = slitAngle;
        towerGroup.add(slitDarkness);
      }

      // Molded Stone Corbel Machicolation Overhang (挑梁突拱与垛口女墙)
      const corbelRing = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 1.9, 0.45, 8), rusticatedGraniteMat);
      corbelRing.position.y = 6.45;
      towerGroup.add(corbelRing);

      // Parapet Crenels & Merlons (女墙垛口)
      for (let m = 0; m < 8; m++) {
        const mAngle = (m / 8) * Math.PI * 2;
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.6, 0.22), rusticatedGraniteMat);
        merlon.position.set(Math.cos(mAngle) * 2.15, 6.95, Math.sin(mAngle) * 2.15);
        merlon.rotation.y = mAngle;
        towerGroup.add(merlon);
      }

      // Octagonal Pyramidal Verdigris Copper Hip Roof (八角铜绿金字塔屋顶)
      const copperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.75, 8), copperRoofMat);
      copperRoof.position.y = 7.75;
      copperRoof.rotation.y = Math.PI / 8;
      copperRoof.castShadow = true;
      towerGroup.add(copperRoof);

      // Ornamental Brass Weather Vane Spire (黄铜风向标尖塔)
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.06, 0.95, 8), brassMat);
      spire.position.y = 9.0;
      towerGroup.add(spire);

      // Cross direction indicator (E-W-S-N) & vane arrow
      const crossArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), brassMat);
      crossArm1.position.y = 9.15;
      crossArm1.rotation.z = Math.PI / 2;
      towerGroup.add(crossArm1);

      const crossArm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), brassMat);
      crossArm2.position.y = 9.15;
      crossArm2.rotation.x = Math.PI / 2;
      towerGroup.add(crossArm2);

      const vaneArrow = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4), brassMat);
      vaneArrow.position.set(0.18, 9.35, 0);
      vaneArrow.rotation.z = -Math.PI / 2;
      towerGroup.add(vaneArrow);

      // Exterior Cast-Iron Bracket Lantern (海防领航铜壁灯)
      const bracketArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6), ironGateMat);
      bracketArm.position.set(-2.0, 5.0, 0);
      bracketArm.rotation.z = Math.PI / 2;
      towerGroup.add(bracketArm);

      const bLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.35, 6), brassMat);
      bLantern.position.set(-2.3, 4.85, 0);
      towerGroup.add(bLantern);

      const bLight = new THREE.PointLight(0xffb355, 0.95, 6);
      bLight.position.set(-2.3, 4.85, 0);
      towerGroup.add(bLight);
      this.pointLights.push(bLight);

      gateGroup.add(towerGroup);
    }

    // 9.2 Monumental Segmental Arch & Portcullis Grille (海防花岗岩水门大拱与落水铁闸)
    const archGroup = new THREE.Group();

    // Segmental Stone Arch Span across 9m river opening
    const archBeam = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 9.4), ashlarFortMat);
    archBeam.position.set(0, 6.2, 0);
    archBeam.castShadow = true;
    archGroup.add(archBeam);

    // Molded Cornice Entablature
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.28, 9.8), rusticatedGraniteMat);
    cornice.position.set(0, 6.85, 0);
    archGroup.add(cornice);

    // Fortified Top Rampart Balustrade connecting the twin bastions (城墙天桥石雕望柱栏杆)
    for (const rx of [-0.78, 0.78]) {
      const topCopingRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 6.4), rusticatedGraniteMat);
      topCopingRail.position.set(rx, 7.42, 0);
      archGroup.add(topCopingRail);

      for (let bz = -2.8; bz <= 2.8; bz += 0.7) {
        const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.42, 8), ashlarFortMat);
        baluster.position.set(rx, 7.18, bz);
        archGroup.add(baluster);
      }
    }

    // Central Keystone (拱顶巨型雕花拱心石)
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.35, 1.1), rusticatedGraniteMat);
    keystone.position.set(0, 6.2, 0);
    archGroup.add(keystone);

    // Lion Crest relief medallion on keystone
    const lionMedallion = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16), brassMat);
    lionMedallion.position.set(-0.95, 6.2, 0);
    lionMedallion.rotation.z = Math.PI / 2;
    archGroup.add(lionMedallion);

    // Heavy Suspended Portcullis Grille (半悬铸铁落闸栅栏)
    for (let gz = -3.8; gz <= 3.8; gz += 0.55) {
      const pBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.6, 6), ironGateMat);
      pBar.position.set(0, 4.6, gz);
      archGroup.add(pBar);

      // Spiked bottom point
      const pSpike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 4), ironGateMat);
      pSpike.position.set(0, 3.2, gz);
      pSpike.rotation.x = Math.PI;
      archGroup.add(pSpike);
    }

    // Horizontal portcullis cross ties
    for (const py of [3.8, 4.8, 5.5]) {
      const pCross = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 7.8), ironGateMat);
      pCross.position.set(0, py, 0);
      archGroup.add(pCross);
    }

    gateGroup.add(archGroup);

    // 9.3 Intricate Clockwork Astrolabe & Celestial Chronometer (精密黄铜浑天仪天象时计)
    // Outer Zodiac / Armillary Ring (外层天象刻度环 - 旋转齿轮1)
    const gearOuter = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.09, 12, 32), brassMat);
    gearOuter.position.set(0, 4.3, 0);
    gearOuter.rotation.y = Math.PI / 2;
    gateGroup.add(gearOuter);
    this.harborGears.push(gearOuter);

    // 16 Gear Teeth Nodes on Outer Astrolabe Ring (correctly relative to gearOuter local origin!)
    for (let t = 0; t < 16; t++) {
      const tAngle = (t / 16) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.14), darkBrassMat);
      tooth.position.set(Math.cos(tAngle) * 1.54, Math.sin(tAngle) * 1.54, 0);
      tooth.rotation.z = tAngle;
      gearOuter.add(tooth);
    }

    // Inner Sun & Moon Epicycle Cogwheel + 8-Point Brass Compass Rose (内层反向啮合日月星盘 - 旋转齿轮2)
    const gearInner = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.075, 12, 32), brassMat);
    gearInner.position.set(0, 4.3, 0);
    gearInner.rotation.y = Math.PI / 2;
    gateGroup.add(gearInner);
    this.harborGears.push(gearInner);

    for (let sp = 0; sp < 4; sp++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.88, 8), darkBrassMat);
      spoke.rotation.z = sp * (Math.PI / 4);
      gearInner.add(spoke);
    }

    // Brass Escapement Mechanism & Counterweight Cylinders (重锤与擒纵机构)
    for (const cz of [-0.6, 0.6]) {
      const weightChain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 6), brassMat);
      weightChain.position.set(0, 3.4, cz);
      gateGroup.add(weightChain);

      const weightBob = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.28, 12), darkBrassMat);
      weightBob.position.set(0, 2.7, cz);
      gateGroup.add(weightBob);
    }

    // Sculpted Crown-Cut Star Ruby Cabochon inside Gilt Lotus Collet (中心星光红宝石枢机)
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xdc143c,
      roughness: 0.14,
      metalness: 0.42,
      emissive: 0x990022,
      emissiveIntensity: 0.65
    });
    const rubyCollet = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 24), brassMat);
    rubyCollet.position.set(0, 4.3, 0);
    rubyCollet.rotation.y = Math.PI / 2;
    gateGroup.add(rubyCollet);

    const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 2), rubyMat);
    ruby.scale.set(0.62, 1.0, 1.0);
    ruby.position.set(0, 4.3, 0);
    gateGroup.add(ruby);

    const rubyGlowLight = new THREE.PointLight(0xff2244, 1.2, 6);
    rubyGlowLight.position.set(0, 4.3, 0);
    gateGroup.add(rubyGlowLight);
    this.pointLights.push(rubyGlowLight);

    // Floating Interaction Beacon (Marine Bronze -> Star Ruby Harmonic Pulse)
    const beaconGeo = new THREE.OctahedronGeometry(0.28, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xcca044 });
    const beaconStar = new THREE.Mesh(beaconGeo, beaconMat);
    beaconStar.name = "beacon";
    beaconStar.position.set(0, 8.0, 0);
    gateGroup.add(beaconStar);

    const ringGeo = new THREE.TorusGeometry(0.46, 0.024, 6, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xcca044 });
    const beaconRing = new THREE.Mesh(ringGeo, ringMat);
    beaconRing.position.set(0, 8.0, 0);
    gateGroup.add(beaconRing);

    const secRingGeo = new THREE.TorusGeometry(0.32, 0.018, 6, 20);
    const secRingMat = new THREE.MeshBasicMaterial({ color: 0xb8860b });
    const secondaryRing = new THREE.Mesh(secRingGeo, secRingMat);
    secondaryRing.position.set(0, 8.0, 0);
    gateGroup.add(secondaryRing);

    this.harborRubyMat = rubyMat;
    this.harborRubyLight = rubyGlowLight;
    this.harborGateGroup = gateGroup;

    this.harborCue = {
      id: "harbor-seal",
      status: "pending",
      beaconGroup: gateGroup,
      beaconStar,
      beaconRing,
      secondaryRing,
      baseY: 8.0,
      bobPhase: 1.6,
      spinSpeed: 1.4,
      pendingBeaconColor: 0xcca044,
      restoredBeaconColor: 0xff2255
    };
    this.landmarkCueRecords.push(this.harborCue);

    batchArchitecture(gateGroup, [beaconStar, beaconRing, secondaryRing, ...this.harborGears]);
    this.root.add(gateGroup);
  }

  /* -------------------------------------------------------------- */
  /* 10. Spirit Realm Gateway (南洋秘境云纹通灵石牌坊与星流漩涡)      */
  /* -------------------------------------------------------------- */
  private buildSpiritGateway() {
    const portalGroup = new THREE.Group();
    portalGroup.position.set(visits["spirit-chime"].x, 1, quay.southWater + 12);
    portalGroup.rotation.y = Math.PI;

    // Materials
    const granitePlinthMat = new THREE.MeshStandardMaterial({ color: 0x2d3432, roughness: 0.85 });
    const jadeStoneMat = new THREE.MeshStandardMaterial({ color: 0x1b3832, roughness: 0.62, metalness: 0.12 });
    const tealGlazeMat = new THREE.MeshStandardMaterial({ color: 0x1c594c, roughness: 0.45, metalness: 0.2 });
    const goldOrnamentMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.85 });
    const bronzeChimeMat = new THREE.MeshStandardMaterial({ color: 0x3d7065, roughness: 0.5, metalness: 0.75 });
    const silkRibbonMat = new THREE.MeshStandardMaterial({ color: 0x2de0c2, roughness: 0.55 });
    const runeGlowMat = new THREE.MeshBasicMaterial({ color: 0x3de0c8 });

    // 10.1 Stepped Granite Foundation Plinths, Ceremonial Steps & Jade Balustrades (抱鼓石基座与汉白玉青玉栏杆)
    const lowerTerrace = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.18, 3.3), granitePlinthMat);
    lowerTerrace.position.y = 0.09;
    lowerTerrace.receiveShadow = true;
    portalGroup.add(lowerTerrace);

    const platform = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 2.6), granitePlinthMat);
    platform.position.y = 0.24;
    platform.receiveShadow = true;
    portalGroup.add(platform);

    // Carved Jade Wing Balustrades flanking the outer approach
    for (const side of [-1, 1]) {
      const wingRail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.10, 0.14), jadeStoneMat);
      wingRail.position.set(side * 3.15, 0.78, 0.95);
      portalGroup.add(wingRail);

      const wingPanel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.32, 0.08), tealGlazeMat);
      wingPanel.position.set(side * 3.15, 0.56, 0.95);
      portalGroup.add(wingPanel);

      for (const postX of [side * 2.52, side * 3.78]) {
        const jPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.62, 8), jadeStoneMat);
        jPost.position.set(postX, 0.58, 0.95);
        portalGroup.add(jPost);

        const jFinial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), goldOrnamentMat);
        jFinial.position.set(postX, 0.94, 0.95);
        portalGroup.add(jFinial);
      }
    }

    for (const px of [-2.4, 2.4]) {
      // Baogu Drum Stones (左右抱鼓石基座)
      const drumPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.3), granitePlinthMat);
      drumPlinth.position.set(px, 0.55, 0);
      drumPlinth.castShadow = true;
      portalGroup.add(drumPlinth);

      // Circular relief drum discs on front and back
      for (const dz of [-0.68, 0.68]) {
        const drumDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 16), jadeStoneMat);
        drumDisc.position.set(px, 0.6, dz);
        drumDisc.rotation.x = Math.PI / 2;
        portalGroup.add(drumDisc);
      }

      // 10.2 Octagonal Spirit Jade Columns (八棱通灵翡翠石柱)
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 5.2, 8), jadeStoneMat);
      pillar.position.set(px, 3.4, 0);
      pillar.castShadow = true;
      portalGroup.add(pillar);

      // Spiraling Cloud Dragon Relief Rings (蟠龙云纹石雕柱圈)
      for (let r = 0; r < 4; r++) {
        const coilRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 16), jadeStoneMat);
        coilRing.position.set(px, 1.8 + r * 1.0, 0);
        coilRing.rotation.x = Math.PI / 2 + 0.15;
        coilRing.rotation.z = r * 0.4;
        portalGroup.add(coilRing);
      }

      // Pillar Capital Collar with Bronze Accents
      const capital = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.38, 0.98), jadeStoneMat);
      capital.position.set(px, 5.9, 0);
      portalGroup.add(capital);
    }

    // 10.3 Classical Multi-Tiered Dougong Bracket Sets (三进飞挑斗拱结构)
    for (const px of [-2.4, 2.4]) {
      for (let dg = 0; dg < 3; dg++) {
        const dougong = new THREE.Mesh(new THREE.BoxGeometry(0.85 + dg * 0.3, 0.18, 0.32 + dg * 0.15), jadeStoneMat);
        dougong.position.set(px, 6.15 + dg * 0.22, 0);
        portalGroup.add(dougong);
      }
    }

    // 10.4 Double-Tiered Sweeping Swallowtail Eaves (双层飞檐燕尾脊大屋顶)
    // Lower Architrave Beam
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.55, 0.95), jadeStoneMat);
    architrave.position.set(0, 5.7, 0);
    architrave.castShadow = true;
    portalGroup.add(architrave);

    // Celestial Seal Inscription Tablet Lintel (灵境篆书宝额: "星洲古界 · 灵墟")
    const plaqueMat = new THREE.MeshStandardMaterial({ color: 0x421818, roughness: 0.6 });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 0.22), plaqueMat);
    plaque.position.set(0, 6.35, 0);
    portalGroup.add(plaque);

    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.85, 0.26), goldOrnamentMat);
    plaqueFrame.position.set(0, 6.35, -0.02);
    portalGroup.add(plaqueFrame);

    // Glowing Ancient Sigil on Plaque
    const sigil = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 6), runeGlowMat);
    sigil.position.set(0, 6.35, 0.13);
    portalGroup.add(sigil);

    // Grand Upper Roof with Upturned Swallowtail Wings (飞檐燕尾顶)
    const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 1.8), tealGlazeMat);
    upperRoof.position.set(0, 6.95, 0);
    upperRoof.castShadow = true;
    portalGroup.add(upperRoof);

    // Sweeping upturned swallowtail horns (左右冲天燕尾双脊)
    for (const rx of [-4.0, 4.0]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 4), tealGlazeMat);
      horn.position.set(rx, 7.3, 0);
      horn.rotation.z = rx < 0 ? -Math.PI / 4 : Math.PI / 4;
      portalGroup.add(horn);

      const beastFinial = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16), goldOrnamentMat);
      beastFinial.position.set(rx + (rx < 0 ? -0.32 : 0.32), 7.6, 0);
      portalGroup.add(beastFinial);
    }

    // Central Roof Pearl Finial
    const roofPearl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 12), runeGlowMat);
    roofPearl.position.set(0, 7.35, 0);
    portalGroup.add(roofPearl);

    // 10.5 Hanging Temple Wind Chimes with Silk Talisman Ribbons (青铜风铎与祈愿符带)
    for (let c = -1.8; c <= 1.8; c += 0.72) {
      const chimeGroup = new THREE.Group();
      chimeGroup.position.set(c, 5.3, 0);

      // Bronze bell
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.26, 8), bronzeChimeMat);
      chimeGroup.add(bell);

      // Jade clapper ring
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), runeGlowMat);
      clapper.position.y = -0.15;
      chimeGroup.add(clapper);

      // Fluttering silk talisman ribbon (祈愿符带)
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.01), silkRibbonMat);
      ribbon.position.set(0, -0.48, 0);
      ribbon.rotation.z = Math.sin(c * 2) * 0.15;
      chimeGroup.add(ribbon);

      portalGroup.add(chimeGroup);
      this.portalChimes.push({ chime: chimeGroup, ribbon, basePos: new THREE.Vector3(c, 5.3, 0) });
    }

    // 10.6 Swirling Emerald Spirit Vortex Particles (双环天体灵涡微粒)
    const particleCount = 240;
    const vortexGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const isInner = i % 2 === 0;
      const r = isInner ? Math.random() * 1.1 + 0.15 : Math.random() * 1.9 + 0.6;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = 2.4 + (Math.random() - 0.5) * 2.8;
      positions[i * 3 + 2] = Math.sin(angle) * (r * 0.75);
    }
    vortexGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const vortexMat = new THREE.PointsMaterial({
      color: 0x3de0c8,
      size: 0.16,
      transparent: true,
      opacity: 0.82
    });
    this.spiritVortex = new THREE.Points(vortexGeo, vortexMat);
    portalGroup.add(this.spiritVortex);

    // Emerald Portal Glow
    const portalLight = new THREE.PointLight(0x3de0c8, 1.85, 10);
    portalLight.position.set(0, 2.9, 0);
    portalGroup.add(portalLight);
    this.pointLights.push(portalLight);

    // Floating Interaction Beacon (Emerald Vortex -> Golden-Teal Aurora)
    const beaconGeo = new THREE.OctahedronGeometry(0.28, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x3de0c8 });
    const beaconStar = new THREE.Mesh(beaconGeo, beaconMat);
    beaconStar.name = "beacon";
    beaconStar.position.set(0, 8.5, 0);
    portalGroup.add(beaconStar);

    const ringGeo = new THREE.TorusGeometry(0.44, 0.024, 6, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x3de0c8 });
    const beaconRing = new THREE.Mesh(ringGeo, ringMat);
    beaconRing.position.set(0, 8.5, 0);
    portalGroup.add(beaconRing);

    this.spiritPortalLight = portalLight;
    this.spiritGatewayGroup = portalGroup;

    this.spiritCue = {
      id: "spirit-chime",
      status: "pending",
      beaconGroup: portalGroup,
      beaconStar,
      beaconRing,
      baseY: 8.5,
      bobPhase: 2.4,
      spinSpeed: 1.6,
      pendingBeaconColor: 0x3de0c8,
      restoredBeaconColor: 0x66ffcc
    };
    this.landmarkCueRecords.push(this.spiritCue);

    batchArchitecture(portalGroup, [beaconStar, beaconRing, ...this.portalChimes.map(entry => entry.chime)]);
    this.root.add(portalGroup);
  }
/* 11. Merlion Fountain Statue (鱼尾狮喷泉圣像 - 雕塑级手雕重构)    */
  /* -------------------------------------------------------------- */
  private buildMerlionStatue() {
    const merlionGroup = new THREE.Group();
    merlionGroup.position.copy(visits.merlion);
    merlionGroup.name = "merlionFountain";
    merlionGroup.position.y += merlionMount;
    merlionGroup.scale.setScalar(merlionScale);
    const sculpture = new THREE.Group();
    sculpture.name = "merlionSculpture";
    merlionGroup.add(sculpture);

    // Warm artisanal limestone & granite materials
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xe3e0d5,
      map: getSurfaceFinish("limestone"),
      bumpMap: getSurfaceFinish("limestone"),
      bumpScale: 0.018,
      roughness: 0.77,
      metalness: 0.05
    });
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0xbcb7a9,
      map: getSurfaceFinish("limestone"),
      roughness: 0.83
    });
    const sill = new THREE.Mesh(new THREE.CylinderGeometry(2.10, 2.12, merlionMount / merlionScale, 80), darkStoneMat);
    sill.position.set(0, -merlionMount / (2 * merlionScale), -0.07);
    sill.scale.z = 1.20;
    sill.receiveShadow = true;
    merlionGroup.add(sill);

    const mosaic = waveMosaicTexture();
    const waveMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true, map: mosaic, bumpMap: mosaic,
      bumpScale: 0.003, roughness: 0.72
    });
    const waves = new THREE.Mesh(createWaveSeat(), waveMaterial);
    waves.castShadow = waves.receiveShadow = true;
    sculpture.add(waves);

    // A small tilted bronze label on the landward side leaves the mosaic visible.
    const plaque = new THREE.Group();
    plaque.position.set(-1.58, .43, -2.05);
    plaque.rotation.y = -2.68;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(.075,.48,.075), darkStoneMat);
    stand.position.y = -.20;
    plaque.add(stand);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(.56,.31,.032), darkStoneMat);
    plate.rotation.x = -.40;
    plaque.add(plate);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.535,.281), new THREE.MeshStandardMaterial({
      map: getMerlionPlaqueTexture(), roughness: .55, metalness: .27
    }));
    face.position.set(0,.008,.018);
    face.rotation.x = plate.rotation.x;
    plaque.add(face);
    merlionGroup.add(plaque);

    const bodyRoot = new THREE.Group();
    sculpture.add(bodyRoot);

    // Authentic Lim Nang Seng S-Curve Merlion Spine: coiled tail (-Z) -> athletic waist -> proud thrust-forward lion chest (+Z) -> regal neck
    const merlionSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.78, -0.30),
      new THREE.Vector3(0, 1.62, -0.46),
      new THREE.Vector3(0, 2.42, -0.02),
      new THREE.Vector3(0, 3.26, 0.36),
      new THREE.Vector3(0, 4.08, 0.42),
      new THREE.Vector3(0, 4.82, 0.34)
    ]);

    const radialSegs = 56;
    const heightRings = 46;
    const merlionPositions: number[] = [];
    const merlionUvs: number[] = [];
    const merlionIndices: number[] = [];
    const rightAxis = new THREE.Vector3(1, 0, 0);
    const tangent = new THREE.Vector3();
    const forwardAxis = new THREE.Vector3();
    const ringCenter = new THREE.Vector3();

    for (let j = 0; j <= heightRings; j++) {
      const v = j / heightRings;
      merlionSpine.getPoint(v, ringCenter);
      merlionSpine.getTangent(v, tangent).normalize();
      // Right-handed frame: rightAxis = +X, tangent ≈ +Y, so forwardAxis = rightAxis × tangent?
      // Wait: (+1,0,0) × (0,1,0) = (0,0,+1) (+Z riverward front)!
      forwardAxis.crossVectors(rightAxis, tangent).normalize();

      // Athletic Merlion silhouette: flared wave-mounted tail base -> slender fish waist -> broad lion chest -> muscular neck
      const waistPinch = Math.exp(-Math.pow((v - 0.34) / 0.18, 2)) * 0.078;
      const chestPectoralSwell = Math.exp(-Math.pow((v - 0.68) / 0.17, 2)) * 0.12;
      const baseR =
        0.48 * Math.pow(1 - v, 2.4) +
        0.74 * 3 * v * Math.pow(1 - v, 2) +
        0.82 * 3 * v * v * (1 - v) +
        0.64 * Math.pow(v, 3) -
        waistPinch;

      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        const theta = u * Math.PI * 2;
        const cosT = Math.cos(theta); // +X lateral
        const sinT = Math.sin(theta); // +Z riverward front (+1), -Z dorsal spine (-1)

        // Proud lion sternum & twin pectoral muscles on riverward front (+sinT)
        const pectoralContour =
          v > 0.48 && sinT > 0
            ? Math.sin(((v - 0.48) / 0.52) * Math.PI) * Math.pow(sinT, 2) * (0.14 - 0.04 * Math.cos(theta * 4))
            : 0;

        // Tapered dorsal ridge along back (-sinT)
        const dorsalSpine = sinT < -0.55 ? Math.pow((-sinT - 0.55) / 0.45, 2) * 0.065 * (1 - v * 0.45) : 0;

        const rX = (baseR + chestPectoralSwell * 0.78) * 0.94;
        const rZ = baseR + chestPectoralSwell * 1.05 + pectoralContour + dorsalSpine;

        const lx = cosT * rX;
        const lz = sinT * rZ;

        const wx = ringCenter.x + rightAxis.x * lx + forwardAxis.x * lz;
        const wy = ringCenter.y + rightAxis.y * lx + forwardAxis.y * lz;
        const wz = ringCenter.z + rightAxis.z * lx + forwardAxis.z * lz;

        merlionPositions.push(wx, wy, wz);
        merlionUvs.push(u, v);
      }
    }

    // Outward-pointing normals: (+dv) × (+du) => triangles (a, c, b) and (b, c, d)!
    const merlionStride = radialSegs + 1;
    for (let j = 0; j < heightRings; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * merlionStride + i;
        const b = a + 1;
        const c = (j + 1) * merlionStride + i;
        const d = c + 1;
        merlionIndices.push(a, c, b);
        merlionIndices.push(b, c, d);
      }
    }

    const merlionBodyGeo = new THREE.BufferGeometry();
    merlionBodyGeo.setAttribute("position", new THREE.Float32BufferAttribute(merlionPositions, 3));
    merlionBodyGeo.setAttribute("uv", new THREE.Float32BufferAttribute(merlionUvs, 2));
    merlionBodyGeo.setIndex(merlionIndices);
    merlionBodyGeo.computeVertexNormals();

    const merlionScaleTex = getMerlionScaleTexture();
    const merlionScaleMat = new THREE.MeshStandardMaterial({
      map: merlionScaleTex,
      bumpMap: merlionScaleTex,
      bumpScale: 0.015,
      color: 0xf4f0e6,
      roughness: 0.82,
      metalness: 0.04
    });

    const merlionBodyMesh = new THREE.Mesh(merlionBodyGeo, stoneMat);
    merlionBodyMesh.castShadow = true;
    merlionBodyMesh.receiveShadow = true;
    bodyRoot.add(merlionBodyMesh);

    const carvedScales = stoneMat.clone();
    carvedScales.vertexColors = true;
    const scales = new THREE.Mesh(createMerlionScales(merlionBodyGeo, radialSegs, heightRings), carvedScales);
    scales.castShadow = scales.receiveShadow = true;
    bodyRoot.add(scales);

    const scroll = new THREE.Mesh(createTailScroll(), merlionScaleMat);
    scroll.castShadow = scroll.receiveShadow = true;
    bodyRoot.add(scroll);

    // Paired pectoral fins rise against the breast. Their tapered flutes meet the torso.
    for (const side of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.bezierCurveTo(.12,.27,.53,.65,.59,1.05);
      shape.bezierCurveTo(.62,1.21,.44,1.13,.31,.97);
      shape.bezierCurveTo(.12,.68,-.03,.33,0,0);
      const finGeo = new THREE.ExtrudeGeometry(shape, {depth:.12, bevelEnabled:true,
        bevelThickness:.044, bevelSize:.044, bevelSegments:3, curveSegments:18});
      finGeo.translate(0,0,-.06);
      finGeo.rotateY(-Math.PI/2);
      const fin = new THREE.Mesh(finGeo,stoneMat);
      fin.position.set(side*.38,2.62,.49);
      fin.rotation.z = -side*.14;
      fin.castShadow = fin.receiveShadow = true;
      bodyRoot.add(fin);
    }

    sculpture.add(createMerlionHead(stoneMat, darkStoneMat));
    batchArchitecture(sculpture);

    const softParticleTex = getSoftParticleTexture();

    const stream = createFountainStream();
    this.fountainFlow = stream.material;
    merlionGroup.add(stream);

    const particleCount = 140;
    const pGeo = new THREE.BufferGeometry();
    this.merlionParticlePositions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      this.merlionParticlePositions[i * 3] = 0;
      this.merlionParticlePositions[i * 3 + 1] = fountainHeight(i / particleCount);
      this.merlionParticlePositions[i * 3 + 2] = fountainDepth(i / particleCount);
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(this.merlionParticlePositions, 3));

    const pMat = new THREE.PointsMaterial({
      map: softParticleTex,
      color: 0xdcf8ff,
      size: 0.075,
      transparent: true,
      opacity: 0.37,
      alphaTest: 0.02,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.merlionWaterParticles = new THREE.Points(pGeo, pMat);
    merlionGroup.add(this.merlionWaterParticles);

    // Splash Foam Ring at River Impact Point
    const splashMat = new THREE.MeshBasicMaterial({ color: 0xc4f4fa, transparent: true, opacity: 0.7 });
    this.merlionSplashRing = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.6, 24), splashMat);
    this.merlionSplashRing.rotation.x = -Math.PI / 2;
    this.merlionSplashRing.position.set(0, fountainHeight(1) + 0.025, fountainImpactZ);
    merlionGroup.add(this.merlionSplashRing);

    // Dynamic Merlion Spray Mist expanding around splash ring (80 points)
    const mistCount = 80;
    const mistGeo = new THREE.BufferGeometry();
    this.merlionMistPositions = new Float32Array(mistCount * 3);
    this.merlionMistPhases = new Float32Array(mistCount);

    for (let i = 0; i < mistCount; i++) {
      this.merlionMistPhases[i] = Math.random();
      const angle = (i / mistCount) * Math.PI * 2;
      const r = 0.5 + Math.random() * 1.4;
      this.merlionMistPositions[i * 3] = Math.cos(angle) * r;
      this.merlionMistPositions[i * 3 + 1] = fountainHeight(1) + Math.random() * 0.7;
      this.merlionMistPositions[i * 3 + 2] = fountainImpactZ + Math.sin(angle) * r;
    }
    mistGeo.setAttribute("position", new THREE.BufferAttribute(this.merlionMistPositions, 3));
    const mistMat = new THREE.PointsMaterial({
      map: softParticleTex,
      color: 0xdaf5fb,
      size: 0.28,
      transparent: true,
      opacity: 0.55,
      alphaTest: 0.04,
      depthWrite: false
    });
    this.merlionSprayMist = new THREE.Points(mistGeo, mistMat);
    merlionGroup.add(this.merlionSprayMist);

    // Fountain ambient glow
    const fountainLight = new THREE.PointLight(0x80e5ff, 1.4, 10);
    fountainLight.position.set(0, 3.5, 3.0);
    merlionGroup.add(fountainLight);
    this.pointLights.push(fountainLight);

    this.root.add(merlionGroup);
  }

  /* -------------------------------------------------------------- */
  /* 12. Museum-Grade Singapore River Twakow (大䑩) Bumboats        */
  /* -------------------------------------------------------------- */
  private buildBumboats() {
    const hemp = new THREE.MeshStandardMaterial({ color: 0x99845d, roughness: 0.94 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x45443b, roughness: 0.75, metalness: 0.45 });
    lighterBerths.forEach((berth, boatIdx) => {
      const { boat, bitts } = createTwakow(berth);
      boat.position.set(berth.x, this.hydroSystem.baseElevation, berth.z);
      // Set heading in world space before applying pitch and roll in hull space.
      boat.rotation.set(0, berth.yaw, 0, "YXZ");
      this.sampanBoats.push(boat);
      this.root.add(boat);
      const north = berth.bank === "north";
      const wall = north ? quay.northWater : quay.southWater;
      const towardWater = north ? 1 : -1;
      for (const bittLocal of bitts) {
        const lead = boat.localToWorld(bittLocal.clone());
        const x = lead.x + 1.25 * Math.sign(lead.x - berth.x);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.30, 0.085), iron);
        plate.position.set(x, 0.77, wall + towardWater * 0.045);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.027, 8, 16), iron);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(x, 0.78, wall + towardWater * 0.115);
        const anchorWorld = new THREE.Vector3(x, 0.78, wall + towardWater * 0.22);
        const line = createMooringLine(hemp);
        updateMooringLine(line, lead, anchorWorld);
        this.root.add(plate, ring, line);
        this.mooringRopes.push({ line, boatIdx, anchorWorld, bittLocal });
      }
    });
  }

  /* -------------------------------------------------------------- */
  /* 12. Floating River Lanterns (八角水上祈福河灯 - 莲花木筏与烛光) */
  /* -------------------------------------------------------------- */
  private buildFloatingLanterns() {
    const timberRaftMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.85 });
    const paperShadeMat = new THREE.MeshStandardMaterial({
      color: 0xff9248,
      roughness: 0.45,
      transparent: true,
      opacity: 0.88,
      emissive: 0xff5511,
      emissiveIntensity: 0.4
    });
    const bambooRibMat = new THREE.MeshStandardMaterial({ color: 0x2e1e12, roughness: 0.6 });
    const candleWaxMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf0, roughness: 0.3 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffcc33 });

    for (let i = 0; i < 7; i++) {
      const lantern = new THREE.Group();
      const x = -18 + i * 4.5 + Math.random() * 2;
      const z = 1.2 + Math.random() * 2.8;
      const basePos = { x, z: openWaterZ(x, z, 0.68) };
      this.lanternBasePositions.push(basePos);
      lantern.position.set(basePos.x, 0.28, basePos.z);

      // 1. Cross-slatted Floating Cedar Wood Raft (十字榫卯沉香浮木筏)
      const raftBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.52), timberRaftMat);
      raftBase.position.y = 0.03;
      raftBase.receiveShadow = true;
      lantern.add(raftBase);

      for (const rx of [-0.18, 0.18]) {
        const floatSponson = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.54, 8), timberRaftMat);
        floatSponson.position.set(rx, 0.02, 0);
        floatSponson.rotation.x = Math.PI / 2;
        lantern.add(floatSponson);
      }

      // 2. Octagonal Oiled Paper Lantern Housing (八角描金透光油纸灯罩)
      const paperHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 8), paperShadeMat);
      paperHousing.position.y = 0.26;
      paperHousing.castShadow = true;
      lantern.add(paperHousing);

      // Corner Bamboo Framing Ribs (8根八角细竹骨架)
      for (let b = 0; b < 8; b++) {
        const bAng = (b / 8) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.44, 4), bambooRibMat);
        rib.position.set(Math.cos(bAng) * 0.26, 0.26, Math.sin(bAng) * 0.26);
        lantern.add(rib);
      }

      // Upturned Pagoda Roof Cap with Finial (飞檐宝顶盖)
      const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.14, 8), timberRaftMat);
      roofCap.position.y = 0.52;
      lantern.add(roofCap);

      const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), bambooRibMat);
      finialBall.position.y = 0.6;
      lantern.add(finialBall);

      // 3. Central Beeswax Candle & Flickering Flame Core (白蜡烛与灵动烛焰)
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.16, 8), candleWaxMat);
      candle.position.y = 0.14;
      lantern.add(candle);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 6), flameMat);
      flame.position.y = 0.26;
      lantern.add(flame);
      this.lanternFlames.push(flame);

      // Warm Radiant Point Light (consolidated to 2 river reach lights to keep fragment shader fast)
      if (i === 1 || i === 5) {
        const lanternLight = new THREE.PointLight(0xff7722, 1.1, 10.0);
        lanternLight.position.y = 0.32;
        lantern.add(lanternLight);
        this.pointLights.push(lanternLight);
        this.lanternLights.push(lanternLight);
      }

      this.floatingLanterns.push(lantern);
      this.root.add(lantern);
    }

    // 12.3 Subaquatic Stream Grass (水底流体水草丛生生态)
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x1d7543,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide
    });
    const bladeGeo = new THREE.ConeGeometry(0.024, 0.45, 4);
    bladeGeo.translate(0, 0.225, 0);

    const grassSpawns = [
      [-14.0, 1.2], [-11.5, 3.8], [-9.5, 4.2], [-7.2, 1.8],
      [-5.0, 4.5], [-3.0, 1.8], [0.5, 3.2], [3.2, 4.0],
      [5.5, 2.0], [8.0, 3.6], [10.5, 1.8], [13.0, 3.5]
    ];

    for (let i = 0; i < grassSpawns.length; i++) {
      const [gx, gz] = grassSpawns[i];
      const tuftGroup = new THREE.Group();
      tuftGroup.position.set(gx, -0.22, gz);
      this.root.add(tuftGroup);

      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(bladeGeo, grassMat);
        blade.position.set(Math.sin(b * 2.1) * 0.08, 0, Math.cos(b * 2.1) * 0.08);
        blade.scale.set(0.85 + (b % 2) * 0.3, 0.9 + b * 0.12, 0.85 + (b % 2) * 0.3);
        tuftGroup.add(blade);

        this.subaquaticGrassBlades.push({
          mesh: blade,
          phase: i * 0.9 + b * 1.3,
          baseX: gx,
          baseZ: gz
        });
      }
    }
  }
/* 13. Singapore Tropical Botany (百年大榕树、椰林蒲葵与水生生态)   */
  /* -------------------------------------------------------------- */
  private buildFoliageAndLamps() {
    const trunkMat = new THREE.MeshStandardMaterial({
      map: getBanyanBarkTexture(),
      color: 0xcccac1,
      roughness: 0.91
    });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x286234, roughness: 0.58 });
    const orchidMat = new THREE.MeshStandardMaterial({ color: 0xc577a0, roughness: 0.5 });
    const orchidLeafMat = new THREE.MeshStandardMaterial({ color: 0x1b4522, roughness: 0.65 });
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x483620, roughness: 0.85 });
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x385c2b, roughness: 0.75 });
    const cattailMat = new THREE.MeshStandardMaterial({ color: 0x4d2d18, roughness: 0.9 });
    const potFlowers = createBougainvillea(1831);
    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1f2624, roughness: 0.5, metalness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffeaae,
      emissive: 0xffaa33,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85
    });
    const copperRoofMat = new THREE.MeshStandardMaterial({ color: 0x2f4c44, roughness: 0.6, metalness: 0.5 });
    const mantleFlameMat = new THREE.MeshBasicMaterial({ color: 0xfff6cf });

    /* ============================================================== */
    /* 13.1 Centennial Banyan Tree (绞杀古榕树与附生兰花蕨类生态)      */
    /* ============================================================== */
    const banyanGroup = new THREE.Group();
    banyanGroup.position.set(-3, 1, -24);
    const gardenKerb = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.12, 52),
      new THREE.MeshStandardMaterial({ color: 0x827b67, map: getSurfaceFinish("limestone"), roughness: 0.88 })
    );
    gardenKerb.scale.set(5.45, 1, 4.4);
    gardenKerb.position.y = 0.045;
    const rootBed = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.035, 52),
      new THREE.MeshStandardMaterial({ color: 0x536541, map: getSurfaceFinish("limewash"), roughness: 0.98 })
    );
    rootBed.scale.set(5.28, 1, 4.23);
    rootBed.position.y = 0.105;
    rootBed.receiveShadow = gardenKerb.receiveShadow = true;
    banyanGroup.add(gardenKerb, rootBed);

    // Helper: Loft an organic tapering spline branch/root with bark fluting
    const buildOrganicSplineLimb = (
      curve: THREE.CatmullRomCurve3,
      rStart: number,
      rEnd: number,
      tubularSegs: number,
      radialSegs: number,
      fluteAmp = 0.08,
      fluteFreq = 6,
      verticalScale = 1.0,
      swell?: (t: number) => number
    ): THREE.BufferGeometry => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const frames = curve.computeFrenetFrames(tubularSegs, false);
      const pt = new THREE.Vector3();
      const normal = new THREE.Vector3();

      for (let j = 0; j <= tubularSegs; j++) {
        const v = j / tubularSegs;
        curve.getPointAt(v, pt);
        const rBase = (rStart * Math.pow(1 - v, 0.85) + rEnd * Math.pow(v, 0.85)) * (swell?.(v) ?? 1);
        const N = frames.normals[j];
        const B = frames.binormals[j];

        for (let i = 0; i <= radialSegs; i++) {
          const u = i / radialSegs;
          const theta = u * Math.PI * 2;
          const flute = 1 + fluteAmp * Math.sin(theta * fluteFreq + v * 5.0);
          const rx = Math.cos(theta) * rBase * flute;
          const ry = Math.sin(theta) * rBase * flute * verticalScale;
          normal.set(0, 0, 0).addScaledVector(N, rx).addScaledVector(B, ry);
          positions.push(pt.x + normal.x, pt.y + normal.y, pt.z + normal.z);
          uvs.push(u, v);
        }
      }

      const stride = radialSegs + 1;
      for (let j = 0; j < tubularSegs; j++) {
        for (let i = 0; i < radialSegs; i++) {
          const a = j * stride + i;
          const b = a + 1;
          const c = (j + 1) * stride + i;
          const d = c + 1;
          indices.push(a, b, d);
          indices.push(a, d, c);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    // Fluted central trunk, tapering into an upright leader.
    const coreRadial = 44;
    const coreRings = 32;
    const corePositions: number[] = [];
    const coreUvs: number[] = [];
    const coreIndices: number[] = [];
    for (let j = 0; j <= coreRings; j++) {
      const v = j / coreRings;
      const y = v * 5.35;
      // The last rings bend into the central ascending leader; a vanishing
      // cross-section prevents an exposed, horizontal stump below the forks.
      const fork = THREE.MathUtils.smoothstep(v, 0.58, 1);
      const baseR = (0.74 + 0.81 * Math.pow(1 - v, 3.8)) * (1 - 0.98 * fork);
      const twistX = Math.sin(v * Math.PI * 1.4) * 0.14 + 0.77 * fork;
      const twistZ = Math.cos(v * Math.PI * 1.2) * 0.12 * (1 - fork);

      for (let i = 0; i <= coreRadial; i++) {
        const u = i / coreRadial;
        const theta = u * Math.PI * 2;
        const flute =
          1 +
          0.18 * Math.sin(theta * 7 + v * 4.5) +
          0.08 * Math.cos(theta * 11 - v * 3.2);
        const r = baseR * flute;
        corePositions.push(
          twistX + Math.cos(theta) * r,
          y,
          twistZ + Math.sin(theta) * r
        );
        coreUvs.push(u, v);
      }
    }
    const coreStride = coreRadial + 1;
    for (let j = 0; j < coreRings; j++) {
      for (let i = 0; i < coreRadial; i++) {
        const a = j * coreStride + i;
        const b = a + 1;
        const c = (j + 1) * coreStride + i;
        const d = c + 1;
        coreIndices.push(a, c, b);
        coreIndices.push(b, c, d);
      }
    }
    const coreTrunkGeo = new THREE.BufferGeometry();
    coreTrunkGeo.setAttribute("position", new THREE.Float32BufferAttribute(corePositions, 3));
    coreTrunkGeo.setAttribute("uv", new THREE.Float32BufferAttribute(coreUvs, 2));
    coreTrunkGeo.setIndex(coreIndices);
    coreTrunkGeo.computeVertexNormals();
    const coreTrunkMesh = new THREE.Mesh(coreTrunkGeo, trunkMat);
    coreTrunkMesh.castShadow = true;
    coreTrunkMesh.receiveShadow = true;
    banyanGroup.add(coreTrunkMesh);

    // Eight curved buttress roots fan out to the edge of the bed.
    for (let b = 0; b < 8; b++) {
      const angle = (b / 8) * Math.PI * 2 + 0.22;
      const sideBend = (b % 2 === 0 ? 1 : -1) * 0.22;
      const buttressCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(angle - 0.08) * 0.17, 3.58 + 0.26 * Math.sin(3 * angle), Math.sin(angle - 0.08) * 0.17),
        new THREE.Vector3(Math.cos(angle) * 0.72, 2.68 + 0.14 * Math.sin(angle), Math.sin(angle) * 0.72),
        new THREE.Vector3(Math.cos(angle + sideBend * 0.4) * 1.35, 1.45, Math.sin(angle + sideBend * 0.4) * 1.35),
        new THREE.Vector3(Math.cos(angle + sideBend * 0.8) * 2.25, 0.48, Math.sin(angle + sideBend * 0.8) * 2.25),
        new THREE.Vector3(Math.cos(angle + sideBend) * 3.15, 0.06, Math.sin(angle + sideBend) * 3.15)
      ]);
      const buttressGeo = buildOrganicSplineLimb(buttressCurve, 0.45, 0.07, 26, 14, 0.13, 4, 1.58,
        t => 0.12 + 0.88 * THREE.MathUtils.smoothstep(t, 0, 0.32));
      const buttress = new THREE.Mesh(buttressGeo, trunkMat);
      buttress.castShadow = true;
      buttress.receiveShadow = true;
      banyanGroup.add(buttress);
    }

    // Each strangler column continues to the end of its own scaffold bough.
    // The leafy twigs and suspended roots sample the upper portion of this path.
    const branchConfigs = [
      { angle: 0.5, len: 4.2, yEnd: 5.55 },
      { angle: 1.6, len: 3.9, yEnd: 5.35 },
      { angle: 2.7, len: 4.4, yEnd: 5.45 },
      { angle: 3.8, len: 3.8, yEnd: 5.65 },
      { angle: 4.8, len: 4.2, yEnd: 5.40 },
      { angle: 5.8, len: 4.0, yEnd: 5.50 }
    ];
    const scaffold: THREE.CatmullRomCurve3[] = [];
    branchConfigs.forEach((bc, idx) => {
      const sway = (idx % 2 === 0 ? 1 : -1) * 0.18;
      const boughCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(bc.angle) * 0.65, 4.1, Math.sin(bc.angle) * 0.65),
        new THREE.Vector3(Math.cos(bc.angle + sway * 0.5) * (bc.len * 0.42), 4.85, Math.sin(bc.angle + sway * 0.5) * (bc.len * 0.42)),
        new THREE.Vector3(Math.cos(bc.angle + sway) * (bc.len * 0.78), bc.yEnd - 0.15, Math.sin(bc.angle + sway) * (bc.len * 0.78)),
        new THREE.Vector3(Math.cos(bc.angle + sway * 0.7) * bc.len, bc.yEnd, Math.sin(bc.angle + sway * 0.7) * bc.len)
      ]);
      scaffold.push(boughCurve);
      const foot = idx * Math.PI / 3;
      const columnAndBough = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(foot) * 1.65, -0.09, Math.sin(foot) * 1.65),
        new THREE.Vector3(Math.cos(foot + 0.35) * 1.05, 1.5, Math.sin(foot + 0.35) * 1.05),
        new THREE.Vector3(Math.cos(foot + 0.69) * 0.71, 3.0 + 0.22 * Math.sin(foot), Math.sin(foot + 0.69) * 0.71),
        ...boughCurve.points
      ]);
      const boughGeo = buildOrganicSplineLimb(columnAndBough, 0.46, 0.085, 40, 18, 0.105, 5, 1,
        t => 1 + 0.29 * Math.exp(-((t - 0.43) ** 2) / 0.019));
      const branch = new THREE.Mesh(boughGeo, trunkMat);
      branch.castShadow = true;
      branch.receiveShadow = true;
      banyanGroup.add(branch);
    });

    // Fern rosettes and orchids sit on the bark of the actual rising limbs.
    const epiphyteLeaf = new THREE.BufferGeometry();
    const bladePositions: number[] = [], bladeIndices: number[] = [];
    for (let row = 0; row <= 8; row++) {
      const t = row / 8;
      const width = 0.105 * Math.sin(Math.PI * t) ** 0.76;
      for (const edge of [-1, 0, 1]) {
        bladePositions.push(edge * width, t * 0.53 - t * t * 0.34 + Math.abs(edge) * width * 0.32, t * t * 0.52);
        if (edge > -1 && row) {
          const v = row * 3 + edge + 1;
          bladeIndices.push(v - 4, v - 3, v - 1, v - 3, v, v - 1);
        }
      }
    }
    epiphyteLeaf.setAttribute("position", new THREE.Float32BufferAttribute(bladePositions, 3));
    epiphyteLeaf.setIndex(bladeIndices);
    epiphyteLeaf.computeVertexNormals();
    orchidLeafMat.side = THREE.DoubleSide;
    for (const [index, fraction] of [[0, 0.33], [2, 0.39], [3, 0.5], [5, 0.42]]) {
      const rosette = new THREE.Group();
      rosette.position.copy(scaffold[index].getPoint(fraction));
      rosette.position.y += 0.22;
      for (let i = 0; i < 11; i++) {
        const leaf = new THREE.Mesh(epiphyteLeaf, orchidLeafMat);
        leaf.rotation.set(-0.24 + 0.35 * Math.sin(i * 1.6), i * 2.4, 0, "YXZ");
        leaf.scale.setScalar(0.74 + 0.32 * Math.sin(i * 2.83));
        rosette.add(leaf);
      }
      banyanGroup.add(rosette);
    }
    const petal = new THREE.SphereGeometry(1, 9, 6);
    const orchidLip = new THREE.MeshStandardMaterial({ color: 0xe7b88c, roughness: 0.64 });
    for (const [index, fraction] of [[1, 0.28], [4, 0.45]]) {
      const spray = new THREE.Group();
      spray.position.copy(scaffold[index].getPoint(fraction));
      spray.rotation.y = branchConfigs[index].angle;
      const cane = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(0.19, 0.3, 0.06),
        new THREE.Vector3(0.43, 0.22, 0.11), new THREE.Vector3(0.65, 0.04, 0.14)
      ]);
      spray.add(new THREE.Mesh(new THREE.TubeGeometry(cane, 10, 0.009, 5, false), orchidLeafMat));
      for (let fl = 0; fl < 5; fl++) {
        const flower = new THREE.Group();
        flower.position.copy(cane.getPoint(0.43 + fl * 0.14));
        flower.rotation.set(-0.2, fl % 2 ? 0.95 : -0.75, fl * 0.68);
        for (let k = 0; k < 5; k++) {
          const a = k * Math.PI * 2 / 5;
          const lobe = new THREE.Mesh(petal, orchidMat);
          lobe.scale.set(0.019, 0.032, 0.008);
          lobe.position.set(-Math.sin(a) * 0.023, Math.cos(a) * 0.023, 0.013);
          lobe.rotation.z = a;
          flower.add(lobe);
        }
        const lip = new THREE.Mesh(petal, orchidLip);
        lip.scale.set(0.014, 0.012, 0.016);
        lip.position.set(0, -0.005, 0.022);
        flower.add(lip);
        spray.add(flower);
      }
      banyanGroup.add(spray);
    }

    // Aerial roots hang from measured positions on the scaffold branches.
    for (let r = 0; r < 16; r++) {
      const branch = scaffold[r % scaffold.length];
      const fraction = 0.27 + ((r * 7) % 17) / 25;
      const rootPivot = new THREE.Group();
      rootPivot.position.copy(branch.getPoint(fraction));
      const rootLen = Math.min(rootPivot.position.y - 0.12, 1.8 + (r % 6) * 0.65);
      const waveA = (r % 2 === 0 ? 1 : -1) * 0.08;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(waveA, -rootLen * 0.33, -waveA * 0.6),
        new THREE.Vector3(-waveA * 0.8, -rootLen * 0.68, waveA * 0.8),
        new THREE.Vector3(waveA * 0.4, -rootLen, 0)
      ]);
      const rootRadius = 0.036 + (r % 3) * 0.014;
      const rootTube = new THREE.Mesh(
        buildOrganicSplineLimb(rootCurve, rootRadius * 1.35, rootRadius * 0.55, 14, 8, 0.06, 3, 1.0),
        trunkMat
      );
      rootPivot.add(rootTube);

      this.banyanAerialRoots.push(rootPivot);
      banyanGroup.add(rootPivot);
    }

    this.banyanCanopies = createBanyanCrown(scaffold);
    banyanGroup.add(...this.banyanCanopies);
    banyanGroup.name = "Heritage banyan";
    banyanGroup.userData.canopyDetail = true;

    // Warm heritage uplight illuminating the ancient banyan roots and lower canopy dome
    const banyanUplight = new THREE.PointLight(0xffcf78, 1.35, 14);
    banyanUplight.position.set(0.6, 3.8, 2.4);
    banyanGroup.add(banyanUplight);
    this.pointLights.push(banyanUplight);

    batchArchitecture(banyanGroup, [...this.banyanAerialRoots, ...this.banyanCanopies]);
    this.root.add(banyanGroup);

    /* ============================================================== */
    /* 13.2 Sculpted Nanyang Coconut Palms (有机弧形椰林与下垂羽状椰叶) */
    /* ============================================================== */
    const palmPositions = [
      [-28.4, 1, -4.6, 0.22],
      [16.8, 1.0, -21.5, -0.20],
      [-19.6, 1, quay.southWater + 14.5, 0.16],
      [15.0, 1, quay.southWater + 7.95, -0.18]
    ];
    const upAxis = new THREE.Vector3(0, 1, 0);
    const palmLeaves = coconutLeafMaterial();
    palmPositions.forEach(([tx, ty, tz, tilt], index) => {
      const palmGroup = new THREE.Group();
      palmGroup.position.set(tx, ty, tz);

      // Smooth Catmull-Rom curve for continuous leaning trunk (zero disconnected segments!)
      const leanDir = tilt >= 0 ? 1 : -1;
      const leanMag = Math.abs(tilt) * 3.6;
      const curvePts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(leanDir * leanMag * 0.22, 1.45, leanDir * 0.08),
        new THREE.Vector3(leanDir * leanMag * 0.58, 2.95, leanDir * 0.14),
        new THREE.Vector3(leanDir * leanMag, 4.40, leanDir * 0.18)
      ];
      const palmCurve = new THREE.CatmullRomCurve3(curvePts);

      // Swollen basal root bole
      const rootBole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.38, 12), trunkMat);
      rootBole.position.y = 0.18;
      rootBole.castShadow = true;
      palmGroup.add(rootBole);

      const segCount = 9;
      for (let s = 0; s < segCount; s++) {
        const tMid = (s + 0.5) / segCount;
        const pt = palmCurve.getPoint(tMid);
        const tangent = palmCurve.getTangent(tMid).normalize();

        const rBottom = 0.23 - (s / segCount) * 0.095;
        const rTop = 0.23 - ((s + 1) / segCount) * 0.095;
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop, rBottom, 0.58, 10),
          trunkMat
        );
        seg.position.copy(pt);
        seg.quaternion.setFromUnitVectors(upAxis, tangent);
        seg.castShadow = true;
        seg.receiveShadow = true;
        palmGroup.add(seg);

        // Annulated leaf-scar ring aligned perpendicular to trunk tangent
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rTop + 0.008, 0.018, 6, 12), trunkMat);
        ring.position.copy(palmCurve.getPoint((s + 0.9) / segCount));
        ring.quaternion.setFromUnitVectors(upAxis, tangent);
        ring.rotateX(Math.PI / 2);
        palmGroup.add(ring);
      }

      // Crown group anchored at exact top apex of the curved trunk!
      const apexPt = palmCurve.getPoint(1.0);
      const crownGroup = new THREE.Group();
      crownGroup.position.copy(apexPt);

      // Smooth green crownshaft
      const crownShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.36, 10), frondMat);
      crownShaft.position.y = 0.12;
      crownGroup.add(crownShaft);

      // Cluster of 6 golden-brown coconuts nestled under crown
      for (let c = 0; c < 6; c++) {
        const cAng = (c / 6) * Math.PI * 2;
        const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), coconutMat);
        coconut.scale.set(0.92, 1.15, 0.92);
        coconut.position.set(Math.cos(cAng) * 0.19, -0.04, Math.sin(cAng) * 0.19);
        coconut.castShadow = true;
        crownGroup.add(coconut);
      }

      const fronds = createCoconutCrown(72237 + index * 6851, palmLeaves);
      this.palmCanopies.push(fronds);
      crownGroup.add(fronds);
      palmGroup.name = "Quayside coconut palm";
      palmGroup.userData.canopyDetail = true;
      palmGroup.add(crownGroup);
      batchArchitecture(palmGroup, [fronds]);
      this.root.add(palmGroup);
    });

    /* ============================================================== */
    /* 13.3 Riverbank Wetland Flora & Water Reeds (沿岸挺水芦苇菖蒲)   */
    /* ============================================================== */
    const reedPatchPositions = [
      [-12, 0.2, -0.6], [4, 0.2, -0.6], [-8, 0.2, quay.southWater - 0.4], [8, 0.2, quay.southWater - 0.4]
    ];
    reedPatchPositions.forEach(([rx, ry, rz]) => {
      const patch = new THREE.Group();
      patch.position.set(rx, ry, rz);

      // Clustered reed stalks with velvet cattails
      for (let i = 0; i < 6; i++) {
        const rAng = (i / 6) * Math.PI * 2;
        const dist = 0.15 + (i % 3) * 0.12;

        const stalk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.02, 1.1 + (i % 3) * 0.3, 6),
          reedMat
        );
        stalk.position.set(Math.cos(rAng) * dist, 0.55, Math.sin(rAng) * dist);
        stalk.rotation.z = (Math.random() - 0.5) * 0.15;
        patch.add(stalk);

        // Brown velvet cattail cylinder head
        const cattail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 8), cattailMat);
        cattail.position.set(stalk.position.x, 0.95 + (i % 3) * 0.15, stalk.position.z);
        patch.add(cattail);
      }
      this.root.add(patch);
    });

    // 13.4 Blooming Bougainvillea Courtyard Planters (南洋九重葛八角花坛与繁花灌木)
    const bushPlanterMat = new THREE.MeshStandardMaterial({ color: 0x6e503b, roughness: 0.8 });
    const bushRimMat = new THREE.MeshStandardMaterial({ color: 0x8a684f, roughness: 0.72 });
    const bushTrunkMat = new THREE.MeshStandardMaterial({ color: 0x453020, roughness: 0.88 });

    // Positioned cleanly on North Courtyard (-7.5) and South Riverfront Promenade (+7.8, never overlapping river water!)
    for (const [bx, bz] of [[-31, -6.6], [4, -13], [13.4, quay.southWater + 7.9], [-16, quay.southWater + 2.7]]) {
      const planterRoot = new THREE.Group();
      planterRoot.position.set(bx, 1.0, bz);

      // Octagonal terracotta/granite planter base & molded lip
      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.46, 0.44, 8), bushPlanterMat);
      potBody.position.y = 0.22;
      potBody.castShadow = true;
      potBody.receiveShadow = true;
      planterRoot.add(potBody);

      const potRim = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.60, 0.08, 8), bushRimMat);
      potRim.position.y = 0.44;
      potRim.castShadow = true;
      planterRoot.add(potRim);

      // Twisted woody stems rising from planter
      for (let s = 0; s < 3; s++) {
        const sAng = (s / 3) * Math.PI * 2 + 0.4;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.55, 7), bushTrunkMat);
        stem.position.set(Math.cos(sAng) * 0.12, 0.65, Math.sin(sAng) * 0.12);
        stem.rotation.z = Math.cos(sAng) * 0.24;
        stem.rotation.x = Math.sin(sAng) * 0.24;
        planterRoot.add(stem);
      }

      // Multi-layered botanical foliage & bougainvillea bract crown (wind-animated)
      const crownGroup = new THREE.Group();
      crownGroup.position.y = 0.92;

      const spray = potFlowers.clone();
      spray.scale.set(0.62, 0.88, 0.66);
      spray.rotation.y = bx;
      crownGroup.add(spray);

      this.floweringBushes.push(crownGroup);
      planterRoot.add(crownGroup);
      this.root.add(planterRoot);
    }

    // 13.5 Victorian Cast-Iron Gas Streetlamps along the Quayside
    const lampPositions = [
      [-27, -2.2], [-13, -2.2], [10.1, -2.2], [21.5, -2.2],
      [-23, quay.southWater + 1.2], [-8.3, quay.southWater + 1.2], [12.1, quay.southWater + 1.2]
    ];
    for (let lIdx = 0; lIdx < lampPositions.length; lIdx++) {
      const [lx, lz] = lampPositions[lIdx];
      const lamp = new THREE.Group();
      lamp.position.set(lx, 1.0, lz);

      // Fluted cast-iron stepped base pedestal
      const basePedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.35, 8), lampPostMat);
      basePedestal.position.y = 0.175;
      lamp.add(basePedestal);

      // Slender column with ornamental ring collar
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.7, 8), lampPostMat);
      pole.position.y = 1.7;
      lamp.add(pole);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16), lampPostMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 2.4;
      lamp.add(collar);

      // Victorian Lamplighter ladder-rest crossbar
      const crossArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), lampPostMat);
      crossArm.rotation.z = Math.PI / 2;
      crossArm.position.y = 2.9;
      lamp.add(crossArm);
      for (const tipX of [-0.35, 0.35]) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), lampPostMat);
        ball.position.set(tipX, 2.9, 0);
        lamp.add(ball);
      }

      // 4-sided tapered glass lantern housing (wider top, narrower base)
      const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.5, 4), glassMat);
      lanternGlass.rotation.y = Math.PI / 4;
      lanternGlass.position.y = 3.35;
      lamp.add(lanternGlass);

      // Glowing gas mantle flame inside
      const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mantleFlameMat);
      mantle.position.y = 3.35;
      lamp.add(mantle);

      // 4-sided copper pagoda pyramid cap
      const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.22, 4), copperRoofMat);
      roofCap.rotation.y = Math.PI / 4;
      roofCap.position.y = 3.7;
      lamp.add(roofCap);

      // Finial spire & ball
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.16, 8), lampPostMat);
      finial.position.y = 3.9;
      lamp.add(finial);

      if (lIdx === 1 || lIdx === 3 || lIdx === 5) {
        const lampLight = new THREE.PointLight(0xffcc66, 1.25, 13.0);
        lampLight.position.y = 3.4;
        lamp.add(lampLight);
        this.pointLights.push(lampLight);
        this.lampLights.push(lampLight);
      }

      this.root.add(lamp);
    }
  }
  /* -------------------------------------------------------------- */
  /* 14. Historical NPCs (Curator Lin & Old Boatman - 手办级雕塑)   */
  /* -------------------------------------------------------------- */
  private buildCuratorNPC() {
    this.curatorNPCGroup = new THREE.Group();
    this.curatorNPCGroup.userData.garmentDetail = true;
    this.curatorNPCGroup.position.copy(visits.curator);
    this.curatorNPCGroup.scale.setScalar(0.91);

    const trenchMat = clothMaterial(0x605242, "twill");
    const lapelMat = clothMaterial(0x524636, "twill");
    const kebayaSilkMat = clothMaterial(0x873d43, "silk");
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x181311, roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b894, roughness: 0.6 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.85 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3d2014, roughness: 0.55 });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf7eed6,
      roughness: 0.78
    });
    const inkLineMat = new THREE.MeshStandardMaterial({ color: 0x3c2c20, roughness: 0.85 });

    const stockings = clothMaterial(0x785d4c,"silk");
    const calfProfile = garmentPanel([{y:.073,rx:.043,rz:.048},{y:.135,rx:.044,rz:.049},
      {y:.229,rx:.052,rz:.058},{y:.325,rx:.067,rz:.069,z:-.008},{y:.395,rx:.071,rz:.067,z:-.01},
      {y:.462,rx:.063,rz:.062},{y:.56,rx:.073,rz:.078}],[],26);
    for (const lx of [-0.145, 0.145]) {
      const lowerLeg = new THREE.Mesh(calfProfile,stockings);
      lowerLeg.position.set(lx,0,0);
      lowerLeg.castShadow = true;
      this.curatorNPCGroup.add(lowerLeg);

      // Sculpted Leather Oxford Dress Shoe with rounded vamp & stacked heel
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(lx, 0.04, 0.04);

      const shoeVamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.12, 8, 14), leatherMat);
      shoeVamp.rotation.x = Math.PI / 2;
      shoeVamp.scale.set(1.08, 1.0, 0.72);
      shoeVamp.position.set(0, 0.005, 0.02);
      shoeVamp.castShadow = true;
      shoeGroup.add(shoeVamp);

      const shoeHeel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.045, 14), hairMat);
      shoeHeel.position.set(0, -0.018, -0.065);
      shoeGroup.add(shoeHeel);

      this.curatorNPCGroup.add(shoeGroup);
    }

    this.curatorNPCGroup.add(curatorWardrobe(trenchMat, lapelMat, kebayaSilkMat,
      leatherMat, brassMat, paperMat, inkLineMat));

    const curatorHead = createHumanPortrait("curator");
    curatorHead.position.set(0, 1.747, 0.012);
    curatorHead.scale.multiplyScalar(1 / 0.91);
    this.curatorNPCGroup.add(curatorHead);

    // 14.5 Tailored Articulated Capsule Arms, Flush Joints & Sculpted Hands
    const shoulderCapL = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), trenchMat);
    shoulderCapL.scale.set(0.88, 0.76, 0.88);
    shoulderCapL.position.set(-0.23, 1.49, 0.0);
    shoulderCapL.castShadow = true;
    this.curatorNPCGroup.add(shoulderCapL);

    const upperArmL = new THREE.Mesh(cuffedSleeve(.285, .067, .055, -4.8, -1).translate(0,.145,0), shadedCloth(trenchMat));
    upperArmL.position.set(-0.25, 1.35, 0.02);
    upperArmL.rotation.set(-0.18, 0, -0.08);
    upperArmL.castShadow = true;
    this.curatorNPCGroup.add(upperArmL);

    const elbowL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), trenchMat);
    elbowL.position.set(-0.26, 1.20, 0.06);
    this.curatorNPCGroup.add(elbowL);

    // Her elbow is out from the coat. The hand meets the left edge of the
    // folio, with the thumb on the cover and the fingers supporting its back.
    const wristL = new THREE.Vector3(-0.238, 1.086, 0.244);
    elbowL.position.set(-0.285, 1.216, 0.038);
    const upperLStart = shoulderCapL.position;
    const down = new THREE.Vector3(0, -1, 0);
    upperArmL.position.lerpVectors(upperLStart, elbowL.position, 0.5);
    upperArmL.quaternion.setFromUnitVectors(down, elbowL.position.clone().sub(upperLStart).normalize());
    const forearmL = new THREE.Mesh(cuffedSleeve(elbowL.position.distanceTo(wristL), .056, .043, -4.8), shadedCloth(trenchMat));
    forearmL.position.copy(elbowL.position);
    forearmL.quaternion.setFromUnitVectors(down, wristL.clone().sub(elbowL.position).normalize());
    forearmL.castShadow = true;
    this.curatorNPCGroup.add(forearmL);

    const clipboardGroup = new THREE.Group();
    clipboardGroup.name = "Archival folio";
    clipboardGroup.rotation.set(-0.98, 0.10, -0.16);
    const folioHand = createHumanHand(skinMat, -1, "pinch", 0.015);
    folioHand.name = "Folio pinch";
    folioHand.position.copy(wristL);
    folioHand.quaternion.copy(clipboardGroup.quaternion);
    folioHand.rotateZ(0.88);
    const pinch = folioHand.localToWorld(folioHand.userData.gripCenter.clone());
    const coverContact = new THREE.Vector3(-0.130, -0.077, 0.001).applyQuaternion(clipboardGroup.quaternion);
    clipboardGroup.position.copy(pinch).sub(coverContact);
    this.curatorNPCGroup.add(folioHand);

    const clipboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.026), leatherMat);
    clipboard.castShadow = true;
    clipboardGroup.add(clipboard);

    const giltSpine = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.365, 0.032), brassMat);
    giltSpine.position.set(-0.13, 0, 0);
    clipboardGroup.add(giltSpine);

    const clipClamp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.032, 0.034), brassMat);
    clipClamp.position.set(0, 0.165, 0.006);
    clipboardGroup.add(clipClamp);

    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.29, 0.008), paperMat);
    paper.position.set(0.01, -0.01, 0.015);
    clipboardGroup.add(paper);

    for (let li = 0; li < 5; li++) {
      const lineW = li === 0 ? 0.12 : (li === 4 ? 0.10 : 0.16);
      const inkLine = new THREE.Mesh(new THREE.BoxGeometry(lineW, 0.008, 0.004), inkLineMat);
      inkLine.position.set(li === 0 ? 0.01 : -0.005, 0.085 - li * 0.042, 0.020);
      clipboardGroup.add(inkLine);
    }
    const redSeal = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.005), kebayaSilkMat);
    redSeal.position.set(0.068, -0.095, 0.020);
    clipboardGroup.add(redSeal);

    this.curatorNPCGroup.add(clipboardGroup);

    // Right Arm: Flush shoulder & elbow joints holding leather archival briefcase
    const shoulderCapR = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), trenchMat);
    shoulderCapR.position.set(0.23, 1.49, 0.0);
    shoulderCapR.scale.set(0.88, 0.76, 0.88);
    shoulderCapR.castShadow = true;
    this.curatorNPCGroup.add(shoulderCapR);

    const upperArmR = new THREE.Mesh(cuffedSleeve(.285, .067, .055, 4.4, 1).translate(0,.145,0), shadedCloth(trenchMat));
    upperArmR.position.set(0.27, 1.35, 0.01);
    upperArmR.rotation.set(0.06, 0, 0.12);
    upperArmR.castShadow = true;
    this.curatorNPCGroup.add(upperArmR);

    const elbowR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), trenchMat);
    elbowR.position.set(0.30, 1.20, 0.02);
    this.curatorNPCGroup.add(elbowR);

    const forearmR = new THREE.Mesh(cuffedSleeve(.27, .056, .045, 4.4).translate(0,.14,0), shadedCloth(trenchMat));
    forearmR.position.set(0.33, 1.07, 0.035);
    forearmR.rotation.set(0.10, 0, 0.12);
    forearmR.castShadow = true;
    this.curatorNPCGroup.add(forearmR);

    const caseHand = createHumanHand(skinMat, 1, "hook", 0.014);
    caseHand.name = "Case carrying hand";
    caseHand.position.copy(new THREE.Vector3(0, -0.122, 0).applyQuaternion(forearmR.quaternion)).add(forearmR.position);
    caseHand.rotation.y = -Math.PI / 2 + 0.15;
    this.curatorNPCGroup.add(caseHand);

    const briefcaseGroup = new THREE.Group();
    briefcaseGroup.name = "Leather document case";
    briefcaseGroup.rotation.y = 0.15;
    briefcaseGroup.position.copy(caseHand.localToWorld(caseHand.userData.gripCenter.clone()));
    briefcaseGroup.position.y -= 0.294;

    const briefcaseBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.48), leatherMat);
    briefcaseBody.castShadow = true;
    briefcaseGroup.add(briefcaseBody);

    const centerStrap = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.386, 0.06), lapelMat);
    briefcaseGroup.add(centerStrap);

    for (const cy of [-0.18, 0.18]) {
      for (const cz of [-0.23, 0.23]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.06), brassMat);
        corner.position.set(0, cy, cz);
        briefcaseGroup.add(corner);
      }
    }

    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), brassMat);
    lock.position.set(0, 0.05, 0);
    briefcaseGroup.add(lock);

    // A level grip bridges the curved leather returns. All four fingers have
    // space underneath it while the two stitched ends take the load.
    const handlePath = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, .193, -.106), new THREE.Vector3(0, .261, -.096),
      new THREE.Vector3(0, .291, -.065), new THREE.Vector3(0, .294, -.043),
      new THREE.Vector3(0, .294, .043), new THREE.Vector3(0, .291, .065),
      new THREE.Vector3(0, .261, .096), new THREE.Vector3(0, .193, .106)
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handlePath, 30, .014, 12, false), leatherMat);
    briefcaseGroup.add(handle);
    for (const z of [-.106, .106]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(.033, .012, .043), brassMat);
      foot.position.set(0, .195, z);
      briefcaseGroup.add(foot);
    }

    this.curatorNPCGroup.add(briefcaseGroup);

    // Floating Interaction Beacon Star (Crucial: Keep name = "beacon")
    const beaconGeo = new THREE.OctahedronGeometry(0.16, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xffd685,
      transparent: true,
      opacity: 0.85
    });
    const star = new THREE.Mesh(beaconGeo, beaconMat);
    star.position.set(0, 2.82, 0);
    star.name = "beacon";
    this.curatorNPCGroup.add(star);

    batchArchitecture(this.curatorNPCGroup, [star]);
    this.root.add(this.curatorNPCGroup);
  }

  private buildBoatmanNPC() {
    this.boatmanNPCGroup = new THREE.Group();
    this.boatmanNPCGroup.userData.garmentDetail = true;
    this.boatmanNPCGroup.position.copy(visits.boatman);
    this.boatmanNPCGroup.scale.setScalar(0.91);

    // Weathered maritime Nanyang materials
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xbf8258, roughness: 0.75 });
    const tunicMat = clothMaterial(0xe5ddc7, "linen");
    const trousersMat = clothMaterial(0x394950, "twill");
    const sashMat = clothMaterial(0x8b4c3d, "cotton");
    const oarMat = new THREE.MeshStandardMaterial({ color: 0x543822, roughness: 0.7 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x968058, roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb58b3c, roughness: 0.35, metalness: 0.8 });
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x6e4e2e, roughness: 0.75 });

    // The pier stays anchored when the boatman shifts his weight.
    const pier = new THREE.Group();
    pier.position.copy(this.boatmanNPCGroup.position);
    pier.scale.copy(this.boatmanNPCGroup.scale);
    this.root.add(pier);

    // 14.6 Wooden Pier Decking (Walkable for player)
    const pierPlanks = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.25, 4.2),
      new THREE.MeshStandardMaterial({
        map: getWoodPlankTexture(),
        roughness: 0.85
      })
    );
    pierPlanks.position.set(0, -0.1, 0);
    pierPlanks.receiveShadow = true;
    pier.add(pierPlanks);
    this.walkableMeshes.push(pierPlanks);

    // Heavy pier support stilts / piles in river
    for (const px of [-1.5, 1.5]) {
      for (const pz of [-1.8, 1.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 12), oarMat);
        post.position.set(px, -1.0, pz);
        pier.add(post);

        const tideRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 16), ropeMat);
        tideRing.rotation.x = Math.PI / 2;
        tideRing.position.set(px, -0.5, pz);
        pier.add(tideRing);
      }
    }

    // Wooden Mooring Bollard Cleat with Coiled Hemp Rope
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.65, 12), oarMat);
    bollard.position.set(1.4, 0.32, -1.5);
    bollard.castShadow = true;
    pier.add(bollard);

    const bollardCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.1, 12), oarMat);
    bollardCap.position.set(1.4, 0.66, -1.5);
    pier.add(bollardCap);

    for (let r = 0; r < 3; r++) {
      const ropeLoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 8, 20), ropeMat);
      ropeLoop.rotation.x = Math.PI / 2;
      ropeLoop.position.set(1.4, 0.2 + r * 0.07, -1.5);
      pier.add(ropeLoop);
    }

    // 14.7 Boatman Articulated Capsule Legs, Rolled-up Indigo Trousers & Sculpted Bare Feet
    for (const lx of [-0.155, 0.155]) {
      this.boatmanNPCGroup.add(boatmanTrouserLeg(Math.sign(lx),trousersMat));

      // Bare muscular calf (CapsuleGeometry)
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.20, 8, 14), skinMat);
      calf.position.set(lx, 0.20, 0);
      calf.castShadow = true;
      this.boatmanNPCGroup.add(calf);

      // Ankle malleolus bone contour
      const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), skinMat);
      ankle.position.set(lx, 0.075, 0);
      this.boatmanNPCGroup.add(ankle);

      // Sculpted bare foot with rounded instep arch and toes
      const footArch = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.13, 8, 12), skinMat);
      footArch.rotation.x = Math.PI / 2;
      footArch.scale.set(1.15, 1.0, 0.65);
      footArch.position.set(lx, 0.035, 0.045);
      footArch.castShadow = true;
      this.boatmanNPCGroup.add(footArch);

      const toePad = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), skinMat);
      toePad.scale.set(1.12, 0.48, 0.92);
      toePad.position.set(lx, 0.026, 0.145);
      this.boatmanNPCGroup.add(toePad);
    }

    // 14.8 Contoured Multi-Ring Lofted Samfoo Cotton Tunic & Knotted Frog Buttons (盘扣)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.25, 0);
    this.boatmanNPCGroup.add(torsoGroup);

    dressBoatman(torsoGroup, tunicMat, sashMat);

    // Braided Coin Pouch / Money Bag & Hanging Bronze Cash Coin
    const pouchGroup = new THREE.Group();
    pouchGroup.position.set(0.21, -0.30, 0.19);
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), ropeMat);
    pouch.scale.set(1.0, 1.2, 0.8);
    pouchGroup.add(pouch);
    const pouchTie = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 8, 14), sashMat);
    pouchTie.rotation.x = Math.PI / 2;
    pouchTie.position.y = 0.065;
    pouchGroup.add(pouchTie);

    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.008, 12), brassMat);
    coin.rotation.x = 0.3;
    coin.position.set(0.02, -0.11, 0.03);
    pouchGroup.add(coin);
    torsoGroup.add(pouchGroup);

    // The shaft passes across the curled fingers. Keeping the grip in oar
    // coordinates makes the four fingertips and opposing thumb follow its tilt.
    const oarGroup = new THREE.Group();
    oarGroup.name = "Sculling oar";
    oarGroup.position.set(.46, 1.21, .268);
    oarGroup.rotation.z = -.18;
    const shaftRadius = .025;
    const gripHand = createHumanHand(skinMat, 1, "wrap", shaftRadius);
    gripHand.name = "Sculling grip";
    const shaftAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(oarGroup.quaternion);
    const wristAxis = new THREE.Vector3(0, 0, -1);
    const palmAxis = new THREE.Vector3().crossVectors(shaftAxis, wristAxis);
    gripHand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(shaftAxis, wristAxis, palmAxis));
    const contact = new THREE.Vector3(0, .045, 0).applyQuaternion(oarGroup.quaternion).add(oarGroup.position);
    gripHand.position.copy(contact).sub(gripHand.userData.gripCenter.clone().applyQuaternion(gripHand.quaternion));

    const idleHand = createHumanHand(skinMat, -1, "relaxed");
    idleHand.name = "Boatman resting hand";
    idleHand.position.set(-.343, .977, .132);
    idleHand.rotation.set(-.26, 1.22, -.06);
    this.boatmanNPCGroup.add(idleHand, gripHand);

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Vector3(side * .222, 1.50, .010);
      const elbow = side > 0 ? new THREE.Vector3(.342, 1.245, .005) : new THREE.Vector3(-.300, 1.225, .041);
      const wrist = side > 0 ? gripHand.position : idleHand.position;
      const upper = new THREE.Mesh(cuffedSleeve(shoulder.distanceTo(elbow) - .012, .075, .059, side * 4.7, side), shadedCloth(tunicMat));
      upper.position.copy(shoulder);
      upper.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), elbow.clone().sub(shoulder).normalize());
      upper.castShadow = true;

      // Elliptical cross-sections blend into the wrist and widen just below
      // the elbow. The wrist interlocks with the bare hand at its narrowest point.
      const length = elbow.distanceTo(wrist);
      const profile = [[-.032, .010], [-.014, .041], [0, .048], [.050, .052],
        [length * .46, .048], [length * .68, .038], [length * .88, .030], [length + .006, .027]];
      const forearmGeometry = new THREE.LatheGeometry(profile.reverse().map(([along, radius]) =>
        new THREE.Vector2(radius, -along)), 28);
      forearmGeometry.scale(1, 1, .79);
      const lower = new THREE.Mesh(forearmGeometry, skinMat);
      lower.position.copy(elbow);
      lower.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), wrist.clone().sub(elbow).normalize());
      lower.castShadow = true;
      this.boatmanNPCGroup.add(upper, lower);
    }

    const boatmanHead = createHumanPortrait("boatman");
    boatmanHead.position.set(0, 1.865, 0.014);
    boatmanHead.rotation.set(0.045, -0.055, 0);
    boatmanHead.scale.multiplyScalar(1 / 0.91);
    this.boatmanNPCGroup.add(boatmanHead);

    // 14.10 Woven Bamboo Conical Sun Hat (斗笠) with Inner Ribs & Head-Ring
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 2.057, -0.012);
    hatGroup.rotation.x = -0.038;
    hatGroup.scale.set(0.43, 0.68, 0.43);
    this.boatmanNPCGroup.add(hatGroup);

    // Wide Flared Bamboo Woven Outer Cone
    const hatMat = new THREE.MeshStandardMaterial({
      map: getWovenBambooTexture(),
      roughness: 0.82
    });
    hatMat.side = THREE.DoubleSide;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.28, 40, 1, true), hatMat);
    hat.castShadow = true;
    hatGroup.add(hat);

    // Outer brim reinforcement rim
    const brimRim = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.014, 6, 24), ribMat);
    brimRim.rotation.x = Math.PI / 2;
    brimRim.position.y = -0.138;
    hatGroup.add(brimRim);

    // Top Bamboo Finial Cap
    const hatFinial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), oarMat);
    hatFinial.position.y = 0.15;
    hatGroup.add(hatFinial);

    // Underside Inner Head-Ring (crown hoop fitting securely atop head)
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 6, 16), ribMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = -0.05;
    hatGroup.add(innerRing);

    // 8 Radiating Bamboo Ribs on Hat Underside linking inner ring to brim edge
    for (let r = 0; r < 8; r++) {
      const ribAngle = (r / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.52, 4), ribMat);
      const midRad = 0.38;
      rib.position.set(
        Math.cos(ribAngle) * midRad,
        -0.02,
        Math.sin(ribAngle) * midRad
      );
      rib.rotation.y = -ribAngle;
      rib.rotation.z = Math.PI / 2 - 0.345;
      hatGroup.add(rib);
    }

    // Woven ties run in front of the ears and under the jaw.
    const jaw = new THREE.Vector3(.022, -.393, .105);
    for (const side of [-1, 1]) {
      const tie = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * .191, -.073, -.006),
        new THREE.Vector3(side * .177, -.247, .032),
        new THREE.Vector3(side * .122, -.342, .081), jaw
      ]);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(tie, 16, .0038, 6, false), ropeMat);
      hatGroup.add(cord);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(.011, 10, 8), ropeMat);
    knot.position.copy(jaw);
    hatGroup.add(knot);

    const oarShaft = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(.035, -1.20), new THREE.Vector2(.033, -.42),
      new THREE.Vector2(.025, -.11), new THREE.Vector2(.025, .22),
      new THREE.Vector2(.032, .48), new THREE.Vector2(.030, 1.19),
      new THREE.Vector2(.025, 1.20), new THREE.Vector2(0, 1.20)
    ], 24), oarMat);
    oarShaft.castShadow = true;
    oarGroup.add(oarShaft);

    const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.19, 20), ropeMat);
    handleGrip.position.y = 1.1;
    oarGroup.add(handleGrip);

    // Rope binding around oar fulcrum pivot
    for (let b = 0; b < 4; b++) {
      const binding = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 6, 12), ropeMat);
      binding.rotation.x = Math.PI / 2;
      binding.position.y = 0.3 + b * 0.04;
      oarGroup.add(binding);
    }

    // Carved oar blade with copper edge reinforcement strip
    const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.038), oarMat);
    oarBlade.position.set(0.08, -0.85, 0);
    oarBlade.castShadow = true;
    oarGroup.add(oarBlade);

    const bladeReinforce = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.042), brassMat);
    bladeReinforce.position.set(0.08, -1.22, 0);
    oarGroup.add(bladeReinforce);

    this.boatmanNPCGroup.add(oarGroup);

    // 14.12 Pier Timber Lamp Pole & Hurricane Storm Lantern
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), oarMat);
    pole.position.set(-0.6, 1.1, -0.4);
    pole.castShadow = true;
    this.boatmanNPCGroup.add(pole);

    // Curved iron crane hook arm
    const craneArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), brassMat);
    craneArm.position.set(-0.45, 2.2, -0.25);
    craneArm.rotation.set(0.4, 0, -Math.PI / 3);
    this.boatmanNPCGroup.add(craneArm);

    // Authentic Hurricane Marine Storm Lantern
    const lanternGroup = new THREE.Group();
    lanternGroup.position.set(-0.42, 1.95, -0.15);

    // Brass oil reservoir base
    const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.14, 10), brassMat);
    lanternGroup.add(lanternBase);

    // Clear glass chimney globe with incandescent flame
    const glassGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff0c2,
        roughness: 0.1,
        transparent: true,
        opacity: 0.65
      })
    );
    glassGlobe.position.y = 0.16;
    lanternGroup.add(glassGlobe);

    // Glowing incandescent wick flame inside
    const wickFlame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffaa22 }));
    wickFlame.position.y = 0.16;
    lanternGroup.add(wickFlame);

    // Brass protective cage bars
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 2) {
      const cageBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), brassMat);
      cageBar.position.set(Math.cos(a) * 0.15, 0.16, Math.sin(a) * 0.15);
      lanternGroup.add(cageBar);
    }

    // Vented brass cap & bail handle
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.12, 10), brassMat);
    lanternCap.position.y = 0.34;
    lanternGroup.add(lanternCap);

    const bailHandle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 6, 12, Math.PI), brassMat);
    bailHandle.position.y = 0.4;
    lanternGroup.add(bailHandle);

    this.boatmanNPCGroup.add(lanternGroup);

    const lanternGlow = new THREE.PointLight(0xff9900, 1.4, 6.5);
    lanternGlow.position.set(-0.42, 2.1, -0.15);
    this.boatmanNPCGroup.add(lanternGlow);
    this.pointLights.push(lanternGlow);
    this.lampLights.push(lanternGlow);

    // Floating Interaction Beacon Star (Crucial: Keep name = "beacon")
    const beaconGeo = new THREE.OctahedronGeometry(0.16, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xffd275,
      transparent: true,
      opacity: 0.85
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, 2.82, 0);
    beacon.name = "beacon";
    this.boatmanNPCGroup.add(beacon);

    batchArchitecture(this.boatmanNPCGroup, [beacon]);
    this.root.add(this.boatmanNPCGroup);
  }

  /* -------------------------------------------------------------- */
  /* 14.5 Living Miniature World Life Scenes (M2)                   */
  /* -------------------------------------------------------------- */
  private buildLifeScenes() {
    this.lifeScenes = new World3DLifeScenes();
    this.root.add(this.lifeScenes.root);
  }

  /* -------------------------------------------------------------- */
  /* 15. Ambient Atmosphere Particles (Golden Sun Dust & Fireflies) */
  /* -------------------------------------------------------------- */
  private buildAtmosphereParticles() {
    const softParticleTex = getSoftParticleTexture();
    // 15.1 Nighttime Fireflies
    const fireflyCount = 110;
    const fireflyGeo = new THREE.BufferGeometry();
    const fireflyPositions = new Float32Array(fireflyCount * 3);
    for (let i = 0; i < fireflyCount; i++) {
      fireflyPositions[i * 3] = (Math.random() - 0.5) * 48;
      fireflyPositions[i * 3 + 1] = 0.8 + Math.random() * 6.0;
      fireflyPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    fireflyGeo.setAttribute("position", new THREE.BufferAttribute(fireflyPositions, 3));
    const fireflyMat = new THREE.PointsMaterial({
      map: softParticleTex,
      color: 0xffd685,
      size: 0.20,
      transparent: true,
      opacity: 0.55,
      alphaTest: 0.04,
      depthWrite: false
    });
    this.fireflies = new THREE.Points(fireflyGeo, fireflyMat);
    this.root.add(this.fireflies);

    // 15.2 Golden Sun Motes (Warm Sunlight Dust, 100 points)
    const moteCount = 100;
    const moteGeo = new THREE.BufferGeometry();
    this.sunMotesPositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      this.sunMotesPositions[i * 3] = (Math.random() - 0.5) * 50;
      this.sunMotesPositions[i * 3 + 1] = 0.8 + Math.random() * 7.5;
      this.sunMotesPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    moteGeo.setAttribute("position", new THREE.BufferAttribute(this.sunMotesPositions, 3));
    const moteMat = new THREE.PointsMaterial({
      map: softParticleTex,
      color: 0xffe49e,
      size: 0.18,
      transparent: true,
      opacity: 0.65,
      alphaTest: 0.04,
      depthWrite: false
    });
    this.sunMotes = new THREE.Points(moteGeo, moteMat);
    this.root.add(this.sunMotes);
  }

  /* -------------------------------------------------------------- */
  /* 16. Natural Time of Day Lighting Engine                       */
  /* -------------------------------------------------------------- */
  public setupLighting(time: TimeOfDay) {
    const isInitial = !this.sunLight;
    if (isInitial) {
      this.sunLight = new THREE.DirectionalLight(0xffd285, 2.4);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.width = 2048;
      this.sunLight.shadow.mapSize.height = 2048;
      this.sunLight.shadow.camera.near = 0.5;
      this.sunLight.shadow.camera.far = 240;
      this.sunLight.shadow.camera.left = -84;
      this.sunLight.shadow.camera.right = 84;
      this.sunLight.shadow.camera.top = 78;
      this.sunLight.shadow.camera.bottom = -78;
      this.sunLight.shadow.normalBias = 0.02;
      this.sunLight.shadow.radius = 2.5;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.target.position.set(quay.centerX, 0, siteCenterZ);
      this.root.add(this.sunLight, this.sunLight.target);

      this.ambientLight = new THREE.AmbientLight(0x283b38, 1.2);
      this.root.add(this.ambientLight);

      this.hemisphereLight = new THREE.HemisphereLight(0xffecd2, 0x182424, 0.9);
      this.root.add(this.hemisphereLight);
    }

    if (time === "dusk") {
      this.targetLighting.sunColor.setHex(0xffc997);
      this.targetLighting.sunIntensity = 2.55;
      this.targetLighting.sunPosition.set(-27, 29, 17);
      this.targetLighting.ambientColor.setHex(0x66584e);
      this.targetLighting.ambientIntensity = 2.05;
      this.targetLighting.hemisphereColor.setHex(0xd9e3e4);
      this.targetLighting.hemisphereGroundColor.setHex(0x465254);
      this.targetLighting.hemisphereIntensity = 1.23;
      this.targetLighting.lampIntensity = 1.85;
      this.targetLighting.fogColor.setHex(0x161822);
      this.targetLighting.fogDensity = 0.0033;
      this.targetLighting.fireflyOpacity = 0.45;
      this.targetLighting.sunMotesOpacity = 0.65;
    } else if (time === "night") {
      this.targetLighting.sunColor.setHex(0x5a7ebb);
      this.targetLighting.sunIntensity = 1.15;
      this.targetLighting.sunPosition.set(-18, 22, -18);
      this.targetLighting.ambientColor.setHex(0x20303c);
      this.targetLighting.ambientIntensity = 1.35;
      this.targetLighting.hemisphereColor.setHex(0x325066);
      this.targetLighting.hemisphereGroundColor.setHex(0x142228);
      this.targetLighting.hemisphereIntensity = 1.15;
      this.targetLighting.lampIntensity = 2.4;
      this.targetLighting.fogColor.setHex(0x0a1018);
      this.targetLighting.fogDensity = 0.0043;
      this.targetLighting.fireflyOpacity = 0.9;
      this.targetLighting.sunMotesOpacity = 0.0;
    } else {
      // dawn
      this.targetLighting.sunColor.setHex(0xffecd0);
      this.targetLighting.sunIntensity = 3.4;
      this.targetLighting.sunPosition.set(-24, 20, 20);
      this.targetLighting.ambientColor.setHex(0x52605b);
      this.targetLighting.ambientIntensity = 1.9;
      this.targetLighting.hemisphereColor.setHex(0xf0f7f5);
      this.targetLighting.hemisphereGroundColor.setHex(0x30403c);
      this.targetLighting.hemisphereIntensity = 1.55;
      this.targetLighting.lampIntensity = 1.1;
      this.targetLighting.fogColor.setHex(0x1c2228);
      this.targetLighting.fogDensity = 0.0030;
      this.targetLighting.fireflyOpacity = 0.0;
      this.targetLighting.sunMotesOpacity = 0.85;
    }

    this.targetLighting.sunPosition.multiplyScalar(3.6).add(this.sunLight.target.position);

    if (isInitial) {
      this.sunLight.color.copy(this.targetLighting.sunColor);
      this.sunLight.intensity = this.targetLighting.sunIntensity;
      this.sunLight.position.copy(this.targetLighting.sunPosition);
      this.ambientLight.color.copy(this.targetLighting.ambientColor);
      this.ambientLight.intensity = this.targetLighting.ambientIntensity;
      this.hemisphereLight.color.copy(this.targetLighting.hemisphereColor);
      this.hemisphereLight.groundColor.copy(this.targetLighting.hemisphereGroundColor);
      this.hemisphereLight.intensity = this.targetLighting.hemisphereIntensity;
      this.lampLights.forEach((light) => {
        light.intensity = this.targetLighting.lampIntensity;
      });
      if (this.fireflies) {
        (this.fireflies.material as THREE.PointsMaterial).opacity = this.targetLighting.fireflyOpacity;
      }
      if (this.sunMotes) {
        (this.sunMotes.material as THREE.PointsMaterial).opacity = this.targetLighting.sunMotesOpacity;
      }
    }
    if (this.skyDomeMesh && this.skyTextures) {
      this.skyDomeMesh.material.map = this.skyTextures[time];
      this.waterReflections.sky.value = this.skyTextures[time];
      if (time === "night") this.waterReflections.bankTint.value.setRGB(0.17, 0.24, 0.36);
      else if (time === "dawn") this.waterReflections.bankTint.value.setRGB(1.05, 0.98, 0.89);
      else this.waterReflections.bankTint.value.setRGB(1, 1, 1);
      this.skyDomeMesh.material.needsUpdate = true;
    }
  }

  /* -------------------------------------------------------------- */
  /* 17. Interactive Landmark Triggers                              */
  /* -------------------------------------------------------------- */
  private setupLandmarkTriggers() {
    this.landmarks = [
      {
        id: "curator",
        nameZh: "林馆长 (国家历史博物馆)",
        nameEn: "Curator Lin (Museum Director)",
        position: new THREE.Vector3().copy(visits["curator"]),
        radius: 3.2,
        beaconColor: 0xffd685
      },
      {
        id: "boatman",
        nameZh: "驳船老船夫 (新加坡河码头)",
        nameEn: "Old Boatman (River Pier)",
        position: new THREE.Vector3().copy(visits["boatman"]),
        radius: 3.2,
        beaconColor: 0xff9900
      },
      {
        id: "badang-stone",
        nameZh: "巴当巨石遗址",
        nameEn: "Badang Megalith",
        position: new THREE.Vector3().copy(visits["badang-stone"]),
        radius: 3.5,
        beaconColor: 0xd1a95d,
        investigation: { targetDistance: 8.4, targetPolar: 1.23, targetOffset: new THREE.Vector3(0, 1.4, -3.4), lookDirection: 0.29 }
      },
      {
        id: "rune-plaque",
        nameZh: "狮门古文字碑",
        nameEn: "Ancient Rune Plaque",
        position: new THREE.Vector3().copy(visits["rune-plaque"]),
        radius: 3.5,
        beaconColor: 0x3de0c8,
        investigation: { targetDistance: 8.6, targetPolar: 1.30, targetOffset: new THREE.Vector3(0, 1.8, -3.3), lookDirection: -0.22 }
      },
      {
        id: "harbor-seal",
        nameZh: "海门机关要塞",
        nameEn: "Harbor Astrolabe Gate",
        position: new THREE.Vector3().copy(visits["harbor-seal"]),
        radius: 4.2,
        beaconColor: 0xffaa44,
        investigation: { targetDistance: 15, targetPolar: 1.31, targetOffset: new THREE.Vector3(0, 3.6, -5.0), lookDirection: 0.18 }
      },
      {
        id: "spirit-chime",
        nameZh: "灵界清音入口",
        nameEn: "Spirit Realm Gateway",
        position: new THREE.Vector3().copy(visits["spirit-chime"]),
        radius: 4.0,
        beaconColor: 0x3de0c8,
        investigation: { targetDistance: 14.5, targetPolar: 1.27, targetOffset: new THREE.Vector3(0, 3.5, 4), lookDirection: Math.PI - 0.18 }
      },
      {
        id: "museum",
        nameZh: "新加坡历史博物馆",
        nameEn: "National History Museum",
        position: new THREE.Vector3().copy(visits["museum"]),
        radius: 4.5,
        beaconColor: 0xffd685,
        investigation: { targetDistance: 19.8, targetPolar: 1.28, targetOffset: new THREE.Vector3(0, 3.9, -2.5), lookDirection: 0.28 }
      },
      {
        id: "merlion",
        nameZh: "鱼尾狮喷泉圣像",
        nameEn: "Merlion Fountain",
        position: new THREE.Vector3().copy(visits["merlion"]),
        radius: 3.8,
        beaconColor: 0x80e5ff,
        investigation: { targetDistance: 18.5, targetPolar: 1.35, targetOffset: new THREE.Vector3(0, 4.34, 0.4), lookDirection: -0.48 }
      },
      {
        id: "hop-hing",
        nameZh: "合兴茶庄 (百年茗茶)",
        nameEn: "Hop Hing Tea House (Heritage Teahouse)",
        position: new THREE.Vector3().copy(visits["hop-hing"]),
        radius: 3.2,
        beaconColor: 0xa8525b,
        promptZh: "探查五脚基茶客品茗与宋代青瓷器具",
        promptEn: "Inspect five-foot-way tea guests & antique celadon ware",
        actionZh: "细细观赏",
        actionEn: "Inspect",
        investigation: {
          targetDistance: 5.2,
          targetPolar: 1.25,
          lookDirection: Math.PI,
          targetOffset: new THREE.Vector3(0, 0.35, 0)
        }
      },
      {
        id: "guan-huat",
        nameZh: "源发香料行 (传统香料)",
        nameEn: "Guan Huat Spice Merchant (Traditional Spice)",
        position: new THREE.Vector3().copy(visits["guan-huat"]),
        radius: 3.2,
        beaconColor: 0x3d7a6e,
        promptZh: "探查南洋传统肉豆蔻、胡椒与香料麻袋",
        promptEn: "Inspect traditional nutmeg, pepper & spice sacks",
        actionZh: "细细观赏",
        actionEn: "Inspect",
        investigation: {
          targetDistance: 5.2,
          targetPolar: 1.25,
          lookDirection: Math.PI,
          targetOffset: new THREE.Vector3(0, 0.35, 0)
        }
      }
    ];
  }

  /**
   * Synchronize narrative and puzzle progression with 3D landmark visual cues.
   * Completely allocation-free: performs in-place property mutations and color updates.
   */
  public setProgressionState(
    completedIds: string[] = [],
    ritualComplete = false,
    museumComplete = false
  ): void {
    const badangRestored = completedIds.includes("badang-stone") || completedIds.includes("jigsaw");
    const runeRestored = completedIds.includes("rune-plaque") || completedIds.includes("runes");
    const harborRestored = completedIds.includes("harbor-seal") || completedIds.includes("lock");
    const spiritRestored = ritualComplete || completedIds.includes("spirit-chime") || completedIds.includes("rhythm");

    let restoredCount = 0;
    if (badangRestored) restoredCount++;
    if (runeRestored) restoredCount++;
    if (harborRestored) restoredCount++;
    if (spiritRestored) restoredCount++;

    const museumReady = restoredCount >= 4 || museumComplete;
    const museumRestored = !!museumComplete;

    this.repairedSeams.visible = badangRestored;
    for (let i = 0; i < this.megalithPieces.length; i++) {
      const piece = this.megalithPieces[i];
      const x = stoneCenters[i];
      piece.position.set(x * (badangRestored ? 1 : 1.24), badangRestored ? 0 : -0.08 * Math.abs(x), 0);
      piece.rotation.set(0, badangRestored ? 0 : x * 0.21, badangRestored ? 0 : -x * 0.13);
    }
    this.applyCueState(this.badangCue, badangRestored ? "restored" : "pending");
    this.applyCueState(this.runeCue, runeRestored ? "restored" : "pending");
    this.applyCueState(this.harborCue, harborRestored ? "restored" : "pending");
    this.applyCueState(this.spiritCue, spiritRestored ? "restored" : "pending");
    this.applyCueState(this.museumCue, museumRestored ? "restored" : (museumReady ? "ready" : "pending"));
  }

  private applyCueState(cue: LandmarkCueRecord, status: LandmarkVisualStatus): void {
    if (!cue) return;
    cue.status = status;
    const isRestored = status === "restored";
    const isReady = status === "ready";

    let starColor = cue.pendingBeaconColor;
    let ringColor = cue.pendingBeaconColor;

    if (isRestored) {
      starColor = cue.restoredBeaconColor;
      ringColor = cue.restoredBeaconColor;
    } else if (isReady && cue.readyBeaconColor) {
      starColor = cue.readyBeaconColor;
      ringColor = cue.readyBeaconColor;
    }

    cue.beaconStar.material.color.setHex(starColor);
    cue.beaconRing.material.color.setHex(ringColor);

    if (cue.secondaryRing) {
      const secColor = (isRestored || isReady) ? 0xffaa22 : (cue.id === "harbor-seal" ? 0xb8860b : 0xe8c878);
      cue.secondaryRing.material.color.setHex(secColor);
    }

    if (cue.id === "museum") {
      const targetScale = (isRestored || isReady) ? 1.35 : 0.95;
      cue.beaconStar.scale.setScalar(targetScale);
    }

    // Keep landmark trigger metadata synchronized for UI/compass/HUD consumers
    for (let i = 0; i < this.landmarks.length; i++) {
      if (this.landmarks[i].id === cue.id) {
        this.landmarks[i].beaconColor = starColor;
        break;
      }
    }

    // Static color updates for accent materials & lights
    if (cue.id === "badang-stone") {
      if (this.badangAltarLight) {
        this.badangAltarLight.color.setHex(isRestored ? 0xffd700 : 0xffb84d);
      }
    } else if (cue.id === "rune-plaque") {
      if (this.runeSteleJewelMat) {
        this.runeSteleJewelMat.emissive.setHex(isRestored ? 0x3de0c8 : 0x221100);
      }
      for (let b = 0; b < this.runeBrazierLights.length; b++) {
        this.runeBrazierLights[b].color.setHex(isRestored ? 0xffaa44 : 0xff7722);
      }
    } else if (cue.id === "harbor-seal") {
      if (this.harborRubyLight) {
        this.harborRubyLight.color.setHex(isRestored ? 0xff2255 : 0xff2244);
      }
    } else if (cue.id === "spirit-chime") {
      if (this.spiritVortex && this.spiritVortex.material instanceof THREE.PointsMaterial) {
        this.spiritVortex.material.color.setHex(isRestored ? 0x66ffcc : 0x3de0c8);
      }
      if (this.spiritPortalLight) {
        this.spiritPortalLight.color.setHex(isRestored ? 0x55ffd8 : 0x3de0c8);
      }
    } else if (cue.id === "museum") {
      if (this.museumInteriorLight) {
        this.museumInteriorLight.color.setHex((isRestored || isReady) ? 0xffd700 : 0xffb84d);
      }
    }
  }

  /**
   * Procedural landmark visual cues animation tick.
   * STRICT ZERO ALLOCATION INVARIANT: Pure scalar arithmetic, no `new THREE.*` calls.
   */
  private updateLandmarkCues(time: number, delta: number): void {
    const cueCount = this.landmarkCueRecords.length;
    for (let i = 0; i < cueCount; i++) {
      const cue = this.landmarkCueRecords[i];
      const isRestored = cue.status === "restored";
      const isReady = cue.status === "ready";
      const effectiveSpin = (isRestored || isReady) ? cue.spinSpeed * 1.7 : cue.spinSpeed;

      // Rotate beacon star
      cue.beaconStar.rotation.y += delta * effectiveSpin;
      const bobAmp = (isRestored || isReady) ? 0.12 : 0.08;
      const bobFreq = (isRestored || isReady) ? 3.6 : 3.0;
      const currentY = cue.baseY + Math.sin(time * bobFreq + cue.bobPhase) * bobAmp;
      cue.beaconStar.position.y = currentY;

      // Orbit concentric / tilted ring
      cue.beaconRing.position.y = currentY;
      cue.beaconRing.rotation.x += delta * (effectiveSpin * 0.7);
      cue.beaconRing.rotation.z += delta * (effectiveSpin * 0.5);

      // Orbit secondary ring if present
      if (cue.secondaryRing) {
        cue.secondaryRing.position.y = currentY;
        cue.secondaryRing.rotation.x -= delta * (effectiveSpin * 0.6);
        cue.secondaryRing.rotation.y += delta * (effectiveSpin * 0.8);
      }
    }

    // Specific landmark state-driven animations
    // 1. Badang Megalith (Kintsugi gold veins pulse & sacred mandala rings counter-rotate)
    if (this.badangGoldVeinMat) {
      if (this.badangCue && this.badangCue.status === "restored") {
        this.badangGoldVeinMat.emissiveIntensity = 0.75 + Math.sin(time * 3.2) * 0.25;
        if (this.badangAltarLight) {
          this.badangAltarLight.intensity = 2.0 + Math.sin(time * 2.8) * 0.35;
        }
        if (this.badangRuneCircleOuter && this.badangRuneCircleInner) {
          this.badangRuneCircleOuter.rotation.z += delta * 0.18;
          this.badangRuneCircleInner.rotation.z -= delta * 0.24;
        }
      } else {
        this.badangGoldVeinMat.emissiveIntensity = 0.25;
        if (this.badangAltarLight) {
          this.badangAltarLight.intensity = 1.35;
        }
      }
    }

    // 2. Ancient Rune Plaque (Jewel orb luminescence & incense embers shimmer)
    if (this.runeSteleJewelMat) {
      if (this.runeCue && this.runeCue.status === "restored") {
        this.runeSteleJewelMat.emissiveIntensity = 0.80 + Math.sin(time * 3.5) * 0.25;
        for (let b = 0; b < this.runeBrazierLights.length; b++) {
          this.runeBrazierLights[b].intensity = 1.85 + Math.sin(time * 3.0 + b) * 0.25;
        }
      } else {
        this.runeSteleJewelMat.emissiveIntensity = 0.10;
        for (let b = 0; b < this.runeBrazierLights.length; b++) {
          this.runeBrazierLights[b].intensity = 1.25;
        }
      }
    }

    // 3. Harbor Gate (Star ruby harmonic pulse & accelerated astrolabe gears)
    if (this.harborRubyMat) {
      if (this.harborCue && this.harborCue.status === "restored") {
        this.harborRubyMat.emissiveIntensity = 0.85 + Math.sin(time * 4.2) * 0.35;
        if (this.harborRubyLight) {
          this.harborRubyLight.intensity = 1.8 + Math.sin(time * 4.2) * 0.55;
        }
        for (let g = 0; g < this.harborGears.length; g++) {
          this.harborGears[g].rotation.z += (g === 0 ? 0.70 : -1.05) * delta;
        }
      } else {
        this.harborRubyMat.emissiveIntensity = 0.60;
        if (this.harborRubyLight) {
          this.harborRubyLight.intensity = 1.20;
        }
        for (let g = 0; g < this.harborGears.length; g++) {
          this.harborGears[g].rotation.z += (g === 0 ? 0.35 : -0.55) * delta;
        }
      }
    }

    // 4. Spirit Gateway (Swirling vortex particles accelerated & golden-teal aurora)
    if (this.spiritVortex) {
      if (this.spiritCue && this.spiritCue.status === "restored") {
        this.spiritVortex.rotation.y += delta * 1.6;
        if (this.spiritPortalLight) {
          this.spiritPortalLight.intensity = 2.6 + Math.sin(time * 3.0) * 0.35;
        }
      } else {
        this.spiritVortex.rotation.y += delta * 0.8;
        if (this.spiritPortalLight) {
          this.spiritPortalLight.intensity = 1.85;
        }
      }
    }

    // 5. Colonial Museum (Triumphant gallery glow & cupola radiance)
    if (this.museumInteriorLight) {
      if (this.museumCue && (this.museumCue.status === "restored" || this.museumCue.status === "ready")) {
        this.museumInteriorLight.intensity = 3.0 + Math.sin(time * 2.2) * 0.40;
      } else {
        this.museumInteriorLight.intensity = 1.80;
      }
    }
  }

  /* -------------------------------------------------------------- */
  /* 18. Animation Loop Updates                                     */
  /* -------------------------------------------------------------- */
  public update(time: number, delta: number) {
    this.rainLeafTime.value = time;
    // Tropical breeze modulation: w(t) = sin(1.1t) * 0.7 + sin(2.4t + 0.6) * 0.3
    const breeze = Math.sin(1.1 * time) * 0.7 + Math.sin(2.4 * time + 0.6) * 0.3;

    // 1. Hydrodynamic River System Gerstner wave displacement & optical depth
    if (this.waterMesh && this.waterBasePositions) {
      this.waterReflections.time.value = time;
      this.hydroSystem.update(time, delta);
      const pos = this.waterGeo.attributes.position;
      const colAttr = this.waterGeo.attributes.color as THREE.BufferAttribute | undefined;
      const count = pos.count;

      for (let i = 0; i < count; i++) {
        const u = this.waterBasePositions[i * 3];
        const v = this.waterBasePositions[i * 3 + 1];
        // Coordinate transform: u = x + 4.0 => x0 = u - 4.0; v = riverCenterZ - z => z0 = riverCenterZ - v
        const x0 = u - 4.0;
        const z0 = riverCenterZ - v;

        this.hydroSystem.computeDisplacement(x0, z0, time, this.scratchHydroDisp);

        // Trochoidal horizontal and vertical displacements
        pos.setXYZ(
          i,
          u + this.scratchHydroDisp.x,
          v - this.scratchHydroDisp.z,
          this.scratchHydroDisp.y
        );

        if (colAttr) {
          const depth = (this.hydroSystem.baseElevation + this.scratchHydroDisp.y) - quay.bedY;
          this.hydroSystem.computeDepthColor(depth, this.scratchHydroColor);
          const foam = this.hydroSystem.computeFoam(x0, z0, time);
          if (foam > 0.01) {
            this.scratchHydroColor.lerp(this.scratchWhiteColor, foam * 0.51);
          }
          colAttr.setXYZ(i, this.scratchHydroColor.r, this.scratchHydroColor.g, this.scratchHydroColor.b);
        }
      }
      pos.needsUpdate = true;
      if (colAttr) colAttr.needsUpdate = true;
      if (!this.softwareRenderMode || ((++this.waterNormalFrame & 7) === 0)) {
        this.waterGeo.computeVertexNormals();
      }

      const rippleMap = (this.waterMesh.material as THREE.MeshStandardMaterial).bumpMap;
      if (rippleMap) rippleMap.offset.set((time * 0.014) % 1, (time * 0.008) % 1);
      if (this.riverBedCausticsTexture) {
        this.riverBedCausticsTexture.offset.x = (time * 0.04) % 1.0;
        this.riverBedCausticsTexture.offset.y = (time * 0.02) % 1.0;
      }
    }

    // 2. Lotus lily pads gentle drift
    for (let i = 0; i < this.lotusPads.length; i++) {
      const pad = this.lotusPads[i];
      pad.position.y = 0.22 + Math.sin(time * 1.4 + i) * 0.02;
      pad.rotation.y += delta * 0.05 * (i % 2 === 0 ? 1 : -1);
    }

    // 3. Merlion cascading water jet particles
    if (this.merlionWaterParticles) {
      this.fountainFlow.uniforms.time.value = time;
      const positions = this.merlionWaterParticles.geometry.attributes.position.array as Float32Array;
      const count = positions.length / 3;
      for (let i = 0; i < count; i++) {
        const t = (time * 0.85 + i * 0.618034) % 1;
        positions[i * 3] = Math.sin(time * 3 + i) * (0.014 + 0.17 * t * t);
        positions[i * 3 + 1] = fountainHeight(t);
        positions[i * 3 + 2] = fountainDepth(t);
      }
      this.merlionWaterParticles.geometry.attributes.position.needsUpdate = true;
    }

    // 3.1 Merlion splash ring pulse
    if (this.merlionSplashRing) {
      const scale = 1.0 + Math.sin(time * 4) * 0.2;
      this.merlionSplashRing.scale.set(scale, scale, 1);
    }

    // 3.2 Merlion spray mist expanding around splash ring (80 points)
    if (this.merlionSprayMist) {
      const count = 80;
      for (let i = 0; i < count; i++) {
        const phase = (this.merlionMistPhases[i] + delta * 0.85) % 1.0;
        this.merlionMistPhases[i] = phase;
        const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.35;
        const r = 0.4 + phase * 2.2;
        const driftX = Math.sin(time * 1.2) * 0.25 * phase;
        this.merlionMistPositions[i * 3] = Math.cos(angle) * r + driftX;
        this.merlionMistPositions[i * 3 + 1] = fountainHeight(1) + Math.sin(phase * Math.PI) * 0.95;
        this.merlionMistPositions[i * 3 + 2] = fountainImpactZ + Math.sin(angle) * r;
      }
      this.merlionSprayMist.geometry.attributes.position.needsUpdate = true;
    }

    // 4. Floating lanterns bobbing, finite difference surface tilt, circular tether drift
    const lanternCount = this.floatingLanterns.length;
    for (let i = 0; i < lanternCount; i++) {
      const lantern = this.floatingLanterns[i];
      const base = this.lanternBasePositions[i] || { x: lantern.position.x, z: lantern.position.z };
      const driftRadius = 0.22;
      const driftSpeed = 0.75;
      const lx = base.x + Math.sin(time * driftSpeed + i * 1.2) * driftRadius;
      const lz = base.z + Math.cos(time * (driftSpeed * 0.85) + i * 1.2) * (driftRadius * 0.7);
      lantern.position.x = lx;
      lantern.position.z = lz;

      const waterY = getRiverWaveElevation(lx, lz, time);
      const targetY = waterY + 0.05;
      lantern.position.y = THREE.MathUtils.lerp(lantern.position.y, targetY, Math.min(1.0, delta * 5.0));

      const eps = 0.25;
      const hX1 = getRiverWaveElevation(lx + eps, lz, time);
      const hX0 = getRiverWaveElevation(lx - eps, lz, time);
      const hZ1 = getRiverWaveElevation(lx, lz + eps, time);
      const hZ0 = getRiverWaveElevation(lx, lz - eps, time);
      const tiltZ = Math.atan((hX1 - hX0) / (2 * eps));
      const tiltX = -Math.atan((hZ1 - hZ0) / (2 * eps));
      lantern.rotation.z = THREE.MathUtils.lerp(lantern.rotation.z, tiltZ, Math.min(1.0, delta * 4.0));
      lantern.rotation.x = THREE.MathUtils.lerp(lantern.rotation.x, tiltX, Math.min(1.0, delta * 4.0));
    }

    // 4.1 Organic Candle Flame Flicker & Light Modulation
    for (let i = 0; i < this.lanternFlames.length; i++) {
      const fl = this.lanternFlames[i];
      const lt = this.lanternLights[i];
      const jitter = 1.0 + Math.sin(time * 15.0 + i * 2.3) * 0.18 + Math.cos(time * 24.0 + i) * 0.12;
      fl.scale.set(1.0 + Math.sin(time * 11.0 + i) * 0.14, jitter, 1.0);
      if (lt) {
        lt.intensity = 0.85 * (1.0 + Math.sin(time * 13.0 + i * 3.1) * 0.22);
      }
    }

    for (let i = 0; i < this.sampanBoats.length; i++) {
      floatLighter(this.sampanBoats[i], lighterBerths[i], this.hydroSystem, time, delta, this.scratchHydroDisp);
    }
    for (const mooring of this.mooringRopes) {
      const boat = this.sampanBoats[mooring.boatIdx];
      const lead = World3DEnvironment.SCRATCH_BITT_WORLD.copy(mooring.bittLocal).applyEuler(boat.rotation).add(boat.position);
      updateMooringLine(mooring.line, lead, mooring.anchorWorld);
    }

    // 5.2 Subaquatic Stream Grass Fluid Drag Oscillation
    for (let i = 0; i < this.subaquaticGrassBlades.length; i++) {
      const gb = this.subaquaticGrassBlades[i];
      gb.mesh.rotation.z = -0.38 + Math.sin(time * 2.4 + gb.phase) * 0.14;
      gb.mesh.rotation.x = Math.cos(time * 1.9 + gb.phase) * 0.08;
    }

    // 6. Procedural Landmark Visual State Cues Animation Loop (Milestone 1)
    this.updateLandmarkCues(time, delta);

    // 8. Unified 3D Wind Vector Field Driven Sway (Banyan, Chimes, Ribbons, Lanterns, Foliage)
    // 8.1 Centennial Banyan Tree
    const banyanWind = UnifiedWindField.sample(-3, 4, -24, time, World3DEnvironment.STATIC_WIND);
    for (let i = 0; i < this.banyanAerialRoots.length; i++) {
      const rootPivot = this.banyanAerialRoots[i];
      const phase = i * 0.85;
      rootPivot.rotation.z = Math.sin(time * 1.5 + phase) * 0.07 * (banyanWind.x / 1.5);
      rootPivot.rotation.x = Math.cos(time * 1.3 + phase) * 0.05 * (-banyanWind.z / 1.5);
    }

    for (let i = 0; i < this.banyanCanopies.length; i++) {
      const canopy = this.banyanCanopies[i];
      const gust = Math.sin(time * 1.07 + i * 0.87) * 0.006;
      canopy.rotation.z = gust * banyanWind.x;
      canopy.rotation.x = gust * -banyanWind.z;
    }
    for (let i = 0; i < this.palmCanopies.length; i++) {
      const crown = this.palmCanopies[i];
      const sway = 0.015 * Math.sin(time * 0.98 + i * 1.79);
      crown.rotation.x = sway * banyanWind.z;
      crown.rotation.z = -sway * banyanWind.x;
    }

    // 8.2 Spirit Gateway Bronze Chimes & Silk Talisman Ribbons
    const archWind = UnifiedWindField.sample(-23, 5.65, -9.8, time, World3DEnvironment.STATIC_WIND);
    for (let i = 0; i < this.portalChimes.length; i++) {
      const item = this.portalChimes[i];
      const phase = i * 1.1;
      item.chime.rotation.z = Math.sin(time * 2.2 + phase) * 0.04 * archWind.x;
      item.chime.rotation.x = Math.cos(time * 1.9 + phase) * 0.03 * (-archWind.z);
      item.ribbon.rotation.z = 0.15 * archWind.x + Math.sin(time * 8.5 + phase) * 0.12;
      item.ribbon.rotation.x = -0.12 * archWind.z + Math.cos(time * 7.2 + phase) * 0.09;
    }

    // 8.3 Shophouse Red Lanterns (Five-Foot-Way Arcade)
    const shophouseWind = UnifiedWindField.sample(-2, 2.7, quay.marketZ - 1.5, time, World3DEnvironment.STATIC_WIND);
    for (let i = 0; i < this.shophouseLanternPivots.length; i++) {
      const pivot = this.shophouseLanternPivots[i];
      const phase = i * 0.95;
      pivot.rotation.z = Math.sin(time * 1.7 + phase) * 0.06 * (shophouseWind.x / 1.2);
      pivot.rotation.x = Math.cos(time * 1.4 + phase) * 0.04 * (-shophouseWind.z / 1.2);
    }

    // 8.3.1 Shophouse Fabric Banners & Bamboo Blinds Gentle Breeze
    for (let i = 0; i < this.shophouseBanners.length; i++) {
      const b = this.shophouseBanners[i];
      b.group.rotation.x = 0.022 * (shophouseWind.z / 1.2) + Math.sin(time * 2.8 + b.phase) * 0.025;
      b.group.rotation.z = 0.028 * (shophouseWind.x / 1.2) + Math.cos(time * 2.4 + b.phase) * 0.02;
    }

    // 8.4 Quayside Parasols & Flowering Bushes
    for (let i = 0; i < this.parasolCanopies.length; i++) {
      const canopy = this.parasolCanopies[i];
      const socketPhase = i * 1.7;
      canopy.rotation.z = Math.sin(time * 1.5 + socketPhase) * 0.035 * breeze;
      canopy.rotation.x = Math.cos(time * 1.3 + socketPhase) * 0.025 * breeze;
    }

    for (let i = 0; i < this.floweringBushes.length; i++) {
      const bush = this.floweringBushes[i];
      const bushFlutter = 1.0 + Math.sin(time * 2.8 + i * 1.1) * 0.025 * breeze;
      bush.scale.set(bushFlutter, 1.0 + Math.cos(time * 2.4 + i) * 0.02 * breeze, bushFlutter);
      bush.rotation.y += delta * 0.05 * (i % 2 === 0 ? 1 : -1) * breeze;
    }

    // 9. Multi-layer Atmospheric Particles (Fireflies & Sun Motes)
    if (this.fireflies) {
      this.fireflies.rotation.y += delta * 0.03;
      const fireflyMat = this.fireflies.material as THREE.PointsMaterial;
      fireflyMat.opacity = THREE.MathUtils.lerp(fireflyMat.opacity, this.targetLighting.fireflyOpacity, Math.min(1.0, delta * 3.5));
    }

    if (this.sunMotes) {
      const count = 100;
      for (let i = 0; i < count; i++) {
        this.sunMotesPositions[i * 3] += Math.sin(time * 0.4 + i) * 0.05 * delta + 0.1 * delta;
        this.sunMotesPositions[i * 3 + 1] -= 0.25 * delta;
        this.sunMotesPositions[i * 3 + 2] += Math.cos(time * 0.5 + i) * 0.08 * delta;

        if (this.sunMotesPositions[i * 3 + 1] < 0.6) {
          this.sunMotesPositions[i * 3 + 1] = 8.5;
          this.sunMotesPositions[i * 3] = Math.sin(i * 99) * 24;
          this.sunMotesPositions[i * 3 + 2] = Math.cos(i * 37) * 20;
        }
      }
      this.sunMotes.geometry.attributes.position.needsUpdate = true;

      const moteMat = this.sunMotes.material as THREE.PointsMaterial;
      moteMat.opacity = THREE.MathUtils.lerp(moteMat.opacity, this.targetLighting.sunMotesOpacity, Math.min(1.0, delta * 3.5));
    }

    // 10. Smooth Day/Night Lighting Interpolator
    const lightLerp = Math.min(1.0, delta * 3.5);
    if (this.sunLight) {
      this.sunLight.color.lerp(this.targetLighting.sunColor, lightLerp);
      this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, this.targetLighting.sunIntensity, lightLerp);
      this.sunLight.position.lerp(this.targetLighting.sunPosition, lightLerp);
    }
    if (this.ambientLight) {
      this.ambientLight.color.lerp(this.targetLighting.ambientColor, lightLerp);
      this.ambientLight.intensity = THREE.MathUtils.lerp(this.ambientLight.intensity, this.targetLighting.ambientIntensity, lightLerp);
    }
    if (this.hemisphereLight) {
      this.hemisphereLight.color.lerp(this.targetLighting.hemisphereColor, lightLerp);
      this.hemisphereLight.groundColor.lerp(this.targetLighting.hemisphereGroundColor, lightLerp);
      this.hemisphereLight.intensity = THREE.MathUtils.lerp(this.hemisphereLight.intensity, this.targetLighting.hemisphereIntensity, lightLerp);
    }
    for (let i = 0; i < this.lampLights.length; i++) {
      this.lampLights[i].intensity = THREE.MathUtils.lerp(this.lampLights[i].intensity, this.targetLighting.lampIntensity, lightLerp);
    }

    // Macro investigation fog modulation
    const targetMacroWeight = this.isMacroMode ? 1.0 : 0.0;
    this.macroWeight = THREE.MathUtils.lerp(
      this.macroWeight,
      targetMacroWeight,
      Math.min(1.0, delta * 4.0)
    );
    const effectiveFogDensity = this.targetLighting.fogDensity * (1.0 - 0.28 * this.macroWeight);

    // Smoothly interpolate scene fog & background if attached to scene
    const scene = this.root.parent;
    if (scene instanceof THREE.Scene) {
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(this.targetLighting.fogColor, lightLerp);
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, effectiveFogDensity, lightLerp);
      }
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(this.targetLighting.fogColor, lightLerp);
      }
    }

    // 11. Curator & Boatman subtle idle breathing & beacon float
    if (this.curatorNPCGroup) {
      this.curatorNPCGroup.position.y = visits.curator.y + Math.sin(time * 2.2) * 0.015;
      const beacon = this.curatorNPCGroup.getObjectByName("beacon");
      if (beacon) {
        beacon.rotation.y += delta * 1.8;
        beacon.position.y = 2.82 + Math.sin(time * 3.0) * 0.08;
      }
    }
    if (this.boatmanNPCGroup) {
      this.boatmanNPCGroup.position.y = visits.boatman.y + Math.sin(time * 1.8 + 1.0) * 0.015;
      const beacon = this.boatmanNPCGroup.getObjectByName("beacon");
      if (beacon) {
        beacon.rotation.y += delta * 1.8;
        beacon.position.y = 2.82 + Math.sin(time * 3.0 + 1.2) * 0.08;
      }
    }

    // 12. Living Miniature World Life Scenes (M2)
    if (this.lifeScenes) {
      this.lifeScenes.update(time, delta);
    }
  }

  public dispose() {
    this.rainTreeFinish.depth.dispose();
    this.rainTreeFinish.leaves.map?.dispose();
    this.waterReflections.dispose();
    if (this.lifeScenes) {
      this.lifeScenes.dispose();
    }
    this.mooringRopes = [];
    this.lanternFlames = [];
    this.lanternLights = [];
    this.subaquaticGrassBlades = [];
    this.shophouseBanners = [];
    this.landmarkCueRecords = [];
    this.runeBrazierLights = [];
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || (obj as any).isLine) {
        (obj as any).geometry?.dispose();
        if (Array.isArray((obj as any).material)) {
          (obj as any).material.forEach((m: any) => m.dispose());
        } else {
          (obj as any).material?.dispose();
        }
      }
    });
  }
}
