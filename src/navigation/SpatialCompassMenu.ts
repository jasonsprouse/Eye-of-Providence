import * as THREE from 'three';
import * as xb from 'xrblocks';

import {GENERATIONAL_BOOTHS} from '../data/genealogyData.ts';
import type {
  NavigationTelemetry,
  TurnMode,
  WalkSpeedMode,
} from './GroveNavigationController.ts';

export interface SpatialCompassMenuCallbacks {
  onSelectSanctuary: () => void;
  onSelectSolsticeTransit: () => void;
  onSelectEpoch: (epochId: string) => void;
  onSeekHarp: () => void;
  onToggleAudioTour: () => void;
  onCycleWalkSpeed: () => WalkSpeedMode;
  onToggleTurnMode: () => TurnMode;
  onToggleTeleport: () => boolean;
  onDispatchNPE: () => void;
  onToggleSkyMode: () => void;
  onMenuOpenChanged: (open: boolean) => void;
}

const _wristWorldPos = new THREE.Vector3();
const _wristWorldQuat = new THREE.Quaternion();
const _wristPalmNormal = new THREE.Vector3();
const _toCamera = new THREE.Vector3();
const _camWorldPos = new THREE.Vector3();
const _targetWristPos = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _upVec = new THREE.Vector3(0, 1, 0);

/**
 * Collapsible Spatial Compass Menu + Left-Palm Wrist Quick-Toggle built with XR Blocks spatial UI.
 * - Floating Compass Menu (`xb.UICard`): Follows the user gently (`FollowHead` + `FaceCamera`),
 *   smoothly animates open/closed (`VisibilityTransition`), and can be grabbed/repositioned in 3D.
 * - Left-Palm Wrist Toggle (`xb.UICard`): Tracks `user.hands.getWrist(LEFT)` (or left XR controller)
 *   and reveals itself when the user turns their left palm upward toward their face in XR.
 */
export class SpatialCompassMenu extends xb.Script {
  private callbacks: SpatialCompassMenuCallbacks;
  private getTelemetry: () => NavigationTelemetry;

  // Floating Spatial Compass Menu
  private compassCard: xb.UICard | null = null;
  private compassTransition: xb.VisibilityTransition | null = null;
  private headingText: xb.UIText | null = null;
  private landmarkText: xb.UIText | null = null;
  private relicsBadgeText: xb.UIText | null = null;
  private speedButton: xb.UIButton | null = null;
  private turnButton: xb.UIButton | null = null;
  private teleportButton: xb.UIButton | null = null;
  private tourButton: xb.UIButton | null = null;
  private skyButton: xb.UIButton | null = null;
  private epochButtons = new Map<string, xb.UIButton>();
  private menuOpen = false;

  // Left-Palm Wrist Quick-Toggle (XR hands / left controller)
  private wristCard: xb.UICard | null = null;
  private wristTransition: xb.VisibilityTransition | null = null;
  private wristTeleportButton: xb.UIButton | null = null;
  private wristVisible = false;

  private telemetryAccum = 0;

  constructor(
    getTelemetry: () => NavigationTelemetry,
    callbacks: SpatialCompassMenuCallbacks
  ) {
    super();
    this.name = 'Spatial Compass & Wrist Menu';
    this.getTelemetry = getTelemetry;
    this.callbacks = callbacks;
  }

  init() {
    this.buildCompassMenuCard();
    this.buildLeftWristCard();
  }

  private buildCompassMenuCard() {
    this.headingText = new xb.UIText({
      text: 'N · 0° · 0.0m from Sanctuary',
      style: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#6ee7b7',
      },
    });

    this.landmarkText = new xb.UIText({
      text: 'Nearest: Eye of Providence Sanctuary',
      style: {
        fontSize: 13,
        color: '#fde68a',
        opacity: 0.9,
      },
    });

    this.relicsBadgeText = new xb.UIText({
      text: 'Relics 0/6 · Aurora 0/3 · Sunburst 0/3',
      style: {
        fontSize: 13,
        fontWeight: 'bold',
        color: '#a7f3d0',
      },
    });

    const headerRow = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
      },
      children: [
        new xb.UIPanel({
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            flexGrow: 1,
          },
          children: [
            new xb.UIIcon({
              icon: 'explore',
              style: {width: 30, height: 30, color: '#fbbf24'},
            }),
            new xb.UIPanel({
              style: {flexDirection: 'column', gap: 2, flexGrow: 1},
              children: [
                new xb.UIText({
                  text: 'GROVE COMPASS & NAVIGATION',
                  style: {fontSize: 18, fontWeight: 'bold', color: '#ffffff'},
                }),
                this.headingText,
              ],
            }),
          ],
        }),
        new xb.UIButton({
          label: 'Close',
          icon: 'close',
          style: {fontSize: 13, paddingLeft: 10, paddingRight: 10},
          onClick: () => this.setMenuOpen(false),
        }),
      ],
    });

    const telemetryBar = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 10,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
        gap: 10,
      },
      children: [this.landmarkText, this.relicsBadgeText],
    });

    this.tourButton = new xb.UIButton({
      label: 'Audio Tour',
      icon: 'play_arrow',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => this.callbacks.onToggleAudioTour(),
    });

    const landmarksRow = new xb.UIPanel({
      style: {width: '100%', flexDirection: 'row', gap: 8},
      children: [
        new xb.UIButton({
          label: 'Sanctuary',
          icon: 'visibility',
          style: {flexGrow: 1, fontSize: 13},
          onClick: () => {
            this.callbacks.onSelectSanctuary();
            this.setMenuOpen(false);
          },
        }),
        new xb.UIButton({
          label: 'Solstice Transit',
          icon: 'wb_sunny',
          style: {flexGrow: 1, fontSize: 13},
          onClick: () => {
            this.callbacks.onSelectSolsticeTransit();
            this.setMenuOpen(false);
          },
        }),
        new xb.UIButton({
          label: 'Seek Harp',
          icon: 'auto_awesome',
          style: {flexGrow: 1, fontSize: 13},
          onClick: () => {
            this.callbacks.onSeekHarp();
            this.setMenuOpen(false);
          },
        }),
        this.tourButton,
      ],
    });

    // Two balanced 5-Epoch rows covering the full 1050-1993 Grand Forest Circle
    const makeEpochButton = (booth: (typeof GENERATIONAL_BOOTHS)[number]) => {
      const startYear = booth.eraSpan.split('–')[0].trim();
      const btn = new xb.UIButton({
        label: `${booth.roman} · ${startYear}`,
        ariaLabel: `Jump to Epoch ${booth.roman}: ${booth.title}`,
        style: {
          flexGrow: 1,
          fontSize: 13,
          paddingLeft: 8,
          paddingRight: 8,
        },
        onClick: () => {
          this.callbacks.onSelectEpoch(booth.id);
          this.setMenuOpen(false);
        },
      });
      this.epochButtons.set(booth.id, btn);
      return btn;
    };

    const epochRowA = new xb.UIPanel({
      style: {width: '100%', flexDirection: 'row', gap: 6},
      children: GENERATIONAL_BOOTHS.slice(0, 5).map(makeEpochButton),
    });

    const epochRowB = new xb.UIPanel({
      style: {width: '100%', flexDirection: 'row', gap: 6},
      children: GENERATIONAL_BOOTHS.slice(5, 10).map(makeEpochButton),
    });

    this.speedButton = new xb.UIButton({
      label: 'Speed: Explore',
      icon: 'directions_walk',
      style: {flexGrow: 1, fontSize: 12},
      onClick: () => {
        const mode = this.callbacks.onCycleWalkSpeed();
        this.syncSpeedLabel(mode);
      },
    });

    this.turnButton = new xb.UIButton({
      label: 'Turn: Snap 30°',
      icon: 'rotate_right',
      style: {flexGrow: 1, fontSize: 12},
      onClick: () => {
        const mode = this.callbacks.onToggleTurnMode();
        this.syncTurnLabel(mode);
      },
    });

    this.teleportButton = new xb.UIButton({
      label: 'Teleport: Off',
      icon: 'my_location',
      style: {flexGrow: 1, fontSize: 12},
      onClick: () => {
        const armed = this.callbacks.onToggleTeleport();
        this.syncTeleportArmed(armed);
      },
    });

    this.skyButton = new xb.UIButton({
      label: 'VR Forest',
      icon: 'forest',
      style: {flexGrow: 1, fontSize: 12},
      onClick: () => this.callbacks.onToggleSkyMode(),
    });

    const locomotionRow = new xb.UIPanel({
      style: {width: '100%', flexDirection: 'row', gap: 6},
      children: [
        this.speedButton,
        this.turnButton,
        this.teleportButton,
        new xb.UIButton({
          label: 'NPE Buy Harp',
          icon: 'music_note',
          style: {flexGrow: 1, fontSize: 12},
          onClick: () => this.callbacks.onDispatchNPE(),
        }),
        this.skyButton,
      ],
    });

    const controlsLegend = new xb.UIText({
      text: 'Desktop: Arrows / WASD glide · Drag look · M menu · T teleport  |  XR: Sticks walk/turn · Grip/Pinch arc · Left palm menu',
      pointerEvents: 'none',
      style: {
        width: '100%',
        fontSize: 12,
        textAlign: 'center',
        color: '#cbd5e1',
        opacity: 0.78,
      },
    });

    this.compassTransition = new xb.VisibilityTransition({duration: 0.24});
    this.compassCard = new xb.UICard({
      size: {width: 0.96, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 10,
        padding: 18,
        backgroundColor: 'rgba(10, 17, 24, 0.92)',
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: 'rgba(251, 191, 36, 0.38)',
      },
      children: [
        headerRow,
        telemetryBar,
        landmarksRow,
        new xb.UIText({
          text: '10-EPOCH GRAND FOREST CIRCLE (1050 – 1993)',
          pointerEvents: 'none',
          style: {
            fontSize: 12,
            fontWeight: 'bold',
            color: '#94a3b8',
            textAlign: 'center',
          },
        }),
        epochRowA,
        epochRowB,
        new xb.UIText({
          text: 'LOCOMOTION & WORLD CONTROLS',
          pointerEvents: 'none',
          style: {
            fontSize: 12,
            fontWeight: 'bold',
            color: '#94a3b8',
            textAlign: 'center',
          },
        }),
        locomotionRow,
        controlsLegend,
      ],
    });
    this.compassCard.name = 'Spatial Compass Menu';
    this.compassCard.position.set(0, 1.45, -1.25);
    this.compassCard.visible = false;

    this.compassCard.add(
      new xb.FollowHead({
        offset: new THREE.Vector3(0, -0.05, -1.25),
        smoothing: 0.08,
      }),
      new xb.FaceCamera({mode: 'cylindrical', smoothing: 0.12}),
      this.compassTransition
    );
    this.add(this.compassCard);
  }

  /**
   * Compact Left-Palm / Wrist Quick-Toggle card for hands-free XR navigation.
   * Surfaces automatically when the user raises & tilts their left palm upward in XR.
   */
  private buildLeftWristCard() {
    this.wristTeleportButton = new xb.UIButton({
      label: 'Teleport',
      icon: 'my_location',
      style: {fontSize: 13, width: '100%'},
      onClick: () => {
        const armed = this.callbacks.onToggleTeleport();
        this.syncTeleportArmed(armed);
      },
    });

    this.wristTransition = new xb.VisibilityTransition({duration: 0.18});
    this.wristCard = new xb.UICard({
      size: {width: 0.25, height: 'auto'},
      style: {
        flexDirection: 'column',
        gap: 6,
        padding: 10,
        backgroundColor: 'rgba(10, 18, 24, 0.92)',
        borderRadius: 16,
        borderWidth: 1.5,
        borderColor: 'rgba(52, 211, 153, 0.55)',
      },
      children: [
        new xb.UIText({
          text: 'WRIST COMPASS',
          pointerEvents: 'none',
          style: {
            fontSize: 11,
            fontWeight: 'bold',
            color: '#6ee7b7',
            textAlign: 'center',
          },
        }),
        new xb.UIButton({
          label: 'Menu',
          icon: 'explore',
          style: {fontSize: 13, width: '100%'},
          onClick: () => this.toggleMenu(),
        }),
        this.wristTeleportButton,
        new xb.UIButton({
          label: 'Sanctuary',
          icon: 'visibility',
          style: {fontSize: 13, width: '100%'},
          onClick: () => this.callbacks.onSelectSanctuary(),
        }),
      ],
    });
    this.wristCard.name = 'Left-Palm Wrist Navigation Card';
    this.wristCard.visible = false;
    this.wristCard.add(this.wristTransition);
    this.add(this.wristCard);
  }

  // ---------- Public Sync Methods ----------

  setMenuOpen(open: boolean) {
    if (this.menuOpen === open) return;
    this.menuOpen = open;
    if (open) {
      this.refreshTelemetry();
      this.compassTransition?.show();
    } else {
      this.compassTransition?.hide();
    }
    this.callbacks.onMenuOpenChanged(open);
  }

  toggleMenu(): boolean {
    this.setMenuOpen(!this.menuOpen);
    return this.menuOpen;
  }

  isMenuOpen(): boolean {
    return this.menuOpen;
  }

  syncSpeedLabel(mode: WalkSpeedMode) {
    if (!this.speedButton) return;
    const labels: Record<WalkSpeedMode, string> = {
      stroll: 'Speed: Stroll',
      explore: 'Speed: Explore',
      swift: 'Speed: Swift',
    };
    this.speedButton.label = labels[mode];
  }

  syncTurnLabel(mode: TurnMode) {
    if (!this.turnButton) return;
    this.turnButton.label =
      mode === 'snap' ? 'Turn: Snap 30°' : 'Turn: Smooth';
  }

  syncTeleportArmed(armed: boolean) {
    if (this.teleportButton) {
      this.teleportButton.label = armed ? 'Teleport: ON' : 'Teleport: Off';
      this.teleportButton.style.backgroundColor = armed
        ? 'rgba(16, 185, 129, 0.38)'
        : 'rgba(255, 255, 255, 0.08)';
    }
    if (this.wristTeleportButton) {
      this.wristTeleportButton.label = armed ? 'Teleport: ON' : 'Teleport';
      this.wristTeleportButton.style.backgroundColor = armed
        ? 'rgba(16, 185, 129, 0.4)'
        : 'rgba(255, 255, 255, 0.08)';
    }
  }

  syncTourRunning(running: boolean) {
    if (!this.tourButton) return;
    this.tourButton.label = running ? 'Stop Tour' : 'Audio Tour';
    this.tourButton.icon = running ? 'stop' : 'play_arrow';
  }

  syncSkyMode(vrForest: boolean) {
    if (!this.skyButton) return;
    this.skyButton.label = vrForest ? 'VR Forest' : 'AR Pass';
    this.skyButton.icon = vrForest ? 'forest' : 'view_in_ar';
  }

  syncQuestProgress(counts: {
    green: number;
    yellow: number;
    total: number;
    allFound: boolean;
  }) {
    if (this.relicsBadgeText) {
      this.relicsBadgeText.text = counts.allFound
        ? 'All 6 Relics Awakened · Convergence!'
        : `Relics ${counts.total}/6 · Aurora ${counts.green}/3 · Sunburst ${counts.yellow}/3`;
    }
  }

  markEpochRelicUnlocked(epochId: string, theme: 'aurora' | 'sunburst') {
    const btn = this.epochButtons.get(epochId);
    if (!btn) return;
    btn.style.borderColor =
      theme === 'aurora'
        ? 'rgba(52, 211, 153, 0.75)'
        : 'rgba(251, 191, 36, 0.8)';
    btn.style.borderWidth = 1.5;
  }

  private refreshTelemetry() {
    const t = this.getTelemetry();
    if (this.headingText) {
      this.headingText.text = `${t.cardinal} · ${t.headingDeg}° · ${t.distanceToSanctuary.toFixed(1)}m from Sanctuary`;
    }
    if (this.landmarkText) {
      this.landmarkText.text = `Nearest: ${t.nearestLandmark}`;
    }
  }

  /** Tracks left XR wrist joint or left controller with palm-upward hysteresis. */
  private updateLeftWristCard(dt: number) {
    if (!this.wristCard || !this.wristTransition) return;

    const renderer = xb.core.renderer;
    const xrPresenting =
      renderer instanceof THREE.WebGLRenderer && Boolean(renderer.xr?.isPresenting);
    const cam = xb.core.camera;
    if (!xrPresenting || !cam) {
      if (this.wristVisible) {
        this.wristVisible = false;
        this.wristTransition.hide();
      }
      return;
    }

    const hands = xb.core.user?.hands;
    const leftWrist = hands?.getWrist(xb.Handedness.LEFT);
    const hasLeftHand = Boolean(
      leftWrist && hands?.isValid(xb.Handedness.LEFT)
    );
    const leftCtrl = xb.core.input?.controllers?.find(
      (c) => c.inputSource?.handedness === 'left'
    );

    const anchor: THREE.Object3D | undefined = hasLeftHand
      ? leftWrist
      : leftCtrl;

    if (!anchor) {
      if (this.wristVisible) {
        this.wristVisible = false;
        this.wristTransition.hide();
      }
      return;
    }

    anchor.getWorldPosition(_wristWorldPos);
    anchor.getWorldQuaternion(_wristWorldQuat);
    cam.getWorldPosition(_camWorldPos);

    // Palm-upward / raised-wrist visibility test with hysteresis
    _toCamera.subVectors(_camWorldPos, _wristWorldPos);
    const distToHead = _toCamera.length();
    _toCamera.normalize();

    // Wrist local +Y (or -Y depending on hand joint orientation) facing viewer / upward
    _wristPalmNormal.set(0, 1, 0).applyQuaternion(_wristWorldQuat).normalize();
    const facingScore = Math.max(
      _wristPalmNormal.dot(_toCamera),
      _wristPalmNormal.y * 0.85
    );

    const shouldShow = this.wristVisible
      ? distToHead < 0.95 && facingScore > 0.25
      : distToHead < 0.82 && facingScore > 0.45;

    if (shouldShow !== this.wristVisible) {
      this.wristVisible = shouldShow;
      if (shouldShow) {
        this.wristTransition.show();
      } else {
        this.wristTransition.hide();
      }
    }

    if (shouldShow) {
      _targetWristPos.copy(_wristWorldPos);
      _targetWristPos.y += 0.085;
      _targetWristPos.addScaledVector(_toCamera, 0.05);
      const alpha = 1 - Math.exp(-14 * dt);
      this.wristCard.position.lerp(_targetWristPos, alpha);

      _lookMat.lookAt(_camWorldPos, this.wristCard.position, _upVec);
      _targetQuat.setFromRotationMatrix(_lookMat);
      this.wristCard.quaternion.slerp(_targetQuat, alpha);
    }
  }

  update() {
    const dt = Math.min(xb.getDeltaTime(), 0.05);
    this.telemetryAccum += dt;
    if (this.menuOpen && this.telemetryAccum >= 0.15) {
      this.telemetryAccum = 0;
      this.refreshTelemetry();
    }
    this.updateLeftWristCard(dt);
  }
}
