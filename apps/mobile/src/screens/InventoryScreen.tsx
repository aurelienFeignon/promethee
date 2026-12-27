import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { inventoryCategories, maxInventorySearch } from '@promethee/api-client'
import type { InventoryCategory, InventoryItem } from '@promethee/api-client'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Field,
  PageControls,
  Panel,
  QueryState,
  SectionTitle,
  Wrap,
  useScrollToView,
} from '../components/ui'
import type { ViewRef } from '../components/ui'
import { ItemForm } from '../inventory/ItemForm'
import { ItemSummary } from '../inventory/ItemSummary'
import {
  useCreateItem,
  useInventoryList,
  useOpenItem,
} from '../inventory/queries'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useDebouncedSearch } from '../search'

/**
 * Shared stock of the workshop, as `InventoryPage` of the site: search by
 * name, category and low stock filters, page by page, and the form of a
 * new item at the bottom. Each item opens its page, where it is adjusted,
 * edited, traced and deleted.
 */
export function InventoryScreen({
  learner,
  navigate,
}: {
  learner: Learner
  navigate: Navigate
}) {
  const { t } = useTranslation(['inventory', 'mobile'])
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState<InventoryCategory | null>(null)
  const [lowStock, setLowStock] = useState(false)
  const [searchText, setSearchText] = useState('')
  // A new search starts again from the first page.
  const [search, setSearch] = useDebouncedSearch(searchText, () => setPage(1))
  const filters = { category: category ?? undefined, lowStock, search }
  const filtered = Boolean(category || lowStock || search)
  const list = useInventoryList(learner, page, filters)
  const openItem = useOpenItem(learner, navigate)
  const form = useRef<ViewRef>(null)
  const scrollTo = useScrollToView()
  const entries = list.data?.entries
  // A later page found empty, by a deletion or by another account: go back
  // one. An empty page left in cache is being read again: wait for it.
  const emptyPage =
    page > 1 &&
    !list.isPlaceholderData &&
    !list.isFetching &&
    entries?.length === 0
  useEffect(() => {
    if (emptyPage) setPage((current) => current - 1)
  }, [emptyPage])
  const filter = (apply: () => void) => {
    apply()
    setPage(1)
  }

  return (
    <>
      <Body muted>{t('summary')}</Body>
      {/* The form stays on the page: the action leads to it. */}
      <Button label={t('newItem')} onPress={() => scrollTo(form.current)} />
      <Button
        variant="outlined"
        label={t('circuitOpen')}
        onPress={() => navigate({ name: 'circuit' })}
      />
      <Panel>
        <Field
          label={t('search')}
          value={searchText}
          maxLength={maxInventorySearch}
          onChangeText={setSearchText}
        />
        <ChipGroup label={t('category')}>
          {[null, ...inventoryCategories].map((option) => (
            <Chip
              key={option ?? 'all'}
              label={t(option ? `category${option}` : 'allCategories')}
              checked={option === category}
              onPress={() => filter(() => setCategory(option))}
            />
          ))}
        </ChipGroup>
        <Wrap>
          <Chip
            role="checkbox"
            label={t('lowStockOnly')}
            checked={lowStock}
            onPress={() => filter(() => setLowStock(!lowStock))}
          />
        </Wrap>
      </Panel>
      <QueryState query={list} loadingText={t('loading')} />
      {entries && (
        <View accessible accessibilityLiveRegion="polite">
          <Body muted>{t('shown', { count: entries.length })}</Body>
        </View>
      )}
      {entries?.length === 0 &&
        !emptyPage &&
        (filtered ? (
          <Panel>
            <Body>{t('noMatch')}</Body>
            <Button
              variant="outlined"
              label={t('resetFilters')}
              onPress={() => {
                setSearchText('')
                setSearch('')
                filter(() => {
                  setCategory(null)
                  setLowStock(false)
                })
              }}
            />
          </Panel>
        ) : (
          <Panel>
            <Body>{t('empty')}</Body>
            <Body muted>{t('emptyDetail')}</Body>
          </Panel>
        ))}
      {entries?.map((item) => (
        <ItemCard key={item.id} item={item} onOpen={() => openItem(item)} />
      ))}
      <PageControls
        page={page}
        hasMore={list.data?.hasMore ?? false}
        onPageChange={setPage}
      />
      <View ref={form}>
        <NewItemForm learner={learner} onCreated={openItem} />
      </View>
    </>
  )
}

function ItemCard({
  item,
  onOpen,
}: {
  item: InventoryItem
  onOpen: () => void
}) {
  const { t } = useTranslation('mobile')
  return (
    <Panel>
      <ItemSummary item={item} />
      <Button
        variant="outlined"
        label={t('openItem')}
        accessibilityLabel={`${t('openItem')} · ${item.name}`}
        onPress={onOpen}
      />
    </Panel>
  )
}

/** A new item with its initial quantity; it opens once created. */
function NewItemForm({
  learner,
  onCreated,
}: {
  learner: Learner
  onCreated: (item: InventoryItem) => void
}) {
  const { t } = useTranslation('inventory')
  const creation = useCreateItem(learner)
  return (
    <Panel>
      <SectionTitle>{t('createTitle')}</SectionTitle>
      <ItemForm
        busy={creation.busy}
        error={creation.error}
        onSubmit={(values) => creation.run(values, { onSuccess: onCreated })}
      />
    </Panel>
  )
}
