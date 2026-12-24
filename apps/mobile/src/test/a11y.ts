import { StyleSheet } from 'react-native'
import { screen } from '@testing-library/react-native'
import { touchSize } from '../theme'

interface HostNode {
  type: string
  props: Record<string, unknown>
  children: (HostNode | string)[]
}

/** Visible text of a node, to name it in a report. */
const textOf = (node: HostNode | string): string =>
  typeof node === 'string' ? node : node.children.map(textOf).join('')

/**
 * Controls of the rendered screen that a screen reader or a finger would
 * miss: each pressable needs a role, a label and a target of 48 dp, each
 * text field a label. Parts hidden from screen readers are skipped.
 * Returns the problems, after the number of pressables audited.
 */
export function inaccessibleControls(): [number, ...string[]] {
  let pressables = 0
  const problems: string[] = []
  const visit = (node: HostNode | string) => {
    if (typeof node === 'string') return
    const { props } = node
    if (
      props.accessibilityElementsHidden ||
      props.importantForAccessibility === 'no-hide-descendants'
    )
      return
    const name = String(props.accessibilityLabel ?? textOf(node))
    if (props.onClick || props.onResponderRelease) {
      pressables += 1
      if (!props.accessibilityRole) problems.push(`no role: ${name}`)
      if (!props.accessibilityLabel) problems.push(`no label: ${name}`)
      const style = StyleSheet.flatten(props.style as never) ?? {}
      const height = Number(style.minHeight ?? style.height ?? 0)
      if (height < touchSize) problems.push(`target ${height} dp: ${name}`)
    }
    if (node.type === 'TextInput' && !props.accessibilityLabel)
      problems.push(`unlabelled field: ${String(props.placeholder)}`)
    node.children.forEach(visit)
  }
  visit(screen.root as unknown as HostNode)
  return [pressables, ...problems]
}
