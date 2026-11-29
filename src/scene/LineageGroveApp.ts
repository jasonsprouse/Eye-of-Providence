import * as THREE from 'three';
import * as xb from 'xrblocks';

import {HarpAudioEngine} from '../audio/HarpAudioEngine.ts';
import {GENERATIONAL_BOOTHS} from '../data/genealogyData.ts';
import {getNodeGeo} from '../data/providenceGeoData.ts';
import {GroveNavigationController} from '../navigation/GroveNavigationController.ts';
import {SpatialCompassMenu} from '../navigation/SpatialCompassMenu.ts';
import type {
  AncestorNodeData,
  ForestRelicData,
  HarpCatalogItem,
  HarpPurchaseEvent,
  HoloSceneId,
} from '../types.ts';
import {
  EyeOfProvidenceHoloTheater,
  HOLO_THEATER_FACING_Y,
  HOLO_THEATER_WORLD_POS,
} from './EyeOfProvidenceHoloTheater.ts';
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
import {applyGroveUITheme, GROVE_UI} from '../ui/GroveUITheme.ts';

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
  private holoTheater: EyeOfProvidenceHoloTheater | null = null;
  private booths: GenerationalBooth[] = [];
  private npeSystem: NPEAgentSystem | null = null;
  private harpQuest: ForestHarpQuest | null = null;
  private navigation: GroveNavigationController | null = null;
  private compassMenu: SpatialCompassMenu | null = null;

  // Compact bottom view-space dock controls
  private subtitleText: xb.UIText | null = null;
  private questProgressText: xb.UIText | null = null;
  private menuDockButton: xb.UIButton | null = null;
  private teleportDockButton: xb.UIButton | null = null;
  private audioButton: xb.UIButton | null = null;
  private tourButton: xb.UIButton | null = null;
  private hudOverlay: xb.UIOverlay | null = null;
  private reopenOverlay: xb.UIOverlay | null = null;
  private hudVisible = true;

  private questStatusBase = '0/6 Relics';
  private hudTelemetryAccum = 0;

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
    applyGroveUITheme();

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

    // 3b. Eye of Providence Holographic Narration Theater & Native 3D VR Transatlantic Atlas
    this.holoTheater = new EyeOfProvidenceHoloTheater(
      this.textures,
      this.audio,
      {
        onStatusMessage: (msg) => this.setSubtitle(msg),
        onJumpToEpoch: (epochId) => {
          const booth = this.booths.find((b) => b.data.id === epochId);
          if (!booth) return;
          this.stopGuidedTour();
          this.focusBooth(booth);
        },
        onFocusTheater: () => {
          if (this.tourActive) this.stopGuidedTour();
          for (const booth of this.booths) {
            booth.clearSpeakingState();
          }
        },
      }
    );
    this.worldRig.add(this.holoTheater);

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
          onNodeHovered: (_b, node) => this.handleNodeHovered(node),
          onOpenSolsticeTransit: () => {
            this.stopGuidedTour();
            this.focusSolsticeTransit(true);
          },
          onOpenHoloScene: (sceneId) => {
            this.stopGuidedTour();
            this.focusHoloTheater(sceneId, true);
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

    // 7. Unified Desktop + WebXR Locomotion Controller (sibling to worldRig)
    this.navigation = new GroveNavigationController(this.worldRig, this.audio, {
      onManualNavigationStart: () => {
        if (this.tourActive) this.stopGuidedTour();
      },
      onToggleMenu: () => {
        this.compassMenu?.toggleMenu();
      },
      onToggleHud: () => {
        this.setHudVisible(!this.hudVisible);
      },
      onEscapePressed: () => {
        if (this.compassMenu?.isMenuOpen()) {
          this.compassMenu.setMenuOpen(false);
        } else if (this.hudVisible) {
          this.setHudVisible(false);
        }
      },
      onTeleportArmedChanged: (armed) => {
        this.syncTeleportDockState(armed);
        this.compassMenu?.syncTeleportArmed(armed);
      },
      onStatusMessage: (msg) => this.setSubtitle(msg),
      onQuickEpochIndex: (idx) => {
        const booth = this.booths[idx];
        if (!booth) return;
        this.stopGuidedTour();
        this.focusBooth(booth);
      },
      onQuickHoloTheater: () => {
        this.stopGuidedTour();
        this.focusHoloTheater(undefined, false);
      },
    });
    this.add(this.navigation);

    // 8. Collapsible 3-Tab Spatial Grove Menu + Left-Palm Wrist Toggle (sibling to worldRig)
    this.compassMenu = new SpatialCompassMenu(
      () =>
        this.navigation?.getTelemetry() ?? {
          headingDeg: 0,
          cardinal: 'N',
          distanceToSanctuary: 0,
          nearestLandmark: 'Eye of Providence Sanctuary',
          walkSpeedMode: 'explore',
          turnMode: 'snap',
          teleportArmed: false,
        },
      {
        onSelectSanctuary: () => {
          this.stopGuidedTour();
          this.focusSanctuary();
        },
        onSelectSolsticeTransit: () => {
          this.stopGuidedTour();
          this.focusSolsticeTransit(true);
        },
        onSelectHoloTheater: () => {
          this.stopGuidedTour();
          this.focusHoloTheater(undefined, false);
        },
        onSelectEpoch: (epochId) => {
          const booth = this.booths.find((b) => b.data.id === epochId);
          if (!booth) return;
          this.stopGuidedTour();
          this.focusBooth(booth);
        },
        onSeekHarp: () => this.seekNextForestHarp(),
        onToggleAudioTour: () => this.toggleGuidedTour(),
        onToggleAudioMute: () => this.toggleAudio(),
        onCycleWalkSpeed: () => {
          const mode = this.navigation?.cycleWalkSpeedMode() ?? 'explore';
          this.setSubtitle(
            `Walk speed set to ${mode.charAt(0).toUpperCase() + mode.slice(1)}.`
          );
          return mode;
        },
        onToggleTurnMode: () => {
          const mode = this.navigation?.toggleTurnMode() ?? 'snap';
          this.setSubtitle(
            mode === 'snap'
              ? 'XR right-stick turning set to 30° Comfort Snap.'
              : 'XR right-stick turning set to Smooth Turn.'
          );
          return mode;
        },
        onToggleTeleport: () => {
          const armed = this.navigation?.toggleTeleportArmed() ?? false;
          this.setSubtitle(
            armed
              ? 'Teleport Aim armed | Point at any forest floor spot and click or pinch to move.'
              : 'Teleport Aim disarmed.'
          );
          return armed;
        },
        onDispatchNPE: () => this.dispatchNPEBuyer(),
        onToggleSkyMode: () => this.toggleSkyMode(),
        onHideAllMenus: () => this.hideAllMenus(),
        onMenuOpenChanged: (open) => {
          if (this.menuDockButton) {
            this.menuDockButton.label = open ? 'Close Menu' : 'Menu';
            this.menuDockButton.icon = open ? 'close' : 'explore';
            this.menuDockButton.style.backgroundColor = open
              ? GROVE_UI.accentGold
              : GROVE_UI.accentGoldSoft;
            this.menuDockButton.style.color = open
              ? GROVE_UI.accentGoldText
              : GROVE_UI.textPrimary;
          }
        },
      }
    );
    this.add(this.compassMenu);

    // 9. Whisper-quiet collapsible bottom dock + minimal scenic handle (no app-closing X)
    this.buildControlOverlay();

    this.audio.setSubtitleCallback((text) => this.setSubtitle(text));
    // Preload local in-browser neural speech model in a Web Worker (no API calls required)
    this.audio.preloadSpeechModel();
  }

  private buildControlOverlay() {
    this.questProgressText = new xb.UIText({
      text: `N 0° | Eye of Providence Sanctuary | ${this.questStatusBase}`,
      pointerEvents: 'none',
      style: {
        flexGrow: 1,
        fontSize: 12,
        fontWeight: 'medium',
        textAlign: 'left',
        color: GROVE_UI.textMuted,
      },
    });

    const dockHeaderRow = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
      },
      children: [
        this.questProgressText,
        new xb.UIButton({
          label: 'Hide',
          icon: 'keyboard_arrow_down',
          ariaLabel: 'Hide navigation bar without closing the app',
          style: {
            height: 30,
            fontSize: 12,
            paddingTop: 4,
            paddingBottom: 4,
            paddingLeft: 10,
            paddingRight: 10,
            backgroundColor: 'transparent',
            borderColor: GROVE_UI.hairlineSoft,
            color: GROVE_UI.textMuted,
          },
          onClick: () => this.hideAllMenus(),
        }),
      ],
    });

    this.subtitleText = new xb.UIText({
      text: 'Arrows / WASD glide | Drag to look | Open Menu for pavilions & controls.',
      pointerEvents: 'none',
      style: {
        width: '100%',
        fontSize: 13,
        lineHeight: 1.35,
        textAlign: 'left',
        color: GROVE_UI.textBody,
      },
    });

    this.menuDockButton = new xb.UIButton({
      label: 'Menu',
      icon: 'explore',
      ariaLabel: 'Open Grove navigation menu (M)',
      style: {
        flexGrow: 1,
        height: 40,
        backgroundColor: GROVE_UI.accentGoldSoft,
        borderColor: GROVE_UI.accentGoldBorder,
        color: GROVE_UI.textPrimary,
      },
      onClick: () => this.compassMenu?.toggleMenu(),
    });

    this.tourButton = new xb.UIButton({
      label: 'Audio Tour',
      icon: 'play_arrow',
      style: {flexGrow: 1, height: 40},
      onClick: () => this.toggleGuidedTour(),
    });

    this.teleportDockButton = new xb.UIButton({
      label: 'Teleport',
      icon: 'my_location',
      style: {flexGrow: 1, height: 40},
      onClick: () => {
        const armed = this.navigation?.toggleTeleportArmed() ?? false;
        this.setSubtitle(
          armed
            ? 'Teleport Aim armed | Point at any forest floor spot and click or pinch to glide there.'
            : 'Teleport Aim disarmed.'
        );
      },
    });

    this.audioButton = new xb.UIButton({
      label: 'Audio On',
      icon: 'volume_up',
      style: {flexGrow: 1, height: 40},
      onClick: () => this.toggleAudio(),
    });

    const dockRow = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
      },
      children: [
        this.menuDockButton,
        this.tourButton,
        this.teleportDockButton,
        this.audioButton,
      ],
    });

    this.hudOverlay = new xb.UIOverlay({
      style: {
        width: 580,
        position: 'absolute',
        left: '50%',
        bottom: 16,
        transform: {translateX: '-50%'},
        flexDirection: 'column',
        gap: 8,
        padding: 14,
        backgroundColor: GROVE_UI.surfaceBg,
        borderWidth: 1,
        borderColor: GROVE_UI.hairline,
        borderRadius: 16,
      },
      children: [dockHeaderRow, this.subtitleText, dockRow],
    });
    this.hudOverlay.name = 'Lineage Grove Navigation Dock';
    this.add(this.hudOverlay);

    // Feather-light minimized handle shown only when all menus are closed
    this.reopenOverlay = new xb.UIOverlay({
      appearance: 'none',
      style: {
        width: 124,
        position: 'absolute',
        left: '50%',
        bottom: 14,
        transform: {translateX: '-50%'},
        padding: 0,
        backgroundColor: 'transparent',
      },
      children: [
        new xb.UIButton({
          label: 'Menu',
          icon: 'keyboard_arrow_up',
          ariaLabel: 'Show navigation bar and menus',
          style: {
            width: '100%',
            height: 36,
            fontSize: 13,
            backgroundColor: 'rgba(11, 14, 19, 0.72)',
            borderColor: GROVE_UI.hairline,
            borderWidth: 1,
            borderRadius: 12,
            color: GROVE_UI.textBody,
          },
          onClick: () => this.setHudVisible(true),
        }),
      ],
    });
    this.reopenOverlay.name = 'Show Menu Handle';
    this.reopenOverlay.visible = false;
    this.add(this.reopenOverlay);
  }

  private setHudVisible(visible: boolean) {
    this.hudVisible = visible;
    if (this.hudOverlay) {
      this.hudOverlay.visible = visible;
    }
    if (this.reopenOverlay) {
      this.reopenOverlay.visible = !visible;
    }
  }

  private hideAllMenus() {
    this.compassMenu?.setMenuOpen(false);
    this.setHudVisible(false);
  }

  private syncTeleportDockState(armed: boolean) {
    if (!this.teleportDockButton) return;
    this.teleportDockButton.label = armed ? 'Teleport: On' : 'Teleport';
    this.teleportDockButton.style.backgroundColor = armed
      ? GROVE_UI.accentEmeraldSoft
      : GROVE_UI.subtleFill;
    this.teleportDockButton.style.borderColor = armed
      ? GROVE_UI.accentEmeraldBorder
      : GROVE_UI.hairline;
  }

  /** Smoothly centers the viewer at the central Eye of Providence & Harps of God Sanctuary. */
  focusSanctuary() {
    this.audio.pluckNote(0, 'Y-Harp', 0.14);
    this.navigation?.focusSanctuary();
    this.setSubtitle(
      'Eye of Providence Sanctuary | Autonomous NPEs study the 10-Epoch Circle and acquire Harps of God here.'
    );
  }

  /** Smoothly glides the viewer in front of the Newport Tower Solstice & Venus Keystone Arch. */
  focusSolsticeTransit(triggerSweep = true) {
    this.audio.pluckNote(4, 'Y-Harp', 0.15);
    this.navigation?.glideToTarget(
      NEWPORT_ARCH_WORLD_POS,
      NEWPORT_ARCH_FACING_Y,
      2.75
    );
    if (triggerSweep) {
      this.solsticeTransit?.startShowcaseSweep(true);
    }
    this.setSubtitle(
      'Newport Tower Solstice Alignment (c. 1677) | Watch winter solstice sunlight ignite the Reddish Oval Keystone.'
    );
  }

  /** Smoothly glides the viewer in front of the Eye of Providence Holo-Theater & 3D VR Atlas. */
  focusHoloTheater(sceneId?: HoloSceneId, autoNarrate = false) {
    this.audio.pluckNote(3, 'G-Harp', 0.15);
    this.navigation?.glideToTarget(
      HOLO_THEATER_WORLD_POS,
      HOLO_THEATER_FACING_Y,
      2.55
    );
    for (const booth of this.booths) {
      booth.clearSpeakingState();
    }
    if (sceneId) {
      this.holoTheater?.selectSceneById(sceneId, autoNarrate);
    }
    this.setSubtitle(
      'Eye of Providence Holo-Theater & 3D Transatlantic Atlas | Tap chapters or glowing GPS map pins.'
    );
  }

  /** Smoothly glides the outdoor forest rig so the chosen Epoch Booth sits right in front of the viewer. */
  focusBooth(booth: GenerationalBooth) {
    this.audio.pluckNote(2, 'G-Harp', 0.14);
    this.navigation?.glideToTarget(
      booth.data.worldPosition,
      booth.data.facingY,
      2.32
    );

    this.setSubtitle(
      `Epoch ${booth.data.roman}: ${booth.data.title} (${booth.data.eraSpan}) | ${booth.data.sourceCitation}`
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
    this.navigation?.glideToTarget(
      shrine.data.worldPosition,
      shrine.data.facingY,
      2.2
    );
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
      this.compassMenu?.markEpochRelicUnlocked(
        relic.linkedTargetId,
        relic.effectTheme
      );
    }

    this.npeSystem?.pulseResonance(relic.variant);
    this.compassMenu?.syncQuestProgress(counts);

    this.questStatusBase = counts.allFound
      ? '6/6 Relics | Convergence'
      : `${counts.total}/6 Relics`;
    if (this.questProgressText) {
      this.questProgressText.style.color =
        relic.effectTheme === 'aurora'
          ? GROVE_UI.accentEmerald
          : GROVE_UI.accentGold;
      this.refreshDockTelemetry();
    }

    if (counts.allFound) {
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
    if (this.tourActive) {
      this.stopGuidedTour();
    }
    this.holoTheater?.clearSpeakingState();
    for (const other of this.booths) {
      if (other !== booth) {
        other.clearSpeakingState();
      }
    }
    const geo = getNodeGeo(node);
    this.holoTheater?.highlightExternalCoordinate(geo, node.name);
  }

  private handleNodeHovered(node: AncestorNodeData | null) {
    if (!node) {
      this.holoTheater?.highlightExternalCoordinate(null);
      return;
    }
    const geo = getNodeGeo(node);
    this.holoTheater?.highlightExternalCoordinate(geo, node.name);
  }

  private handleNPEPurchase(evt: HarpPurchaseEvent) {
    this.setSubtitle(
      `${evt.npeDesignation} purchased ${evt.harpName} (${evt.priceCredits} GF) inspired by ${evt.boothInspiration}.`
    );
  }

  private toggleAudio() {
    const muted = this.audio.toggleMute();
    if (muted) {
      this.holoTheater?.clearSpeakingState();
      for (const booth of this.booths) {
        booth.clearSpeakingState();
      }
    }
    if (this.audioButton) {
      this.audioButton.label = muted ? 'Muted' : 'Audio On';
      this.audioButton.icon = muted ? 'volume_off' : 'volume_up';
    }
    this.compassMenu?.syncAudioMuted(muted);
    this.setSubtitle(
      muted
        ? 'Audio and voice narration muted.'
        : 'Forest soundscape, plucked Harps of God, and spoken audio tours active.'
    );
  }

  private toggleSkyMode() {
    this.skyVisible = !this.skyVisible;
    this.forest?.setSkyVisible(this.skyVisible);
    this.compassMenu?.syncSkyMode(this.skyVisible);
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
    this.compassMenu?.syncTourRunning(true);
    this.runTourStep();
  }

  private stopGuidedTour() {
    this.tourActive = false;
    if (this.tourTimer !== null) {
      window.clearTimeout(this.tourTimer);
      this.tourTimer = null;
    }
    this.audio.stopNarration();
    this.holoTheater?.clearSpeakingState();
    for (const booth of this.booths) {
      booth.clearSpeakingState();
    }
    if (this.tourButton) {
      this.tourButton.label = 'Audio Tour';
      this.tourButton.icon = 'play_arrow';
    }
    this.compassMenu?.syncTourRunning(false);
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

  onXRSessionStarted() {
    this.audio.ensureAudio();
  }

  onSelectStart() {
    this.audio.ensureAudio();
  }

  private refreshDockTelemetry() {
    if (!this.questProgressText || !this.navigation) return;
    const t = this.navigation.getTelemetry();
    this.questProgressText.text = `${t.cardinal} ${t.headingDeg}° | ${t.nearestLandmark} | ${this.questStatusBase}`;
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.hudTelemetryAccum += dt;
    if (this.hudTelemetryAccum >= 0.25) {
      this.hudTelemetryAccum = 0;
      this.refreshDockTelemetry();
    }
  }

  dispose() {
    this.stopGuidedTour();
    this.audio.dispose();
    this.textures?.dispose();
    this.textures = null;
  }
}
