import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { InventoryItem } from '@promethee/api-client'
import { Body, MetaLabel, Wrap } from '../components/ui'
import { monoFont, space, usePalette } from '../theme'
import { useQuantity } from './format'

/** Category, low stock, name, stock, threshold, location and note. */
export function ItemSummary({
  item,
  page = false,
}: {
  item: InventoryItem
  /** On the page of the item, its name is the main header. */
  page?: boolean
}) {
  const { t } = useTranslation('inventory')
  const palette = usePalette()
  const quantity = useQuantity()
  return (
    <>
      <Wrap>
        <MetaLabel tone="info">{t(`category${item.category}`)}</MetaLabel>
        {item.lowStock && <MetaLabel tone="warning">{t('lowStock')}</MetaLabel>}
      </Wrap>
      <Text
        accessibilityRole="header"
        style={{
          color: palette.text,
          fontSize: page ? 24 : 20,
          fontWeight: page ? '800' : '700',
        }}
      >
        {item.name}
      </Text>
      <Text style={{ color: palette.primary, fontSize: 20, fontWeight: '700' }}>
        {t('inStock', { quantity: quantity(item.unit, item.quantity) })}
      </Text>
      <View style={{ gap: space(1) }}>
        {item.lowStockThreshold !== null && (
          <Text style={{ color: palette.muted, fontFamily: monoFont }}>
            {t('threshold', {
              quantity: quantity(item.unit, item.lowStockThreshold),
            })}
          </Text>
        )}
        {item.location && (
          <Text style={{ color: palette.muted, fontFamily: monoFont }}>
            {t('location', { location: item.location })}
          </Text>
        )}
      </View>
      {item.note && <Body muted>{item.note}</Body>}
    </>
  )
}
