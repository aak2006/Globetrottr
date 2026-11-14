import { Button, Card, Input, Select } from '../../../components/ui'
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type NotificationCategory,
  type NotificationPriority,
} from '../../../types/notifications'

export type ReadStatusFilter = 'all' | 'unread' | 'read'
export type SortOrder = 'newest' | 'oldest'

interface NotificationFiltersProps {
  search: string
  category: 'all' | NotificationCategory
  readStatus: ReadStatusFilter
  priority: 'all' | NotificationPriority
  sortOrder: SortOrder
  hasActiveFilters: boolean
  onSearchChange: (value: string) => void
  onCategoryChange: (value: 'all' | NotificationCategory) => void
  onReadStatusChange: (value: ReadStatusFilter) => void
  onPriorityChange: (value: 'all' | NotificationPriority) => void
  onSortOrderChange: (value: SortOrder) => void
  onClearFilters: () => void
}

export default function NotificationFilters({
  search,
  category,
  readStatus,
  priority,
  sortOrder,
  hasActiveFilters,
  onSearchChange,
  onCategoryChange,
  onReadStatusChange,
  onPriorityChange,
  onSortOrderChange,
  onClearFilters,
}: NotificationFiltersProps) {
  return (
    <Card padding="md" className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="sm:col-span-2 lg:col-span-4">
          <Input
            label="Search notifications"
            placeholder="Search by title or message..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="lg:col-span-3">
          <Select
            label="Category"
            value={category === 'all' ? '' : category}
            placeholder="All Notifications"
            onChange={(e) =>
              onCategoryChange((e.target.value || 'all') as 'all' | NotificationCategory)
            }
            options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </div>

        <div className="lg:col-span-2">
          <Select
            label="Status"
            value={readStatus === 'all' ? '' : readStatus}
            placeholder="All statuses"
            onChange={(e) =>
              onReadStatusChange((e.target.value || 'all') as ReadStatusFilter)
            }
            options={[
              { value: 'unread', label: 'Unread only' },
              { value: 'read', label: 'Read only' },
            ]}
          />
        </div>

        <div className="lg:col-span-2">
          <Select
            label="Priority"
            value={priority === 'all' ? '' : priority}
            placeholder="All priorities"
            onChange={(e) =>
              onPriorityChange((e.target.value || 'all') as 'all' | NotificationPriority)
            }
            options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </div>

        <div className="lg:col-span-1">
          <Select
            label="Sort"
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as SortOrder)}
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'oldest', label: 'Oldest' },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/10 pt-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onCategoryChange('all')}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              category === 'all'
                ? 'bg-navy text-white'
                : 'bg-cream text-navy hover:bg-navy/10'
            }`}
          >
            All Notifications
          </button>
          {(Object.entries(CATEGORY_LABELS) as [NotificationCategory, string][]).map(
            ([catKey, catLabel]) => (
              <button
                key={catKey}
                type="button"
                onClick={() => onCategoryChange(catKey)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  category === catKey
                    ? 'bg-navy text-white'
                    : 'bg-cream text-navy hover:bg-navy/10'
                }`}
              >
                {catLabel}
              </button>
            ),
          )}
        </div>

        {hasActiveFilters && (
          <Button size="sm" variant="ghost" onClick={onClearFilters}>
            Clear filters
          </Button>
        )}
      </div>
    </Card>
  )
}
