import * as THREE from 'three';
import * as xb from 'xrblocks';

import {GENERATIONAL_BOOTHS} from '../data/genealogyData.ts';
import type {
  NavigationTelemetry,
  TurnMode,
  WalkSpeedMode,
} from './GroveNavigationController.ts';

export type CompassMenuTab = 'places' | 'movement' | 'world';

export interface SpatialCompassMenuCallbacks {
  onSelectSanctuary: () => void;
  onSelectSolsticeTransit: () => void;
  onSelectEpoch: (epochId: string) => void;
  onSeekHarp: () => void;
  onToggleAudioTour: () => void;
  onToggleAudioMute: () => void;
  onCycleWalkSpeed: () => WalkSpeedMode;
  onToggleTurnMode: () => TurnMode;
  onToggleTeleport: () => boolean;
  onDispatchNPE: () => void;
  onToggleSkyMode: () => void;
  onHideAllMenus: () => void;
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

const ACTIVE_TAB_BG = 'rgba(16, 185, 129, 0.34)';
const INACTIVE_TAB_BG = 'rgba(255, 255, 255, 0.06)';
const ACTIVE_TAB_BORDER = 'rgba(110, 231, 183, 0.72)';
const INACTIVE_TAB_BORDER = 'rgba(255, 255, 255, 0.12)';

/**
 * Intuitive 3-Tab Spatial Grove Menu + Left-Palm XR Wrist Quick-Toggle.
 * - Floating Grove Menu (`xb.UICard`): Organized cleanly into Places, Movement,
 *   and World & Audio tabs with explicit non-destructive Close & Hide All buttons
 *   (never exits the application).
 * - Left-Palm Wrist Card (`xb.UICard`): Tracks `user.hands.getWrist(LEFT)` (or left
 *   controller fallback) in WebXR with palm-upward hysteresis.
 */
export class SpatialCompassMenu extends xb.Script {
  private callbacks: SpatialCompassMenuCallbacks;
  private getTelemetry: () => NavigationTelemetry;

  // Floating Spatial Menu root & tabs
  private compassCard: xb.UICard | null = null;
  private compassTransition: xb.VisibilityTransition | null = null;
  private headingText: xb.UIText | null = null;
  private relicsBadgeText: xb.UIText | null = null;

  private activeTab: CompassMenuTab = 'places';
  private tabButtons = new Map<CompassMenuTab, xb.UIButton>();
  private tabPanels = new Map<CompassMenuTab, xb.UIPanel>();
  private tabHost: xb.UIPanel | null = null;

  // Synchronized stateful buttons
  private speedButton: xb.UIButton | null = null;
  private turnButton: xb.UIButton | null = null;
  private teleportButton: xb.UIButton | null = null;
  private tourButton: xb.UIButton | null = null;
  private audioButton: xb.UIButton | null = null;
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
      text: 'N 0° · Eye of Providence Sanctuary',
      pointerEvents: 'none',
      style: {
        fontSize: 14,
        color: '#6ee7b7',
      },
    });

    const headerRow = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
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
              pointerEvents: 'none',
              style: {width: 28, height: 28, color: '#fbbf24'},
            }),
            new xb.UIPanel({
              style: {flexDirection: 'column', gap: 2, flexGrow: 1},
              children: [
                new xb.UIText({
                  text: 'GROVE MENU',
                  pointerEvents: 'none',
                  style: {fontSize: 18, fontWeight: 'bold', color: '#ffffff'},
                }),
                this.headingText,
              ],
            }),
          ],
        }),
        new xb.UIPanel({
          style: {flexDirection: 'row', alignItems: 'center', gap: 6},
          children: [
            new xb.UIButton({
              label: 'Hide All',
              icon: 'visibility_off',
              ariaLabel: 'Hide all menus without closing the app',
              style: {
                fontSize: 12,
                paddingLeft: 10,
                paddingRight: 10,
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
              },
              onClick: () => this.callbacks.onHideAllMenus(),
            }),
            new xb.UIButton({
              label: 'Close',
              icon: 'close',
              ariaLabel: 'Close menu',
              style: {
                fontSize: 12,
                paddingLeft: 10,
                paddingRight: 10,
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
              },
              onClick: () => this.setMenuOpen(false),
            }),
          ],
        }),
      ],
    });

    // Intuitive 3-tab selector bar
    const tabDefs: Array<{id: CompassMenuTab; label: string; icon: string}> = [
      {id: 'places', label: 'Places', icon: 'map'},
      {id: 'movement', label: 'Movement', icon: 'directions_walk'},
      {id: 'world', label: 'World & Audio', icon: 'tune'},
    ];

    const tabBar = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'row',
        gap: 8,
        padding: 4,
        borderRadius: 14,
        backgroundColor: 'rgba(255, 255, 255, 0.04)',
      },
      children: tabDefs.map((tab) => {
        const btn = new xb.UIButton({
          label: tab.label,
          icon: tab.icon,
          style: {
            flexGrow: 1,
            fontSize: 13,
            borderWidth: 1.5,
            backgroundColor:
              tab.id === this.activeTab ? ACTIVE_TAB_BG : INACTIVE_TAB_BG,
            borderColor:
              tab.id === this.activeTab
                ? ACTIVE_TAB_BORDER
                : INACTIVE_TAB_BORDER,
          },
          onClick: () => this.selectTab(tab.id),
        });
        this.tabButtons.set(tab.id, btn);
        return btn;
      }),
    });

    // Build each clean, focused tab panel
    const placesPanel = this.buildPlacesTab();
    const movementPanel = this.buildMovementTab();
    const worldPanel = this.buildWorldTab();

    this.tabPanels.set('places', placesPanel);
    this.tabPanels.set('movement', movementPanel);
    this.tabPanels.set('world', worldPanel);

    this.tabHost = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
      },
      children: [placesPanel],
    });

    this.compassTransition = new xb.VisibilityTransition({duration: 0.22});
    this.compassCard = new xb.UICard({
      size: {width: 0.86, height: 'auto'},
      manipulation: true,
      edge: true,
      style: {
        flexDirection: 'column',
        gap: 12,
        padding: 18,
        backgroundColor: 'rgba(10, 17, 24, 0.93)',
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: 'rgba(251, 191, 36, 0.36)',
      },
      children: [headerRow, tabBar, this.tabHost],
    });
    this.compassCard.name = 'Spatial Compass Menu';
    this.compassCard.position.set(0, 1.45, -1.25);
    this.compassCard.visible = false;

    this.compassCard.add(
      new xb.FollowHead({
        offset: new THREE.Vector3(0, -0.04, -1.25),
        smoothing: 0.08,
      }),
      new xb.FaceCamera({mode: 'cylindrical', smoothing: 0.12}),
      this.compassTransition
    );
    this.add(this.compassCard);
  }

  private buildPlacesTab(): xb.UIPanel {
    const highlightsRow = new xb.UIPanel({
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
      ],
    });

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

    return new xb.UIPanel({
      style: {width: '100%', flexDirection: 'column', gap: 10},
      children: [
        new xb.UIText({
          text: 'LANDMARKS & QUEST',
          pointerEvents: 'none',
          style: {fontSize: 11, fontWeight: 'bold', color: '#94a3b8'},
        }),
        highlightsRow,
        new xb.UIText({
          text: '10-EPOCH GRAND FOREST CIRCLE (1050 – 1993) · KEYS 1–9, 0',
          pointerEvents: 'none',
          style: {fontSize: 11, fontWeight: 'bold', color: '#94a3b8'},
        }),
        epochRowA,
        epochRowB,
      ],
    });
  }

  private buildMovementTab(): xb.UIPanel {
    this.speedButton = new xb.UIButton({
      label: 'Speed: Explore',
      icon: 'directions_walk',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => {
        const mode = this.callbacks.onCycleWalkSpeed();
        this.syncSpeedLabel(mode);
      },
    });

    this.turnButton = new xb.UIButton({
      label: 'Turn: Snap 30°',
      icon: 'rotate_right',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => {
        const mode = this.callbacks.onToggleTurnMode();
        this.syncTurnLabel(mode);
      },
    });

    this.teleportButton = new xb.UIButton({
      label: 'Teleport: Off',
      icon: 'my_location',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => {
        const armed = this.callbacks.onToggleTeleport();
        this.syncTeleportArmed(armed);
        if (armed) this.setMenuOpen(false);
      },
    });

    const guideCard = new xb.UIPanel({
      style: {
        width: '100%',
        flexDirection: 'column',
        gap: 6,
        padding: 12,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
      },
      children: [
        new xb.UIText({
          text: 'Desktop: Arrows / WASD glide (Shift sprint) · Drag to look · T teleport · M menu · H hide bar · Esc close all',
          pointerEvents: 'none',
          style: {fontSize: 12, lineHeight: 1.35, color: '#e2e8f0'},
        }),
        new xb.UIText({
          text: 'XR Headset: Left stick walk · Right stick turn · Grip or open-ground pinch casts teleport arc · Left palm raises wrist menu',
          pointerEvents: 'none',
          style: {fontSize: 12, lineHeight: 1.35, color: '#a7f3d0'},
        }),
      ],
    });

    return new xb.UIPanel({
      style: {width: '100%', flexDirection: 'column', gap: 10},
      children: [
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.speedButton, this.turnButton, this.teleportButton],
        }),
        guideCard,
      ],
    });
  }

  private buildWorldTab(): xb.UIPanel {
    this.tourButton = new xb.UIButton({
      label: 'Audio Tour',
      icon: 'play_arrow',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => this.callbacks.onToggleAudioTour(),
    });

    this.audioButton = new xb.UIButton({
      label: 'Audio On',
      icon: 'volume_up',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => this.callbacks.onToggleAudioMute(),
    });

    this.skyButton = new xb.UIButton({
      label: 'VR Forest',
      icon: 'forest',
      style: {flexGrow: 1, fontSize: 13},
      onClick: () => this.callbacks.onToggleSkyMode(),
    });

    this.relicsBadgeText = new xb.UIText({
      text: 'Forest Relics 0/6 · Emerald Aurora 0/3 · Golden Sunburst 0/3',
      pointerEvents: 'none',
      style: {
        width: '100%',
        fontSize: 13,
        fontWeight: 'bold',
        textAlign: 'center',
        color: '#fde68a',
      },
    });

    return new xb.UIPanel({
      style: {width: '100%', flexDirection: 'column', gap: 10},
      children: [
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [this.tourButton, this.audioButton],
        }),
        new xb.UIPanel({
          style: {width: '100%', flexDirection: 'row', gap: 8},
          children: [
            new xb.UIButton({
              label: 'Summon NPE Buyer',
              icon: 'music_note',
              style: {flexGrow: 1, fontSize: 13},
              onClick: () => {
                this.callbacks.onDispatchNPE();
                this.setMenuOpen(false);
              },
            }),
            this.skyButton,
          ],
        }),
        new xb.UIPanel({
          style: {
            width: '100%',
            padding: 10,
            borderRadius: 12,
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
          },
          children: [this.relicsBadgeText],
        }),
      ],
    });
  }

  private selectTab(nextTab: CompassMenuTab) {
    if (this.activeTab === nextTab || !this.tabHost) return;
    const prevPanel = this.tabPanels.get(this.activeTab);
    const nextPanel = this.tabPanels.get(nextTab);
    if (!nextPanel) return;

    if (prevPanel) this.tabHost.remove(prevPanel);
    this.tabHost.add(nextPanel);
    this.activeTab = nextTab;

    for (const [id, btn] of this.tabButtons.entries()) {
      const active = id === nextTab;
      btn.style.backgroundColor = active ? ACTIVE_TAB_BG : INACTIVE_TAB_BG;
      btn.style.borderColor = active ? ACTIVE_TAB_BORDER : INACTIVE_TAB_BORDER;
    }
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
          text: 'WRIST MENU',
          pointerEvents: 'none',
          style: {
            fontSize: 11,
            fontWeight: 'bold',
            color: '#6ee7b7',
            textAlign: 'center',
          },
        }),
        new xb.UIButton({
          label: 'Grove Menu',
          icon: 'explore',
          style: {fontSize: 13, width: '100%'},
          onClick: () => this.toggleMenu(),
        }),
        this.wristTeleportButton,
        new xb.UIButton({
          label: 'Hide All UI',
          icon: 'visibility_off',
          style: {fontSize: 13, width: '100%'},
          onClick: () => this.callbacks.onHideAllMenus(),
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

  syncAudioMuted(muted: boolean) {
    if (!this.audioButton) return;
    this.audioButton.label = muted ? 'Muted' : 'Audio On';
    this.audioButton.icon = muted ? 'volume_off' : 'volume_up';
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
        ? 'All 6 Harps of God Awakened · Sanctuary Convergence!'
        : `Forest Relics ${counts.total}/6 · Emerald Aurora ${counts.green}/3 · Golden Sunburst ${counts.yellow}/3`;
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
      this.headingText.text = `${t.cardinal} ${t.headingDeg}° · ${t.nearestLandmark} (${t.distanceToSanctuary.toFixed(1)}m)`;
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
