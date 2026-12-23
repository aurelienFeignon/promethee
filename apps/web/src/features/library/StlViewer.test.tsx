// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PerspectiveCamera, Vector3 } from 'three'
import { StlViewer } from './StlViewer'
import { parseBinaryStl } from './stl'
import { renderWithProviders, sampleStl } from '../../test/render'
import { FakeRenderer, FakeResizeObserver } from '../../test/fake-webgl'

vi.mock('three', async (original) => {
  const { FakeRenderer } = await import('../../test/fake-webgl')
  return {
    ...(await original<typeof import('three')>()),
    WebGLRenderer: FakeRenderer,
  }
})

beforeEach(() => {
  FakeRenderer.reset()
  FakeResizeObserver.instances = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mesh = parseBinaryStl(sampleStl())!
// Half of the 40 × 25 × 5 mm diagonal, and the framing distance derived
// from the 40° field of view.
const radius = Math.hypot(40, 25, 5) / 2
const distance = (radius / Math.sin((20 * Math.PI) / 180)) * 1.1

async function renderViewer() {
  const view = await renderWithProviders(
    <>
      <p id="dimensions">40 × 25 × 5 mm</p>
      <StlViewer
        mesh={mesh}
        label="Vue 3D de roue.stl"
        descriptionId="dimensions"
      />
    </>,
  )
  const renderer = FakeRenderer.instances[0]
  const camera = () =>
    renderer.render.mock.calls.at(-1)?.[1] as PerspectiveCamera
  const press = (name: string) =>
    userEvent.click(screen.getByRole('button', { name }))
  return { ...view, renderer, camera, press }
}

function round(value: number) {
  return Math.round(value * 1000) / 1000
}

it('frames the model in an accessible view and sizes it to its box', async () => {
  const { renderer, camera } = await renderViewer()

  const viewport = screen.getByRole('img', { name: 'Vue 3D de roue.stl' })
  expect(viewport.getAttribute('aria-describedby')).toBe('dimensions')
  expect(viewport.contains(renderer.domElement)).toBe(true)
  expect(renderer.options).toEqual({ antialias: true, alpha: true })
  expect(renderer.setPixelRatio).toHaveBeenCalledWith(1)
  // The hidden jsdom box has no size yet, so nothing is resized.
  expect(renderer.setSize).not.toHaveBeenCalled()
  expect(round(camera().position.length())).toBe(round(distance))
  // Z is the vertical axis of STL files.
  expect(camera().up.toArray()).toEqual([0, 0, 1])

  Object.defineProperties(viewport, {
    clientWidth: { configurable: true, value: 800 },
    clientHeight: { configurable: true, value: 400 },
  })
  renderer.render.mockClear()
  act(() => FakeResizeObserver.instances[0].notify())

  expect(FakeResizeObserver.instances[0].observe).toHaveBeenCalledWith(viewport)
  expect(renderer.setSize).toHaveBeenCalledWith(800, 400, false)
  expect(camera().aspect).toBe(2)
  expect(renderer.render).toHaveBeenCalledTimes(1)
})

it('rotates, tilts, zooms and recenters the camera from the buttons', async () => {
  const { renderer, camera, press } = await renderViewer()
  expect(
    screen.getByRole('group', { name: 'Commandes de la vue 3D' }),
  ).toBeTruthy()
  const initial = camera().position.clone()
  const renders = () => renderer.render.mock.calls.length

  let before = renders()
  await press('Tourner à gauche')
  expect(renders()).toBeGreaterThan(before)
  const left = camera().position.clone()
  expect(left.equals(initial)).toBe(false)
  // Turning keeps the height and the distance.
  expect(round(left.z)).toBe(round(initial.z))
  expect(round(left.length())).toBe(round(distance))

  await press('Tourner à droite')
  await press('Tourner à droite')
  const right = camera().position.clone()
  expect(round(right.z)).toBe(round(initial.z))
  // Each step turns 15° around the vertical axis, in opposite directions.
  const turn = (to: Vector3) =>
    round(
      ((Math.atan2(to.y, to.x) - Math.atan2(initial.y, initial.x)) * 180) /
        Math.PI,
    )
  expect(Math.abs(turn(left))).toBe(15)
  expect(turn(right)).toBe(-turn(left))

  await press('Recentrer')
  expect(camera().position.distanceTo(initial)).toBeLessThan(1e-9)

  await press('Voir de plus haut')
  expect(camera().position.z).toBeGreaterThan(initial.z)
  await press('Recentrer')
  await press('Voir de plus bas')
  expect(camera().position.z).toBeLessThan(initial.z)
  expect(round(camera().position.length())).toBe(round(distance))

  await press('Recentrer')
  await press('Rapprocher')
  expect(round(camera().position.length())).toBe(round(distance / 1.25))
  await press('Éloigner')
  await press('Éloigner')
  expect(round(camera().position.length())).toBe(round(distance * 1.25))

  before = renders()
  await press('Recentrer')
  expect(renders()).toBeGreaterThan(before)
  expect(round(camera().position.length())).toBe(round(distance))
})

it('keeps the camera within its distance and tilt limits', async () => {
  const { camera, press } = await renderViewer()

  for (let index = 0; index < 12; index += 1) await press('Rapprocher')
  expect(round(camera().position.length())).toBe(round(radius * 0.6))

  for (let index = 0; index < 20; index += 1) await press('Éloigner')
  expect(round(camera().position.length())).toBe(round(distance * 5))

  await press('Recentrer')
  for (let index = 0; index < 14; index += 1) await press('Voir de plus haut')
  const top = camera().position
  // The camera stops just short of looking straight down.
  expect(top.z).toBeGreaterThan(0.99 * distance)
  expect(Math.hypot(top.x, top.y)).toBeGreaterThan(0)
})

it('orbits on pointer drag and zooms with the wheel', async () => {
  const { renderer, camera } = await renderViewer()
  const canvas = renderer.domElement
  Object.defineProperty(canvas, 'clientHeight', { value: 400 })
  canvas.setPointerCapture = vi.fn()
  canvas.releasePointerCapture = vi.fn()
  const initial = camera().position.clone()

  const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 }
  fireEvent.pointerDown(canvas, { ...pointer, clientX: 100, clientY: 100 })
  fireEvent.pointerMove(document, { ...pointer, clientX: 160, clientY: 100 })
  fireEvent.pointerUp(document, { ...pointer, clientX: 160, clientY: 100 })

  const dragged = camera().position.clone()
  expect(canvas.setPointerCapture).toHaveBeenCalledWith(1)
  expect(dragged.equals(initial)).toBe(false)
  expect(round(dragged.length())).toBe(round(distance))

  fireEvent.wheel(canvas, { deltaY: 100 })
  expect(camera().position.length()).toBeGreaterThan(distance)
})

it('releases the renderer and its resources when closed', async () => {
  const { renderer, unmount } = await renderViewer()
  const canvas = renderer.domElement

  unmount()

  expect(renderer.dispose).toHaveBeenCalledTimes(1)
  expect(canvas.isConnected).toBe(false)
  expect(FakeResizeObserver.instances[0].disconnect).toHaveBeenCalled()
})

it('explains that 3D is unavailable when WebGL cannot start', async () => {
  FakeRenderer.unavailable = true
  await renderViewer()

  expect(
    screen.getByText(
      'L’aperçu 3D n’est pas disponible sur cet appareil. Les dimensions ci-dessus et le téléchargement restent accessibles.',
    ),
  ).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()
  expect(screen.queryByRole('group')).toBeNull()
})
