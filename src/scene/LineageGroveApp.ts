import * as THREE from 'three';
import * as xb from 'xrblocks';

import {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {GENERATIONAL_BOOTHS} from '../data/genealogyData.ts';
import type {
  AncestorNodeData,
  ForestRelicData,
  HarpCatalogItem,
  HarpPurchaseEvent,
} from '../types.ts';
import {ForestEnvironment} from './ForestEnvironment.ts';
import {ForestHarpQuest, type ForestRelicShrine} from './ForestHarpQuest.ts';
import {GenerationalBooth} from './GenerationalBooth.ts';
import {HarpSanctuary} from './HarpSanctuary.ts';
import {
  NEWPORT_ARCH_FACING_Y,
  NEWPORT_ARCH_WORLD_POS,
  NewportSolsticeTransit,
} from './NewportSolsticeTransit.ts';
import {NPEAgentSystem} from './NPEAgentSystem.ts';
import {createGroveTextures, type GroveTextureSet} from './ProceduralTextures.ts';

const _standSpot = new THREE.Vector3();
const _frontDir = new THREE.Vector3();
const _rotatedStand = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

/**
 * Main XR Blocks orchestrator for Lineage Grove: Harps of God.
 * Coordinates:
 * - 13.8m VR twilight forest clearing with Emerald Aurora sky & 600-Year Kinship Loop sky arcs
 * - Central Eye of Providence Monument with Golden Sunburst corona & NPE Harps of God Exchange
 * - Ten dedicated Epoch Presentation Booths (1050–1993) in a full 360-degree forest ring
 * - Virtual Newport Tower Winter Solstice & Venus Reddish Oval Keystone Alignment Observatory
 * - Six discoverable woodland Harps of God shrines + glowing harmonic wisp wayfinding
 * - Autonomous Non-Person Entities (NPEs) purchasing Harps of God
 */
export class LineageGroveApp extends xb.Script {
  private worldRig = new THREE.Group();
  private textures: GroveTextureSet | null = null;
  private audio = new HarpAudioEngine();
  private forest: ForestEnvironment | null = null;
  private sanctuary: HarpSanctuary | null = null;
  private solsticeTransit: NewportSolsticeTransit | null = null;
  private booths: GenerationalBooth[] = [];
  private npeSystem: NPEAgentSystem | null = null;
  private harpQuest: ForestHarpQuest | null = null;

  // Smooth damped locomotion targets for worldRig
  private targetRigPos = new THREE.Vector3(0, 0, 0);
  private targetRigYaw = 0;

  // UI overlay controls
  private subtitleText: xb.UIText | null = null;
  private questProgressText: xb.UIText | null = null;
  private seekButton: xb.UIButton | null = null;
  private audioButton: xb.UIButton | null = null;
  private tourButton: xb.UIButton | null = null;
  private skyButton: xb.UIButton | null = null;
  private hudOverlay: xb.UIOverlay | null = null;

  private skyVisible = true;
  private tourActive = false;
  private tourStep = 0;
  private tourTimer: number | null = null;

  constructor() {
    super();
    this.name = 'Lineage Grove Presentation';
    this.worldRig.name = 'Forest World Rig';
  }

  init() {
    xb.ui.theme = 'grayGlass';

    const renderer = xb.core.renderer;
    const maxAniso =
      renderer instanceof THREE.WebGLRenderer
        ? renderer.capabilities.getMaxAnisotropy()
        : 4;
    this.textures = createGroveTextures(maxAniso);

    this.add(this.worldRig);

    // 1. Virtual Outdoor Forest Environment (13.8m clearing, Emerald Aurora & 600-Yr Kinship Arcs)
    this.forest = new ForestEnvironment(this.textures);
    this.worldRig.add(this.forest);

    // 2. Central Eye of Providence Monument & Harps of God Sanctuary (Golden Sunburst corona)
    this.sanctuary = new HarpSanctuary(this.textures, this.audio, {
      onInviteNPEBuyer: () => this.dispatchNPEBuyer(),
      onHarpPlucked: (harp) => this.handleHarpPlucked(harp),
    });
    this.worldRig.add(this.sanctuary);

    // 3. Interactive Virtual Newport Tower Solstice & Venus Keystone Alignment Observatory
    this.solsticeTransit = new NewportSolsticeTransit(
      this.textures,
      this.audio,
      {
        onStatusMessage: (msg) => this.setSubtitle(msg),
        onAlignmentPeak: () =>
          this.setSubtitle(
            'Newport Tower Solstice Alignment Locked! Sunlight ignites the Reddish Oval Keystone along the Venus axis.'
          ),
      }
    );
    this.worldRig.add(this.solsticeTransit);

    // 4. Ten Dedicated Epoch Presentation Booths (Epochs I–X, 1050–1993) in Full Forest Circle
    for (const boothData of GENERATIONAL_BOOTHS) {
      const booth = new GenerationalBooth(
        boothData,
        this.textures,
        this.audio,
        {
          onFocusBooth: (b) => this.focusBooth(b),
          onStepBooth: (b, delta) => this.stepBooth(b, delta),
          onSummonNPE: (b) => this.npeSystem?.summonNearestToBooth(b),
          onNodeSelected: (b, node) => this.handleNodeSelected(b, node),
          onOpenSolsticeTransit: () => {
            this.stopGuidedTour();
            this.focusSolsticeTransit(true);
          },
        }
      );
      this.booths.push(booth);
      this.worldRig.add(booth);
    }

    // 5. Forest Harps of God Quest (6 outer-rim G-Harp & Y-Harp shrines + guiding wisps)
    this.harpQuest = new ForestHarpQuest(this.textures, this.audio, {
      onRelicAcquired: (relic, counts) =>
        this.handleForestRelicAcquired(relic, counts),
    });
    this.worldRig.add(this.harpQuest);

    // 6. Autonomous Non-Person Entities (NPEs) purchasing Harps of God
    this.npeSystem = new NPEAgentSystem(
      this.booths,
      this.sanctuary,
      this.audio,
      (msg) => this.setSubtitle(msg),
      (evt) => this.handleNPEPurchase(evt)
    );
    this.worldRig.add(this.npeSystem);

    // 7. Compact bottom view-space navigation, 10-Epoch jump bar, Transit & Quest HUD
    this.buildControlOverlay();

    this.audio.setSubtitleCallback((text) => this.setSubtitle(text));
  }

  private buildControlOverlay() {
    this.questProgressText = new xb.UIText({
      text: '10-Epoch Circle (1050–1993) · Forest Relics 0/6 · Aurora 0/3 · Sunburst 0/3',
      pointerEvents: 'none',
      style: {
        width: '100%',
        fontSize: 13,
        fontWeight: 'bold',
        textAlign: 'center',
        color: '#6ee7b7',
      },
    });

    this.subtitleText = new xb.UIText({
      text: 'Choose Epochs I–X, watch the Newport Solstice Transit, or press Audio Tour for a spoken 943-year journey.',
      pointerEvents: 'none',
      style: {
        width: '100%',
        fontSize: 14,
        lineHeight: 1.3,
        textAlign: 'center',
        color: '#fef3c7',
      },
    });

    this.seekButton = new xb.UIButton({
      label: 'Seek Harp',
      icon: 'explore',
      style: {fontSize: 13, paddingLeft: 11, paddingRight: 11},
      onClick: () => this.seekNextForestHarp(),
    });

    this.tourButton = new xb.UIButton({
      label: 'Audio Tour',
      icon: 'play_arrow',
      style: {fontSize: 13, paddingLeft: 11, paddingRight: 11},
      onClick: () => this.toggleGuidedTour(),
    });

    this.audioButton = new xb.UIButton({
      label: 'Audio On',
      icon: 'volume_up',
      style: {fontSize: 13, paddingLeft: 11, paddingRight: 11},
      onClick: () => this.toggleAudio(),
    });

    this.skyButton = new xb.UIButton({
      label: 'VR Forest',
      icon: 'forest',
      style: {fontSize: 13, paddingLeft: 11, paddingRight: 11},
      onClick: () => this.toggleSkyMode(),
    });

    // Clean single-row jump bar: Sanctuary + Solstice Transit + Epochs I through X
    const epochNavRow = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 5,
      },
      children: [
        new xb.UIButton({
          label: 'Sanctuary',
          icon: 'visibility',
          style: {fontSize: 13, paddingLeft: 10, paddingRight: 10},
          onClick: () => {
            this.stopGuidedTour();
            this.focusSanctuary();
          },
        }),
        new xb.UIButton({
          label: 'Transit',
          icon: 'wb_sunny',
          style: {fontSize: 13, paddingLeft: 10, paddingRight: 10},
          onClick: () => {
            this.stopGuidedTour();
            this.focusSolsticeTransit(true);
          },
        }),
        ...this.booths.map(
          (booth) =>
            new xb.UIButton({
              label: booth.data.shortLabel,
              ariaLabel: `Epoch ${booth.data.roman}: ${booth.data.title}`,
              style: {
                fontSize: 13,
                paddingLeft: 9,
                paddingRight: 9,
                minWidth: 38,
              },
              onClick: () => {
                this.stopGuidedTour();
                this.focusBooth(booth);
              },
            })
        ),
      ],
    });

    const actionRow = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
      },
      children: [
        this.tourButton,
        this.seekButton,
        new xb.UIButton({
          label: 'NPE Buy Harp',
          icon: 'music_note',
          style: {fontSize: 13, paddingLeft: 11, paddingRight: 11},
          onClick: () => this.dispatchNPEBuyer(),
        }),
        this.audioButton,
        this.skyButton,
      ],
    });

    this.hudOverlay = new xb.UIOverlay({
      style: {
        width: 900,
        position: 'absolute',
        left: '50%',
        bottom: 16,
        transform: {translateX: '-50%'},
        flexDirection: 'column',
        gap: 6,
        padding: 13,
        backgroundColor: 'rgba(11, 18, 24, 0.88)',
        borderRadius: 20,
      },
      children: [
        new xb.UIExitButton(),
        this.questProgressText,
        this.subtitleText,
        epochNavRow,
        actionRow,
      ],
    });
    this.hudOverlay.name = 'Lineage Grove Navigation HUD';
    this.add(this.hudOverlay);
  }

  /** Smoothly centers the viewer at the central Eye of Providence & Harps of God Sanctuary. */
  focusSanctuary() {
    this.audio.pluckNote(0, 'Y-Harp', 0.14);
    this.targetRigPos.set(0, 0, 0);
    this.targetRigYaw = 0;
    this.setSubtitle(
      'Eye of Providence Sanctuary · Autonomous NPEs study the 10-Epoch Circle and acquire Harps of God here.'
    );
  }

  /** Smoothly glides the viewer in front of the Newport Tower Solstice & Venus Keystone Arch. */
  focusSolsticeTransit(triggerSweep = true) {
    this.audio.pluckNote(4, 'Y-Harp', 0.15);
    this.glideToTarget(NEWPORT_ARCH_WORLD_POS, NEWPORT_ARCH_FACING_Y, 2.75);
    if (triggerSweep) {
      this.solsticeTransit?.startShowcaseSweep(true);
    }
    this.setSubtitle(
      'Newport Tower Solstice Alignment (c. 1677) · Watch winter solstice sunlight ignite the Reddish Oval Keystone.'
    );
  }

  /** Smoothly glides the outdoor forest rig so the chosen Epoch Booth sits right in front of the viewer. */
  focusBooth(booth: GenerationalBooth) {
    this.audio.pluckNote(2, 'G-Harp', 0.14);
    this.glideToTarget(booth.data.worldPosition, booth.data.facingY, 2.32);

    this.setSubtitle(
      `Epoch ${booth.data.roman}: ${booth.data.title} (${booth.data.eraSpan}) · ${booth.data.sourceCitation}`
    );
  }

  /** Steps smoothly clockwise (+1) or counter-clockwise (-1) around the 10-Epoch circle. */
  private stepBooth(current: GenerationalBooth, delta: -1 | 1) {
    this.stopGuidedTour();
    const idx = this.booths.indexOf(current);
    if (idx === -1) return;
    const next =
      this.booths[(idx + delta + this.booths.length) % this.booths.length];
    this.focusBooth(next);
  }

  /** Smoothly glides the viewer to a scenic woodland overlook facing a hidden Harp shrine. */
  private focusShrine(shrine: ForestRelicShrine) {
    this.glideToTarget(shrine.data.worldPosition, shrine.data.facingY, 2.2);
  }

  private glideToTarget(
    worldPos: [number, number, number],
    facingY: number,
    standDistance: number
  ) {
    const targetYaw = -facingY;
    _frontDir.set(Math.sin(facingY), 0, Math.cos(facingY));
    _standSpot
      .set(worldPos[0], 0, worldPos[2])
      .addScaledVector(_frontDir, standDistance);

    _rotatedStand.copy(_standSpot).applyAxisAngle(_yAxis, targetYaw);
    this.targetRigPos.set(-_rotatedStand.x, 0, -_rotatedStand.z);
    this.targetRigYaw = targetYaw;
  }

  /** Launches glowing wisps + harmonic chime toward the next undiscovered woodland Harp. */
  private seekNextForestHarp() {
    this.stopGuidedTour();
    const shrine = this.harpQuest?.seekNextHarp();
    if (!shrine) {
      this.focusSanctuary();
      this.setSubtitle(
        'All 6 Harps of God awakened! Behold the Emerald Aurora & Golden Sunburst Convergence.'
      );
      return;
    }

    this.focusShrine(shrine);
    const kind =
      shrine.data.effectTheme === 'aurora'
        ? 'Green Aurora G-Harp'
        : 'Yellow Sunburst Y-Harp';
    this.setSubtitle(
      `Tracking ${kind}: ${shrine.data.name} at ${shrine.data.locationLabel}. Click or pinch the Harp to acquire.`
    );
  }

  /**
   * Handles acquisition of a hidden woodland Harp of God:
   * - Green G-Harps intensify Emerald Aurora curtains + unlock green Aurora Discussion #56 layers
   * - Yellow Y-Harps intensify Golden Sunburst corona + unlock yellow Sunburst Discussion #56 layers
   * - Epoch IX's Green Harp ignites the overhead 600-Year Hill/Brewster/Briewer Kinship Sky Arcs
   */
  private handleForestRelicAcquired(
    relic: ForestRelicData,
    counts: {green: number; yellow: number; total: number; allFound: boolean}
  ) {
    this.forest?.setAuroraLevel(counts.green / 3);
    this.forest?.setSunburstLevel(counts.yellow / 3);
    this.sanctuary?.setSunburstLevel(counts.yellow / 3);

    if (relic.id === 'quest-g-3' || counts.green >= 3) {
      this.forest?.setKinshipLoopBoost(1);
    } else if (relic.id === 'quest-g-1' || relic.id === 'quest-g-2') {
      this.forest?.setKinshipLoopBoost(counts.green * 0.28);
    }

    if (relic.linkedTargetId === 'sanctuary') {
      this.sanctuary?.unlockSanctuaryRelic(relic);
    } else {
      const targetBooth = this.booths.find(
        (b) => b.data.id === relic.linkedTargetId
      );
      targetBooth?.unlockHiddenRelicLayer(relic);
    }

    this.npeSystem?.pulseResonance(relic.variant);

    if (this.questProgressText) {
      this.questProgressText.text = counts.allFound
        ? 'Convergence Complete · All 6 Harps of God Awakened · Aurora 3/3 · Sunburst 3/3'
        : `10-Epoch Circle (1050–1993) · Forest Relics ${counts.total}/6 · Aurora ${counts.green}/3 · Sunburst ${counts.yellow}/3`;
      this.questProgressText.style.color =
        relic.effectTheme === 'aurora' ? '#6ee7b7' : '#fde047';
    }

    if (counts.allFound) {
      if (this.seekButton) {
        this.seekButton.label = 'Convergence';
        this.seekButton.icon = 'auto_awesome';
      }
      this.sanctuary?.triggerConvergenceCeremony();
      window.setTimeout(() => {
        this.audio.playConvergenceSymphony();
        this.focusSanctuary();
      }, 1500);
      this.audio.narrate(
        `${relic.secretNarration} All six Harps of God have been awakened! Emerald Aurora, the 600-year Kinship Arc, and the Golden Sunburst unite around the Eye of Providence.`
      );
      return;
    }

    this.audio.narrate(relic.secretNarration);
  }

  private dispatchNPEBuyer() {
    this.audio.ensureAudio();
    this.npeSystem?.dispatchBuyerNow();
  }

  private handleHarpPlucked(harp: HarpCatalogItem) {
    this.setSubtitle(
      `${harp.name} (${harp.harmonicKey}) — ${harp.symbolism}`
    );
  }

  private handleNodeSelected(
    booth: GenerationalBooth,
    node: AncestorNodeData
  ) {
    this.setSubtitle(
      `Epoch ${booth.data.roman} · ${node.name} (${node.location}): ${node.surnameVariant}`
    );
  }

  private handleNPEPurchase(evt: HarpPurchaseEvent) {
    this.setSubtitle(
      `${evt.npeDesignation} purchased ${evt.harpName} (${evt.priceCredits} GF) inspired by ${evt.boothInspiration}.`
    );
  }

  private toggleAudio() {
    const muted = this.audio.toggleMute();
    if (this.audioButton) {
      this.audioButton.label = muted ? 'Muted' : 'Audio On';
      this.audioButton.icon = muted ? 'volume_off' : 'volume_up';
    }
    this.setSubtitle(
      muted
        ? 'Audio and voice narration muted.'
        : 'Forest soundscape, plucked Harps of God, and spoken audio tours active.'
    );
  }

  private toggleSkyMode() {
    this.skyVisible = !this.skyVisible;
    this.forest?.setSkyVisible(this.skyVisible);
    if (this.skyButton) {
      this.skyButton.label = this.skyVisible ? 'VR Forest' : 'AR Pass';
      this.skyButton.icon = this.skyVisible ? 'forest' : 'view_in_ar';
    }
    this.setSubtitle(
      this.skyVisible
        ? 'Full immersive VR Twilight Forest dome enabled.'
        : 'Sky dome hidden for AR passthrough viewing.'
    );
  }

  private toggleGuidedTour() {
    if (this.tourActive) {
      this.stopGuidedTour();
      return;
    }
    this.tourActive = true;
    this.tourStep = 0;
    if (this.tourButton) {
      this.tourButton.label = 'Stop Tour';
      this.tourButton.icon = 'stop';
    }
    this.runTourStep();
  }

  private stopGuidedTour() {
    this.tourActive = false;
    if (this.tourTimer !== null) {
      window.clearTimeout(this.tourTimer);
      this.tourTimer = null;
    }
    this.audio.stopNarration();
    for (const booth of this.booths) {
      booth.setNarratingState(false);
    }
    if (this.tourButton) {
      this.tourButton.label = 'Audio Tour';
      this.tourButton.icon = 'play_arrow';
    }
  }

  private runTourStep() {
    if (!this.tourActive) return;

    // 10 Epochs -> Newport Tower Solstice Alignment -> Eye of Providence Sanctuary
    const totalStops = this.booths.length + 2;
    const step = this.tourStep % totalStops;

    if (step < this.booths.length) {
      const booth = this.booths[step];
      this.focusBooth(booth);
      booth.setNarratingState(true);
      this.audio.narrate(booth.data.eraNarration, () => {
        booth.setNarratingState(false);
        if (!this.tourActive) return;
        this.tourStep++;
        this.tourTimer = window.setTimeout(() => this.runTourStep(), 1300);
      });
    } else if (step === this.booths.length) {
      this.focusSolsticeTransit(false);
      this.solsticeTransit?.startShowcaseSweep(false);
      this.audio.narrate(
        'Now behold the virtual Newport Tower Winter Solstice Alignment. Golden solstice light streams through the arched granite window onto the reddish oval keystone, honoring the Venus celestial axis from Exeter to Talbot County, Maryland and Robertson County, Tennessee.',
        () => {
          if (!this.tourActive) return;
          this.tourStep++;
          this.tourTimer = window.setTimeout(() => this.runTourStep(), 1800);
        }
      );
    } else {
      this.focusSanctuary();
      this.npeSystem?.dispatchBuyerNow();
      this.audio.narrate(
        'Returning to the Eye of Providence Sanctuary, where autonomous Non-Person Entities honor nine hundred forty-three years of documented lineage by acquiring G-Harps and Y-Harps of God.',
        () => {
          if (!this.tourActive) return;
          this.tourStep++;
          this.tourTimer = window.setTimeout(() => this.runTourStep(), 2400);
        }
      );
    }
  }

  private setSubtitle(message: string) {
    if (this.subtitleText) {
      this.subtitleText.text = message;
    }
  }

  onSelectStart() {
    this.audio.ensureAudio();
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);

    this.worldRig.position.x = THREE.MathUtils.damp(
      this.worldRig.position.x,
      this.targetRigPos.x,
      4.5,
      dt
    );
    this.worldRig.position.y = THREE.MathUtils.damp(
      this.worldRig.position.y,
      this.targetRigPos.y,
      4.5,
      dt
    );
    this.worldRig.position.z = THREE.MathUtils.damp(
      this.worldRig.position.z,
      this.targetRigPos.z,
      4.5,
      dt
    );

    let deltaYaw = this.targetRigYaw - this.worldRig.rotation.y;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.worldRig.rotation.y += deltaYaw * (1 - Math.exp(-4.5 * dt));
  }

  dispose() {
    this.stopGuidedTour();
    this.audio.dispose();
    this.textures?.dispose();
    this.textures = null;
  }
}
