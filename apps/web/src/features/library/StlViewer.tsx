import { useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import { useTheme } from '@mui/material/styles'
import { useTranslation } from 'react-i18next'
import {
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Spherical,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { designTokens } from '@promethee/design-tokens'
import type { StlMesh } from './stl'

type ViewCommand =
  | 'rotateLeft'
  | 'rotateRight'
  | 'tiltUp'
  | 'tiltDown'
  | 'zoomIn'
  | 'zoomOut'
  | 'reset'

const commands: ViewCommand[] = [
  'rotateLeft',
  'rotateRight',
  'tiltUp',
  'tiltDown',
  'zoomIn',
  'zoomOut',
  'reset',
]
const step = MathUtils.degToRad(15)
// STL files from FreeCAD and slicers use Z as the vertical axis.
const up = new Vector3(0, 0, 1)
const viewDirection = new Vector3(1, -1.4, 0.9).normalize()

export function StlViewer({
  mesh,
  label,
  descriptionId,
}: {
  mesh: StlMesh
  label: string
  descriptionId: string
}) {
  const { t } = useTranslation('library')
  const theme = useTheme()
  const color = theme.palette.primary.main
  const container = useRef<HTMLDivElement>(null)
  const command = useRef<(name: ViewCommand) => void>(() => undefined)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const host = container.current
    if (!host) return
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      setUnavailable(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    host.append(renderer.domElement)

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3))
    geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3))
    const material = new MeshStandardMaterial({
      color,
      roughness: 0.6,
      metalness: 0,
      // Learner files often contain inverted faces.
      side: DoubleSide,
    })
    const center = new Vector3(...mesh.min)
      .add(new Vector3(...mesh.max))
      .multiplyScalar(0.5)
    const object = new Mesh(geometry, material)
    object.position.copy(center).negate()

    const camera = new PerspectiveCamera(40, 1)
    camera.up.copy(up)
    const light = new DirectionalLight(0xffffff, 2.2)
    light.position.set(1, 1, 2)
    camera.add(light)
    const scene = new Scene()
    scene.add(object, camera, new HemisphereLight(0xffffff, 0x404050, 1.2))

    const radius = Math.max(
      new Vector3(...mesh.max).distanceTo(new Vector3(...mesh.min)) / 2,
      1,
    )
    const distance =
      (radius / Math.sin(MathUtils.degToRad(camera.fov / 2))) * 1.1
    camera.near = distance / 100
    camera.far = distance * 100
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.minDistance = radius * 0.6
    controls.maxDistance = distance * 5

    const render = () => renderer.render(scene, camera)
    const reset = () => {
      controls.target.set(0, 0, 0)
      camera.position.copy(viewDirection).multiplyScalar(distance)
      camera.updateProjectionMatrix()
      controls.update()
    }
    const toYUp = new Quaternion().setFromUnitVectors(up, new Vector3(0, 1, 0))
    const fromYUp = toYUp.clone().invert()
    command.current = (name) => {
      if (name === 'reset') return reset()
      const offset = camera.position
        .clone()
        .sub(controls.target)
        .applyQuaternion(toYUp)
      const spherical = new Spherical().setFromVector3(offset)
      if (name === 'rotateLeft') spherical.theta -= step
      if (name === 'rotateRight') spherical.theta += step
      if (name === 'tiltUp') spherical.phi -= step
      if (name === 'tiltDown') spherical.phi += step
      if (name === 'zoomIn') spherical.radius /= 1.25
      if (name === 'zoomOut') spherical.radius *= 1.25
      spherical.phi = MathUtils.clamp(spherical.phi, 0.01, Math.PI - 0.01)
      spherical.radius = MathUtils.clamp(
        spherical.radius,
        controls.minDistance,
        controls.maxDistance,
      )
      offset.setFromSpherical(spherical).applyQuaternion(fromYUp)
      camera.position.copy(controls.target).add(offset)
      controls.update()
    }

    const resize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      render()
    }
    controls.addEventListener('change', render)
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    reset()
    resize()

    return () => {
      command.current = () => undefined
      observer.disconnect()
      controls.removeEventListener('change', render)
      controls.dispose()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [mesh, color])

  if (unavailable)
    return <Alert severity="info">{t('previewUnavailable')}</Alert>

  return (
    <Stack spacing={2}>
      <Box
        ref={container}
        role="img"
        aria-label={label}
        aria-describedby={descriptionId}
        data-testid="stl-viewer"
        sx={{
          height: { xs: 280, sm: 400 },
          borderRadius: 2,
          border: 1,
          borderColor: 'divider',
          bgcolor: 'background.default',
          overflow: 'hidden',
          cursor: 'grab',
          touchAction: 'none',
          '&:active': { cursor: 'grabbing' },
        }}
      />
      <Box
        role="group"
        aria-label={t('viewControls')}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}
      >
        {commands.map((name) => (
          <Button
            key={name}
            variant="outlined"
            size="small"
            onClick={() => command.current(name)}
            sx={{ minHeight: designTokens.touchSize }}
          >
            {t(name)}
          </Button>
        ))}
      </Box>
    </Stack>
  )
}
