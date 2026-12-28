import { Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { basementY } from '../basement.js'

// 休眠时保留各自的顶点和短链，只上传合并后的网格。踩到后移出原批，避免重影。
export function createBatches(scene, material) {
  const sectors = new Map(),
    dirty = new Set()
  function add(entry) {
    const { mesh } = entry
    mesh.removeFromParent()
    mesh.geometry.dispose()
    mesh.geometry.computeBoundingSphere()
    const { x, y, z } = mesh.geometry.boundingSphere.center
    const key = [Math.floor(x / 4), Math.round(y / basementY), Math.floor(z / 4)].join(',')
    if (!sectors.has(key)) sectors.set(key, new Set())
    const sector = sectors.get(key)
    let batch
    for (const candidate of sector)
      if (candidate.entries.size < 24) {
        batch = candidate
        break
      }
    if (!batch) {
      batch = { sector, entries: new Set(), mesh: null }
      sector.add(batch)
    }
    batch.entries.add(entry)
    entry.batch = batch
    dirty.add(batch)
  }
  function remove(entry) {
    const { batch } = entry
    batch.entries.delete(entry)
    dirty.add(batch)
    entry.batch = null
  }
  function rebuild() {
    for (const batch of dirty) {
      if (batch.mesh) {
        batch.mesh.removeFromParent()
        batch.mesh.geometry.dispose()
      }
      if (!batch.entries.size) {
        batch.sector.delete(batch)
        continue
      }
      const parts = Array.from(batch.entries, (e) => e.mesh.geometry)
      batch.mesh = new Mesh(mergeGeometries(parts), material)
      batch.mesh.castShadow = batch.mesh.receiveShadow = true
      scene.add(batch.mesh)
    }
    dirty.clear()
  }
  return { add, remove, rebuild }
}
