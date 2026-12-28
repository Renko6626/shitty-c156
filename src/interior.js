import { Parts } from './parts.js'
import { fixtures } from './rooms/fixtures.js'
import { cafe } from './rooms/cafe.js'
import { kitchen } from './rooms/kitchen.js'
import { workshop } from './rooms/workshop.js'
import { restroom } from './rooms/restroom.js'
import { lounge, stairs } from './rooms/lounge.js'
import { entry, shower, utilities } from './rooms/service.js'
import { garage } from './rooms/garage.js'

export function furnish(scene, obstacles) {
  const rooms = [cafe, kitchen, workshop, restroom, lounge, stairs, entry, shower, utilities, garage]
  for (const furnishRoom of rooms) {
    const group = new Parts()
    furnishRoom(fixtures(group, obstacles))
    scene.add(group.build())
  }
}
