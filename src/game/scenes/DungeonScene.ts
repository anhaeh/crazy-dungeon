import * as Phaser from 'phaser'
import type { Bus } from '../../bridge/bus'
import type { Controller } from '../../bridge/controller'
import { EntityLayer } from '../render/entity-layer'
import { MapLayer } from '../render/map-layer'
import { computeZoom, TILE } from '../zoom'

export interface DungeonSceneData { controller: Controller; bus: Bus }

/** Renders the current dungeon from the controller's state; reacts to bus events only. */
export class DungeonScene extends Phaser.Scene {
  private controller!: Controller
  private bus!: Bus
  private map!: MapLayer
  private entities!: EntityLayer

  constructor() { super('dungeon') }

  init(data: DungeonSceneData) {
    this.controller = data.controller
    this.bus = data.bus
  }

  create() {
    this.map = new MapLayer(this)
    this.entities = new EntityLayer(this)
    this.rebuild()

    const refresh = () => this.refresh()
    const offs = [
      this.bus.on('dungeonEntered', () => this.rebuild()),
      ...(['stateChanged', 'fogChanged', 'npcRemoved', 'monsterDied', 'itemPicked', 'itemDropped'] as const)
        .map((t) => this.bus.on(t, refresh)),
    ]

    const onResize = (size: Phaser.Structs.Size) => this.cameras.main.setZoom(computeZoom(size.width))
    onResize(this.scale.gameSize)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
      for (const off of offs) off()
    })
  }

  private rebuild() {
    const s = this.controller.getState()
    this.map.build(s.dungeon)
    this.entities.build(s)
    this.map.updateFog(s)
    // Hero stands on the bottom edge of its tile; offset so the camera centres on the tile.
    this.cameras.main.startFollow(this.entities.hero, true, 1, 1, 0, TILE / 2)
  }

  private refresh() {
    const s = this.controller.getState()
    this.map.updateFog(s)
    this.entities.sync(s)
  }
}
