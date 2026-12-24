import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Body, MetaLabel, Panel, SectionTitle } from '../components/ui'
import { monoFont, radius, space, touchSize, usePalette } from '../theme'

/**
 * Dimensioned drawing of the first FreeCAD sketch, drawn with views as the
 * app has no SVG renderer: flame outline, cyan dimensions and amber origin.
 * The drawing is hidden from screen readers; its caption describes it.
 */
export function SketchDiagram() {
  const { t } = useTranslation('curriculum')
  const palette = usePalette()
  const dimension = {
    color: palette.info,
    fontFamily: monoFont,
    fontWeight: '600',
    fontSize: 14,
  } as const
  return (
    <Panel>
      <SectionTitle
        tone="info"
        aside={<MetaLabel>{t('diagramUnit')}</MetaLabel>}
      >
        {t('diagram')}
      </SectionTitle>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{
          alignItems: 'center',
          paddingVertical: space(4),
          borderRadius: radius.inset,
          backgroundColor: palette.canvas,
        }}
      >
        <Text style={dimension}>{t('millimetres', { value: 40 })}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View
            style={{
              width: 160,
              height: 100,
              borderWidth: 2.5,
              borderRadius: 2,
              borderColor: palette.primary,
              borderTopColor: palette.primary,
            }}
          >
            <View
              style={{
                position: 'absolute',
                left: -7,
                bottom: -7,
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: palette.secondary,
              }}
            />
          </View>
          <Text
            style={[
              dimension,
              { marginLeft: space(2), transform: [{ rotate: '90deg' }] },
            ]}
          >
            {t('millimetres', { value: 25 })}
          </Text>
        </View>
      </View>
      <Body muted>{t('diagramCaption')}</Body>
    </Panel>
  )
}

/** First FreeCAD lesson: advice to work in two times. */
export function BeginnerIntro() {
  const { t } = useTranslation('curriculum')
  return (
    <Panel>
      <SectionTitle tone="secondary">{t('beginnerTitle')}</SectionTitle>
      <Body muted>{t('beginnerIntro')}</Body>
    </Panel>
  )
}

/** « Je suis bloqué » help, folded until the learner opens it. */
export function BeginnerHelp() {
  const { t } = useTranslation('curriculum')
  const palette = usePalette()
  const [open, setOpen] = useState(false)
  return (
    <Panel>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('beginnerHelp')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={{
          minHeight: touchSize,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space(3),
        }}
      >
        <Text
          style={{
            flex: 1,
            color: palette.text,
            fontSize: 18,
            fontWeight: '700',
          }}
        >
          {t('beginnerHelp')}
        </Text>
        <Text
          importantForAccessibility="no"
          style={{ color: palette.muted, fontSize: 18 }}
        >
          {open ? '▲' : '▼'}
        </Text>
      </Pressable>
      {open && (
        <View style={{ gap: space(2) }}>
          <Body muted>{t('beginnerNoSketch')}</Body>
          <Body muted>{t('beginnerWrongSelection')}</Body>
          <Body muted>{t('beginnerRedundant')}</Body>
        </View>
      )}
    </Panel>
  )
}
